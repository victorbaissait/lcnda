/* LCNDA — 🎲 Jeux traditionnels, 8e lot : l'adresse vue de haut. Ici, la fiche de chaque jeu (textes, réglages, règle) et ce qui touche l'écran (poser le
 * doigt n'importe où pour tirer en arrière, toucher l'endroit visé, l'effet donné à la bille) ; la physique, les règles, l'ordinateur et les dessins
 * sont dans app-jeu-trad8-moteur.js, chargé à la première partie. Le cadre commun : app-jeu-trad.js.
 *  - 🟤 Boules, palets et billes (boules) : un seul moteur, trois jeux d'extérieur ;
 *  - 🎱 Le billard à trois billes (billard) : seul, à deux ou contre l'ordinateur, au café d'un village de l'arbre.
 */
(() => {
    'use strict';
    const Z = window.LCNDA_JEUX_TRAD; if (!Z) return;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const li = (...l) => `<ul>${l.filter(Boolean).map(x => `<li>${esc(T(...[].concat(x)))}</li>`).join('')}</ul>`, h4 = t => `<h4>${esc(T(t))}</h4>`, note = (...x) => `<p class="muted jf-small">${esc(T(...x))}</p>`;
    const E = k => () => window.LCNDA_JEUX_TRAD8?.[k], clamp = (v, a, b) => Math.max(a, Math.min(b, v));

    /* ═════ L'écran : viser du doigt ═════ */
    const seen = new WeakMap(), host = o => o.wrap.parentElement?.jtGame, busy = o => !!o.x.off || !!host(o)?.busy;
    /**
     * Une fois par plateau. Le doigt se pose où il veut : la visée part de là (moteur.from), la boule n'est jamais cachée sous le doigt.
     * Un simple toucher, sans tirer, vise l'endroit touché : les curseurs se règlent, il reste à appuyer sur « Lancer ».
     */
    function viser(root, x, key) {
        const wrap = root.closest('.jt-wrap'), board = wrap?.querySelector('[data-jt-board]'), G = E(key)(); if (!board || !G) return; let o = seen.get(board);
        if (!o) {
            o = {wrap, board, x}; seen.set(board, o); const sig = {signal: x.signal}; let d = null;
            const spot = e => { const r = board.getBoundingClientRect(), [W, H] = E(key)().size(o.x.c); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
            board.addEventListener('pointerdown', e => { if (busy(o) || e.button > 0) return; d = {p: spot(e), far: 0}; E(key)().from = d.p; }, {capture: true, ...sig});
            board.addEventListener('pointermove', e => { if (!d) return; const q = spot(e); d.far = Math.max(d.far, Math.hypot(q[0] - d.p[0], q[1] - d.p[1])); }, {capture: true, ...sig});
            const end = e => { const z = d; d = null; if (!z) return; const M = E(key)(); M.from = null; if (e.type === 'pointercancel' || z.far >= 6 || busy(o) || !M.aim(o.x.s, o.x.c)) return; M.to = M.la(o.x.s, o.x.c, ...z.p); o.x.refresh(); };
            window.addEventListener('pointerup', end, {capture: true, ...sig}); board.addEventListener('pointercancel', end, sig);
        }
        o.x = x; const to = G.to; if (!to || to.n !== x.s.n || to.ok || x.off) return; to.ok = 1; // l'endroit touché : donné aux deux curseurs
        const f = wrap.querySelector('[data-jt-fo]'); host(o)?.setAim({a: to.a, f: to.f ?? Number(f?.value ?? 50)});
    }

    /* ═════════ 🟤 Boules, palets et billes ═════════ */
    /** deux branches de la famille : le nom du père et celui de la mère de la personne de départ, trouvés en remontant ; sinon les deux noms les plus fréquents de l'arbre */
    const branches = l => {
        const up = p => String(p?.last || '').trim().toLocaleUpperCase('fr-FR'), by = new Map(l.filter(p => Number(p.sosa) > 1).map(p => [Number(p.sosa), p])), line = (n, not) => { for (let k = n; k < 5000; k *= 2) { const p = by.get(k); if (up(p) && up(p) !== not) return p; } return null; };
        const a = line(2), b = a && (line(3, up(a)) || line(5, up(a)) || line(7, up(a))); if (a && b) return [{...a, side: 'pere'}, {...b, side: by.get(3) === b || line(3, up(a)) === b ? 'mere' : ''}];
        const n = new Map(); l.forEach(p => { const k = up(p); if (k) n.set(k, [...(n.get(k) || []), p]); }); return [...n.values()].sort((x, y) => y.length - x.length).slice(0, 2).map(x => ({...x[0], side: ''}));
    };
    const balls = c => c.variant !== 'bille', FOND = [['blanc', 'Comme la page'], ['bleu', 'Bleu pâle'], ['noir', 'Noir'], ['mien', 'À ma couleur']], AUTOUR = [['uni', 'Aucun'], ['points', 'Points'], ['hachures', 'Hachures'], ['lignes', 'Rayures'], ['quadrille', 'Quadrillage']];
    const PULL = 'Tire en arrière, puis lâche. Plus tu tires loin, plus le coup est fort.';
    /** une vignette : deux ou trois disques dessinés comme sur le plateau ; L : [couleur, allure] */
    const discs = (D, g, L) => { const f = E('boules')()?.rond, r = L.length > 2 ? 16 : 21; if (f) L.forEach(([color, o], i) => f(g, D, 56 + (i - (L.length - 1) / 2) * (2 * r + 5) - 1, 35, r, {color, ...o})); };
    Z.register({
        key: 'boules', icon: '🟤', label: '🟤 Boules, palets et billes', short: 'Boules', title: 'Boules, palets et billes', lot: 'jeux-trad8', engine: E('boules'), marks: false,
        desc: 'Trois jeux d’extérieur, vus de haut. Tire en arrière, lâche : ta boule part. Le plus près du but marque.',
        rulesHint: 'à deux ou contre l’ordinateur, 5 minutes, dès 5 ans.', namePh: 'Ex : Les boules de la cousinade',
        hist: ['Des jeux d’extérieur traditionnels, sans auteur connu : les boules des places de village, les palets sur planche de l’Ouest, les billes des cours d’école.', {fr: 'Jeu de boules', en: 'Boules'}],
        players: {min: 2, max: 2, def: 2}, ai: true, sides: ['Commence', 'Joue ensuite'],
        people: c => (c.fam ? 2 : 0), pick: branches,
        fields: [
            {k: 'variant', label: 'Le jeu', type: 'radio', choices: [['boule', 'Boules', 'quatre chacun, au plus près du but'], ['palet', 'Palets sur planche', 'hors de la planche, il ne compte pas'], ['bille', 'Billes au cercle', 'fais sortir les billes du rond, elles sont à toi']], def: 'boule', group: 'regles'},
            {k: 'help', label: 'Montrer la trajectoire', type: 'check', def: true, group: 'regles', look: true, help: 'En petits points, ce qui vole ; en tirets, ce qui roule au sol.'},
            {k: 'fam', label: 'Une branche de la famille contre l’autre', type: 'check', def: true, group: 'textes', help: 'Un camp porte un nom du côté du père, l’autre un nom du côté de la mère, trouvés dans ton arbre. Le tableau des points garde les victoires de chaque cousinade.'},
            {k: 'board', label: 'La couleur du terrain', type: 'select', choices: FOND, def: 'blanc', group: 'couleurs', look: true},
            {k: 'boardc', label: 'Ma couleur de terrain', type: 'color', def: '#2878c8', group: 'couleurs', look: true, when: c => c.board === 'mien'},
            {k: 'len', label: 'La longueur du terrain', type: 'radio', choices: [['court', 'Court', '✓ facile pour les petits · ✗ les boules se gênent vite'], ['long', 'Long', '✓ la force compte autant que la direction · ✗ plus dur de viser juste']], def: 'court', group: 'forme', adv: true},
            {k: 'bumps', label: 'Un terrain bosselé', type: 'check', def: false, group: 'forme', adv: true, help: 'Des bosses (▲) et des creux (▼) dévient ce qui roule. Ils changent de place à chaque partie.', when: c => c.variant !== 'palet'},
            {k: 'size', label: 'La taille des boules, palets ou billes', type: 'select', choices: [['petite', 'Petites'], ['normale', 'Normales'], ['grosse', 'Grosses']], def: 'normale', group: 'forme', adv: true},
            {k: 'dess', label: 'Le dessin sur les boules et les palets', type: 'piece', choices: [['camp', 'Un cercle ou des stries, selon le camp'], ['stries', 'Des stries pour tous'], ['cercle', 'Un cercle pour tous'], ['sans', 'Aucun']], def: 'camp', group: 'couleurs', adv: true, look: true, when: balls, help: 'Le cercle et les stries aident à reconnaître son camp sans regarder les couleurs.',
                sw: (D, g, v) => discs(D, g, [[D.PLAYERS[0], {look: {camp: 'cercle', sans: 'uni'}[v] || v}], [D.PLAYERS[1], {look: {camp: 'stries', sans: 'uni'}[v] || v}]])},
            {k: 'scol', label: 'La couleur du cercle et des stries', type: 'color', def: '', group: 'couleurs', adv: true, look: true, when: c => balls(c) && c.dess !== 'sans'},
            {k: 'bil', label: 'Les billes du rond', type: 'piece', choices: [['moitie', 'Moitié-moitié'], ['cercle', 'Avec un cercle'], ['unies', 'Unies'], ['numero', 'Avec un numéro']], def: 'moitie', group: 'couleurs', adv: true, look: true, when: c => c.variant === 'bille',
                sw: (D, g, v) => discs(D, g, [2, 3, 5].map((k, i) => [D.PLAYERS[k], v === 'numero' ? {text: String(i + 1)} : {look: v === 'unies' ? 'uni' : v}]))},
            {k: 'tn0', label: 'Le nom de la première équipe', type: 'text', max: 24, def: '', ph: 'Ex : Les MAZAUD', group: 'textes', adv: true, look: true},
            {k: 'tn1', label: 'Le nom de la deuxième équipe', type: 'text', max: 24, def: '', ph: 'Ex : Les LACOMBE', group: 'textes', adv: true, look: true},
            {k: 'fill', label: 'Le motif du terrain', type: 'matter', choices: [['points', 'Points'], ['hachures', 'Hachures'], ['lignes', 'Rayures'], ['quadrille', 'Quadrillage'], ['ondes', 'Ondes'], ['uni', 'Uni']], def: 'points', group: 'forme', adv: true, look: true},
            {k: 'fillc', label: 'La couleur du motif', type: 'color', def: '', group: 'couleurs', adv: true, look: true, when: c => c.fill !== 'uni'},
            {k: 'around', label: 'Le motif autour du terrain', type: 'select', choices: AUTOUR, def: 'uni', group: 'fond', adv: true, look: true},
            {k: 'goal', label: 'La partie se joue en', type: 'radio', choices: [['7', '7 points'], ['13', '13 points']], def: '7', group: 'regles', adv: true},
            {k: 'push', label: 'Le but recule s’il est touché', type: 'check', def: true, group: 'regles', adv: true, when: balls},
            {k: 'slow', label: 'Ralenti sur les chocs', type: 'check', def: false, group: 'mouvement', adv: true, look: true},
        ],
        ready: [
            {k: 'petits', name: 'Avec les petits', hint: 'de grosses boules, un terrain court, un but qui ne bouge pas', cfg: {variant: 'boule', len: 'court', bumps: false, size: 'grosse', help: true, goal: '7', push: false}},
            {k: 'place', name: 'Sur la place du village', hint: 'un long terrain bosselé, en 13 points', cfg: {variant: 'boule', len: 'long', bumps: true, size: 'normale', fill: 'points', goal: '13', push: true}},
            {k: 'ouest', name: 'À la mode de l’Ouest', hint: 'les palets sur planche, en 13 points', cfg: {variant: 'palet', len: 'court', size: 'normale', fill: 'hachures', goal: '13', push: true}},
            {k: 'recre', name: 'À la récréation', hint: 'des billes numérotées dans un rond, et le ralenti sur les chocs', cfg: {variant: 'bille', len: 'court', size: 'normale', bil: 'numero', fill: 'quadrille', goal: '7', slow: true}},
        ],
        rules: c => {
            const g = Number(c.goal) || 7, bumps = c.bumps && c.variant !== 'palet' ? 'Le terrain a des bosses (▲) et des creux (▼) : ils dévient ce qui roule.' : '';
            if (c.variant === 'bille') return `${li(['Il y a {n} billes dans un rond. Tu tires dedans avec une bille plus grosse, le calot.', {n: 2 * g - 1}], PULL, 'Une bille sortie du rond est à toi, et tu rejoues.', 'Rien n’est sorti ? C’est à l’autre de tirer.', 'Le calot revient toujours dans ta main.', bumps)}
                ${h4('Qui gagne ?')}${li(['Le premier qui a {n} billes.', {n: g}], 'Après douze tirs de suite sans rien sortir, celui qui en a le plus.')}`;
            const p = c.variant === 'palet';
            return `${p ? li('Le but est le petit palet bleu, posé sur une planche. Chacun lance quatre palets, le plus près possible de lui.', PULL, 'Un palet vole, puis glisse à peine.', 'Hors de la planche, un palet ne compte pas.') : li('Le but est la petite boule bleue, au loin. Chacun lance quatre boules, le plus près possible de lui.', PULL, 'Une boule qui ne passe pas la ligne de lancer est enlevée.', bumps)}
                ${h4('À qui de jouer ?')}${li('Le camp le plus près du but « tient le point ». L’autre joue, jusqu’à le reprendre ou ne plus rien avoir à lancer.', 'On peut aussi chasser ce qui gêne, en tirant fort dessus.', c.push === false ? 'Ici, le but ne bouge pas, même touché.' : 'Si le but est touché, il recule : tout peut changer.')}
                ${h4('Les points')}${li(p ? 'Quand tous les palets sont lancés, la mène est finie. Le camp qui tient le point marque : un point pour chacun de ses palets plus près du but que le meilleur palet de l’autre camp.' : 'Quand toutes les boules sont lancées, la mène est finie. Le camp qui tient le point marque : un point pour chacune de ses boules plus près du but que la meilleure boule de l’autre camp.', c.push === false ? '' : p ? 'Si le but tombe de la planche, personne ne marque.' : 'Si le but revient derrière la ligne de lancer, personne ne marque.', 'Le camp qui marque commence la mène suivante.')}
                ${h4('Qui gagne ?')}${li(['Le premier camp qui a {n} points.', {n: g}], 'Après trente mènes, le camp qui en a le plus.')}`;
        },
        panel: s => (s.nm?.[0] && s.nm[1] ? note(s.br ? 'Les {a} contre les {b} : le côté du père contre le côté de la mère.' : 'Les {a} contre les {b} : deux familles de ton arbre.', {a: s.nm[0], b: s.nm[1]}) : ''),
        onPanel: (root, x) => viser(root, x, 'boules'),
    });

    /* ═════════ 🎱 Le billard à trois billes ═════════ */
    /** un ancêtre dont on connaît un village : le café est là */
    const village = (l, c, rand) => { const k = l.map(p => ({...p, btown: p.btown || (p.homes || [])[0] || p.dtown || ''})).filter(p => p.btown); return k.length ? [k[Math.floor(rand() * k.length)]] : []; };
    const needs = c => c.rule === 'bande' || c.rule === 'trois';
    const side = n => (n ? (n < 0 ? T('{n} % à gauche', {n: -n}) : T('{n} % à droite', {n})) : T('au milieu')), high = n => (n ? (n < 0 ? T('{n} % en bas', {n: -n}) : T('{n} % en haut', {n})) : T('au milieu'));
    /** l'effet : où la bille est frappée, sur un rond à toucher ou avec deux curseurs */
    const effect = (s, c) => {
        const {e, h} = E('billard')().effet(s, c), one = (k, label, v, t) => `<label>${esc(T(label))}<input type="range" name="jt8${k}" data-jt8-fx="${k}" min="-100" max="100" step="10" value="${v}" aria-valuetext="${esc(t)}"></label>`;
        return `<div class="jt8-fx" role="group" aria-label="${esc(T('L’effet donné à la bille'))}"><svg class="jt8-ball" data-jt8-ball viewBox="-60 -60 120 120" aria-hidden="true"><circle r="52" class="jt8-disc"/><path d="M-52 0H52M0 -52V52" class="jt8-axis"/><circle r="9" cx="${e * .42}" cy="${-h * .42}" class="jt8-dot" data-jt8-dot/></svg>
            <div class="jt8-sl">${one('e', 'Effet de côté', e, side(e))}${one('h', 'Effet en hauteur', h, high(h))}</div><button type="button" class="button secondary small" data-jt8-mid>${esc(T('Au milieu'))}</button></div>${note('Le point dit où tu frappes ta bille. En haut, elle continue après le choc ; en bas, elle revient ; sur un côté, elle change d’angle en touchant un bord.')}`;
    };
    function effectOn(root, x) {
        const G = E('billard')(), box = root.querySelector('.jt8-fx'); if (!box) return; const put = (e, h) => {
            G.fx = {n: x.s.n, e, h}; const d = box.querySelector('[data-jt8-dot]'); d.setAttribute('cx', e * .42); d.setAttribute('cy', -h * .42);
            for (const [k, v, t] of [['e', e, side(e)], ['h', h, high(h)]]) { const i = box.querySelector(`[data-jt8-fx="${k}"]`); i.value = v; i.setAttribute('aria-valuetext', t); }
            root.closest('.jt-wrap')?.querySelector('[data-jt-a]')?.dispatchEvent(new Event('input', {bubbles: true})); // le cadre redessine la ligne de visée
        }, val = k => Number(box.querySelector(`[data-jt8-fx="${k}"]`).value) || 0, sig = {signal: x.signal};
        box.querySelectorAll('input,button').forEach(i => { i.disabled = x.off; }); if (x.off) return;
        box.addEventListener('input', () => put(val('e'), val('h')), sig); box.querySelector('[data-jt8-mid]').addEventListener('click', () => put(0, 0), sig);
        const ball = box.querySelector('[data-jt8-ball]'); let on = false; const at = e => { const r = ball.getBoundingClientRect(); let a = ((e.clientX - r.left) / r.width * 120 - 60) / .42, b = -((e.clientY - r.top) / r.height * 120 - 60) / .42; const l = Math.hypot(a, b); if (l > 100) { a *= 100 / l; b *= 100 / l; } const q = v => { const n = Math.round(clamp(v, -100, 100) / 10) * 10; return Math.abs(n) < 10 ? 0 : n; }; put(q(a), q(b)); };
        ball.addEventListener('pointerdown', e => { if (e.button > 0) return; on = true; try { ball.setPointerCapture(e.pointerId); } catch (_) { /* ancien navigateur */ } e.preventDefault(); at(e); }, sig); ball.addEventListener('pointermove', e => { if (on) at(e); }, sig); for (const k of ['pointerup', 'pointercancel']) ball.addEventListener(k, () => { on = false; }, sig);
    }
    Z.register({
        key: 'billard', icon: '🎱', label: '🎱 Le billard à trois billes', short: 'Billard', title: 'Le billard à trois billes', lot: 'jeux-trad8', engine: E('billard'), marks: false,
        desc: 'Pas de trous. Ta bille doit toucher les deux autres dans le même coup : un point, et tu rejoues. Tire en arrière, lâche.',
        rulesHint: 'seul, à deux ou contre l’ordinateur, 10 minutes, dès 9 ans.', namePh: 'Ex : Le billard du café',
        hist: ['Au XIXe siècle, on y jouait en France dans les cafés de village. On l’appelle aussi billard français, ou carambole. Sa règle est passée dans l’usage.', {fr: 'Billard français', en: 'Carom billiards'}],
        players: {min: 1, max: 2, def: 2}, ai: true, aiN: 2, aiDef: 'facile', sides: ['Commence', 'Joue ensuite'], colors: ['#ffffff', '#ffffff'],
        people: c => (String(c.town || '').trim() ? 0 : 1), pick: village,
        fields: [
            {k: 'rule', label: 'La règle', type: 'radio', choices: [['libre', 'Partie libre', 'toucher les deux billes suffit'], ['bande', 'Une bande', 'il faut aussi toucher un bord avant la deuxième'], ['trois', 'Trois bandes', 'trois bords avant la deuxième, pour les habitués']], def: 'libre', group: 'regles'},
            {k: 'board', label: 'Le tapis', type: 'select', choices: FOND, def: 'blanc', group: 'couleurs', look: true},
            {k: 'boardc', label: 'Ma couleur de tapis', type: 'color', def: '#198754', group: 'couleurs', look: true, when: c => c.board === 'mien'},
            {k: 'help', label: 'Montrer le premier choc', type: 'check', def: true, group: 'regles', look: true},
            {k: 'table', label: 'La table', type: 'radio', choices: [['grande', 'Grande', '✓ de la place pour jouer avec les bords · ✗ il faut viser juste'], ['petite', 'Petite', '✓ les billes sont plus grosses et plus proches · ✗ on apprend moins à viser']], def: 'grande', group: 'forme', adv: true},
            {k: 'balls', label: 'Les billes', type: 'piece', choices: [['point', 'Blanches, une avec un point'], ['unies', 'Unies, de trois couleurs']], def: 'point', group: 'forme', adv: true, look: true, help: 'La bille de chaque joueur prend la couleur choisie avec son nom.',
                sw: (D, g, v) => discs(D, g, [['#ffffff', {}], v === 'point' ? ['#ffffff', {look: 'point'}] : [D.PLAYERS[1], {}], [D.PLAYERS[0], {}]])},
            {k: 'cadre', label: 'La couleur du cadre', type: 'color', def: '', group: 'couleurs', adv: true, look: true},
            {k: 'rouge', label: 'La couleur de la troisième bille', type: 'color', def: '#d93636', group: 'couleurs', adv: true, look: true},
            {k: 'plaque', label: 'Écrit sur le cadre', type: 'select', choices: [['cafe', 'Le nom du café et du village'], ['jeu', 'Le nom du jeu']], def: 'cafe', group: 'textes', adv: true, look: true},
            {k: 'cafe', label: 'Le nom du café', type: 'text', max: 30, def: '', ph: 'Ex : Café de la Halle', group: 'textes', adv: true, look: true, when: c => c.plaque === 'cafe'},
            {k: 'town', label: 'Le village du café', type: 'text', max: 40, def: '', ph: 'Ex : Eymoutiers', group: 'textes', adv: true, help: 'Vide : un village où a vécu un de tes ancêtres, tiré au sort à chaque partie.'},
            {k: 'around', label: 'Le motif autour de la table', type: 'select', choices: AUTOUR, def: 'uni', group: 'fond', adv: true, look: true},
            {k: 'goal', label: 'La partie se joue en', type: 'radio', choices: [['10', '10 points'], ['20', '20 points'], ['50', '50 points']], def: '10', group: 'regles', adv: true},
            {k: 'vit', label: 'La vitesse du tapis', type: 'select', choices: [['lent', 'Lent : la bille s’arrête vite'], ['normal', 'Normal'], ['rapide', 'Rapide : elle roule longtemps']], def: 'normal', group: 'mouvement', adv: true},
            {k: 'fx', label: 'Donner de l’effet à la bille', type: 'check', def: false, group: 'mouvement', adv: true, look: true, help: '✓ la bille revient, continue ou tourne sur les bords · ✗ un réglage de plus à chaque coup'},
        ],
        ready: [
            {k: 'debut', name: 'Pour commencer', hint: 'petite table, partie libre, premier choc montré', cfg: {rule: 'libre', table: 'petite', help: true, goal: '10', vit: 'normal', fx: false}},
            {k: 'soir', name: 'Un soir au café', hint: 'grande table, tapis noir, en 20 points', cfg: {rule: 'libre', table: 'grande', board: 'noir', goal: '20', vit: 'normal', plaque: 'cafe'}},
            {k: 'habitues', name: 'Pour les habitués', hint: 'trois bandes, tapis rapide, avec de l’effet', cfg: {rule: 'trois', table: 'grande', board: 'blanc', goal: '10', vit: 'rapide', fx: true}},
        ],
        rules: c => {
            const n = c.players?.length > 1 ? 2 : 1, g = E('billard')?.(), r = g ? g.repOf(c) : 25;
            return `${li('Ta bille doit toucher les deux autres dans le même coup : c’est un point, et tu rejoues.', c.rule === 'trois' ? 'Trois bandes : ta bille doit toucher au moins trois bords avant la deuxième bille.' : c.rule === 'bande' ? 'Une bande : ta bille doit toucher au moins un bord avant la deuxième bille.' : 'Partie libre : on peut toucher les bords ou non.', needs(c) ? 'Sur le cadre, des cases bleues comptent les bords touchés.' : '', n > 1 ? 'Chacun garde sa bille toute la partie. La troisième n’est à personne.' : 'Tu gardes la même bille toute la partie.', n > 1 ? 'Coup manqué : ta reprise est finie, c’est à l’autre.' : 'Coup manqué : ta série s’arrête, et une nouvelle reprise commence.', PULL, '« ↻ Replacer les billes » les remet à leur place de départ, mais compte comme un coup manqué.')}
                ${c.fx ? `${h4('L’effet')}${li('Frappée en haut, ta bille continue après le choc. Frappée en bas, elle revient vers toi.', 'Frappée sur un côté, elle change d’angle en touchant un bord.', 'L’effet revient au milieu après chaque coup.')}` : ''}
                ${h4('Qui gagne ?')}${n > 1 ? li(['Le premier qui a {n} points.', {n: Number(c.goal) || 10}], ['Après {n} reprises chacun, celui qui en a le plus.', {n: r}]) : li(['Tu as {r} reprises pour faire {n} points.', {n: Number(c.goal) || 10, r}], 'Ton record est ta plus longue série de points d’affilée.')}`;
        },
        panel: (s, c) => `${s.town ? note(s.who ? 'On joue au café de {town}. {name} y a vécu.' : 'On joue au café de {town}.', {town: s.town, name: s.who}) : ''}${c.fx && !s.over ? effect(s, c) : ''}`,
        onPanel: (root, x) => { viser(root, x, 'billard'); effectOn(root, x); },
    });
})();
