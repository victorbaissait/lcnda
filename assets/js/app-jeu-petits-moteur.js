/* LCNDA — 🧸 Le coin des petits (2 à 5 ans) : la logique sans écran (testée dans Node : tests/test-jeux-logique-petits.js ; écran : app-jeu-petits.js).
 * Quatre jeux sans lecture, sans chrono, sans échec : 🃏 grosses paires de portraits, 🙈 coucou caché, 👤 ombres à retrouver, 🫧 bulles qui disent le prénom.
 * Les personnes viennent de LCNDA_JEUX_LOGIQUE.pool (jamais un vivant ni une fiche confidentielle) ; celles qui ont une photo d'abord.
 * Quand il n'y en a pas assez, des animaux dessinés (emoji) complètent : le jeu marche toujours.
 * window.LCNDA_PETITS = {OBJETS, ANIMAUX, pick, pairsDeck, flip, shadowRound, firstName}
 */
(function (root) {
    'use strict';
    const L = () => (typeof module !== 'undefined' && module.exports ? require('./app-jeu-famille-logique.js') : root.LCNDA_JEUX_LOGIQUE);
    // les objets d'autrefois des ombres (nom pour le lecteur d'écran et la voix) ; des emoji présents partout
    const OBJETS = [['🕰️', 'la pendule'], ['🔑', 'la clé'], ['🕯️', 'la bougie'], ['✉️', 'la lettre'], ['🧺', 'le panier'], ['☕', 'la tasse'], ['🎩', 'le chapeau'], ['👒', 'la capeline'], ['🧸', 'l’ours en peluche'], ['⚓', 'l’ancre'], ['🔔', 'la cloche'], ['🚲', 'le vélo'], ['📻', 'la radio'], ['🎻', 'le violon'], ['🧦', 'la chaussette'], ['🥖', 'le pain']];
    const ANIMAUX = [['🐶', 'le chien'], ['🐱', 'le chat'], ['🐰', 'le lapin'], ['🐮', 'la vache'], ['🐷', 'le cochon'], ['🐔', 'la poule'], ['🐴', 'le cheval'], ['🐑', 'le mouton'], ['🦆', 'le canard'], ['🐭', 'la souris'], ['🐻', 'l’ours'], ['🐸', 'la grenouille']];
    const firstName = p => String(p?.first || '').split(/[\s-]/)[0] || String(p?.first || '');
    /** les personnes du coin des petits : avec un prénom, celles qui ont une photo d'abord, au plus max */
    function pick(people, seed, max = 12) {
        const ok = (people || []).filter(p => p && !p.living && !p.priv && !p.mem && firstName(p));
        const sh = L().shuffle(ok, L().rng(`${seed}:petits`));
        return [...sh.filter(p => p.photo), ...sh.filter(p => !p.photo)].slice(0, max)
            .map(p => ({id: p.id, first: p.first || '', last: p.last || '', g: p.g || 'u', photo: p.photo || '', name: p.name || ''}));
    }
    /** les cartes des paires : n paires (2 à 6), des personnes d'abord, des animaux s'il en manque → [{pair, who: {person} | {emoji, word}, up, found}] */
    function pairsDeck(people, n, seed) {
        n = Math.max(2, Math.min(6, Number(n) || 3));
        const R = L().rng(`${seed}:paires`), ppl = L().shuffle(people || [], R).slice(0, n), faces = ppl.map(p => ({person: p}));
        L().shuffle(ANIMAUX, R).slice(0, n - faces.length).forEach(([e, w]) => faces.push({emoji: e, word: w}));
        return L().shuffle(faces.flatMap((f, pair) => [{pair, ...f, up: false, found: false}, {pair, ...f, up: false, found: false}]), R);
    }
    /**
     * retourner une carte : → 'non' (déjà face visible / trop de cartes ouvertes), 'une' (la première), 'paire' (bravo), 'pas-paire' (on les recachera)
     * Jamais d'échec : les cartes « pas-paire » se recachent avec hide(deck).
     */
    function flip(deck, i) {
        const c = deck[i]; if (!c || c.up || c.found) return 'non';
        const open = deck.filter(x => x.up && !x.found); if (open.length >= 2) return 'non';
        c.up = true; if (!open.length) return 'une';
        if (open[0].pair === c.pair) { open[0].found = true; c.found = true; return 'paire'; }
        return 'pas-paire';
    }
    const hide = deck => deck.forEach(x => { if (!x.found) x.up = false; });
    const allFound = deck => deck.every(x => x.found);
    /** une manche d'ombres : la bonne réponse et k choix (2 ou 3), jamais deux fois le même objet → {good, choices: [index d'OBJETS]} */
    function shadowRound(seed, round, k = 3, last = -1) {
        const R = L().rng(`${seed}:ombre:${round}`), all = [...OBJETS.keys()].filter(i => i !== last);
        const choices = L().shuffle(all, R).slice(0, Math.max(2, Math.min(4, k)));
        return {good: choices[Math.floor(R() * choices.length)], choices};
    }
    const API = {OBJETS, ANIMAUX, firstName, pick, pairsDeck, flip, hide, allFound, shadowRound};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_PETITS = API;
})(typeof window !== 'undefined' ? window : globalThis);
