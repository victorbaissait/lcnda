/* LCNDA — 🎲 Jeux traditionnels, 10e lot : « 👯 Les cousins des jeux que tu as déjà ». Ici, la fiche (huit variantes, une seule entrée, ouverte depuis le jeu parent) ;
 * les règles, l'ordinateur et les dessins sont dans app-jeu-trad10-moteur.js, chargé à la première partie. Le cadre commun : app-jeu-trad.js.
 * La variante choisie change le titre, la règle, l'origine, les camps et les réglages montrés.
 */
(() => {
    'use strict';
    const Z = window.LCNDA_JEUX_TRAD; if (!Z) return;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const li = (...l) => `<ul>${l.filter(Boolean).map(x => `<li>${esc(T(...[].concat(x)))}</li>`).join('')}</ul>`, h4 = t => `<h4>${esc(T(t))}</h4>`, p = (...x) => `<p>${esc(T(...x))}</p>`;
    const E = () => window.LCNDA_JEUX_TRAD10?.cousins;

    const VARS = ['brandub', 'grandtafl', 'canadiennes', 'turques', 'merelle6', 'citadelle', 'tigres', 'triangle'];
    const NAMES = ['Brandub, 7 × 7', 'Grand tafl, 11 × 11', 'Dames canadiennes, 12 × 12', 'Dames turques, 8 × 8', 'Mérelle à six pions', 'L’assaut de la citadelle', 'Tigres et chèvres', 'Solitaire en triangle'];
    const tafl = c => c.variant === 'brandub' || c.variant === 'grandtafl', dames = c => c.variant === 'canadiennes' || c.variant === 'turques', duo = c => c.variant !== 'triangle';
    const sizeOf = c => ({brandub: Number(c.sz_br) || 7, grandtafl: Number(c.sz_gt) || 11, canadiennes: Number(c.sz_can) || 12, turques: Number(c.sz_tur) || 8}[c.variant]);
    /** ce qui change avec la variante : titre, phrase, camps, origine, page de Wikipédia */
    const V = {
        brandub: {title: 'Brandub, le petit tafl', desc: 'Un roi et quatre gardes contre huit assaillants. Le roi doit atteindre un coin.', sides: ['Les assaillants, qui commencent', 'Le roi et ses gardes'],
            hint: 'à deux ou contre l’ordinateur, 10 minutes, dès 7 ans.', hist: ['Le brandub se jouait en Irlande au Moyen Âge. C’est un petit frère du tablut. Sa règle est reconstituée.', {fr: 'Jeux_de_tafl', en: 'Tafl_games'}]},
        grandtafl: {title: 'Le grand tafl', desc: 'Un roi et douze gardes contre vingt-quatre assaillants. Le roi doit atteindre un coin.', sides: ['Les assaillants, qui commencent', 'Le roi et ses gardes'],
            hint: 'à deux ou contre l’ordinateur, 30 minutes, dès 9 ans.', hist: ['Les jeux de tafl se jouaient en Scandinavie et dans les pays du Nord, avant que les échecs ne les remplacent. La règle de ce grand plateau est reconstituée.', {fr: 'Jeux_de_tafl', en: 'Hnefatafl'}]},
        canadiennes: {title: 'Les dames canadiennes', desc: 'Trente pions chacun sur cent quarante-quatre cases : les dames, en plus long.', sides: ['En bas, commence', 'En haut'],
            hint: 'à deux ou contre l’ordinateur, 45 minutes, dès 9 ans.', hist: ['Ces dames se jouent au Québec, sur un plateau de 12 cases de côté. La règle est traditionnelle.', {fr: 'Dames_canadiennes', en: 'Canadian_checkers'}]},
        turques: {title: 'Les dames turques', desc: 'Seize pions chacun, sur toutes les cases. On avance tout droit ou de côté, jamais en biais.', sides: ['En bas, commence', 'En haut'],
            hint: 'à deux ou contre l’ordinateur, 20 minutes, dès 8 ans.', hist: ['Ce jeu de dames vient de Turquie, où on l’appelle dama. La règle est traditionnelle.', {fr: 'Dames_turques', en: 'Turkish_draughts'}]},
        merelle6: {title: 'La mérelle à six pions', desc: 'Six pions chacun sur deux carrés. Trois à la file : tu retires un pion adverse.', sides: ['Commence', 'Joue ensuite'],
            hint: 'à deux ou contre l’ordinateur, 5 minutes, dès 6 ans.', hist: ['La mérelle est un vieux jeu d’Europe, qu’on traçait au Moyen Âge sur les pierres et les bancs. La version à six pions est plus courte que celle à neuf.', {fr: 'Jeu_du_moulin', en: 'Nine_men\'s_morris'}]},
        citadelle: {title: 'L’assaut de la citadelle', desc: 'Vingt-quatre assaillants montent vers la citadelle ; deux défenseurs les prennent en sautant.', sides: ['Les assaillants, qui commencent', 'Les deux défenseurs'],
            hint: 'à deux ou contre l’ordinateur, 20 minutes, dès 8 ans.', hist: ['Un jeu de société traditionnel, joué en France au XIXe siècle sur un plateau en croix, comme le renard et les poules.', {fr: 'en:Asalto', en: 'Asalto'}]},
        tigres: {title: 'Tigres et chèvres', desc: 'Quatre tigres contre vingt chèvres. Les chèvres enferment les tigres ; les tigres les prennent en sautant.', sides: ['Les chèvres, qui commencent', 'Les tigres'],
            hint: 'à deux ou contre l’ordinateur, 15 minutes, dès 7 ans.', hist: ['Ce jeu vient du Népal, où il s’appelle bagh-chal. La règle est traditionnelle.', {fr: 'Bagh_Chal', en: 'Bagh-chal'}]},
        triangle: {title: 'Le solitaire en triangle', desc: 'Saute par-dessus un pion et retire-le, jusqu’à n’en garder qu’un. Pour un seul joueur.', sides: ['Le joueur'],
            hint: 'seul, 5 minutes, dès 7 ans.', hist: ['Le solitaire se joue en France depuis le XVIIe siècle ; sa forme en triangle est plus récente.', {fr: 'Solitaire_(casse-tête)', en: 'Peg_solitaire'}]},
    };
    let current = 'brandub';
    const cur = () => V[current] || V.brandub;
    const FOND = [['blanc', 'Comme la page'], ['bleu', 'Bleu pâle'], ['noir', 'Noir'], ['mien', 'À ma couleur']];
    const only = v => c => c.variant === v;
    const sz = (k, v, list, def, help) => ({k, label: 'La taille du plateau', type: 'radio', choices: list, def, group: 'forme', adv: true, when: only(v), help});

    /** toujours deux joueurs, sauf pour le solitaire : un seul */
    function fit(c) {
        current = V[c.variant] ? c.variant : 'brandub';
        if (!Array.isArray(c.players)) return c;
        if (current === 'triangle') { c.players = c.players.slice(0, 1); c.players.forEach(x => { x.ai = ''; }); }
        else while (c.players.length < 2) c.players.push({name: T('Joueur {n}', {n: 2}), color: window.LCNDA_JEUX_DESSIN?.PLAYERS?.[1] || '#f2c230', ai: 'moyen'});
        return c;
    }

    const counts = c => {
        const n = sizeOf(c);
        if (c.variant === 'brandub') return n === 9 ? [16, 9] : [8, 5];
        if (c.variant === 'grandtafl') return n === 13 ? [32, 17] : [24, 13];
        if (c.variant === 'canadiennes') return [(n / 2 - 1) * n / 2, (n / 2 - 1) * n / 2];
        if (c.variant === 'turques') return [2 * n, 2 * n];
        return {merelle6: [6, 6], citadelle: [24, 2], tigres: [20, 4], triangle: [(Number(c.rows) || 5) * ((Number(c.rows) || 5) + 1) / 2 - 1]}[c.variant];
    };

    const d = {
        key: 'cousins', icon: '👯', label: '👯 Les cousins des jeux que tu as déjà', lot: 'jeux-trad10', engine: E,
        namePh: 'Ex : La partie des cousins', ai: true, aiDef: 'moyen',
        get short() { return cur().title; }, get title() { return cur().title; }, get desc() { return cur().desc; }, get rulesHint() { return cur().hint; }, get hist() { return cur().hist; },
        get sides() { return cur().sides; }, get players() { return current === 'triangle' ? {min: 1, max: 1, def: 1} : {min: 2, max: 2, def: 2}; },
        clean: fit,
        people: c => (c.piece === 'portrait' ? 48 : 0),
        cut: c => counts(c),
        fields: [
            {k: 'variant', label: 'La variante', type: 'matter', choices: VARS.map((v, i) => [v, NAMES[i]]), def: 'brandub', group: 'forme', sw: (D, g, v, w, h) => E()?.sw(D, g, v, w, h)},
            {k: 'board', label: 'Le plateau', type: 'select', choices: FOND, def: 'blanc', group: 'couleurs', look: true},
            {k: 'boardc', label: 'Ma couleur de plateau', type: 'color', def: '#2878c8', group: 'couleurs', look: true, when: c => c.board === 'mien'},
            {k: 'help', label: 'Montrer les coups possibles', type: 'check', def: true, group: 'regles', look: true},
            {k: 'dur', label: 'La durée', type: 'radio', choices: [['courte', 'Courte', 'la partie est arrêtée plus tôt'], ['normale', 'Normale'], ['longue', 'Longue', 'du temps pour finir']], def: 'normale', group: 'regles', when: duo},
            {k: 'piece', label: 'Les pions', type: 'piece', choices: [['jeton', 'Avec un cercle'], ['uni', 'Unis'], ['forme', 'Un camp rond, l’autre carré'], ['numero', 'Avec un numéro'], ['portrait', 'Portraits d’ancêtres']], def: 'jeton', group: 'forme', adv: true, look: true, sw: (D, g, v, w, h) => E()?.swPiece(D, g, v, w, h), when: duo},
            sz('sz_br', 'brandub', [['7', '7 × 7', 'le vrai brandub'], ['9', '9 × 9', 'comme le tablut']], '7'),
            sz('sz_gt', 'grandtafl', [['11', '11 × 11', '12 gardes contre 24 assaillants'], ['13', '13 × 13', '16 gardes contre 32 assaillants']], '11'),
            sz('sz_can', 'canadiennes', [['10', '10 × 10', '20 pions chacun'], ['12', '12 × 12', '30 pions chacun'], ['14', '14 × 14', '42 pions chacun']], '12'),
            sz('sz_tur', 'turques', [['8', '8 × 8', '16 pions chacun'], ['10', '10 × 10', '20 pions chacun']], '8'),
            {k: 'rows', label: 'La taille du triangle', type: 'range', min: 4, max: 7, step: 1, def: 5, group: 'forme', adv: true, when: only('triangle'), help: 'Le nombre de rangées : 10, 15, 21 ou 28 trous.'},
            {k: 'trou', label: 'Le trou vide au départ', type: 'select', choices: [['haut', 'En haut'], ['coin', 'Dans un coin'], ['bord', 'Au milieu d’un bord'], ['milieu', 'Vers le milieu'], ['choix', 'Je le touche moi-même']], def: 'haut', group: 'regles', when: only('triangle')},
            {k: 'roi', label: 'Le roi', type: 'radio', choices: [['fort', 'Fort', '✓ le roi s’échappe plus souvent · ✗ dur pour les assaillants'], ['faible', 'Faible', '✓ pris entre deux comme un pion · ✗ le roi doit bien se cacher']], def: 'fort', group: 'regles', adv: true, when: tafl},
            {k: 'must', label: 'La prise est obligatoire', type: 'check', def: true, group: 'regles', adv: true, when: dames},
            {k: 'maj', label: 'On prend le plus de pièces possible', type: 'check', def: true, group: 'regles', adv: true, when: dames},
            {k: 'saut', label: 'À trois pions, on saute où l’on veut', type: 'check', def: false, group: 'regles', adv: true, when: only('merelle6')},
            {k: 'souffle', label: 'Si un défenseur ne prend pas', type: 'select', choices: [['souffle', 'Il est retiré'], ['libre', 'Rien ne se passe'], ['oblige', 'La prise est obligatoire']], def: 'souffle', group: 'regles', adv: true, when: only('citadelle')},
            {k: 'but', label: 'Les tigres gagnent avec', type: 'select', choices: [['3', '3 chèvres prises'], ['4', '4 chèvres prises'], ['5', '5 chèvres prises'], ['6', '6 chèvres prises'], ['7', '7 chèvres prises']], def: '5', group: 'regles', adv: true, when: only('tigres')},
            {k: 'hints', label: 'Les conseils 💡', type: 'select', choices: [['0', 'Aucun'], ['3', '3 par partie'], ['99', 'Autant qu’on veut']], def: '3', group: 'regles'},
            {k: 'fill', label: 'Le motif des cases à part', type: 'matter', choices: [['auto', 'Celui du jeu'], ['uni', 'Uni'], ['hachures', 'Hachures'], ['croise', 'Hachures croisées'], ['points', 'Points'], ['quadrille', 'Quadrillage'], ['lignes', 'Rayures']], def: 'auto', group: 'forme', adv: true, look: true, help: 'La forteresse, le trône, les cases foncées, le carré du milieu : ce qui se distingue sur le plateau.',
                sw: (D, g, v, w, h) => D.box(g, 14, 8, w - 28, h - 20, {fill: D.C.soft, motif: v === 'auto' ? 'croise' : v, lw: 3, box: [14, 8, w - 28, h - 20]})},
            {k: 'fillc', label: 'La couleur du motif', type: 'color', def: '', group: 'couleurs', adv: true, look: true},
            {k: 'border', label: 'Le tour du plateau', type: 'select', choices: [['simple', 'Simple'], ['double', 'Double'], ['aucun', 'Aucun']], def: 'simple', group: 'forme', adv: true, look: true},
            {k: 'trait', label: 'Le trait', type: 'select', choices: [['plein', 'Plein'], ['pointille', 'Pointillé'], ['double', 'Double']], def: 'plein', group: 'forme', adv: true, look: true},
            {k: 'around', label: 'Le motif autour du plateau', type: 'select', choices: [['uni', 'Aucun'], ['points', 'Points'], ['hachures', 'Hachures'], ['lignes', 'Rayures'], ['quadrille', 'Quadrillage']], def: 'uni', group: 'fond', adv: true, look: true},
            {k: 'coords', label: 'Écrire les lettres et les chiffres des cases', type: 'check', def: false, group: 'textes', adv: true, look: true, when: c => tafl(c) || dames(c)},
        ],
        ready: [
            {k: 'irlande', name: 'Dix minutes en Irlande', hint: 'le brandub, avec un roi fort', cfg: {variant: 'brandub', roi: 'fort', sz_br: '7'}},
            {k: 'veillee', name: 'La longue veillée', hint: 'les dames canadiennes, avec les numéros sur les pions', cfg: {variant: 'canadiennes', dur: 'longue', piece: 'numero', coords: true}},
            {k: 'nepal', name: 'Avec les enfants', hint: 'les tigres et les chèvres, en trois prises seulement', cfg: {variant: 'tigres', but: '3', board: 'bleu'}},
            {k: 'seul', name: 'Un moment à soi', hint: 'le solitaire en triangle, sur quinze trous', cfg: {variant: 'triangle', rows: 5, trou: 'haut'}},
        ],
        rules: c => {
            current = V[c.variant] ? c.variant : 'brandub'; const n = sizeOf(c), [a, b] = counts(c);
            const lim = dames(c) ? {courte: 30, normale: 50, longue: 100}[c.dur] : {courte: 40, normale: 80, longue: 160}[c.dur], tot = {courte: 120, normale: 400, longue: 800}[c.dur];
            const stop = c.variant === 'triangle' ? '' : li(['La même position trois fois, ou {n} coups sans prise : égalité.', {n: lim || 80}], c.variant === 'tigres' ? ['Après {n} coups en tout, la partie s’arrête sur une égalité.', {n: tot || 400}] : ['Après {n} coups en tout, celui à qui il reste la plus grande part de ses pions gagne.', {n: tot || 400}]);
            const capture = [c.must === false ? 'La prise n’est pas obligatoire.' : 'La prise est obligatoire.', c.maj === false ? 'On choisit la prise qu’on veut, mais on la termine.' : 'Quand plusieurs prises sont possibles, on prend le plus de pièces possible.'];
            switch (c.variant) {
            case 'brandub': case 'grandtafl': return `${li(['Le plateau a {n} × {n} cases. Le roi est au centre, sur le trône, avec {d} gardes autour de lui, contre {a} assaillants. Les assaillants commencent.', {n, d: b - 1, a}], 'Toutes les pièces avancent en ligne droite, d’autant de cases qu’on veut, sans sauter, comme la tour aux échecs.', 'Seul le roi peut s’arrêter sur le trône et dans les coins. Les autres passent par-dessus le trône quand il est vide.', 'Prise : un pion coincé entre deux ennemis, par le coup de l’un d’eux, est retiré. Les coins et le trône vide comptent comme des ennemis. Se glisser soi-même entre deux ennemis ne fait rien perdre. Le roi aide à prendre.', c.roi === 'faible' ? 'Roi faible : il est pris comme un pion, coincé entre deux ennemis.' : 'Roi fort : il est pris quand il est entouré des quatre côtés, le trône vide comptant pour un côté. Sur le bord, il ne peut pas être pris.')}
                ${h4('Qui gagne ?')}${li('Le roi gagne s’il atteint un coin. Les assaillants gagnent s’ils le prennent. Celui qui ne peut plus bouger a perdu.')}${stop}${p('Les règles anciennes ne nous sont pas parvenues en entier : celles-ci sont reconstituées.')}`;
            case 'canadiennes': return `${li(['Le plateau a {n} × {n} cases. Chacun a {p} pions sur les cases foncées. Le camp du bas commence.', {n, p: a}], 'Un pion avance d’une case en biais, vers l’avant.', 'Il prend en sautant un pion adverse voisin, vers l’avant comme vers l’arrière, et continue tant qu’il peut. Les pièces prises sont retirées à la fin du coup.', 'Un pion qui finit son coup sur la dernière rangée devient dame. La dame glisse en biais d’autant de cases qu’elle veut, et prend de loin.', ...capture)}${h4('Qui gagne ?')}${li('Celui qui n’a plus de pion, ou ne peut plus bouger, a perdu.')}${stop}`;
            case 'turques': return `${li(['Le plateau a {n} × {n} cases. Chacun a {p} pions, sur la deuxième et la troisième rangée de son côté. Le camp du bas commence.', {n, p: a}], 'Un pion avance d’une case tout droit ou de côté, jamais en arrière ni en biais.', 'Il prend en sautant un pion voisin, devant ou de côté, vers la case libre juste après, et continue tant qu’il peut. Les pièces prises sont enlevées tout de suite.', 'Au bout du plateau, il devient dame : elle file en ligne droite, comme la tour aux échecs, et prend de loin. Pendant une prise, elle ne fait pas demi-tour.', ...capture)}${h4('Qui gagne ?')}${li('Celui qui n’a plus de pion, ou ne peut plus bouger, a perdu. Un pion contre un pion : égalité.')}${stop}`;
            case 'merelle6': return `${li('Deux carrés l’un dans l’autre, reliés au milieu des côtés : seize points. Chacun a six pions.', 'D’abord, chacun pose ses pions un par un. Ensuite, on fait glisser un pion vers un point voisin, le long d’un trait.', 'Trois pions à la file sur un côté de carré forment un moulin : tu retires un pion adverse, de préférence hors de ses moulins.', c.saut ? 'Quand il ne te reste que trois pions, ils sautent sur n’importe quel point libre.' : 'Pas de saut, même avec trois pions.')}${h4('Qui gagne ?')}${li('Celui qui n’a plus que deux pions, ou ne peut plus bouger, a perdu.')}${stop}`;
            case 'citadelle': return `${li('Le plateau en croix a 33 points. Les neuf points du bras du haut forment la citadelle. Les 24 assaillants remplissent tout le reste ; les deux défenseurs sont dans la citadelle. Les assaillants commencent.', 'Un assaillant avance d’un point vers la citadelle, tout droit ou en biais, ou de côté s’il se rapproche du milieu. Il ne recule jamais et ne prend pas.', 'Un défenseur va d’un point dans tous les sens, le long des traits. Il prend en sautant par-dessus un assaillant, et peut enchaîner.', c.souffle === 'oblige' ? 'La prise est obligatoire.' : c.souffle === 'libre' ? 'Prendre n’est pas obligatoire.' : 'Un défenseur qui oublie de prendre est retiré.')}${h4('Qui gagne ?')}${li('Les assaillants gagnent s’ils remplissent les neuf points de la citadelle, ou s’ils enferment les défenseurs.', 'Les défenseurs gagnent quand il reste moins de neuf assaillants.')}${stop}`;
            case 'tigres': return `${li('Vingt-cinq points reliés, quatre tigres dans les coins, vingt chèvres hors du plateau. Les chèvres commencent.', 'Les chèvres se posent une par une. Quand elles sont toutes posées, elles avancent d’un point. Elles ne prennent jamais.', 'Un tigre avance d’un point, ou saute par-dessus une chèvre voisine si le point derrière elle est libre : la chèvre est prise.', 'Une fois toutes posées, les chèvres n’ont pas le droit de refaire une position déjà vue.')}${h4('Qui gagne ?')}${li(['Les tigres gagnent quand ils ont pris {n} chèvres. Les chèvres gagnent en enfermant les quatre tigres.', {n: Number(c.but) || 5}])}${stop}`;
            default: return `${li(['Un triangle de {n} trous. Tous les pions sont là, sauf dans un trou.', {n: a + 1}], 'Un pion saute par-dessus un voisin, en ligne droite, dans un trou vide juste derrière ; le pion sauté est retiré.', c.trou === 'choix' ? 'Au début, touche le trou que tu veux vider.' : '')}${h4('Qui gagne ?')}${li('Gagné s’il ne reste qu’un seul pion, ou le moins possible quand un seul est hors d’atteinte. Quand plus aucun saut n’est possible, la partie est finie.')}${p('Le conseil 💡 cherche vraiment une suite de sauts. Selon le trou de départ, on ne peut pas toujours finir avec un seul pion.')}`;
            }
        },
    };
    const carte = Z.register(d);
    if (!carte) return;
    /* 👯 « Ses cousins : … » dans la préparation des jeux que l'app avait déjà (app-jeu-famille.js) ; à l'inverse, le jeu d'où vient ce cousin */
    const PARENT = {brandub: 'tablut', grandtafl: 'tablut', canadiennes: 'dames', turques: 'dames', merelle6: 'moulin', citadelle: 'renard', tigres: 'renard', triangle: 'billes'};
    window.LCNDA_JEUX_COUSINS = {key: d.key, of: k => VARS.filter(v => PARENT[v] === k).map(v => ({v, title: V[v].title})), parent: v => PARENT[V[v] ? v : current]};
    /** le haut de la préparation suit la variante choisie */
    const head = form => { const page = form.closest?.('.jf-page'); if (!page) return; const h = page.querySelector('.goose-head h2'), t = page.querySelector('.goose-head p'), f = page.querySelector('.jf-setup footer small'); if (h) h.textContent = `${d.icon} ${T(d.title)}`; window.LCNDA_JEUX_FAMILLE?.kin?.(form, current); if (t) t.textContent = `${T(d.desc)} ${T('La partie se garde dans ce navigateur.')}`; if (f) f.textContent = T(d.rulesHint); };
    for (const k of ['title', 'desc', 'rulesHint', 'short', 'players']) Object.defineProperty(carte, k, {configurable: true, enumerable: true, get: () => d[k]});
    const {playerFields, onChange, bindFields, mount, start} = carte;
    carte.playerFields = (pl, i, k) => (current === 'triangle' ? '' : playerFields(pl, i, k));
    carte.bindFields = (form, c, save, k) => { fit(c); head(form); return bindFields(form, c, save, k); };
    carte.onChange = (t, c, form) => {
        if (t.dataset?.jt === 'variant') { fit(c); head(form); return 'players'; }
        return onChange(t, c, form);
    };
    carte.mount = (host, g, api) => { fit(g.cfg); return mount(host, g, api); };
    carte.start = async (c, src) => {
        fit(c); const r = await start(c, src);
        if (r && !r.error && !String(c.name || '').trim()) r.name = T('{game} du {date}', {game: T(d.title), date: new Date().toLocaleDateString(window.LCNDA_I18N?.locale?.() || 'fr-FR')});
        return r;
    };
})();
