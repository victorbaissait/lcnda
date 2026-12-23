/* LCNDA — 🎲 Jeux traditionnels, 4e lot : les jeux d'adresse. Ici, la fiche de chaque jeu (textes, réglages, règle) et ce qui touche l'écran (tirer un
 * bâton du doigt, arrêter un trait au bon moment, le curseur de l'effet) ; les moteurs et les dessins sont dans app-jeu-trad4-moteur.js, chargé à la
 * première partie. Le cadre commun : app-jeu-trad.js.
 *  - 🥢 Les jonchets (jonchets) : retirer un bâton sans faire bouger les autres ;
 *  - 🎳 Le quillier (quillier) : une boule, des quilles, la piste vue de haut ;
 *  - 🐸 Le jeu du tonneau (tonneau) : des palets, une grenouille ;
 *  - 🎯 La cible des ancêtres (cible) : l'arbre en rond et des fléchettes.
 */
(() => {
    'use strict';
    const Z = window.LCNDA_JEUX_TRAD; if (!Z) return;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const li = (...l) => `<ul>${l.filter(Boolean).map(x => `<li>${esc(T(...[].concat(x)))}</li>`).join('')}</ul>`, h4 = t => `<h4>${esc(T(t))}</h4>`, p = (...x) => `<p>${esc(T(...x))}</p>`;
    const E = k => () => window.LCNDA_JEUX_TRAD4?.[k], clamp = (v, a, b) => Math.max(a, Math.min(b, v));

    /* ═════ Les ancêtres ═════ */
    /** la branche d'un ancêtre : q0 à q3, celle de l'un des quatre grands-parents (père du père, mère du père, père de la mère, mère de la mère) */
    const branch = x => { let n = Number(x.sosa) || 0; if (n < 2) return x.side || ''; if (n < 4) return n === 2 ? 'q0' : 'q2'; while (n > 7) n = Math.floor(n / 2); return `q${n - 4}`; };
    const marked = l => l.map(x => ({...x, side: branch(x)}));
    const mix = (l, rand) => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

    /* ═════ L'écran : redessiner sans tout refaire, et l'instant exact d'un appui ═════ */
    /** le cadre redessine le plateau quand le curseur de direction bouge : on lui fait signe par là (chaque jeu a ce curseur, caché s'il ne sert pas) */
    const hidden = '<input type="hidden" data-jt-a value="0">';
    const repaint = wrap => wrap?.querySelector('[data-jt-a]')?.dispatchEvent(new Event('input', {bubbles: true}));
    const seen = new WeakMap();
    /** une fois par plateau : install(plateau, o) ; o.x = ce que le cadre donne à onPanel, tenu à jour */
    function once(root, x, install) { const wrap = root.closest('.jt-wrap'), board = wrap?.querySelector('[data-jt-board]'); if (!board) return null; let o = seen.get(board); if (!o) { o = {wrap, board}; seen.set(board, o); o.x = x; install(o); } o.x = x; return o; }
    const busy = o => !!o.x.off || !!o.wrap.parentElement?.jtGame?.busy;
    const spot = (o, e, W, H) => { const r = o.board.getBoundingClientRect(); return {x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H, k: W / r.width}; };

    /* ═════════ 🥢 Les jonchets ═════════ */
    /** un tas varié : des bâtons à un trait surtout, quelques-uns qui valent cher (les ancêtres les plus loin) */
    const heap = (l, c, rand) => {
        const deep = x => (x.gen > 0 ? x.gen : x.by ? Math.max(1, Math.round((1985 - x.by) / 30)) : 0), base = Math.min(...l.map(deep).filter(n => n > 0), 99), by = [[], [], [], [], [], []], n = 48, quota = [14, 10, 9, 7, 5, 3], out = [], rest = [];
        marked(l).forEach(x => by[clamp((deep(x) || base + 2) - base, 0, 5)].push(x)); by.forEach((g, i) => { out.push(...g.slice(0, quota[i])); rest.push(...g.slice(quota[i])); }); return mix([...out, ...rest.slice(0, Math.max(0, n - out.length))], rand);
    };
    /** toucher un bâton n'importe où (pas seulement sur son bouton), ou le tirer dans sa longueur sans trembler */
    function sticks(o) {
        const {board, wrap} = o, sig = {signal: o.x.signal}, G = () => E('jonchets')(), under = e => { const q = spot(o, e, 1000, 800); return {...q, id: G().find(o.x.s, q.x, q.y, Math.max(22, 13 * q.k))}; }; let d = null;
        const drop = () => { d = null; G().pull = null; };
        board.addEventListener('click', e => { if (!e.detail || o.x.c.rule === 'tirer' || busy(o)) return; const h = under(e); if (h.id < 0) return; e.stopPropagation(); e.preventDefault(); o.x.move({k: h.id}); }, {capture: true, ...sig});
        board.addEventListener('pointerdown', e => {
            if (o.x.c.rule !== 'tirer' || busy(o) || e.button > 0) return; const h = under(e); if (h.id < 0) return; const s = o.x.s, q = s.L[G().at(s, h.id)], L = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]);
            d = {id: h.id, x: h.x, y: h.y, ca: (q.b[0] - q.a[0]) / L, sa: (q.b[1] - q.a[1]) / L, tol: G().slack(s, o.x.c, h.id), goal: G().pullLen(q), free: !G().above(s, G().at(s, h.id)).length, t: performance.now(), at: 0, v: 0, top: 0, far: 0}; e.preventDefault(); e.stopImmediatePropagation(); try { board.setPointerCapture(e.pointerId); } catch (_) { /* ancien navigateur */ }
        }, {capture: true, ...sig});
        board.addEventListener('pointermove', e => {
            if (!d) return; e.stopImmediatePropagation(); const h = spot(o, e, 1000, 800), dx = h.x - d.x, dy = h.y - d.y, along = dx * d.ca + dy * d.sa, off = dy * d.ca - dx * d.sa, now = performance.now(), dt = Math.max(4, now - d.t); d.far = Math.max(d.far, Math.hypot(dx, dy));
            d.v = d.v * .7 + Math.abs(along - d.at) / dt * .3; d.t = now; d.at = along; const tr = Math.abs(off) / d.tol + Math.max(0, d.v / .95 - 1) * .55; d.top = Math.max(d.top, tr); if (d.far < 9) return;
            G().pull = {k: d.id, d: along, e: off, t: tr}; const m = {k: d.id, tr: Math.min(200, Math.round(d.top * 100)), p: Math.round(along)};
            if (!d.free || d.top >= 1) { drop(); o.x.move({...m, tr: Math.max(100, m.tr)}); } else if (Math.abs(along) >= d.goal) { drop(); o.x.move(m); } else repaint(wrap);
        }, {capture: true, ...sig});
        const end = e => { if (!d) return; const z = d; drop(); if (e.type === 'pointercancel') return repaint(wrap); if (z.far < 9) board.querySelector(`[data-jt-id="${z.id}"]`)?.click(); else o.x.note(['Lâché trop tôt : le bâton est revenu à sa place. Tire plus loin, d’un seul geste.']); };
        window.addEventListener('pointerup', end, sig); board.addEventListener('pointercancel', end, sig);
    }
    /** une vignette : des bâtons croisés. l : [x, y, angle, longueur, couleur, marques, à rayures] */
    const rods = (D, g, l) => l.forEach(([x, y, a, L, col, n, ray]) => {
        const C = D.C, w = 13, ca = Math.cos(a), sa = Math.sin(a), line = q => { g.beginPath(); g.rect(-L / 2 + (q ? 3 * (ca + sa) : 0), -w / 2 + (q ? 3 * (ca - sa) : 0), L, w); }; g.save(); g.translate(x, y); g.rotate(a); g.lineWidth = 2; if (!C.flat) { line(1); g.fillStyle = g.strokeStyle = C.shade; g.fill(); g.stroke(); } line(); g.fillStyle = ray ? '#ffffff' : col; g.fill();
        g.fillStyle = ray ? col : D.ink(D.mixColor(col, '#ffffff', .35)); if (ray) for (let u = -L / 2 + 4; u < L / 2 - 12; u += 16) { D.poly(g, [[u, w / 2], [u + 7, w / 2], [u + 13, -w / 2], [u + 6, -w / 2]]); g.fill(); } else for (let k = 0; k < n; k++) for (const s of [-1, 1]) g.fillRect(s * (L / 2 - 8 - k * 7) - 1.8, -w / 2, 3.6, w); line(); g.strokeStyle = C.line; g.stroke(); g.restore();
    });
    const heapSw = (D, g, v) => { const P = D.PLAYERS, C = D.C, l = {gen: [C.paper, P[1], P[5], C.ink], branche: [P[0], P[1], P[2], P[3]], noir: [C.paper, C.paper, C.ink, C.ink], raye: [P[3], P[1], P[2], P[6]], mes: [P[1], P[6], P[2], P[4]]}[v]; rods(D, g, [[60, 44, .35, 88, l[0], 1, v === 'raye'], [44, 33, -.75, 66, l[1], 2, v === 'raye'], [73, 34, 1.15, 62, l[2], 3, v === 'raye'], [56, 32, -.12, 92, l[3], 4, v === 'raye']]); };
    /** les bouts : tout droit, ou une échelle, un cavalier et un roi */
    const tipSw = (D, g, v) => {
        if (v === 'droits') return rods(D, g, [[56, 22, 0, 84, D.C.paper, 1], [56, 48, 0, 84, D.C.ink, 4]]);
        for (const [y, l] of [[13, [[36, -4], [96, -4], [96, 4], [36, 4], [36, 9], [10, 9], [10, -9], [36, -9]]], [36, [[34, -5], [96, -5], [96, 5], [34, 5], [34, 7], [18, 7], [9, 3], [15, -1], [20, -13], [27, -12], [27, -5]]], [59, [[34, -5], [96, -5], [96, 5], [34, 5], [34, 11], [11, 13], [18, 5], [6, 0], [18, -5], [11, -13], [34, -11]]]]) { D.outline(g, q => { D.poly(q, l.map(([a, b]) => [a, b * .84 + y])); if (y < 20) for (const x of [14, 21, 28]) q.rect(x, 9, 4, 8); }, {fill: y > 50 ? D.C.ink : D.C.paper, lw: 2, rule: 'evenodd', shadow: 3}); }
    };
    const MOTIFS = [['uni', 'Aucun'], ['points', 'Points'], ['hachures', 'Hachures'], ['croise', 'Hachures croisées'], ['lignes', 'Rayures'], ['quadrille', 'Quadrillage'], ['damier', 'Damier'], ['ondes', 'Ondes']], FACE = [['blanc', 'Comme la page'], ['bleu', 'Bleu pâle'], ['noir', 'Noir'], ['mien', 'À ma couleur']];
    Z.register({
        key: 'jonchets', icon: '🥢', label: '🥢 Les jonchets', short: 'Jonchets', title: 'Les jonchets', lot: 'jeux-trad4', engine: E('jonchets'), marks: false,
        desc: 'On laisse tomber une poignée de bâtons. À toi d’en retirer un sans faire bouger les autres : il ne doit y avoir aucun bâton posé dessus.',
        rulesHint: 'seul ou à plusieurs, 5 minutes, dès 5 ans.', namePh: 'Ex : Jonchets avec les petits',
        hist: ['On joue aux jonchets en France au moins depuis le XVIIe siècle, avec des bâtons sculptés en roi ou en cavalier. La règle est traditionnelle, sans auteur connu.', {fr: 'Mikado_(jeu)', en: 'Jonchets'}],
        players: {min: 1, max: 6, def: 2}, ai: true,
        // au premier essai, on joue contre l'ordinateur ; ensuite, comme on l'a laissé
        clean: c => { if (!c.vu) { c.vu = 1; if (c.players.length === 2 && c.players.every(x => !x.ai)) c.players[1].ai = 'moyen'; } return c; },
        people: () => 48, pick: heap,
        fields: [
            {k: 'n', label: 'Bâtons', type: 'range', min: 12, max: 48, step: 1, def: 26, group: 'forme', help: 'Sur un petit téléphone, mieux vaut rester à 26 bâtons.'},
            {k: 'paint', label: 'Les couleurs', type: 'piece', choices: [['gen', 'Une par génération'], ['branche', 'Une par branche de la famille'], ['noir', 'Noir et blanc'], ['raye', 'À rayures'], ['mes', 'Les miennes']], def: 'gen', group: 'couleurs', look: true, sw: heapSw},
            {k: 'board', label: 'La table', type: 'select', choices: FACE, def: 'blanc', group: 'couleurs', look: true},
            {k: 'boardc', label: 'La couleur de la table', type: 'color', def: '#f2c230', group: 'couleurs', look: true, when: c => c.board === 'mien'},
            {k: 'form', label: 'Le bout des bâtons', type: 'piece', choices: [['droits', 'Tout droit'], ['tetes', 'Échelle, cavalier et roi']], def: 'droits', group: 'forme', adv: true, look: true, help: 'Tout droit : le plus simple à suivre des yeux. Le roi est au bout des bâtons à 8 et à 13 points.', sw: tipSw},
            {k: 'fill', label: 'Le motif de la table', type: 'matter', choices: MOTIFS, def: 'uni', group: 'fond', adv: true, look: true},
            ...['#f2c230', '#e87818', '#db2777', '#198754', '#7c3aed', '#4b5563'].map((x, i) => ({k: `col${i + 1}`, label: ['Les bâtons à 1 point', 'Les bâtons à 2 points', 'Les bâtons à 3 points', 'Les bâtons à 5 points', 'Les bâtons à 8 points', 'Les bâtons à 13 points'][i], type: 'color', def: x, group: 'couleurs', adv: true, look: true, when: c => c.paint === 'mes'})),
            {k: 'txt', label: 'Écrit sur les bâtons', type: 'select', choices: [['rien', 'Rien : le nom se découvre en retirant le bâton'], ['points', 'Les points'], ['noms', 'Le nom de l’ancêtre'], ['deux', 'Le nom et les points']], def: 'rien', group: 'textes', adv: true, look: true, help: 'Ce qui serait caché par un autre bâton s’écrit dès que la place est libre.'},
            {k: 'above', label: 'Dire combien de bâtons sont posés dessus', type: 'check', def: false, group: 'textes', adv: true, look: true, help: 'Pour un lecteur d’écran ou un tout-petit : le nom de chaque bâton le dit, au passage de la souris aussi.'},
            {k: 'rule', label: 'Comment on retire un bâton', type: 'radio', choices: [['toucher', 'Au toucher', '✓ simple, à tout âge · ✗ il suffit de bien regarder'], ['tirer', 'En tirant doucement, sans trembler', '✓ il faut une main sûre · ✗ plus dur sur un petit écran']], def: 'toucher', group: 'regles', adv: true},
            {k: 'soft', label: 'Si la main tremble', type: 'select', choices: [['2', 'On pardonne beaucoup'], ['1', 'On pardonne un peu'], ['0', 'On ne pardonne rien']], def: '1', group: 'regles', adv: true, when: c => c.rule === 'tirer'},
            {k: 'suite', label: 'Après un bâton réussi', type: 'select', choices: [['0', 'On rejoue tant qu’on réussit'], ['3', 'On rejoue, trois bâtons de suite au plus'], ['1', 'C’est au suivant']], def: '0', group: 'regles', adv: true},
            {k: 'out', label: 'Le bâton retiré', type: 'radio', choices: [['glisse', 'Il glisse hors du tas'], ['disparait', 'Il disparaît sur place']], def: 'glisse', group: 'mouvement', adv: true, look: true},
        ],
        ready: [
            {k: 'petits', name: 'Avec les petits', hint: '14 bâtons à rayures, les points écrits dessus', cfg: {n: 14, paint: 'raye', form: 'droits', board: 'blanc', fill: 'uni', txt: 'points', rule: 'toucher'}},
            {k: 'ancien', name: 'Comme autrefois', hint: 'une échelle, un cavalier ou un roi au bout ; on tire sans trembler', cfg: {n: 24, form: 'tetes', paint: 'noir', board: 'bleu', fill: 'uni', txt: 'rien', rule: 'tirer', soft: '1'}},
            {k: 'branches', name: 'Les quatre branches', hint: '40 bâtons, une couleur par grand-parent', cfg: {n: 40, paint: 'branche', board: 'blanc', fill: 'uni', form: 'droits', txt: 'rien', rule: 'toucher'}},
        ],
        rules: c => `${li(['On laisse tomber {n} bâtons en vrac sur la table.', {n: c.n || 26}], 'À son tour, on retire un bâton qui n’a rien sur lui. S’il y en a un autre posé dessus, les bâtons bougent : c’est une faute.', c.rule === 'tirer' ? 'Ici, on pose le doigt sur le bâton et on le tire dans sa longueur, d’un geste lent et droit. Une barre montre si la main tremble : quand le repère arrive dans le rouge, c’est une faute.' : 'Ici, il suffit de toucher le bâton.', c.suite === '1' ? 'Après un bâton réussi, c’est au joueur suivant.' : c.suite === '3' ? 'Qui réussit rejoue, trois bâtons de suite au plus. Une faute, et c’est au suivant.' : 'Qui réussit rejoue. Une faute, et c’est au suivant.')}
            ${h4('Les points')}${li('Chaque bâton porte un ancêtre. Plus il est loin dans l’arbre, plus il a de traits et de points : 1, 2, 3, 5, 8 ou 13.', 'Son nom se lit quand on le retire.')}
            ${h4('Qui gagne ?')}${li('Quand la table est vide, celui qui a le plus de points.', 'Tout seul : trois fautes et c’est fini. Le but est de vider la table.', 'Après douze fautes à la suite, la partie s’arrête et on compte les points.')}`,
        panel: (s, c) => `${hidden}${c.rule === 'tirer' && !s.over ? `<p class="muted jf-small">${esc(T('Pose le doigt sur un bâton et tire-le dans sa longueur, lentement. Quand ta main tremble, le repère avance vers le rouge.'))}</p>` : ''}`,
        onPanel: (root, x) => { const o = once(root, x, sticks); if (o) o.board.style.touchAction = x.c.rule === 'tirer' && !x.off ? 'none' : ''; },
    });

    /* ═════════ 🎳 Le quillier ═════════ */
    /** neuf ancêtres variés (les quatre branches), le plus ancien sur la quille du milieu */
    const skittles = (l, c, rand) => {
        const n = Number(c.set) || 9, K = ({9: 4, 8: 1, 6: 1})[n] ?? 4, a = marked(l), old = a.filter(x => x.by).sort((x, y) => x.by - y.by)[0], rest = mix(a.filter(x => x !== old), rand), by = {}, out = [];
        rest.forEach(x => (by[x.side] = by[x.side] || []).push(x)); const g = Object.values(by); while (out.length < n - 1 && g.some(x => x.length)) for (const x of g) if (x.length && out.length < n - 1) out.push(x.shift()); if (old) out.splice(Math.min(K, out.length), 0, old); return out;
    };
    const fxText = n => (n ? (n < 0 ? T('{n} % vers la gauche', {n: -n}) : T('{n} % vers la droite', {n})) : T('tout droit'));
    /** une vignette : trois quilles vues de haut, aux couleurs du choix */
    const pinSw = (D, g, v) => [[25, 42], [56, 30], [87, 42]].forEach(([x, y], i) => D.pawn(g, x, y, 16, {color: v === 'blanc' ? '#ffffff' : D.PLAYERS[(v === 'peintes' ? [5, 4, 6] : [0, 1, 2])[i]], person: i}));
    Z.register({
        key: 'quillier', icon: '🎳', label: '🎳 Le quillier', short: 'Quillier', title: 'Le quillier', lot: 'jeux-trad4', engine: E('quillier'),
        desc: 'Vise, règle la force, lance. Les quilles tombent et s’entraînent entre elles, comme dans la cour de l’auberge.',
        rulesHint: 'seul, à deux ou en équipe, 5 minutes, dès 4 ans.', namePh: 'Ex : Les quilles de l’auberge',
        hist: ['Le jeu de quilles se jouait dans les villages, partout en France. Les quilles de huit, en Aveyron, ont des règles écrites depuis 1912.', {fr: 'Quilles de huit', en: 'Skittles (sport)'}],
        players: {min: 1, max: 8, def: 1}, ai: true,
        people: c => Number(c.set) || 9, pick: skittles,
        check: c => (Number(c.teams) && c.players.length % 2 ? ['Pour jouer en deux équipes, il faut un nombre pair de joueurs : 2, 4, 6 ou 8.'] : null),
        fields: [
            {k: 'set', label: 'Les quilles', type: 'radio', choices: [['9', 'Neuf, en carré', 'le jeu le plus répandu'], ['8', 'Huit, à l’aveyronnaise', 'trois rangées, un trou au milieu'], ['6', 'Six, en triangle', 'pour les petits']], def: '9', group: 'forme'},
            {k: 'paint', label: 'La couleur des quilles', type: 'piece', choices: [['branche', 'Une par branche de la famille'], ['blanc', 'Blanches'], ['peintes', 'Chacune la sienne']], def: 'branche', group: 'couleurs', look: true, sw: pinSw},
            {k: 'faces', label: 'Tes ancêtres sur les quilles', type: 'check', def: true, group: 'textes', look: true, help: 'La photo de l’ancêtre, ou ses initiales. Décoché : un numéro.'},
            {k: 'board', label: 'La piste', type: 'select', choices: FACE, def: 'blanc', group: 'couleurs', look: true},
            {k: 'boardc', label: 'La couleur de la piste', type: 'color', def: '#f2c230', group: 'couleurs', look: true, when: c => c.board === 'mien'},
            {k: 'shape', label: 'Les quilles sont', type: 'radio', choices: [['haute', 'Hautes', '✓ elles tombent facilement · ✗ elles laissent plus de place entre elles'], ['trapue', 'Trapues', '✓ elles se touchent presque · ✗ plus dures à renverser']], def: 'haute', group: 'forme', adv: true},
            {k: 'ball', label: 'La taille de la boule', type: 'range', min: 1, max: 6, step: 1, def: 4, group: 'forme', adv: true, help: '1 : toute petite, il faut viser très juste. 6 : énorme, pour les petits.'},
            {k: 'names', label: 'Le prénom sous chaque quille du plan', type: 'check', def: true, group: 'textes', adv: true, look: true, help: 'Le plan est à droite de la piste : on y voit les quilles tombées.'},
            {k: 'around', label: 'Le motif autour de la piste', type: 'matter', choices: MOTIFS, def: 'uni', group: 'fond', adv: true, look: true},
            {k: 'mode', label: 'La règle', type: 'radio', choices: [['plus', 'Le plus de quilles possible'], ['exact', 'Un total exact', 'dépasser annule le tour'], ['roi', 'Laisser le roi debout', 's’il tombe, le tour ne rapporte rien ; toutes les autres par terre, les points doublent']], def: 'plus', group: 'regles', adv: true},
            {k: 'throws', label: 'Lancers par tour', type: 'radio', choices: [['2', 'Deux'], ['3', 'Trois']], def: '2', group: 'regles', adv: true},
            {k: 'rounds', label: 'Tours par joueur', type: 'select', choices: [['1', 'Un'], ['3', 'Trois'], ['5', 'Cinq'], ['10', 'Dix']], def: '5', group: 'regles', adv: true, when: c => c.mode !== 'exact'},
            {k: 'target', label: 'Le total à atteindre', type: 'range', min: 15, max: 100, step: 1, def: 31, group: 'regles', adv: true, when: c => c.mode === 'exact'},
            {k: 'teams', label: 'Les équipes', type: 'radio', choices: [['0', 'Chacun pour soi'], ['2', 'Deux équipes de cousins', 'les joueurs 1, 3, 5, 7 contre les joueurs 2, 4, 6, 8']], def: '0', group: 'regles', adv: true},
            {k: 'tn0', label: 'Le nom de l’équipe des joueurs 1, 3, 5, 7', type: 'text', max: 24, def: 'Les MAZAUD', group: 'regles', adv: true, look: true, when: c => c.teams === '2'},
            {k: 'tn1', label: 'Le nom de l’équipe des joueurs 2, 4, 6, 8', type: 'text', max: 24, def: 'Les LACOMBE', group: 'regles', adv: true, look: true, when: c => c.teams === '2'},
            {k: 'fall', label: 'La chute des quilles', type: 'select', choices: [['normal', 'À sa vraie vitesse'], ['ralenti', 'Au ralenti'], ['direct', 'Le résultat tout de suite']], def: 'normal', group: 'mouvement', adv: true, look: true},
        ],
        ready: [
            {k: 'petits', name: 'Avec les petits', hint: 'six quilles, la plus grosse boule, au ralenti', cfg: {set: '6', ball: 6, shape: 'haute', mode: 'plus', throws: '3', rounds: '3', fall: 'ralenti', board: 'bleu', around: 'uni', paint: 'branche'}},
            {k: 'aveyron', name: 'À l’aveyronnaise', hint: 'huit quilles blanches, trois lancers', cfg: {set: '8', shape: 'haute', ball: 4, throws: '3', rounds: '5', mode: 'plus', board: 'blanc', around: 'uni', paint: 'blanc'}},
            {k: 'fete', name: 'La fête du village', hint: 'une piste noire, des quilles de toutes les couleurs', cfg: {set: '9', board: 'noir', around: 'points', paint: 'peintes', teams: '0', throws: '2', rounds: '5', mode: 'plus'}},
            {k: 'juste', name: '31 tout juste', hint: 'le premier qui tombe pile gagne', cfg: {mode: 'exact', target: 31, throws: '2'}},
        ],
        rules: c => `${li(c.throws === '3' ? 'À son tour, on lance trois fois la boule vers les quilles.' : 'À son tour, on lance deux fois la boule vers les quilles.', 'Une quille qui tombe peut en renverser d’autres.', 'Quand tout est par terre et qu’il reste un lancer, on relève les quilles.', 'L’effet fait tourner la boule : elle part droit, puis elle s’écarte. Moins elle va vite, plus elle tourne.')}
            ${h4('Les points')}${c.mode === 'exact' ? li('Chaque quille tombée vaut un point.', ['Il faut arriver à {t} tout juste.', {t: c.target || 31}], 'Si l’on dépasse, le tour ne compte pas : on revient au total d’avant.') : c.mode === 'roi' ? li('Chaque quille tombée vaut un point.', 'Le roi est la quille noire, avec un cercle de plus. S’il tombe, le tour s’arrête et ne rapporte rien.', 'Si toutes les autres sont par terre et que le roi tient debout, les points du tour doublent.') : li('Chaque quille tombée vaut un point.')}
            ${h4('Qui gagne ?')}${li(c.mode === 'exact' ? 'Le premier qui tombe juste. Après vingt tours sans y arriver, celui qui est le plus près.' : c.rounds === '1' ? 'Celui qui a le plus de points après un tour chacun.' : ['Celui qui a le plus de points après {n} tours chacun.', {n: c.rounds || 5}], c.teams === '2' ? 'Dans une équipe, les points s’ajoutent.' : '')}
            ${h4('Bon à savoir')}${li('La boule ne part jamais tout à fait comme on veut : le terrain a des bosses. Plus on lance fort, plus elle dévie.', 'La chute est calculée simplement, sans la justesse d’un simulateur.')}`,
        panel: (s, c) => (s.over ? '' : `<div class="jt-aim jt4-fx"><label>${esc(T('Effet (la boule tourne)'))}<input type="range" name="jt4fx" data-jt4-fx min="-100" max="100" step="5" value="${Number(c.fx) || 0}" aria-valuetext="${esc(fxText(Number(c.fx) || 0))}"></label><span class="jf-small" data-jt4-fxt>${esc(fxText(Number(c.fx) || 0))}</span></div>`),
        onPanel: (root, x) => { const i = root.querySelector('[data-jt4-fx]'); if (!i) return; i.disabled = x.off; i.addEventListener('input', () => { x.c.fx = Number(i.value); const t = fxText(x.c.fx); i.setAttribute('aria-valuetext', t); root.querySelector('[data-jt4-fxt]').textContent = t; repaint(root.closest('.jt-wrap')); }, {signal: x.signal}); },
    });

    /* ═════════ 🐸 Le jeu du tonneau ═════════ */
    /** arrêter un trait au moment où le doigt se pose (et non quand il se lève), à la souris, au doigt ou au clavier ; key : le jeu dont le trait bouge */
    function press(key) {
        return o => {
            const {wrap} = o, sig = {signal: o.x.signal}, G = () => E(key)(), mine = e => e.target.closest?.('[data-jt-id="go"],[data-jt-id="zone"]'), hold = () => { const g = G(); if (g.on && !busy(o)) g.hold = g.seen; }, free = () => setTimeout(() => { G().hold = 0; }, 80);
            wrap.addEventListener('pointerdown', e => { if (e.button > 0 || !mine(e)) return; hold(); }, {capture: true, ...sig}); window.addEventListener('pointerup', free, sig); window.addEventListener('pointercancel', free, sig);
            wrap.addEventListener('keydown', e => { if ((e.key !== 'Enter' && e.key !== ' ') || !mine(e)) return; if (e.repeat) e.preventDefault(); else hold(); }, {capture: true, ...sig}); wrap.addEventListener('keyup', free, sig);
        };
    }
    const varied = (l, c, rand) => { const a = marked(l), told = a.filter(x => x.job || x.btown), rest = a.filter(x => !(x.job || x.btown)); return [...mix(told, rand), ...mix(rest, rand)]; };
    Z.register({
        key: 'tonneau', icon: '🐸', label: '🐸 Le jeu du tonneau', short: 'Tonneau', title: 'Le jeu du tonneau', lot: 'jeux-trad4', engine: E('tonneau'),
        desc: 'Huit palets à lancer dans les trous d’un meuble. La gueule de la grenouille est la plus petite et vaut le plus. Arrête le premier trait, puis le second : le palet part.',
        rulesHint: 'seul ou à plusieurs, 3 minutes, dès 6 ans.', namePh: 'Ex : Le tonneau de l’auberge',
        hist: ['Ce jeu, aussi appelé la grenouille, se trouvait dans les auberges de presque toutes les régions de France. La règle est traditionnelle, sans date sûre.', {fr: 'Jeu de la grenouille', en: 'Toad in the hole (game)'}],
        players: {min: 1, max: 6, def: 1}, ai: true, 
        without: ['sign'], people: c => 1 + (String(c.holes) === '13' ? 13 : 9) + (c.mill ? 1 : 0) + (c.bridge ? 2 : 0), pick: varied, live: () => !!E('tonneau')()?.on,
        fields: [
            {k: 'board', label: 'Le meuble', type: 'select', choices: [['blanc', 'Comme la page'], ['bleu', 'Bleu pâle'], ['noir', 'Noir'], ['mien', 'À ma couleur']], def: 'blanc', group: 'couleurs', look: true},
            {k: 'boardc', label: 'La couleur du meuble', type: 'color', def: '#f2c230', group: 'couleurs', look: true, when: c => c.board === 'mien'},
            {k: 'mid', label: 'Au milieu', type: 'radio', choices: [['grenouille', 'Une grenouille'], ['portrait', 'Le portrait d’un ancêtre, au-dessus de la gueule']], def: 'grenouille', group: 'forme', look: true},
            {k: 'vit', label: 'La vitesse des traits', type: 'select', choices: [['1', 'Très lente'], ['2', 'Tranquille'], ['3', 'Vive'], ['4', 'Rapide']], def: '2', group: 'mouvement', look: true, help: 'La plus lente aide les petits.', when: c => c.how !== 'doigt'},
            {k: 'dbl', label: 'Points comptés double au dernier palet', type: 'check', def: true, group: 'regles'},
            {k: 'holes', label: 'Les trous', type: 'radio', choices: [['9', 'Neuf, et la gueule'], ['13', 'Treize, et la gueule', 'des trous plus petits et plus serrés']], def: '9', group: 'forme', adv: true},
            {k: 'mill', label: 'Un moulinet en plus', type: 'check', def: false, group: 'forme', adv: true, help: 'En haut du meuble : le palet passe entre les pales, ou il est renvoyé.'},
            {k: 'bridge', label: 'Deux ponts en plus', type: 'check', def: false, group: 'forme', adv: true, help: 'En bas, à gauche et à droite : le palet doit entrer sous l’arche.'},
            {k: 'frog', label: 'La couleur de la grenouille', type: 'color', def: '#198754', group: 'couleurs', adv: true, look: true, when: c => c.mid !== 'portrait'},
            {k: 'disc', label: 'Les palets', type: 'select', choices: [['joueur', 'À la couleur du joueur'], ['noir', 'Noirs'], ['blanc', 'Blancs'], ['mien', 'À ma couleur']], def: 'joueur', group: 'couleurs', adv: true, look: true},
            {k: 'discc', label: 'La couleur des palets', type: 'color', def: '', group: 'couleurs', adv: true, look: true, when: c => c.disc === 'mien'},
            {k: 'txt', label: 'Écrit sur les trous', type: 'select', choices: [['points', 'Les points'], ['noms', 'Le prénom de l’ancêtre'], ['deux', 'Le prénom et les points']], def: 'points', group: 'textes', adv: true, look: true},
            {k: 'around', label: 'Le motif autour du meuble', type: 'select', choices: [['uni', 'Aucun'], ['points', 'Points'], ['hachures', 'Hachures'], ['lignes', 'Rayures'], ['quadrille', 'Quadrillage']], def: 'uni', group: 'fond', adv: true, look: true},
            {k: 'preset', label: 'Les points des trous', type: 'radio', choices: [['auberge', 'Comme à l’auberge', 'de 20 à 1000'], ['petits', 'Pour les petits', 'de 1 à 10, faciles à compter'], ['main', 'À ma main']], def: 'auberge', group: 'donnees', adv: true},
            {k: 'mypts', label: 'Mes points, dans l’ordre', type: 'text', max: 120, def: '1000, 300, 300, 150, 150, 80, 80, 40, 40, 60', group: 'donnees', adv: true, when: c => c.preset === 'main', help: 'D’abord la gueule, puis les trous de haut en bas et de gauche à droite, puis le moulinet et les ponts. Une virgule entre chaque nombre.'},
            {k: 'n', label: 'Palets par joueur', type: 'range', min: 3, max: 12, step: 1, def: 8, group: 'regles', adv: true},
            {k: 'how', label: 'Comment on vise', type: 'radio', choices: [['trait', 'Deux traits à arrêter', '✓ un seul bouton suffit · ✗ il faut le bon moment'], ['doigt', 'En glissant jusqu’au trou', '✓ on choisit son trou tranquillement · ✗ la main tremble un peu']], def: 'trait', group: 'regles', adv: true},
            {k: 'arc', label: 'Le lancer', type: 'radio', choices: [['cloche', 'En cloche', 'le palet reste où il tombe'], ['direct', 'Tendu', 'il glisse encore un peu et tombe dans le premier trou : vise plus bas']], def: 'cloche', group: 'mouvement', adv: true},
        ],
        ready: [
            {k: 'petits', name: 'Avec les petits', hint: 'traits très lents, des points de 1 à 10', cfg: {vit: '1', preset: 'petits', holes: '9', mill: false, bridge: false, board: 'bleu', how: 'trait', n: 8}},
            {k: 'grand', name: 'Le grand meuble', hint: 'treize trous, un moulinet et deux ponts', cfg: {holes: '13', mill: true, bridge: true, board: 'blanc', preset: 'auberge', vit: '2', n: 8}},
            {k: 'fete', name: 'La fête du village', hint: 'le portrait d’un ancêtre, les prénoms sur les trous', cfg: {mid: 'portrait', board: 'blanc', around: 'points', txt: 'deux', holes: '9', preset: 'auberge'}},
        ],
        rules: c => `${li(['Chacun lance ses {n} palets à la suite, puis c’est au joueur suivant.', {n: c.n || 8}], c.how === 'doigt' ? 'Glisse le doigt ou la souris jusqu’au trou que tu vises, puis lâche. La main tremble : le palet tombe à côté du point visé, un peu ou beaucoup.' : 'Touche « Viser » : un trait debout va et vient. Arrête-le, puis arrête le trait couché. Le palet part là où ils se croisent.', c.how === 'doigt' ? '' : 'Quand les animations sont coupées, ou quand on joue sur les téléphones, on vise avec deux curseurs.', c.arc === 'direct' ? 'Lancé tendu, le palet glisse encore un peu vers le haut et tombe dans le premier trou qu’il rencontre.' : 'Lancé en cloche, le palet reste là où il tombe.')}
            ${h4('Les points')}${li('Chaque trou rapporte les points écrits dessous. La gueule est la plus petite et vaut le plus.', c.mill ? 'Le moulinet : le palet doit passer entre les pales. Elles tournent à chaque lancer.' : '', c.bridge ? 'Les ponts : le palet doit entrer sous l’arche.' : '', c.dbl ? 'Le dernier palet de chacun compte double.' : '', 'Chaque trou porte un ancêtre : le bout de sa vie s’écrit quand le palet y tombe.')}
            ${h4('Qui gagne ?')}${li('Quand tous les palets sont lancés, celui qui a le plus de points.', 'Tout seul : bats ton record.')}`,
        panel: () => hidden, onPanel: (root, x) => { once(root, x, press('tonneau')); },
    });

    /* ═════════ 🎯 La cible des ancêtres ═════════ */
    const J = () => window.LCNDA_JEUX_FAMILLE, A = () => window.LCNDA_APP || {}, base = c => (c.data === 'branche' ? Number(c.branch) || 2 : 1), rings = c => clamp(Number(c.gens) || 4, 2, 5);
    /** les numéros d'arbre qui ont une case sur la cible (et celui du centre) */
    const wanted = c => { const l = [base(c)]; for (let g = 1; g <= rings(c); g++) for (let i = 0; i < 2 ** g; i++) l.push(base(c) * 2 ** g + i); return l; };
    /** tous les ancêtres directs connus, leur numéro d'arbre dans side (le cadre ne garde pas sosa) */
    const direct = l => l.filter(x => x.sosa > 0 && x.sosa < 256).sort((a, b) => a.sosa - b.sosa).map(x => ({...x, side: String(x.sosa)}));
    const town = v => String(v || '').replace(/\s*\(.*\)\s*$/, '').split(',')[0].trim();
    /** la région (sinon le département, sinon le pays) de ces communes, d'après les lieux de la base ; sans réponse : on colorie par commune */
    async function regions(names) {
        const out = new Map(), left = new Set(names); try {
            for (let at = 0, page = 0; left.size && page < 6; page++) { const r = await A().api('list', {type: 'places', limit: 150, offset: at}), l = Array.isArray(r?.rows) ? r.rows : []; for (const x of l) { const n = town(x.name), v = String(x.state || x.county || x.country || '').trim(); if (v && left.delete(n)) out.set(n, v); } at += l.length; if (!l.length || !r.hasMore) break; }
        } catch (_) { /* les lieux ne répondent pas */ } return out;
    }
    /** qui est à quel numéro de l'arbre : la règle de l'app (le sang, puis l'adoption, jamais un beau-parent), avec les ancêtres présents plusieurs fois */
    async function tree(data) {
        let map = A().sosaMap?.() || {}, multi = {}; const root = Number(Object.keys(map).find(k => Number(map[k]) === 1)) || Number(data.persons.find(x => x.start)?.id) || 0;
        if (root) try { const r = await A().api('sosa_map', {root_id: root}); if (r?.map && r.root_id) { map = r.map; multi = r.multi || {}; } } catch (_) { /* on garde les numéros connus */ }
        const at = {}; for (const [id, n] of Object.entries(map)) for (const k of [n, ...(multi[id] || [])]) if (Number(k) > 0 && Number(k) < 256) at[Number(k)] = Number(id); return at;
    }
    /** une vignette : une petite cible, [centre x, y, bord, angle du début, de la fin], coloriée par fill(anneau, case) */
    const mini = (D, g, [x, y, R, a0, a1], fill) => {
        const C = D.C, n = a1 - a0 > 6 ? 8 : 4, r = [R * .26, R * .62, R], part = (r0, r1, a, b) => { g.beginPath(); g.arc(x, y, r0, a, b); g.arc(x, y, r1, b, a, true); g.closePath(); }; g.save(); g.lineWidth = 2; g.strokeStyle = C.line; if (!C.flat) { g.save(); g.translate(3, 3); part(0, R, a0, a1); g.fillStyle = g.strokeStyle = C.shade; g.fill(); g.stroke(); g.restore(); }
        for (let k = 0; k < 2; k++) for (let i = 0, m = k ? n : n / 2; i < m; i++) { part(r[k], r[k + 1], a0 + (a1 - a0) * i / m, a0 + (a1 - a0) * (i + 1) / m); g.fillStyle = fill(k, i); g.fill(); g.stroke(); } g.beginPath(); g.arc(x, y, r[0], 0, 7); g.fillStyle = C.blue; g.fill(); g.stroke(); g.restore();
    };
    const paintSw = (D, g, v) => { const C = D.C, P = D.PLAYERS; mini(D, g, [54, 35, 31, -Math.PI, Math.PI], (k, i) => (v === 'noir' ? ((k + i) % 2 ? '#ffffff' : '#080808') : v === 'quarts' ? ((k + i) % 2 ? C.paper : P[k ? i >> 1 : i]) : v === 'metiers' ? P[[0, 3, 1, 2, 5, 0, 3, 4, 1, 2, 6, 0][k * 4 + i]] : v === 'regions' ? P[[2, 2, 1, 3, 2, 2, 2, 1, 1, 3, 3, 3][k * 4 + i]] : (k + i) % 2 ? C.paper : k ? C.blue : C.pale)); };
    const shapeSw = (D, g, v) => mini(D, g, {rond: [54, 35, 31, -Math.PI, Math.PI], demi: [54, 53, 44, -Math.PI, 0], eventail: [54, 55, 47, -Math.PI * 5 / 6, -Math.PI / 6]}[v], (k, i) => ((k + i) % 2 ? D.C.paper : D.C.pale));
    Z.register({
        key: 'cible', icon: '🎯', label: '🎯 La cible des ancêtres', short: 'Cible', title: 'La cible des ancêtres', lot: 'jeux-trad4', engine: E('cible'),
        desc: 'Ton arbre en rond devient une cible. Tu es au centre ; plus l’anneau est loin, plus les parts sont fines et plus elles rapportent.',
        rulesHint: 'seul ou à plusieurs, 5 minutes, dès 6 ans.', namePh: 'Ex : La cible de la famille',
        hist: ['Le tir à la cible a plusieurs siècles. Cette cible-là, faite de ton arbre, est à nous.', {fr: 'Fléchettes', en: 'Darts'}],
        players: {min: 1, max: 6, def: 1}, ai: true,
        people: () => 255, pick: direct, live: () => !!E('cible')()?.on,
        /** au départ : les ancêtres de la cible, les cases des proches vivants ou privés (hid : sans nom), un même ancêtre à deux places (same), les régions */
        async prepare(c, people) {
            const out = {hid: [], same: {}}, need = wanted(c); let data = null; try { data = await J()?.loadData?.(); } catch (_) { /* on garde les ancêtres déjà pris */ }
            if (Array.isArray(data?.persons)) {
                const at = await tree(data), pool = new Map(window.LCNDA_JEUX_LOGIQUE.pool(data, {scope: 'all'}).map(x => [x.id, x])), have = new Map(), list = [];
                for (const n of need) {
                    const id = at[n], x = pool.get(id); if (!id) continue; if (have.has(id)) { out.same[n] = have.get(id); continue; } if (!x) { if (n > 1) out.hid.push(n); continue; } if (!x.first && !x.last) continue;
                    have.set(id, n); list.push({id, first: x.first || x.last, last: x.last || '', name: x.name, g: x.g, by: x.by || 0, dy: x.dy || 0, job: x.job || '', btown: x.btown || '', gen: Math.floor(Math.log2(n)) + 1, side: String(n), photo: ''});
                }
                people.splice(0, people.length, ...list);
            }
            const by = new Map(people.map(x => [Number(x.side), x])), free = need.slice(1).filter(n => !out.hid.includes(n));
            if (c.data === 'sansdate' && people.length && free.every(n => (by.get(n) || by.get(out.same[n]))?.by)) return {error: ['Tous les ancêtres de ces générations ont déjà leur date de naissance. Montre plus de générations, ou choisis « Ton arbre ».']};
            const r = await regions(people.map(x => x.btown).filter(Boolean)); people.forEach(x => { x.region = r.get(x.btown) || ''; }); return out;
        },
        fields: [
            {k: 'gens', label: 'Générations autour', type: 'range', min: 2, max: 5, step: 1, def: 4, group: 'forme', help: '✓ plus il y en a, plus on retient ses ancêtres · ✗ à cinq, les parts deviennent très fines'},
            {k: 'shake', label: 'La main tremble', type: 'range', min: 1, max: 5, step: 1, def: 2, group: 'regles', help: '1 : à peine. 5 : beaucoup, pour les grands.'},
            {k: 'paint', label: 'Les couleurs', type: 'piece', choices: [['bleu', 'Blanc et bleu'], ['noir', 'Noir et blanc'], ['quarts', 'Une par quart de l’arbre'], ['metiers', 'Une par métier'], ['regions', 'Une par région de naissance']], def: 'bleu', group: 'couleurs', look: true, sw: paintSw},
            {k: 'mode', label: 'La règle', type: 'radio', choices: [['plus', 'Le plus de points'], ['vise', 'Atteindre l’ancêtre demandé', 'sa case compte cinq fois']], def: 'plus', group: 'regles'},
            {k: 'shape', label: 'La forme de la cible', type: 'piece', choices: [['rond', 'Un rond entier'], ['demi', 'Un demi-rond'], ['eventail', 'Un éventail']], def: 'rond', group: 'forme', adv: true, sw: shapeSw},
            {k: 'txt', label: 'Écrit dans les cases', type: 'select', choices: [['deux', 'Le prénom et l’année'], ['prenom', 'Le prénom'], ['annee', 'L’année de naissance'], ['numero', 'Le numéro dans l’arbre']], def: 'deux', group: 'textes', adv: true, look: true},
            {k: 'around', label: 'Le motif autour de la cible', type: 'matter', choices: MOTIFS, def: 'uni', group: 'fond', adv: true, look: true},
            {k: 'data', label: 'Qui est sur la cible', type: 'radio', choices: [['arbre', 'Ton arbre'], ['branche', 'Une seule branche', 'l’ancêtre choisi passe au centre'], ['sansdate', 'Les ancêtres sans date', 'eux seuls rapportent, avec les cases vides']], def: 'arbre', group: 'donnees', adv: true},
            {k: 'branch', label: 'La branche', type: 'select', choices: [['2', 'Celle de ton père'], ['3', 'Celle de ta mère'], ['4', 'Celle du père de ton père'], ['5', 'Celle de la mère de ton père'], ['6', 'Celle du père de ta mère'], ['7', 'Celle de la mère de ta mère']], def: '2', group: 'donnees', adv: true, when: c => c.data === 'branche'},
            {k: 'rounds', label: 'Tours de trois fléchettes', type: 'select', choices: [['1', 'Un'], ['3', 'Trois'], ['5', 'Cinq'], ['10', 'Dix']], def: '3', group: 'regles', adv: true},
            {k: 'mv', label: 'Le viseur', type: 'radio', choices: [['lent', 'Il bouge lentement', 'un seul bouton : lance au bon moment'], ['vite', 'Il bouge vite', 'pour les habitués'], ['fixe', 'Il reste où tu le mets', 'glisse jusqu’à la case ; la main tremble au départ']], def: 'lent', group: 'mouvement', adv: true},
        ],
        ready: [
            {k: 'petits', name: 'Avec les petits', hint: 'deux générations, de grandes cases, la main ne tremble presque pas', cfg: {gens: 2, shake: 1, mode: 'plus', shape: 'rond', mv: 'lent', data: 'arbre'}},
            {k: 'trouve', name: 'Trouve l’ancêtre', hint: 'un nom est demandé à chaque fléchette', cfg: {mode: 'vise', gens: 4, shape: 'rond', txt: 'prenom', data: 'arbre'}},
            {k: 'chercher', name: 'Ce qui reste à chercher', hint: 'seuls les ancêtres sans date et les cases vides rapportent', cfg: {data: 'sansdate', gens: 5, paint: 'bleu', mode: 'plus', shape: 'rond', around: 'uni'}},
            {k: 'metiers', name: 'L’éventail des métiers', hint: 'une couleur par métier, avec sa légende', cfg: {shape: 'eventail', paint: 'metiers', gens: 4, around: 'uni', txt: 'prenom', data: 'arbre'}},
        ],
        rules: c => `${li('Chacun lance trois fléchettes, puis c’est au joueur suivant.', c.mv === 'fixe' ? 'Glisse le doigt ou la souris jusqu’à la case que tu vises, puis lâche. Plus la main tremble, plus la fléchette s’écarte.' : 'Touche « Bouger le viseur » : il se promène sur la cible. Touche encore, et la fléchette part là où il est.', c.mv === 'fixe' ? '' : 'Quand les animations sont coupées, ou quand on joue sur les téléphones, on vise avec deux curseurs.', c.rounds === '1' ? 'La partie dure un tour.' : ['La partie dure {n} tours.', {n: c.rounds || 3}])}
            ${h4('Les points')}${li('Le centre vaut 10 points, puis chaque anneau double : 20, 40, 80, 160, 320.', 'Une case vide compte double : cet ancêtre reste à chercher.', 'Une croix rouge montre une fléchette passée à côté : aucun point.', c.mode === 'vise' ? 'Un ancêtre est demandé avant chaque fléchette. Sa case compte cinq fois.' : '', c.data === 'sansdate' ? 'Ici, un ancêtre qui a déjà sa date de naissance ne rapporte rien.' : '', 'Une case marquée « … » cache un proche vivant ou une fiche privée : son nom ne s’affiche jamais.')}
            ${h4('Qui gagne ?')}${li('Après le dernier tour, celui qui a le plus de points.', 'Tout seul : bats ton record.')}`,
        panel: s => `${hidden}${s.bare ? `<div class="muted jf-small">${p('Aucun ancêtre trouvé pour la personne de départ.')}${p('Les cases portent leur numéro dans l’arbre.')}</div>` : ''}`, onPanel: (root, x) => { once(root, x, press('cible')); },
    });

})();
