/* LCNDA — 🎲 Jeux traditionnels, 3e lot : les moteurs (la règle, sans écran) et les dessins. Chargé à la première partie, essayé dans Node
 * (tests/test-jeux-trad3.js). Les fiches, les réglages et les écrans sont dans app-jeu-trad3.js ; le contrat est en tête de app-jeu-trad.js.
 *  - toton  : la petite toupie à 4, 6 ou 8 faces, vue de dessus : elle tourne et s'arrête sur une face ; haricots, gages ou questions ; le patron en papier.
 *  - cubes  : six images découpées sur les six faces de 6, 12, 20 ou 30 cubes ; six pictogrammes, tes photos ou des portraits ; les feuilles à coller.
 *  - cour   : neuf jeux de plein air vus de haut : qui se place où, qui court vers où, étape par étape ; les équipes faites avec une liste d'invités.
 * Les dessins sont à plat, dans l'allure de l'app (app-jeu-trad-dessin.js) : noir, blanc, bleu, les couleurs des joueurs ; ni matière, ni lumière, ni décor.
 * window.LCNDA_JEUX_TRAD3 = {toton, cubes, cour}
 */
(function (root) {
    'use strict';
    const node = typeof module !== 'undefined' && module.exports, API = {};
    const {PI, sin, cos, tan, floor, ceil, round, min, max, hypot, atan2, sqrt, abs, sign} = Math, TAU = PI * 2;
    const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), lerp = (a, b, k) => a + (b - a) * k, smooth = k => { k = clamp(k); return k * k * (3 - 2 * k); };
    /** une phrase [texte, variables] dite dans la langue de l'app (pour la glisser dans une autre phrase) */
    const Tr = x => { const [t, v] = Array.isArray(x) ? x : [x]; return root.LCNDA_I18N?.t ? root.LCNDA_I18N.t(t, v) : String(t ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)); };
    const lines = v => String(v || '').split('\n').map(x => x.trim()).filter(Boolean);
    /** les morceaux d'un texte où l'on peut aller à la ligne : aux espaces (jamais avant « ? », « ! » ou « : »), et après un trait d'union */
    const cuts = t => String(t).trim().replace(/\s+([?!:;»])/g, '\u00a0$1').split(/[ \n\t]+/).flatMap(w => w.split('-').map((x, i, l) => (i < l.length - 1 ? `${x}-` : x)).filter(Boolean)), glue = (a, b) => (!a ? b : a.endsWith('-') ? a + b : `${a} ${b}`);
    /** la plus grande taille où un texte tient dans l × h → {s, L: [lignes]} */
    function fit(g, D, text, w, h, big, small = 14) {
        const words = cuts(text); let out = {s: small, L: [String(text)]};
        for (let s = big; s >= small; s -= s > 30 ? 2 : 1) {
            g.font = `800 ${s}px ${D.F}`; const L = []; let cur = '', ok = true;
            for (const m of words) { const t = glue(cur, m); if (g.measureText(t).width <= w) { cur = t; continue; } if (cur) L.push(cur); cur = m; if (g.measureText(m).width > w) ok = false; }
            if (cur) L.push(cur); out = {s, L}; if (ok && L.length * s * 1.16 <= h) return out;
        }
        return out;
    }
    /** un texte réduit juste assez pour tenir dans m */
    const tight = (g, D, t, x, y, s, o) => { g.font = `${o.w || 800} ${s}px ${D.F}`; const w = g.measureText(String(t)).width; return D.txt(g, t, x, y, w > o.m ? max(9, s * (o.m - 1) / w) : s, o); };
    const para = (g, D, f, x, y, o) => f.L.forEach((l, i) => D.txt(g, l, x, y + (i - (f.L.length - 1) / 2) * f.s * 1.16, f.s, o));

    /* ═════ 🌀 Le toton ═════
     * s = {turn, n, b: [haricots de chacun], pot, face, cnt (lancers), tour, ph: 'spin' | 'juge', ask, done (la question jugée, encore lisible), over} ; coups {a: 'spin'}, puis {a: 'ok'} ou {a: 'no'} (gages et questions).
     * La toupie est vue de dessus : un polygone, une part par face ; elle tourne, puis s'arrête la face tirée en haut. */
    {
        const W = 1000, H = 760;
        const EFF = {4: ['tout', 'mets1', 'moitie', 'rien'], 6: ['tout', 'mets1', 'prends1', 'rien', 'moitie', 'tous1'], 8: ['tout', 'mets1', 'prends1', 'rien', 'moitie', 'mets2', 'prends2', 'tous1']};
        const WORD = {tout: 'Tout', rien: 'Rien', moitie: 'La moitié', mets1: 'Mets 1', prends1: 'Prends 1', tous1: 'Tous mettent 1', mets2: 'Mets 2', prends2: 'Prends 2'};
        const ORDER = ['tout', 'rien', 'moitie', 'mets1', 'prends1', 'tous1', 'mets2', 'prends2']; // l'ordre des lignes de « tes mots sur chaque face »
        const GAGES = ['Raconte une histoire', 'Chante une chanson', 'Donne le prénom de ton arrière-grand-père', 'Imite un animal de la ferme', 'Fais rire quelqu’un sans parler', 'Raconte un souvenir d’école', 'Danse pendant dix secondes', 'Fais deviner un vieux métier par des gestes'];
        const QUEST = ['Où sont nés tes grands-parents ?', 'Quel était le métier de ton grand-père ?', 'Quel est le nom de jeune fille de ta grand-mère ?', 'Qui est l’aîné de tes cousins ?', 'Quel plat mangeait-on le dimanche ?', 'Quel est ton plus vieux souvenir ?', 'Quel surnom donnait-on dans la famille ?', 'Quel objet vient de tes arrière-grands-parents ?'];
        // les questions tirées de l'arbre : le mot écrit sur la face, puis la question et sa réponse
        const TREE = [['Métier', p => p.job, p => [['Quel était le métier de {who} ?', {who: p.name}], p.job]], ['Village', p => p.btown, p => [['Quel est le lieu de naissance de {who} ?', {who: p.name}], p.btown]],
            ['Naissance', p => p.by, p => [['Quelle est l’année de naissance de {who} ?', {who: p.name}], String(p.by)]], ['Le premier né', p => p.by, (p, L, X) => { const o = L.filter(x => x.id !== p.id && abs(x.by - p.by) > 4); if (!o.length) return null; const q = o[floor(X.rand() * o.length)]; return [['Qui est né le premier, {a} ou {b} ?', {a: p.name, b: q.name}], p.by < q.by ? p.name : q.name]; }],
            ['Nom', p => p.last && p.by, p => [['Quel est le nom de famille de {first}, naissance en {year} ?', {first: p.first, year: String(p.by)}], p.last]], ['Âge', p => p.by && p.dy > p.by, p => [['Combien d’années a vécu {who} ?', {who: p.name}], String(p.dy - p.by)]],
            ['Qui est-ce ?', p => p.job, (p, L) => (L.filter(x => x.job === p.job).length === 1 ? [['Quel ancêtre avait ce métier : {job} ?', {job: p.job}], p.name] : null)], ['Prénom', p => p.last && p.btown && p.by, p => [['Quel est le prénom de cet ancêtre : {last}, {place}, {year} ?', {last: p.last, place: p.btown, year: String(p.by)}], p.first]]];
        const nf = c => ([4, 6, 8].includes(Number(c.nf)) ? Number(c.nf) : 4), beans = c => c.rule !== 'gages' && c.rule !== 'questions', own = (l, d, n) => Array.from({length: n}, (_, i) => l[i] || d[i]);
        /** ce qui est écrit sur chaque face */
        function words(c) {
            const n = nf(c); if (c.rule === 'gages') return own(lines(c.gages), GAGES, n); if (c.rule === 'questions') return c.src === 'arbre' ? TREE.slice(0, n).map(x => x[0]) : own(lines(c.quest), QUEST, n);
            const l = lines(c.words); return EFF[n].map(k => l[ORDER.indexOf(k)] || WORD[k]);
        }
        const rounds = c => (beans(c) ? {t10: 10, t20: 20}[c.end] || (c.end === 'tout' ? 60 : 10) : 60), nm = (c, i) => c.players[i]?.name || Tr(['Joueur {n}', {n: i + 1}]);
        /** une question de l'arbre sur le thème k (sinon le suivant qui a sa réponse) ; sans personne : une question écrite */
        function askTree(k, X) {
            for (let i = 0; i < TREE.length; i++) { const [, has, make] = TREE[(k + i) % TREE.length], L = X.people.filter(p => p.name && has(p)); for (let j = 0; j < 4 && L.length; j++) { const r = make(L[floor(X.rand() * L.length)], L, X); if (r) return {q: r[0], r: r[1]}; } }
            return {q: [QUEST[k % QUEST.length], {}], r: ''};
        }
        /** fin du tour : au suivant, ou la partie est finie */
        function next(s, c) {
            s.turn = (s.turn + 1) % s.n; if (!s.turn) s.tour++; const have = s.b.filter(x => x > 0).length;
            if (beans(c) ? have === 1 || s.tour > rounds(c) : s.pot < 1 || s.tour > rounds(c)) { s.over = true; s.tour = min(s.tour, rounds(c)); }
        }
        /** ce que la face fait aux haricots → [phrase, trajets des haricots] */
        function effect(s, k, p, c) {
            const name = nm(c, p), flow = [], take = n => { n = min(n, s.pot); s.pot -= n; s.b[p] += n; if (n) flow.push({from: 'pot', to: p, n, at: 0}); return n; }, put = (i, n, at = 0) => { n = min(n, s.b[i]); s.b[i] -= n; s.pot += n; if (n) flow.push({from: i, to: 'pot', n, at}); return n; };
            let say, had = s.pot;
            if (k === 'rien') say = ['{name} ne prend rien et ne met rien.', {name}];
            else if (k === 'tous1') { s.b.forEach((_, i) => put(i, 1)); say = ['Tout le monde met un haricot au pot.', {}]; }
            else if (k === 'mets1' || k === 'mets2') { const n = put(p, k === 'mets1' ? 1 : 2); say = n === 2 ? ['{name} met deux haricots au pot.', {name}] : n ? ['{name} met un haricot au pot.', {name}] : ['{name} n’a plus de haricot à mettre.', {name}]; }
            else { const n = take(k === 'tout' ? had : k === 'moitie' ? ceil(had / 2) : k === 'prends2' ? 2 : 1); say = k === 'moitie' ? (n === 1 ? ['{name} prend la moitié du pot : un haricot.', {name}] : ['{name} prend la moitié du pot : {n} haricots.', {name, n}]) : n === 1 ? ['{name} prend un haricot.', {name}] : ['{name} prend {n} haricots.', {name, n}]; }
            if (s.pot < 1) { s.b.forEach((_, i) => put(i, 1, 1)); say = had === 1 ? ['{name} prend le dernier haricot. Chacun en remet un au pot.', {name}] : ['{name} prend tout le pot : {n} haricots. Chacun en remet un.', {name, n: had}]; }
            return [say, flow];
        }

        // le lancer : sa durée, le moment où la toupie s'arrête, ses tours ; sa place : plus petite quand il faut loger la question
        const TIME = {long: {ms: 3000, fall: .8, N: 6}, court: {ms: 1500, fall: .68, N: 3}}, SPOT = c => (beans(c) ? {x: 300, y: 302, r: 272} : {x: 300, y: 222, r: 212});

        API.toton = {
            faces: EFF, words, nf, GAGES, QUEST,
            size: () => [W, H],
            create: (c, X) => { const n = max(2, X.n || c.players?.length || 2), k = Number(c.pot) || 2, b = beans(c); return {turn: 0, n, b: Array(n).fill(b ? Number(c.beans) || 9 : 0), pot: n * k, face: null, cnt: 0, tour: 1, ph: 'spin', ask: null, done: null, over: false}; },
            legal: s => (s.over ? [] : s.ph === 'juge' ? [{a: 'ok'}, {a: 'no'}] : [{a: 'spin'}]),
            play(s, m, c, X) {
                const p = s.turn, name = nm(c, p), Z = TIME[c.moves];
                if (s.ph === 'juge') {
                    const ok = m.a === 'ok', last = s.pot === 1, what = s.ask?.r || '', flow = []; if (ok) { s.pot--; s.b[p]++; flow.push({from: 'pot', to: p, n: 1, at: 0}); } s.ph = 'spin'; s.done = {...s.ask, who: p, ok}; s.ask = null; next(s, c);
                    const say = what ? (ok ? ['{name} a trouvé et gagne un haricot. La réponse : {what}.', {name, what}] : ['{name} n’a pas trouvé. La réponse : {what}.', {name, what}]) : ok ? (last ? ['{name} a réussi et prend le dernier haricot.', {name}] : ['{name} a réussi et gagne un haricot.', {name}]) : ['{name} n’a pas réussi cette fois.', {name}];
                    return {judge: ok ? 1 : -1, flow, say, snd: ok ? 'prise' : 'faux', anim: {ms: c.players[p]?.ai ? 2300 : 700}};
                }
                const n = nf(c), k = floor(X.rand() * n); s.face = k; s.cnt++; s.done = null;
                if (!beans(c)) { s.ph = 'juge'; s.ask = c.rule === 'questions' && c.src === 'arbre' ? askTree(k, X) : {q: [words(c)[k], {}], r: ''}; return {spin: k, flow: [], snd: 'roule', anim: Z ? {ms: Z.ms * .82} : null}; }
                const [say, flow] = effect(s, EFF[n][k], p, c); next(s, c); return {spin: k, flow, say, snd: 'roule', anim: Z ? {ms: Z.ms} : null};
            },
            ai: (s, c, lvl, X) => (s.over ? null : s.ph === 'juge' ? {a: X.rand() < ({facile: .4, moyen: .6, difficile: .85}[lvl] || .6) ? 'ok' : 'no'} : {a: 'spin'}),
            tell: (s, m, c) => { const name = nm(c, s.turn); return m.a === 'ok' ? ['{name} a réussi.', {name}] : m.a === 'no' ? ['{name} n’a pas réussi cette fois.', {name}] : ['{name} lance la toupie.', {name}]; },
            status(s, c, names) {
                const name = names?.[s.turn] || nm(c, s.turn), max_ = rounds(c); if (s.ph === 'juge') return ['À toi, {name} : {what}', {name, what: Tr(s.ask.q)}];
                return c.end === 'tout' || !beans(c) ? ['À {name} de lancer la toupie.', {name}] : ['À {name} de lancer la toupie · tour {n} sur {total}', {name, n: min(s.tour, max_), total: max_}];
            },
            points: (s, c) => (s.over ? [] : s.ph === 'juge' ? [{id: 'ok', k: 'btn', main: true, label: ['✓ Réussi', {}]}, {id: 'no', k: 'btn', label: ['✗ Raté', {}]}, ...(s.ask?.r ? [{id: 'rep', k: 'btn', label: ['👁 Voir la réponse', {}]}] : [])]
                : [{id: 'top', x: SPOT(c).x, y: SPOT(c).y, w: SPOT(c).r * 1.6, h: SPOT(c).r * 1.6, k: 'pick', label: ['Lancer la toupie', {}]}, {id: 'go', k: 'btn', main: true, label: ['🌀 Lancer la toupie', {}]}]),
            tap: (s, c, id) => (id === 'top' || id === 'go' ? {move: {a: 'spin'}} : id === 'rep' ? {say: ['La réponse : {what}', {what: s.ask?.r || ''}]} : {move: {a: id === 'ok' ? 'ok' : 'no'}}),
            score: (s, c, i) => s.b[i],
            result(s, c) {
                const m = max(...s.b), win = s.b.map((b, i) => (b === m ? i : -1)).filter(i => i >= 0), names = win.map(i => nm(c, i)), pts = s.b.slice();
                if (win.length === 1) { const name = names[0]; if (beans(c) && s.b.filter(b => b > 0).length === 1) return {win, pts, text: ['{name} est le seul à avoir encore des haricots : gagné !', {name}]}; return {win, pts, text: m === 1 ? ['{name} gagne avec un seul haricot.', {name}] : ['{name} gagne avec {n} haricots.', {name, n: m}]}; }
                return m < 1 ? {win: [], draw: true, pts, text: ['Personne n’a gagné de haricot : partie nulle.', {}]} : {win, draw: win.length === s.n, pts, text: m === 1 ? ['Égalité entre {names}, un haricot chacun.', {names: names.join(', ')}] : ['Égalité entre {names}, {n} haricots chacun.', {names: names.join(', '), n: m}]};
            },
            /** le patron à découper, en millimètres (image SVG) : la bande des faces, le couvercle, la pointe ; les languettes à coller sont hachurées. img(i) : l'image d'une face (data:), sinon son signe et son mot */
            patron(c, {width = 186, img = null, T = x => x, esc = x => x} = {}) {
                const n = nf(c), s = {4: 38, 6: 27, 8: 21}[n], fh = {4: 38, 6: 34, 8: 32}[n], a = s / 2 / tan(PI / n), rr = s / 2 / sin(PI / n), sl = hypot(a, 23), k0 = floor((n - 1) / 2), y0 = 2 * a + 3, x0 = max(2, rr - (k0 + .5) * s + 2), L = x0 + n * s + 9, HH = y0 + fh + sl + 3, k = min(1, width / L), q = v => String(round(v * 100) / 100);
                const cut = [], fold = [], tabs = [], txt = [], P = l => l.map(([x, y], i) => `${i ? 'L' : 'M'}${q(x)} ${q(y)}`).join(''), solid = l => cut.push(P(l)), dash = l => fold.push(P(l)), tab = l => { tabs.push(`${P(l)}Z`); solid(l); }, W0 = words(c), b = beans(c);
                const put = (t, z, x, y) => txt.push(`<text x="${q(x)}" y="${q(y + z * .36)}" font-size="${q(z)}" text-anchor="middle">${esc(t)}</text>`);
                for (let i = 0; i < n; i++) {
                    const x = x0 + i * s, y1 = y0 + fh, cx = x + s / 2, e = hypot(s / 2, sl), ux = -s / 2 / e, uy = sl / e, o = min(4.5, s * .2), t = (d, z) => [x + s + ux * d + uy * z, y1 + uy * d - ux * z]; dash([[x, y0], [x + s, y0]]); dash([[x, y1], [x + s, y1]]); dash([[x + s, y0], [x + s, y1]]); dash([[x + s, y1], [cx, y1 + sl]]); solid([[x, y1], [cx, y1 + sl]]);
                    if (i !== k0) tab([[x, y0], [x + 5, y0 - 5], [x + s - 5, y0 - 5], [x + s, y0]]); tab([[x + s, y1], t(e * .38, o), t(e * .86, o), [cx, y1 + sl]]); // la languette du couvercle, celle de la pointe
                    if (img && b && c.faces === 'images') { txt.push(`<image href="${img(i)}" x="${q(x + 2)}" y="${q(y0 + (fh - s + 4) / 2)}" width="${q(s - 4)}" height="${q(s - 4)}"/>`); continue; }
                    const sign = b ? (c.faces === 'mots' ? '' : SIGNS[EFF[n][i]]) : c.src === 'arbre' && c.rule === 'questions' ? '?' : String(i + 1), Z = sign ? (b ? min(fh * .44, s * .5) : 8) : 0, M = cuts(T(W0[i])), room = fh - Z - 6; let z = b ? 9 : 5, l = [];
                    for (; z > 1.8; z -= .1) { const mx = floor((s - 4) / (z * .6)); l = ['']; for (const m of M) { const u = glue(l[l.length - 1], m); if (u.length <= mx || !l[l.length - 1]) l[l.length - 1] = u; else l.push(m); } if (l.length * z * 1.2 <= room && l.every(u => u.length <= mx)) break; }
                    if (Z) put(sign, Z, cx, y0 + 3 + Z / 2); l.forEach((u, j) => put(u, z, cx, y0 + Z + 3 + room / 2 + (j - (l.length - 1) / 2) * z * 1.2));
                }
                solid([[x0, y0], [x0, y0 + fh]]); const xe = x0 + n * s; tab([[xe, y0], [xe + 7, y0 + 4], [xe + 7, y0 + fh - 4], [xe, y0 + fh]]);
                const cx = x0 + (k0 + .5) * s, cy = y0 - a, V = Array.from({length: n}, (_, i) => { const t = PI / 2 - PI / n - i * TAU / n; return [cx + cos(t) * rr, cy + sin(t) * rr]; }); solid(V); // le couvercle : du coin gauche de la face au coin droit, par le haut
                const st = 'fill="none" stroke="#080808" stroke-linejoin="miter"';
                return {w: L * k, h: HH * k, k, svg: `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${q(L)} ${q(HH)}" width="${q(L * k)}mm" height="${q(HH * k)}mm" font-family="Inter,Arial,Helvetica,sans-serif" font-weight="800"><defs><pattern id="jt3-h" width="1.7" height="1.7" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><path d="M0 .85H1.7" stroke="#080808" stroke-width=".3"/></pattern></defs><path d="${tabs.join('')}" fill="url(#jt3-h)"/><path d="${fold.join('')}" ${st} stroke-width=".35" stroke-dasharray="1.8 1.3"/><path d="${cut.join('')}" ${st} stroke-width=".7"/><circle cx="${q(cx)}" cy="${q(cy)}" r="1.5" ${st} stroke-width=".5"/>${txt.join('')}</svg>`};
            },
        };
        /* ═══ le dessin, à plat (à part : la règle au-dessus n’en a pas besoin) ═══ */
        // le grand signe de chaque face, compris sans lire : + ce que l'on prend, − ce que l'on met
        const SIGNS = {tout: 'T', rien: '0', moitie: '½', mets1: '−1', prends1: '+1', tous1: '−1', mets2: '−2', prends2: '+2'}, X1 = 28, L1 = 544;
        /** la couleur de chaque part, selon « La toupie » */
        const skin = (c, D, n) => { const C = D.C, k = {bleu: C.pale, mien: c.paint || C.blue}[c.top] || C.ink; return Array.from({length: n}, (_, i) => (c.top === 'couleurs' ? D.PLAYERS[i] : i % 2 ? C.paper : k)); };
        const sizes = new Map();
        /** les mesures d'une part : le mot (1 à 3 lignes) contre le bord, le signe entre le mot et la tige ; gardées, car la toupie se redessine à chaque image */
        function layout(g, D, word, sign, n, r, up) {
            const key = [word, sign, n, r, up, D.F].join('|'); if (sizes.has(key)) return sizes.get(key); if (sizes.size > 400) sizes.clear();
            const ap = r * cos(PI / n), edge = r * .075, wide = d => 2 * (d * tan(PI / n) - edge / cos(PI / n)), W1 = cuts(word), far = ap - edge, // edge : la place du liseré bleu, tout autour
                 wd = (t, s) => { g.font = `800 ${s}px ${D.F}`; return g.measureText(t).width; }, out = {L: [], s: 0, S: 0}; let end = far;
            const big = round((sign ? {4: 36, 6: 31, 8: 27}[n] : 84) * up), mark = end => { for (let S = 170; S > 15; S -= 2) if (end - S * .76 >= 30 && wd(sign, S) <= wide(end - S * .74)) return S; return 0; };
            // une, deux ou trois lignes : la meilleure des trois mises en page (un grand signe, un mot bien lisible)
            let best = -1; if (word) for (let nl = 1; nl < 4; nl++) for (let s = big; s >= 12; s--) {
                const L = [], room = () => wide(far - (L.length + .92) * s * 1.08); let cur = '', ok = true; for (const m of W1) { const t = glue(cur, m); if (wd(t, s) <= room()) { cur = t; continue; } if (!cur) { ok = false; break; } L.push(cur); cur = m; if (wd(m, s) > room()) { ok = false; break; } }
                if (cur) L.push(cur); const e = far - L.length * s * 1.08; if (!ok || L.length > nl || e < (sign ? 62 : 30)) continue;
                const S = sign ? mark(e - 5) : 0, q = min(s, 24 * up) * 4 + s + S * .8 - nl * 22 * up - max(0, 18 - s) * 9; if (q > best) { best = q; out.L = L.map((t, i) => [t, far - (i + .5) * s * 1.08]); out.s = s; end = e - 5; } break;
            }
            if (sign) { const S = mark(end), low = max(30, (wd(sign, S) / 2 + edge / cos(PI / n)) / tan(PI / n)); out.S = S; out.D = end - S * .37 - max(0, end - S * .74 - low) * .5; }
            sizes.set(key, out); return out;
        }
        /** ce qui est dessiné sur la part i, la pointe en bas (à la tige), le bord en haut */
        function part(g, c, v, i, r, col) {
            const {D} = v, n = nf(c), b = beans(c), k = EFF[n][i], ink = c.ink || D.ink(col), ap = r * cos(PI / n);
            if (b && c.faces === 'images') { const z = sin(PI / n), q = (ap - 23 - 20 / z) / (40 / z + 112); g.save(); g.translate(0, -(40 * q + 20) / z); g.scale(q, q); sketch(g, D, k, ink); g.restore(); return; }
            const full = b && c.faces === 'mots', tree = !b && c.src === 'arbre' && c.rule === 'questions', word = b || tree ? v.T(words(c)[i]) : '', sign = full ? '' : tree ? '?' : b ? SIGNS[k] : String(i + 1), f = layout(g, D, full ? word.toLocaleUpperCase() : word, sign, n, r, v.big ? 1.28 : 1);
            f.L.forEach(([t, d]) => D.txt(g, t, 0, -d, f.s, {c: ink})); if (f.S) D.txt(g, sign, 0, -f.D, f.S, {c: ink});
        }
        /** la toupie vue de dessus, tournée de a ; hit : la face du haut est tombée */
        function top(g, c, v, a, hit) {
            const {D} = v, C = D.C, n = nf(c), {x, y, r} = SPOT(c), at = i => { const t = a - PI / 2 + (i - .5) * TAU / n; return [x + cos(t) * r, y + sin(t) * r]; }, P = Array.from({length: n}, (_, i) => at(i)), cols = skin(c, D, n), rim = q => { P.forEach(([u, w], i) => (i ? q.lineTo(u, w) : q.moveTo(u, w))); q.closePath(); };
            D.outline(g, rim, {lw: 6, shadow: 14}); P.forEach((p, i) => { D.poly(g, [[x, y], p, P[(i + 1) % n]]); g.fillStyle = cols[i]; g.fill(); });
            for (let i = 0; i < n; i++) { g.save(); g.translate(x, y); g.rotate(a + i * TAU / n); part(g, c, v, i, r, cols[i]); g.restore(); }
            if (hit != null) { g.save(); D.poly(g, [[x, y], P[hit], P[(hit + 1) % n]]); g.clip(); g.lineJoin = 'miter'; for (const [col, w] of [[C.paper, .13], [C.blue, .094]]) { g.strokeStyle = col; g.lineWidth = r * w * (C.k > 1.2 ? 1.12 : 1); D.poly(g, [[x, y], P[hit], P[(hit + 1) % n]]); g.stroke(); } g.restore(); }
            for (const p of P) D.line(g, [[x, y], p], {w: 4}); D.outline(g, rim, {lw: 6, fill: ''}); D.outline(g, q => q.arc(x, y, 21, 0, 7), {lw: 5}); g.fillStyle = C.line; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill();
        }

        /* ── les images des faces : le pot vu de dessus (un rond), les haricots (des points), une flèche ; d'une seule encre ── */
        /** le pot est en (0, 0), ce que l'on prend ou ce que l'on met est au-dessus, vers le bord de la face */
        function sketch(g, D, kind, ink) {
            const C = D.C, bean = (x, y, r = 11) => { g.fillStyle = ink; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }, arrow = (x, a, b, z = 11, x2 = x) => D.arrow(g, x, a, x2, b, {w: z / C.k, color: ink, head: z * 2.3}), two = /2$/.test(kind);
            g.strokeStyle = ink; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 37, 0, 7); g.stroke();
            if (kind === 'tout' || kind === 'moitie') { g.fillStyle = ink; g.beginPath(); g.arc(0, 0, 37, kind === 'tout' ? 0 : PI / 2, kind === 'tout' ? 7 : PI * 1.5); g.fill(); arrow(0, -46, -112, 20); }
            else if (kind === 'rien') D.cross(g, 0, -76, 24, {w: 12 / C.k, color: ink});
            else if (kind === 'tous1') for (const x of [-48, 0, 48]) { bean(x, -98); arrow(x * .92, -80, x ? -38 : -26, 9, x * .55); }
            else { for (const x of two ? [-15, 15] : [0]) bean(x, -98, 12); if (/^prends/.test(kind)) arrow(0, 12, -78, 13); else arrow(0, -78, 12, 13); }
        }
        const icon = (g, D, kind, w, h) => { const k = min(w, h) / 166; g.save(); g.translate(w / 2, h / 2 + 36 * k); g.scale(k, k); sketch(g, D, kind, D.C.ink); g.restore(); };

        /* ── les places à droite, le pot en bas, la carte de la question ── */
        const SEAT = {2: [216, 104, 80], 3: [204, 96, 76], 4: [178, 90, 58], 5: [143, 74, 46], 6: [119, 68, 34]}, seat = (n, i) => { const [p, h, t] = SEAT[n] || SEAT[6]; return {x: 632, y: 380 - (n * p - (p - h - t)) / 2 + i * p, w: 336, h, t}; };
        /** la place du haricot j dans un cadre : des rangs réguliers, un petit écart tous les cinq (on compte d'un coup d'œil) */
        function rows(x, y, w, h, n) {
            const fits = p => [floor((w - 20 + p * .5) / (p * 5.5)) * 5, max(1, floor((h - 8) / p))], p = [25, 21, 17, 14, 11, 9].find(q => { const [a, b] = fits(q); return a * b >= n; }) || 7, [nx, ny] = fits(p), wide = nx * p + (nx / 5 - 1) * p * .5, used = max(1, min(ny, ceil(n / nx)));
            return {r: p * .37, at: j => { const i = j % nx, l = floor(j / nx); return [x + (w - wide) / 2 + (i + .5 + floor(i / 5) * .5) * p, y + h / 2 + (min(l, ny - 1) - (used - 1) / 2) * p]; }};
        }
        const beansIn = (g, C, R, n) => { g.fillStyle = C.ink; g.beginPath(); for (let j = 0; j < n; j++) { const [x, y] = R.at(j); g.moveTo(x + R.r, y); g.arc(x, y, R.r, 0, 7); } g.fill(); };
        /** la carte de la question : de dos (un point d'interrogation), ou à l'endroit ; q {q: [phrase], r, who, ok} */
        function card(g, c, v, q, who, w = 1) {
            const {D} = v, C = D.C, y = 454, h = 158, m = L1 - 44; g.save(); g.translate(300, 0); g.scale(max(.01, w), 1); g.translate(-300, 0);
            if (!q) { D.box(g, X1, y, L1, h, {fill: C.blue, lw: 5, shadow: 8}); D.txt(g, '?', 300, y + h / 2 + 4, 130, {c: D.ink(C.blue)}); g.restore(); return; }
            D.box(g, X1, y, L1, h, {lw: 5, shadow: 8}); const done = q.ok != null, col = q.ok ? C.ok : C.bad, z = v.size(19); D.eyebrow(g, who, X1 + 22, y + 26, z, {m: m - 60}); const more = done && q.r ? v.size(27) * 1.3 : 0;
            para(g, D, fit(g, D, v.say(q.q), m, h - 50 - more, v.size(38)), 300, y + 38 + (h - 46 - more) / 2, {m}); if (more) D.txt(g, q.r, 300, y + h - 10 - more / 2, v.size(27), {c: C.blue, m});
            if (done) { D.box(g, X1 + L1 - 52, y, 52, 52, {fill: col, lw: 5}); D.txt(g, q.ok ? '✓' : '✗', X1 + L1 - 26, y + 27, 34, {c: D.ink(col)}); } g.restore();
        }

        Object.assign(API.toton, {
            icon,
            /** les vignettes des réglages : la toupie vue de dessus (sa couleur), ou une seule face en grand (ce qui est écrit dessus) */
            mini(g, D, kind, val, w, h) {
                const C = D.C, x = w / 2, ink = C.ink;
                if (kind === 'faces') {
                    const y = 5, b = 44; D.outline(g, () => D.poly(g, [[x - b, y], [x + b, y], [x, y + 60]]), {lw: 3, shadow: 4}); if (val === 'signes') { D.txt(g, 'La moitié', x, y + 10, 10.5); D.txt(g, '½', x, y + 28, 23); return; } if (val === 'mots') { D.txt(g, 'TOUT', x, y + 13, 17); return; }
                    g.beginPath(); g.arc(x, y + 34, 11, 0, 7); g.strokeStyle = ink; g.lineWidth = 2.5; g.stroke(); D.arrow(g, x, y + 14, x, y + 36, {w: 3.5}); g.fillStyle = ink; g.beginPath(); g.arc(x, y + 8.5, 4, 0, 7); g.fill(); return;
                }
                const y = h / 2 - 2, r = 30, P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * r, y + b * r]), F = skin({top: val}, D, 4); D.box(g, x - r, y - r, 2 * r, 2 * r, {lw: 3, shadow: 5});
                P.forEach((p, i) => { g.fillStyle = F[i]; D.poly(g, [[x, y], p, P[(i + 1) % 4]]); g.fill(); g.save(); g.translate(x, y); g.rotate(i * PI / 2); D.txt(g, ['T', '−1', '½', '0'][i], 0, -17, 17, {c: D.ink(F[i])}); g.restore(); });
                for (const p of P) D.line(g, [[x, y], p], {w: 2}); D.box(g, x - r, y - r, 2 * r, 2 * r, {lw: 3, fill: ''}); g.fillStyle = ink; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill();
            },
            draw(g, s, c, v) {
                const {D} = v, C = D.C, n = s.n, info = v.t < 1 ? v.info : null, was = info ? v.prev || s : s, b0 = beans(c), Z = info?.spin == null ? null : {...(TIME[c.moves] || TIME.court)}; if (Z && !b0) Z.fall = .86; // gages et questions : la carte se retourne après l'arrêt
                if (c.around && c.around !== 'uni') D.motif(g, null, c.around, [0, 0, W, H], {color: C.mid, step: 26, lw: c.around === 'points' ? 2.4 : 1.6});
                // la toupie : elle tourne de moins en moins vite, la face tirée s'arrête en haut
                const rest = q => -(q.face || 0) * TAU / nf(c); let a = rest(s), hit = s.face; if (Z && v.t < Z.fall) { const w = rest(was), full = (((a - w) % TAU) + TAU) % TAU + Z.N * TAU; a = w + full * (1 - (1 - v.t / Z.fall) ** 2.6); hit = null; } top(g, c, v, a, hit);
                // les haricots : ceux d'avant, ceux qui glissent, ceux d'après
                const f0 = info ? (info.spin == null ? (info.flow.length && c.players[was.turn]?.ai ? .72 : 0) : Z.fall) : 0, u = info ? clamp((v.t - f0) / (1 - f0)) : 1, N = info ? max(1, ...info.flow.map(x => x.at + 1)) : 1, b = was.b.slice(), fly = []; let pot = was.pot;
                const PY = b0 ? 626 : 634, PH = b0 ? 106 : 98, HEAD = 150, box = (k, q) => (k === 'pot' ? rows(X1 + HEAD, PY, L1 - HEAD, PH, q) : (z => rows(z.x, z.y + z.h, z.w, z.t, q))(seat(n, k))), add = (k, q) => { if (k === 'pot') pot += q; else b[k] += q; };
                if (info) for (const x of info.flow) { const w = clamp(u * N - x.at); if (w <= 0) continue; add(x.from, -x.n); const from = x.from === 'pot' ? pot : b[x.from], to = x.to === 'pot' ? pot : b[x.to]; if (w >= 1) { add(x.to, x.n); continue; } const A = box(x.from, from + x.n), B = box(x.to, to + x.n); for (let j = 0; j < min(x.n, 40); j++) { const q = smooth(w * 1.3 - j / min(x.n, 40) * .3), [ax, ay] = A.at(from + j), [bx, by] = B.at(to + j); fly.push([lerp(ax, bx, q), lerp(ay, by, q), lerp(A.r, B.r, q) + sin(PI * q) * 3]); } }
                // le pot
                D.box(g, X1, PY, L1, PH, {lw: 5}); D.box(g, X1, PY, HEAD, PH, {fill: C.line, lw: 5}); const pi = D.ink(C.line); D.txt(g, v.T('Le pot').toLocaleUpperCase(), X1 + HEAD / 2, PY + 24, v.size(20), {c: pi, m: HEAD - 16, ls: 1}); D.txt(g, String(pot), X1 + HEAD / 2, PY + PH * .64, PH * .56, {c: pi, m: HEAD - 16}); beansIn(g, C, box('pot', pot), pot);
                // chacun : sa carte, son compte, ses haricots
                for (let i = 0; i < n; i++) {
                    const q = seat(n, i), on = !v.print && (s.over ? !info && b[i] > 0 && b[i] === max(...b) : i === was.turn), who = c.piece === 'portrait' ? v.people[i] : null, col = v.colors[i] || D.PLAYERS[i];
                    D.box(g, q.x, q.y, q.w, q.h + q.t, {lw: on ? 5 : 3, shadow: on ? 10 : 0}); D.plate(g, q.x, q.y, q.w, q.h, {color: col, person: who, text: who ? '' : [...(v.names[i] || nm(c, i))][0]?.toLocaleUpperCase(), value: b[i], k: v.big ? 1.14 : 1});
                    const L = q.x + q.h * 1.12, m = q.x + q.w - L - max(62, q.h * .8), z = (who ? max(27, q.h * .32) : max(29, q.h * .36)) * (v.big ? 1.12 : 1); tight(g, D, v.names[i] || nm(c, i), L, q.y + q.h * (who ? .34 : .53), z, {a: 'left', m}); if (who) tight(g, D, D.nameOf(who), L, q.y + q.h * .75, v.big ? 22 : max(18, q.h * .19), {a: 'left', c: C.grey, w: 600, m}); if (on) D.box(g, q.x, q.y, q.w, q.h + q.t, {lw: 5, fill: ''});
                    beansIn(g, C, box(i, b[i]), b[i]);
                }
                // la carte de la question : de dos, puis à l'endroit quand la toupie s'arrête
                const nmOf = i => v.names[i] || nm(c, i), old = was.done; if (b0) { /* pas de carte */ } else if (Z) { const k = v.t < .5 ? clamp(v.t / .12) : clamp((v.t - Z.fall) / (1 - Z.fall)), front = v.t < .5 ? (k < .5 ? old : null) : k < .5 ? null : s.ask || s.done; card(g, c, v, front, nmOf(front === old && old ? old.who : was.turn), v.t < .5 && !old ? 1 : abs(cos(PI * k))); }
                else { const q = info && v.t < .5 ? was.ask || was.done : s.ask || s.done; card(g, c, v, q, nmOf(q?.who ?? s.turn)); }
                for (const [x, y, r] of fly) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = C.ink; g.strokeStyle = C.paper; g.lineWidth = 3; g.stroke(); g.fill(); }
            },
        });
    }

    /* ═════ 🧊 Les cubes aux six images ═════
     * s = {turn, g: [image montrée par chaque cube, 0 à 5], goal, names: [6 noms], n (gestes), tip (le cube mis en place par 💡), np, over} ; coups {a: 't', i} (le cube i montre l'image suivante),
     * {a: 'j'} (un cube juste), {a: 'm'} (on mélange). Un cube passe d'une face à la suivante, et les six y passent. */
    {
        const GRID = {carree: {6: [3, 2], 12: [4, 3], 20: [5, 4], 30: [6, 5]}, longue: {6: [6, 1], 12: [6, 2], 20: [10, 2], 30: [10, 3]}}, NAMES = ['La ferme', 'Le train à vapeur', 'Le coq', 'Le bateau', 'Le ballon', 'L’aïeul'];
        const grid = c => (GRID[c.box] || GRID.carree)[c.n] || [4, 3];
        /** les mesures : le cadre (T : le bandeau du nom), les cubes, la carte du modèle (à droite, ou au-dessus dans la boîte longue) */
        function geo(c) {
            const [nx, ny] = grid(c), long = c.box === 'longue', H = long ? 640 : 720, m = c.model !== false && c.model !== 'non', T = c.name === false ? 0 : long ? 60 : 72, S = long ? 888 / nx : min((m ? 660 : 880) / nx, (640 - T) / ny), w = nx * S, h = ny * S;
            const mw = long ? min(620, 130 * nx / ny) : 224, mh = mw * ny / nx, up = long && m ? mh + 72 : 0, top = (H - up - T - h) / 2 - 5, OX = m && !long ? (1000 - w - 40 - mw) / 2 - 2 : 494 - w / 2, OY = top + up + T;
            return {nx, ny, H, S, w, h, OX, OY, T, long, m, card: long ? {x: 500 - mw / 2, y: top + 38, w: mw, h: mh} : {x: OX + w + 42, y: OY - T + 38, w: mw, h: mh}};
        }

        const named = (c, people) => NAMES.map((t, k) => (c.src === 'photos' && c[`m${k + 1}`] ? c[`m${k + 1}`].name || Tr(['Photo {n}', {n: k + 1}]) : c.src === 'portraits' && people?.[k]?.name ? people[k].name : t));
        const right = s => s.g.filter(x => x === s.goal).length;
        const shuffle = (s, X) => { s.g = s.g.map(() => floor(X.rand() * 6)); const i = floor(X.rand() * s.g.length); if (s.g.every(x => x === s.g[0]) || right(s) > s.g.length / 2) s.g = s.g.map((x, j) => (x === s.goal && j % 2 === i % 2 ? (s.goal + 1 + floor(X.rand() * 5)) % 6 : x)); if (s.g.every(x => x === s.goal)) s.g[i] = (s.goal + 1) % 6; };

        API.cubes = {
            NAMES, grid, geo, named,
            size: c => [1000, geo(c).H],
            create(c, X) { const [nx, ny] = grid(c), g0 = c.src === 'dessins' || !c.src ? c.goal : c.goal2, s = {turn: 0, g: Array(nx * ny).fill(0), goal: g0 === 'x' ? floor(X.rand() * 6) : clamp(Number(g0) || 0, 0, 5), names: named(c, X.people), n: 0, tip: null, np: max(1, X.n || 1), over: false}; shuffle(s, X); return s; },
            legal: s => (s.over ? [] : [...s.g.map((_, i) => ({a: 't', i})), {a: 'j'}, {a: 'm'}]),
            play(s, m, c, X) {
                s.tip = null; if (m.a === 'm') { shuffle(s, X); s.n = 0; return {say: ['On mélange les cubes.', {}], snd: 'roule', anim: {ms: 700}}; }
                let i = m.i; if (m.a === 'j') { const bad = s.g.map((x, k) => (x === s.goal ? -1 : k)).filter(k => k >= 0); i = s.tip = bad[floor(X.rand() * bad.length)]; s.g[i] = s.goal; } else s.g[i] = (s.g[i] + 1) % 6;
                s.n++; s.over = s.g.every(x => x === s.goal); if (!s.over) s.turn = (s.turn + 1) % s.np; const other = !s.over && s.g.every(x => x === s.g[0]);
                return {i, say: other ? ['Bravo, tu as fait une autre image : « {what} » ! Il reste à trouver celle du modèle.', {what: Tr(s.names[s.g[0]])}] : null, snd: s.over || other ? 'gagne' : s.g[i] === s.goal ? 'prise' : 'pose', anim: {ms: 340}};
            },
            tell: (s, m) => (m.a === 'm' ? ['On mélange les cubes.', {}] : m.a === 'j' ? ['Un cube est mis dans le bon sens.', {}] : ['Le cube {n} est tourné.', {n: m.i + 1}]),
            status(s, c, names) {
                const n = right(s), total = s.g.length, v = {n, total, name: names?.[s.turn] || ''}; if (s.np > 1) return n === 1 ? ['À {name} : un cube juste sur {total}.', v] : ['À {name} : {n} cubes justes sur {total}.', v];
                return n ? (n === 1 ? ['Un cube juste sur {total}. Touche un cube pour le tourner.', v] : ['{n} cubes justes sur {total}. Touche un cube pour le tourner.', v]) : ['Touche un cube pour le tourner.', {}];
            },
            points(s, c) { if (s.over) return []; const {nx, S, OX, OY} = geo(c); return [...s.g.map((f, i) => ({id: `c${i}`, x: OX + (i % nx + .5) * S, y: OY + (floor(i / nx) + .5) * S, w: S, h: S, k: 'pick', label: ['Cube {n}, ligne {row}, colonne {col} : « {what} »', {n: i + 1, row: floor(i / nx) + 1, col: i % nx + 1, what: Tr(s.names[f])}]})), {id: 'j', k: 'btn', label: ['💡 Un cube juste', {}]}, {id: 'm', k: 'btn', label: ['↻ Mélanger', {}]}]; },
            tap: (s, c, id) => ({move: id === 'j' || id === 'm' ? {a: id} : {a: 't', i: Number(id.slice(1))}}),
            result: s => ({win: Array.from({length: s.np}, (_, i) => i), text: s.n === 1 ? ['Bravo ! « {what} » est complet, en un seul geste.', {what: Tr(s.names[s.goal])}] : ['Bravo ! « {what} » est complet, en {n} gestes.', {what: Tr(s.names[s.goal]), n: s.n}]}),
        };

        /* ═══ le dessin des cubes, à plat (à part : la règle au-dessus n’en a pas besoin) ═══ */
        /* ── les six images : quelques formes cernées de noir, chacune sur un fond à elle (un morceau ne ressemble jamais à celui d'une autre image) ──
         * Le dessin tient dans 800 × 600 ; x0, x1 : les bords de l'image, plus larges dans la boîte longue, où il se prolonge de chaque côté. Les mêmes couleurs, de jour comme de nuit. */
        const WH = '#ffffff', BK = '#080808';
        function pen(g, D, x0, x1) {
            const P = D.PLAYERS, col = {r: P[0], y: P[1], g: P[2], o: P[5], b: D.C.blue, w: WH, k: BK, p: D.mixColor(WH, D.C.blue, .16)}, L = {lw: 12, line: BK}, f = k => col[k] || k, trace = l => q => { l.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.closePath(); };
            const p = {
                bg: k => { g.fillStyle = f(k); g.fillRect(x0, 0, x1 - x0, 600); }, box: (k, x, y, w, h, o) => D.box(g, x, y, w, h, {...L, fill: f(k), ...o}), poly: (k, ...l) => D.outline(g, trace(l), {...L, fill: f(k)}), disc: (k, x, y, r, a = 0, b = 7) => D.outline(g, q => { q.arc(x, y, r, a, b); q.closePath(); }, {...L, fill: f(k)}),
                line: (l, w = 12, k = 'k') => D.line(g, l, {w, color: f(k)}), floor: (k, y, o) => p.box(k, x0 - 20, y, x1 - x0 + 40, 700 - y, o), at: (x, y, s, fn) => { g.save(); g.translate(x, y); g.scale(s, s); fn(); g.restore(); },
                /** la suite du dessin de chaque côté, dans la boîte longue */
                side: (step, fn) => { if (x1 - x0 < 1500) return; let i = 0; for (let x = 800 + step / 2; x < x1 + step / 2; x += step) fn(x, i++); i = 1; for (let x = -step / 2; x > x0 - step / 2; x -= step) fn(x, i++); },
            }; return p;
        }
        const IM = [
            function ferme(p) { // une grange, un silo, un arbre
                const tree = (x, y, s) => p.at(x, y, s, () => { p.box('k', -14, -120, 28, 124); p.disc('g', 0, -166, 69); }), silo = (x, y, s) => p.at(x, y, s, () => { p.box('w', -50, -236, 100, 240); p.line([[-50, -156], [50, -156]]); p.line([[-50, -76], [50, -76]]); p.poly('k', [-64, -232], [0, -326], [64, -232]); });
                p.bg('p'); p.side(230, (x, i) => (i % 2 ? silo(x, 478, .8) : tree(x, 478, .95))); silo(130, 478, 1); tree(694, 478, 1); p.box('r', 248, 258, 330, 220); p.poly('k', [208, 264], [413, 78], [618, 264]); p.disc('w', 413, 196, 32); p.box('w', 340, 330, 146, 148); p.line([[340, 330], [486, 478]]); p.line([[486, 330], [340, 478]]); p.floor('g', 478);
            },
            function train(p, x0, x1) { // la locomotive, sa fumée ; des wagons dans la boîte longue
                const long = x1 > 1000, far = long ? x1 - 830 : -34, wheel = (x, y, r) => { p.disc('w', x, y, r); p.disc('k', x, y, r * .2); }; p.bg('y'); p.floor('k', 526);
                for (let x = far + 100, i = 0; long && x > x0; x -= 330, i++) { p.line([[x - 40, 430], [x + 60, 430]], 20); p.box(['w', 'b', 'r'][i % 3], x - 290, 236, 260, 214); for (const q of [-250, -146]) p.box(i % 3 ? 'w' : 'k', x + q, 286, 76, 78); wheel(x - 234, 470, 50); wheel(x - 86, 470, 50); }
                p.at(far, 0, 1, () => { p.disc('w', 402, 70, 58); p.disc('w', 486, 88, 46); p.disc('w', 562, 122, 36); p.disc('r', 446, 268, 40); p.box('k', 338, 268, 300, 178); p.poly('k', [548, 268], [604, 268], [626, 172], [526, 172]); p.box('r', 162, 150, 176, 296); p.box('w', 200, 196, 100, 96); p.box('k', 140, 124, 220, 34); p.poly('r', [638, 420], [730, 520], [638, 520]); wheel(250, 446, 74); wheel(438, 474, 46); wheel(562, 474, 46); });
            },
            function coq(p) { // des triangles pour la queue, un demi-rond pour le corps
                const chick = (x, i) => p.at(x, 500, .9, () => { p.line([[-22, -30], [-22, 10]]); p.line([[22, -30], [22, 10]]); p.disc('y', 0, -84, 62); p.disc('y', 46, -166, 42); p.poly('r', [80, -186], [124, -166], [80, -146]); p.disc('k', 54, -174, 6); }); p.bg('w'); p.side(260, chick);
                p.poly('b', [300, 372], [56, 330], [96, 196]); p.poly('r', [310, 360], [92, 188], [206, 92]); p.poly('k', [306, 356], [212, 92], [334, 60]); for (const x of [346, 446]) { p.line([[x, 450], [x, 530]], 16); }
                p.disc('r', 512, 104, 34); p.disc('r', 566, 82, 34); p.disc('r', 620, 104, 34); p.poly('y', [420, 330], [570, 330], [632, 170], [500, 170]); p.disc('y', 390, 316, 180, 0, PI); p.disc('r', 622, 244, 30); p.disc('y', 566, 168, 72); p.poly('k', [628, 138], [716, 172], [628, 200]); p.disc('k', 580, 154, 9); p.disc('b', 372, 334, 88, 0, PI); p.floor('k', 530);
            },
            function bateau(p) { // deux voiles, une coque ; la mer rayée
                const boat = (x, y, s, a, b) => p.at(x, y, s, () => { p.box('k', -10, -420, 20, 300); p.poly(b, [10, -432], [92, -404], [10, -376]); p.poly(a, [26, -360], [26, -140], [236, -140]); p.poly('w', [-26, -390], [-26, -140], [-206, -140]); p.poly('k', [-262, -112], [262, -112], [176, 24], [-176, 24]); for (const q of [-104, 0, 104]) p.disc('w', q, -52, 19); });
                p.bg('b'); p.disc('y', 676, 118, 62); p.side(420, (x, i) => boat(x, 470, .72, ['y', 'r', 'w'][i % 3], 'r')); p.floor('w', 440, {motif: 'lignes', mc: p.blue, step: 30, mw: 11, box: [-9e3, 440, 18e3, 200]}); boat(396, 490, 1, 'r', 'y');
            },
            function ballon(p) { // un rond à bandes, une nacelle, des nuages
                const cloud = (x, y, s) => p.at(x, y, s, () => p.cloud()), fly = (x, y, s, a) => p.at(x, y, s, () => { p.line([[-46, 200], [-38, 290]]); p.line([[46, 200], [38, 290]]); p.poly('k', [-84, 156], [84, 156], [46, 222], [-46, 222]); p.stripes(0, 0, 184, a, 'w'); p.box('y', -62, 284, 124, 82); });
                p.bg('o'); p.side(400, (x, i) => (i % 2 ? cloud(x, 250, 1) : fly(x, 210, .8, i % 4 ? 'g' : 'r'))); cloud(112, 470, 1); cloud(668, 420, 1); fly(400, 204, 1, 'b');
            },
            function aieul(p, x0, x1, people, g, D) { // sa photo ou ses initiales ; cinq ancêtres dans la boîte longue
                p.bg('g'); const n = x1 - x0 > 1500 ? 5 : 1, step = (x1 - x0) / n; for (let i = 0; i < n; i++) { const j = i ? (i % 2 ? 1 : -1) * ceil(i / 2) : 0; someone(g, D, p, 400 + j * step, step, people?.[i] ?? i, D.PLAYERS[2]); if (i) for (const d of [-.5, .5]) p.line([[400 + (j + d) * step, 0], [400 + (j + d) * step, 600]]); }
            },
        ];
        /** une personne : sa photo ou ses initiales, en très grand sur un aplat, et son nom sur un bandeau noir */
        function someone(g, D, p, x, wide, who, col, dates) {
            const h = 472, im = who?.img && (who.img.naturalWidth || who.img.width) ? who.img : null;
            if (im) { const w = min(wide - 40, 560), iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, k = max(w / iw, h / ih); g.save(); g.beginPath(); g.rect(x - w / 2, 0, w, h); g.clip(); g.drawImage(im, x - iw * k / 2, -(ih * k - h) * .22, iw * k, ih * k); g.restore(); D.box(g, x - w / 2, -20, w, h + 40, {lw: 12, line: BK, fill: ''}); }
            else tight(g, D, D.initials(who), x, h / 2 + 22, 440, {c: D.inkIni ? D.inkIni(col) : D.ink(col), m: min(wide, 900) - 90, ls: -6}); g.fillStyle = col; g.fillRect(x - wide / 2, h, wide, 140); p.line([[x - wide / 2, h], [x + wide / 2, h]]); tight(g, D, D.nameOf(who), x, h + (dates ? 44 : 68), dates ? 58 : 66, {c: D.ink(col), m: min(wide, 900) - 70}); if (dates) tight(g, D, dates, x, h + 94, 36, {c: D.ink(col), w: 600, m: min(wide, 900) - 70});
        }
        /** un portrait par image ; dans la boîte longue, le prénom à gauche, le nom et les dates à droite */
        function portrait(g, D, p, x0, x1, who, k) {
            const col = D.PLAYERS[k], ink = D.ink(col), full = D.nameOf(who), dates = [who.by, who.dy].filter(Boolean).join(' – '), m = (x1 - x0) / 2 - 470; p.bg(col); if (m < 200) { someone(g, D, p, 400, x1 - x0, who, col, dates); return; }
            someone(g, D, p, 400, 760, who, col); tight(g, D, who.first || full, (x0 + 20) / 2, 306, 270, {c: ink, m}); tight(g, D, who.last || full, (780 + x1) / 2, dates ? 240 : 306, 270, {c: ink, m}); if (dates) tight(g, D, dates, (780 + x1) / 2, 450, 120, {c: ink, w: 600, m});
        }
        const CROP = {centre: [.5, .5], haut: [.5, 0], bas: [.5, 1], gauche: [0, .5], droite: [1, .5]};
        /** une photo de la base, cadrée comme demandé, ou entière sur un aplat */
        function photo(g, D, im, w, how, k) {
            const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, all = how === 'tout', s = (all ? min : max)(w / iw, 600 / ih), [ax, ay] = CROP[how] || CROP.centre, x = (w - iw * s) * ax, y = (600 - ih * s) * ay; if (all) { g.fillStyle = D.PLAYERS[k]; g.fillRect(0, 0, w, 600); }
            g.drawImage(im, x, y, iw * s, ih * s); if (all) D.box(g, x, y, iw * s, ih * s, {lw: 12, line: BK, fill: ''});
        }
        /** l'image k (0 à 5) dans un cadre w × 600 */
        function picture(g, D, c, k, w, people, media) {
            const x0 = 400 - w / 2, im = c.src === 'photos' ? media?.[`m${k + 1}`] : null; g.save(); g.beginPath(); g.rect(0, 0, w, 600); g.clip(); if (im) { photo(g, D, im, w, c[`f${k + 1}`], k); g.restore(); return; }
            g.translate(-x0, 0); const p = pen(g, D, x0, x0 + w); p.blue = D.C.blue;
            p.cloud = () => { D.outline(g, q => { for (const [x, y, r] of [[-64, 0, 40], [0, -22, 56], [64, 0, 40]]) { q.moveTo(x + r, y); q.arc(x, y, r, 0, 7); } q.rect(-64, 0, 128, 40); }, {union: true, lw: 12, line: BK, fill: WH}); };
            p.stripes = (x, y, r, a, b) => { const e = [-1, -.62, -.22, .22, .62, 1]; g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); for (let i = 0; i < 5; i++) p.box(i % 2 ? b : a, x + e[i] * r, y - r - 20, (e[i + 1] - e[i]) * r, 2 * r + 40); g.restore(); D.outline(g, q => q.arc(x, y, r, 0, 7), {lw: 12, line: BK, fill: ''}); };
            if (c.src === 'portraits' && people[k]) portrait(g, D, p, x0, x0 + w, people[k], k); else IM[k](p, x0, x0 + w, c.src === 'portraits' ? [] : people, g, D); g.restore();
        }

        Object.assign(API.cubes, {
            /** les vignettes des réglages : une des six images, ou la grille des cubes */
            mini(g, D, k, val, w, h) {
                if (k === 'goal' && val === 'x') { D.box(g, 2, 2, w - 4, h - 4, {lw: 3, fill: D.C.pale}); D.txt(g, '?', w / 2, h / 2 + 2, 46); return; }
                if (k === 'goal') { g.save(); g.scale(h / 600, h / 600); picture(g, D, {src: 'dessins'}, Number(val), 600 * w / h, [], {}); g.restore(); D.box(g, 1.5, 1.5, w - 3, h - 3, {lw: 3, fill: ''}); return; }
                const [nx, ny] = {6: [3, 2], 12: [4, 3], 20: [5, 4], 30: [6, 5], longue: [6, 2]}[val] || [4, 3], s = min(92 / nx, 52 / ny), x = (w - nx * s) / 2 - 2, y = (h - ny * s) / 2 - 2; D.box(g, x, y, nx * s, ny * s, {lw: 3, shadow: 5}); for (let i = 1; i < nx; i++) D.line(g, [[x + i * s, y], [x + i * s, y + ny * s]], {w: 2}); for (let i = 1; i < ny; i++) D.line(g, [[x, y + i * s], [x + nx * s, y + i * s]], {w: 2});
            },
            picture,
            draw(g, s, c, v) {
                const {D} = v, C = D.C, z = geo(c), {nx, ny, S, OX, OY, w, h, T, card: m} = z, rw = 600 * nx / ny, people = v.people || [], rolling = v.t < 1 && v.prev?.g?.length === s.g.length, prev = rolling ? v.prev.g : s.g, done = s.over && !rolling, face = {blanc: C.paper, bleu: C.pale, mien: c.boardc || C.blue}[c.board] || C.line;
                const state = k => `${k}${c.src === 'portraits' || k === 5 ? people.map(p => (p?.img ? 1 : 0)).join('') : ''}${v.media?.[`m${k + 1}`] ? 'p' : ''}`, whole = (q, k, x, y, W1, H1) => { q.save(); q.translate(x, y); q.scale(W1 / rw, H1 / 600); picture(q, D, c, k, rw, people, v.media); q.restore(); };
                // ce qui ne bouge pas : le cadre et son ombre, le nom, le modèle
                const base = v.cache(`cubes-${state(s.goal)}-${done}-${s.names[s.goal]}`, q => {
                    if (c.around && c.around !== 'uni') D.motif(q, null, c.around, [0, 0, 1000, z.H], {color: C.mid, step: 26, lw: c.around === 'points' ? 2.4 : 1.6});
                    D.box(q, OX, OY - T, w, h + T, {lw: 7, shadow: 14}); if (T) { const f = done ? C.ok : face, t = v.T(s.names[s.goal]).toLocaleUpperCase(); D.box(q, OX, OY - T, w, T, {lw: 7, fill: f}); tight(q, D, done ? `✓ ${t}` : t, OX + w / 2, OY - T / 2 + 2, v.size(T * .56), {c: D.ink(f), m: w - 40, ls: 1}); }
                    if (z.m) { whole(q, s.goal, m.x, m.y, m.w, m.h); D.box(q, m.x, m.y, m.w, m.h, {lw: 5, fill: ''}); D.eyebrow(q, v.T('Le modèle'), z.long ? 500 : m.x, m.y - 20, v.size(20), {a: z.long ? 'center' : 'left', m: m.w}); }
                }), K = (base.width || 1000) / 1000, memo = base._c || (base._c = {}), pic = k => memo[state(k)] || (memo[state(k)] = D.off(w, h, q => whole(q, k, 0, 0, w, h), K));
                if (done) D.put(g, pic(s.goal), OX, OY); // l'image finie : d'un seul tenant
                else {
                    const put = (k, i, x, y, a, b) => g.drawImage(pic(k), i % nx * S * K, floor(i / nx) * S * K, S * K, S * K, x, y, a, b), many = rolling ? s.g.filter((x, i) => x !== prev[i]).length : 0;
                    for (let i = 0; i < nx * ny; i++) {
                        const x = OX + i % nx * S, y = OY + floor(i / nx) * S; if (prev[i] === s.g[i]) { put(s.g[i], i, x, y, S, S); continue; }
                        // un cube qui tourne : son image se ferme, la suivante s'ouvre
                        const k = many > 1 ? clamp(v.t * 1.7 - (i % nx + floor(i / nx)) / (nx + ny) * .7) : v.t, q = max(.01, abs(cos(PI * smooth(k)))), f = smooth(k) < .5 ? prev[i] : s.g[i], side = prev[i] % 2; g.fillStyle = C.pale; g.fillRect(x, y, S, S); if (side) put(f, i, x + S * (1 - q) / 2, y, S * q, S); else put(f, i, x, y + S * (1 - q) / 2, S, S * q);
                    }
                    const lw = S > 100 ? 6 : 5; for (let i = 1; i < nx; i++) D.line(g, [[OX + i * S, OY], [OX + i * S, OY + h]], {w: lw}); for (let i = 1; i < ny; i++) D.line(g, [[OX, OY + i * S], [OX + w, OY + i * S]], {w: lw});
                }
                D.box(g, OX, OY, w, h, {lw: 7, fill: ''}); if (s.tip != null && !done && !v.print) { const x = OX + (s.tip % nx + .5) * S, y = OY + (floor(s.tip / nx) + .5) * S; D.mark(g, x, y, S / 2 - 9, 'hint', true); }
            },
        });
    }

    /* ═════ 🏃 Jeux de cour, vus de haut ═════
     * Une fiche animée, pas un jeu contre l'ordinateur. s = {turn, step, still, over} ; le seul coup : {a: 'n'} (l'étape suivante). Une scène dit, pour chaque étape
     * et chaque instant t (0 à 1), la place de chacun ; la fin d'une étape est le début de la suivante. still : l'image arrêtée, avec ses flèches.
     * Le terrain est mesuré de -1 à 1 (u : le grand côté, v : le petit) ; c._tall le dresse, pour un téléphone tenu debout. */
    {
        const seg = (t, a, b) => clamp((t - a) / (b - a)), pas = k => { k = clamp(k); const a = .16, q = 2 * a * (1 - a); return k < a ? k * k / q : k > 1 - a ? 1 - (1 - k) ** 2 / q : (k - a / 2) / (1 - a); }, bump = k => (k <= 0 || k >= 1 ? 0 : sin(k * PI)), mid = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)], far = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
        /** le point à la distance d de a, du côté de b */
        const toward = (a, b, d) => { const l = far(a, b) || 1; return [a[0] + (b[0] - a[0]) / l * d, a[1] + (b[1] - a[1]) / l * d]; };
        /** à quelle distance p est du trajet de a à b */
        const aside = (p, a, b) => far(p, mid(a, b, clamp(((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (far(a, b) ** 2 || 1))));
        /** un chemin arrondi qui passe par des points ; k de 0 à 1, on part et on s'arrête en douceur (sauf flat : pour tracer la flèche) */
        function way(p, k, flat) {
            k = flat ? k : pas(k); if (k <= 0) return p[0]; if (k >= 1) return p[p.length - 1]; const S = []; let L = 0;
            for (let i = 0; i < p.length - 1; i++) { const [a, b, c, d] = [p[i - 1] || p[i], p[i], p[i + 1], p[i + 2] || p[i + 1]]; for (let j = i ? 1 : 0; j <= 14; j++) { const t = j / 14, t2 = t * t, t3 = t2 * t, q = [0, 1].map(e => .5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t2 + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t3)); if (S.length) L += far(q, S[S.length - 1]); q.push(L); S.push(q); } }
            const w = k * L; let i = 1; while (i < S.length - 1 && S[i][2] < w) i++; const A = S[i - 1], B = S[i]; return mid(A, B, (w - A[2]) / ((B[2] - A[2]) || 1));
        }
        /** la flèche de a à b, tournée du côté où elle passe entre les autres (L) : de combien ; bow : son milieu */
        const bow = (a, b, e) => [(a[0] + b[0]) / 2 - (b[1] - a[1]) * e / 2, (a[1] + b[1]) / 2 + (b[0] - a[0]) * e / 2];
        const veer = (a, b, L, w, e0 = 0) => { let best = e0, d = -1; for (const n of [0, -.1, .1, -.2, .2, -.3, .3, -.42, .42]) { const e = e0 + n, m = bow(a, b, 2 * e); let q = 1e9; for (let i = 1; i < 16; i++) { const p = mid(mid(a, m, i / 16), mid(m, b, i / 16), i / 16); for (const x of L) q = min(q, far(x, p)); } if (q >= w) return e; if (q > d) { d = q; best = e; } } return best; };
        /** m places bien espacées dans un rectangle du terrain */
        function fill(G, m, u0, u1, v0, v1, seed) {
            const w = (u1 - u0) * G.X, h = (v1 - v0) * G.Y, r = rng(seed); let b = null; for (let co = 1; co <= m; co++) { const ro = ceil(m / co), d = min(w / co, h / ro); if (!b || d > b.d + .01) b = {co, ro, d}; }
            return Array.from({length: m}, (_, i) => { const row = floor(i / b.co), k = row === b.ro - 1 ? m - row * b.co : b.co, sh = b.ro > 1 && k > 1 ? (row % 2 ? .13 : -.13) : 0; return [u0 + (u1 - u0) * (i % b.co + .5 + sh) / k + (r() - .5) * .22 * b.d / G.X, v0 + (v1 - v0) * (row + .5) / b.ro + (r() - .5) * .22 * b.d / G.Y]; });
        }
        const rng = s => { let a = s * 7919 + 17; return () => { a = (a * 48271) % 2147483647; return a / 2147483647; }; }, near = (L, p, not = []) => { let b = -1, d = 1e9; L.forEach((q, i) => { const e = far(q, p); if (!not.includes(i) && e < d) { d = e; b = i; } }); return b; };
        /** m personnes en rangées de per au plus derrière une ligne, à sp points l'une de l'autre : [u, rangée] */
        const rows = (G, m, sp, per = G.rond ? 10 : G.X < 300 ? 12 : 15, wide = G.rond ? .76 : .97) => Array.from({length: m}, (_, i) => { const row = floor(i / per), k = min(per, m - row * per), w = min(wide, sp * (k - 1) / 2 / G.X); return [k < 2 ? 0 : (i % per / (k - 1) * 2 - 1) * w, row]; });

        /* ── les neuf jeux : pad (ce que le terrain a de plus que les places ; 0 : son bord est la limite du jeu), ms (durée de chaque étape), pic (l'instant montré à l'arrêt), prep (les places de départ), scene (tout le monde à l'instant t), lines (le tracé au sol) ──
         * un acteur : {x, y, to (ce qu'il regarde), c (couleur : 0 à 3), pose, n (numéro), sit, tail, it (ce qu'il tient), ring, hit, k (ceux qui se touchent ont le même k)} */
        const half = n => floor(n / 2), ACT = (p, c, o) => ({x: p[0], y: p[1], c, ...o});
        const GAMES = {
            ber: {
                pad: 34, ms: [3600, 2800, 4200, 3000], pic: [0, 0, .3, .3], groups: n => [['Équipe 1', 1, half(n)], ['Équipe 2', 2, half(n)], ...(n % 2 ? [['Le meneur', 0, 1, 'calme']] : [])],
                prep(G) { const h = half(G.n), U = rows(G, h, 112, 99, G.rond ? .94 : .97).map(x => x[0]), m = floor(h / 2); return {h, U, m, home: G.at(U[m], -.87), away: G.at(U[h - 1 - m], .87), C: G.at(0, 0)}; },
                scene(G, k, t) {
                    const {h, U, m, home, away, C} = G.d, z = G.z, A = [], r = 54 * z, n1 = toward(C, home, r), n2 = toward(C, away, r), a0 = atan2(home[1] - C[1], home[0] - C[0]), turn = TAU * smooth(seg(t, .05, .78)), feint = 9 * z * sin(t * 26) * bump(seg(t, .05, .8)), take = seg(t, .82, .96);
                    let P1 = home, P2 = away; if (k === 1) { P1 = mid(home, n1, pas(seg(t, .3, .96))); P2 = mid(away, n2, pas(seg(t, .34, 1))); } if (k === 2) { P1 = [C[0] + cos(a0 + turn) * (r + feint - 28 * z * take), C[1] + sin(a0 + turn) * (r + feint - 28 * z * take)]; P2 = [C[0] - cos(a0 + turn) * (r - feint), C[1] - sin(a0 + turn) * (r - feint)]; } const n0 = toward(C, home, r - 28 * z);
                    if (k === 3) { P1 = mid(n0, home, pas(seg(t, 0, .82))); P2 = way([n2, toward(C, [C[0] + (home[1] - C[1]), C[1] - (home[0] - C[0])], 30 * z), toward(home, C, 66 * z)], seg(t, .05, .95)); }
                    for (const [side, c, V] of [[0, 1, -.87], [1, 2, .87]]) for (let i = 0; i < h; i++) { const nb = side ? h - i : i + 1, run = nb === m + 1, p = run ? (side ? P2 : P1) : G.at(U[i], V), out = run && k === 3 && !side ? G.off(37 * z, 0) : G.off(0, side ? 36 * z : -36 * z), b = k ? 0 : bump(t * (h + 4) / 2.4 - nb / 2.4 + .4), win = k === 3 && !side && t > .84; A.push(ACT(p, c, {to: run && k ? C : G.at(U[i] * .6, 0), n: nb, nx: out[0], ny: out[1], ns: 1 + .5 * b, pose: b > .35 || win ? 'haut' : '', k: run && k > 1 ? 'duel' : '', it: run && !side && (k === 3 || (k === 2 && t > .92)) ? 'beret' : ''})); }
                    const cr = G.at(1, 0, -14, 0); A.push(ACT(cr, 0, {to: C, extra: G.n % 2 ? 0 : 1, pose: k === 1 && t < .5 ? 'haut' : ''}));
                    return {A, hat: k < 2 || (k === 2 && t <= .92) ? C : null, say: k === 1 && t < .75 ? {p: cr, t: ['{n} !', {n: m + 1}]} : null, tag: k ? [] : [[G.tall ? [cr[0], cr[1] - 32 * z - 24] : [cr[0] - 32 * z - 92, cr[1]], 'le meneur'], [[C[0], C[1] + 66], 'le béret']], arr: k === 1 ? [[home, n1], [away, n2]] : k === 2 ? [[n1, n2, .8], [n2, n1, .8]] : k === 3 ? [[n0, toward(home, C, 34 * z)]] : [], big: k === 3 && t > .84 ? [G.at(0, 0), 'un point !'] : null};
                },
                lines: (G, L) => L.ends(G.rond ? .6 : .66),
            },
            pri: {
                pad: -12, ms: [2600, 5600, 3800, 7600], pic: [0, 0, 0, .52], groups: n => [['Équipe 1', 1, half(n)], ['Équipe 2', 2, half(n)], ...(n % 2 ? [['L’arbitre', 0, 1, 'calme']] : [])],
                prep(G) {
                    const h = half(G.n), PA = fill(G, h, -.66, -.07, -.9, .9, 3).map(q => G.at(...q)), PB = fill(G, h, .07, .66, -.9, .9, 8).map(q => G.at(...q)), a0 = near(PA, G.at(-.1, .1)), b0 = near(PB, G.at(.5, -.8)), b1 = near(PB, G.at(.25, 0), [b0]), a1 = near(PA, G.at(-.3, .4), [a0]), a2 = h > 2 ? near(PA, G.at(-.62, .5), [a0, a1]) : a0;
                    const z = G.z, C = G.at(0, 0), from = p => toward(p, C, 32 * z), go = (a, b, e) => { const n = toward(b, a, 34 * z), m = from(a); return [m, n, veer(m, n, [...PA, ...PB].filter(q => q !== a && q !== b), 34 * z, e), 'balle']; };
                    return {h, PA, PB, a0, a1, a2, b0, b1, shot: go(PA[a0], PB[b0]), back: go(PB[b1], PA[a1], -.12), jailB: G.at(-.86, -.4), jailA: G.at(.86, .4), over: [PB[b0], G.at(.4, -1, 0, -46), G.at(-.4, -1, 0, -46), G.at(-.86, -.4)], under: [PA[a2], G.at(-.35, 1, 0, 46), G.at(.45, 1, 0, 46), G.at(.86, .4)]};
                },
                scene(G, k, t) {
                    const {PA, PB, a0, a1, a2, b0, b1, jailB, jailA, over, under, shot, back} = G.d, A = [], z = G.z, C = G.at(0, 0), hand = (p, q) => toward(p, q, 32 * z), sway = (p, i, f = 1) => { const e = bump(t) * 7 * f; return [p[0] + sin(t * 9 + i * 2) * e, p[1] + cos(t * 7 + i * 3) * e]; };
                    let pb0 = k > 1 ? jailB : PB[b0], pa2 = PA[a2], ball = null, hit = null; if (k === 1) pb0 = t < .36 ? PB[b0] : way(over, seg(t, .42, 1)); if (k === 3) { pb0 = t < .7 ? jailB : way([...over].reverse(), seg(t, .7, 1)); pa2 = t < .68 ? PA[a2] : way(under, seg(t, .72, 1)); }
                    const fly = (a, b, s, lift) => ({p: mid(a, b, s), h: bump(s) * lift}), H = {a0: hand(PA[a0], C), a1: hand(PA[a1], C), b1: hand(PB[b1], C), jail: hand(jailB, C), low: mid(PA[a2], jailB, .16)};
                    if (k === 0) ball = {p: H.a0, h: 0}; if (k === 1) ball = t < .1 ? {p: H.a0, h: 0} : t < .34 ? fly(H.a0, PB[b0], seg(t, .1, .34), 40) : {p: way([PB[b0], mid(PB[b0], PB[b1], .5), H.b1], seg(t, .34, .62)), h: bump(seg(t, .34, .5)) * 16};
                    if (k === 2) ball = t < .16 ? {p: H.b1, h: 0} : t < .52 ? fly(H.b1, H.a1, seg(t, .16, .52), 60) : {p: H.a1, h: 0}; if (k === 3) ball = t < .05 ? {p: H.a1, h: 0} : t < .22 ? fly(H.a1, H.b1, seg(t, .05, .22), 40) : t < .3 ? {p: H.b1, h: 0} : t < .5 ? fly(H.b1, H.jail, seg(t, .3, .5), 95) : t < .56 ? {p: H.jail, h: 0} : t < .67 ? fly(H.jail, PA[a2], seg(t, .56, .67), 20) : {p: way([PA[a2], H.low], seg(t, .67, .8)), h: 0};
                    if (k === 1) hit = [PB[b0], seg(t, .34, .5)]; if (k === 3) hit = [PA[a2], seg(t, .67, .8)];
                    PA.forEach((p, i) => A.push(ACT(i === a2 && k === 3 ? pa2 : k === 3 && i === a2 ? pa2 : (i === a0 && k < 2) || i === a1 || i === a2 ? p : sway(p, i), 1, {to: ball.p, pose: (k === 0 && i === a0) || (k === 1 && i === a0 && t < .3) || (i === a1 && ((k === 2 && t > .3) || (k === 3 && t < .1))) ? 'haut' : '', k: i === a2 ? 'touche' : ''})));
                    PB.forEach((p, i) => A.push(ACT(i === b0 ? pb0 : i === b1 ? p : sway(p, i + 40), 2, {to: ball.p, pose: (i === b1 && ((k === 1 && t > .5) || (k === 2 && t < .3) || (k === 3 && t > .15 && t < .45))) || (i === b0 && k === 3 && t > .36 && t < .64) ? 'haut' : ''})));
                    if (G.n % 2) A.push(ACT(G.at(1, 0, 36, 0), 0, {to: ball.p}));
                    return {A, ball, hit, tag: (G.tall ? [G.at(-.86, .6), G.at(.86, -.6)] : G.rond ? [G.at(-.86, 1, -46, 40), G.at(.86, -1, 46, -30)] : [G.at(-.86, 1, 0, 34), G.at(.86, -1, 0, -22)]).map(p => [p, 'prison']), arr: k === 1 ? [shot, [over]] : k === 2 ? [back] : k === 3 ? [[toward(jailB, PA[a2], 44 * z), toward(PA[a2], jailB, 34 * z), 0, 'balle'], [[...over].reverse()], [under]] : []};
                },
                lines: (G, L) => { L.sides(.72); L.line([0, -1.4], [0, 1.4]); },
            },
            epe: {
                pad: 44, ms: [2600, 5200, 3000, 5600], pic: [0, 0, 1, 0], groups: n => [['L’épervier', 1, 1], ['Ceux qui traversent', 2, n - 1]],
                prep(G) { const R = rows(G, G.n - 1, 104), m = max(...R.map(x => x[1])), V = R.map(x => [.89, .79, .7][m] - (G.rond ? .04 : 0) + x[1] * (m > 1 ? .17 : .2)), U = R.map(x => x[0]), row = U.map((u, i) => [u, R[i][1] * 9]), c0 = near(row, [-.24, 0]), c1 = near(row, [.26, 0], [c0]), c2 = near(row, [.66, 0], [c0, c1]); return {U, V, R, c0, c1, c2}; },
                scene(G, k, t) {
                    const {U, V, R, c0, c1, c2} = G.d, z = G.z, A = [], C = G.at(0, 0), s56 = 64 * z, p0 = G.at(-.2, .12), p1 = G.at(.24, -.1), e0 = toward(p0, C, 42 * z), e1 = toward(p1, C, 42 * z), slot = j => G.at(0, 0, j * s56, 0), q = k < 3 ? 0 : t < .5 ? pas(seg(t, .12, .5)) * .16 : .16, link = j => G.at(q, 0, j * s56, 0), up = G.at(0, -1), dn = G.at(0, 1);
                    let E = C; if (k === 1) E = t < .46 ? mid(C, e0, pas(seg(t, .2, .46))) : mid(e0, e1, pas(seg(t, .5, .7))); if (k === 2) E = mid(e1, slot(0), pas(seg(t, .05, .6))); if (k === 3) E = link(0); const joined = k === 3 || (k === 2 && t > .62);
                    A.push(ACT(E, 1, {to: k < 2 ? dn : up, pose: joined ? 'cote' : k === 0 || (k === 1 && t < .3) ? 'cote' : 'tend', k: 'chaine', ring: 1}));
                    U.forEach((u, i) => {
                        const a = G.at(u, V[i]), b = G.at(u, -V[i]), s = u === 0 ? (i % 2 ? 1 : -1) : u < 0 ? -1 : 1, d = .05 * (i % 3) + R[i][1] * .13; let p = a, o = {to: C};
                        if (i === c0 || i === c1) { const g0 = i === c0 ? p0 : p1, tc = i === c0 ? .46 : .7, j = i === c0 ? -1 : 1; if (k === 1) { p = way([a, g0], seg(t, .2, tc)); } if (k === 2) p = mid(g0, slot(j), pas(seg(t, .05, .6))); if (k === 3) p = link(j); o = {to: k < 2 ? C : up, k: 'chaine', pose: joined ? 'cote' : '', hit1: k === 1 ? seg(t, tc, tc + .14) : 0}; }
                        else if (i === c2 && k === 3) { p = t < .5 ? way([b, link(2)], seg(t, .14, .5)) : link(2); o = {to: up, k: 'chaine', pose: t > .52 ? 'cote' : '', hit1: seg(t, .5, .64)}; }
                        else if (k === 1) p = way([a, G.at(s * (.3 + .7 * abs(u)), 0), b], seg(t, .2 + d, .72 + d * .75)); else if (k === 2) p = b; else if (k === 3) { p = way([b, G.at(u < .16 ? -1 + (u + 1) * .68 : .52 + (u - .16) * .57, 0), a], seg(t, .14 + d, .68 + d * .8)); }
                        A.push(ACT(p, 2, o));
                    });
                    const free = U.map((u, i) => i).filter(i => ![c0, c1, c2].includes(i) && !R[i][1] && abs(U[i] - (k === 3 ? .05 : 0)) > (k === 3 ? .39 : 168 / G.X)), pick = free.filter((_, j) => free.length < 6 || j % ceil(free.length / 5) === 0);
                    return {A, say: (k === 1 || k === 3) && t < .2 ? {p: G.tall && k === 3 ? link(-1) : E, t: ['Épervier, sortez !', {}]} : null, tag: k === 0 ? [[[G.CX, G.CY + 58 * z], 'l’épervier']] : [], arr: k === 1 ? pick.map(i => [G.at(U[i], .56), G.at(U[i], -.56)]) : k === 3 ? pick.map(i => [G.at(U[i], -.56), G.at(U[i], .56)]) : []};
                },
                lines: (G, L) => L.ends(.62),
            },
            gen: {
                pad: 44, ms: [3600, 5600, 4600, 5600], pic: [.45, 0, 0, 1], groups: n => [['Les gendarmes', 1, max(2, round(n / 3))], ['Les voleurs', 2, n - max(2, round(n / 3))]],
                prep(G) {
                    const g = max(2, round(G.n / 3)), r = G.n - g, z = G.z, PC = G.at(...(G.rond ? [-.5, -.4] : G.X < 300 ? [-.55, -.5] : [-.66, -.5])), rp = max(66, 34 * z * sqrt(r) + 23 * z), u0 = G.rond ? .06 : G.X < 300 ? .1 : -.2, hide = fill(G, r, u0, 1, -.96, .96, 6), H = hide.map(q => G.at(...q)), start = hide.map(([u, v]) => G.at(u0 + (u - u0) * (G.X < 310 ? .8 : .5), v * .58)), post = fill(G, g, -1, -.36, G.rond ? .16 : .32, 1, 4).map(q => G.at(...q));
                    const v0 = near(H, G.at(-.05, -.2)), v1 = near(H, G.at(-.2, .75), [v0]), v2 = near(H, G.at(.8, -.6), [v0, v1]), slot = H.map((_, j) => { const a = j * 2.4 - 2.79, d = 34 * z * sqrt(j + .45); return [PC[0] + cos(a) * d, PC[1] + sin(a) * d]; });
                    const dx = G.CX - PC[0], dy = G.CY - PC[1], ring = post.map((_, j) => { const a = (G.rond ? atan2(dy, dx) : atan2(sign(dy), sign(dx))) + (j - (g - 1) / 2) * min(.8, G.rond ? 3.6 / g : 2.9 / (g - 1)); return [PC[0] + cos(a) * (rp + 40 * z), PC[1] + sin(a) * (rp + 40 * z)]; }), guard = toward(PC, G.at(.2, .1), rp + 40 * z), p0 = near(post, G.at(-.4, .2)), p1 = near(post, G.at(-.4, .8), [p0]), cost = (a, b) => far(post[a], H[v0]) + far(post[b], H[v1]), [g0, g1] = cost(p1, p0) < cost(p0, p1) ? [p1, p0] : [p0, p1]; // chacun court après le voleur le plus proche
                    // les gendarmes en patrouille : là où il y a le plus de place entre les voleurs
                    const seen = [...H, guard], patrol = post.map(() => { let b = null, d = -1; for (let i = 0; i < 260; i++) { const q = G.at(-.3 + (i % 20) / 19 * 1.2, -.9 + floor(i / 20) / 12 * 1.8), e = min(far(q, PC) - rp - 40 * z, ...seen.map(x => far(x, q))); if (e > d) { d = e; b = q; } } seen.push(b); return b; });
                    const but = (...n) => [...post, ...H].filter(q => !n.includes(q)), q2 = toward(PC, H[v2], rp + 16 * z), run = (a, b) => { const e = toward(b, a, 40 * z); return [a, e, veer(a, e, but(a, b), 34 * z)]; }, home = [toward(H[v0], PC, 40 * z), toward(PC, H[v0], rp)], free = [toward(H[v2], q2, 34 * z), q2]; home.push(veer(...home, but(H[v0]), 34 * z, .18)); free.push(veer(...free, [...patrol.filter((_, j) => j !== g0), guard, ...H.filter((_, j) => ![v0, v1, v2].includes(j))], 34 * z, -.18));
                    return {g, r, PC, rp, H, start, post, v0, v1, v2, slot, ring, guard, g0, g1, patrol, chase: [run(post[g0], H[v0]), run(post[g1], H[v1]), home], free, rank: [v0, v1, ...H.map((_, i) => i).filter(i => i !== v0 && i !== v1)]};
                },
                scene(G, k, t) {
                    const {g, PC, rp, H, start, post, v0, v1, v2, slot, ring, guard, g0, g1, patrol, rank, chase: hunt, free} = G.d, z = G.z, A = [], mill = (p, i) => { const e = 11 * bump(t); return [p[0] + sin(t * 8 + i * 1.7) * e, p[1] + cos(t * 6 + i * 2.3) * e]; }, C = G.at(.2, 0);
                    // deux poursuites : le voleur fuit, le gendarme le rattrape, ils reviennent ensemble
                    const run0 = [H[v0], mid(H[v0], G.at(.1, -.5), .7), toward(mid(H[v0], G.at(.3, -.1), .8), PC, 6)], run1 = [H[v1], mid(H[v1], G.at(.4, .7), .55), mid(H[v1], G.at(.3, .3), .7)], c0 = run0[2], c1 = run1[2], in0 = slot[0], in1 = slot[1], door = toward(PC, C, rp * .5);
                    const chase = (from, run, c) => [from, mid(from, run[0], .75), toward(c, run[1], 42 * z)];
                    for (let j = 0; j < g; j++) {
                        let p = post[j], o = {to: k === 0 && t < .8 ? G.at(-1, 1) : C, pose: k === 0 && t < .8 ? 'haut' : ''}; const me = j === g0 ? 0 : j === g1 ? 1 : -1, rest = me === 0 ? guard : patrol[j];
                        if (k === 1) { if (me >= 0) { const run = me ? run1 : run0, c = me ? c1 : c0, tc = me ? .5 : .42, w = chase(post[j], run, c); p = t < tc ? way(w, seg(t, .02, tc)) : way([w[2], rest], seg(t, tc + .08, 1)); o = {to: me ? H[v1] : H[v0], pose: t < tc + .06 ? 'tend' : '', k: `prise${me}`}; } else p = way([post[j], rest], seg(t, .05, .7)); }
                        if (k === 2) { p = mill(rest, j); if (me === 0) { const q = toward(guard, H[v2], 60 * z); p = t < .4 ? way([guard, q], seg(t, .15, .4)) : way([q, guard], seg(t, .6, 1)); } o = {to: H[v2], k: me === 0 ? 'garde' : ''}; }
                        if (k === 3) { p = way([rest, ring[j]], seg(t, .1 + .02 * j, .72)); o = {to: PC}; }
                        A.push(ACT(p, 1, o));
                    }
                    H.forEach((h, i) => {
                        const me = i === v0 ? 0 : i === v1 ? 1 : -1; let p = h, o = {to: PC}; if (k === 0) { p = way([start[i], h], seg(t, .08 + .03 * (i % 5), .86)); o.to = h; }
                        if (k === 1) { if (me >= 0) { const run = me ? run1 : run0, tc = me ? .5 : .42; p = t < tc ? way(run, seg(t, .06, tc)) : way([run[2], door, me ? in1 : in0], seg(t, tc + .08, 1)); o = {to: C, k: `prise${me}`, hit1: seg(t, tc, tc + .12)}; } else p = mill(h, i); }
                        if (k === 2) { if (me >= 0) { p = t < .5 ? (me ? in1 : in0) : way([me ? in1 : in0, door, h], seg(t, .5 + .05 * me, 1)); o = {to: H[v2]}; } else if (i === v2) { const q = toward(PC, h, rp + 16 * z); p = t < .46 ? way([h, bow(h, q, free[2]), q], seg(t, .04, .46)) : way([q, mid(mid(h, q, .5), G.at(.1, .2), .3), h], seg(t, .56, 1)); o = {to: PC, pose: t > .4 && t < .56 ? 'tend' : '', k: 'garde', hit1: seg(t, .46, .6)}; } else p = mill(h, i); }
                        if (k === 3) { const j = rank.indexOf(i); p = way([h, slot[j]], seg(t, .5 * j / H.length, .4 + .5 * j / H.length)); o = {to: C}; }
                        A.push(ACT(p, 2, o));
                    });
                    return {A, say: k === 2 && t > .46 && t < .8 ? {p: H[v2] && A[g + v2] ? [A[g + v2].x, A[g + v2].y] : C, t: ['Délivrés !', {}]} : null, tag: k === 3 ? [] : [[[PC[0], PC[1] + rp * .6], 'prison']], big: k === 3 && t > .8 ? [G.tall ? G.at(.25, 0) : G.at(.1, .5), 'on échange les rôles'] : null, arr: k === 1 ? hunt : k === 2 ? [free] : []};
                },
                lines: (G, L) => L.ring(G.d.PC, G.d.rp),
            },
            coi: {
                pad: 44, ms: [2600, 3600, 3800, 3000], pic: [0, 0, 0, 0], groups(n) { const G = max(1, round(n / 5)); return Array.from({length: G}, (_, i) => [['Groupe {n}', {n: i + 1}], i + 1, floor(n / G) + (i < n % G ? 1 : 0)]); },
                prep(G) {
                    const S = GAMES.coi.groups(G.n).map(x => x[2] - 1), z = G.z, X = G.X + G.pad, Y = G.Y + G.pad, e = 20 * z + 12;
                    // k coins autour d'un centre : leurs directions, et la place qu'ils prennent
                    const star = k => { const a0 = {3: -PI / 2, 4: PI / 4, 5: -PI / 2, 6: 0}[k] || 0, A = Array.from({length: k}, (_, j) => [cos(a0 + j / k * TAU), sin(a0 + j / k * TAU)]), span = e => [min(...A.map(p => p[e])), max(...A.map(p => p[e]))], [y0, y1] = span(1); return {A, w: span(0)[1], h: (y1 - y0) / 2, dy: G.rond ? 0 : -(y0 + y1) / 2}; };
                    // dans un terrain rond, les groupes se mettent en rond ; ailleurs, une case par groupe, sur une, deux ou trois rangées : la disposition qui les fait les plus grands
                    let b = null; const q = S.length, sn = q > 1 ? sin(PI / q) : 1; if (G.rond) b = {R: (q > 1 ? X * sn / (1 + sn) : X) - 54 * z - 8, Q: S.map((_, i) => (q > 1 ? [cos(i / q * TAU - (q === 2 ? 0 : PI / 2)) * X / (1 + sn), sin(i / q * TAU - (q === 2 ? 0 : PI / 2)) * X / (1 + sn)] : [0, 0]))};
                    else for (const rows of {1: [[1]], 2: [[2], [1, 1]], 3: [[3], [2, 1]], 4: [[2, 2]], 5: [[3, 2]], 6: [[3, 3], [2, 2, 2]]}[q]) { const w = X / max(...rows), h = Y / rows.length, R = min(...S.map(m => { const q = star(m); return min((w - e) / q.w, (h - e) / q.h) - 34 * z; })); if (!b || R > b.R) b = {R, Q: rows.flatMap((n, r) => Array.from({length: n}, (_, i) => [(2 * i + 1 - n) * w, (2 * r + 1 - rows.length) * h]))}; }
                    return {S, R: b.R, zmax: b.R / 116, Q: S.map((k, i) => { const q = star(k), on = (r, [x, y] = [0, 0]) => { const [u, v] = G.off(b.Q[i][0] + x * r, b.Q[i][1] + y * r + q.dy * (b.R + 34 * z)); return [G.CX + u, G.CY + v]; }; return {c: on(0), k, P: q.A.map(p => on(b.R, p)), T: q.A.map(p => on(b.R + 34 * z, p))}; })};
                },
                scene(G, k, t) {
                    const A = [], arr = [], z = G.z, side = (a, b, d) => { const l = far(a, b) || 1, m = mid(a, b, .5); return [a, [m[0] - (b[1] - a[1]) / l * d, m[1] + (b[0] - a[0]) / l * d], b]; };
                    G.d.Q.forEach(({c, k: q, P}, gi) => {
                        const col = gi + 1, d = gi * .03, a = gi % q, b = (a + 1) % q, e = (a + 2) % q, w = 20 * z, hold = k > 1 ? {[a]: b, [b]: a} : {}; // a et b ont échangé leurs places à la 2e étape
                        for (let i = 0; i < q; i++) {
                            let p = P[hold[i] ?? i], o = {to: c}; if (k === 1 && i === a) p = way(side(P[a], P[b], w), seg(t, .16 + d, .72 + d)); if (k === 1 && i === b) p = way(side(P[b], P[a], w), seg(t, .16 + d, .72 + d)); if (k === 0 && (i === a || i === b)) o = {to: P[i === a ? b : a], pose: t > .5 ? 'bras' : ''};
                            const stop = mid(P[b], P[e], .5), stop2 = [stop[0] + (c[0] - stop[0]) * .24, stop[1] + (c[1] - stop[1]) * .24];
                            if (k === 2 && i === e) p = way(side(P[e], P[b], w), seg(t, .14 + d, .74 + d)); if (k === 3 && i === e) p = P[b]; if (k === 2 && i === a) { p = way([P[b], stop2], seg(t, .26 + d, .72 + d)); if (t > .74 + d) o = {to: P[e], pose: 'haut'}; } if (k === 3 && i === a) { p = way([stop2, c], seg(t, .12, .62)); o = {to: P[e], ring: t > .5 ? 1 : 0}; }
                            A.push(ACT(p, col, o));
                        }
                        let p = c, o = {to: k ? P[b] : [c[0] + cos(t * 5 - 1.5) * 50, c[1] + sin(t * 5 - 1.5) * 50], ring: 1}; if (k === 1) { const u = mid(c, P[a], .42); p = t < .5 ? way([c, u], seg(t, .22 + d, .48 + d)) : way([u, c], seg(t, .56 + d, .96)); o.to = P[a]; } if (k === 2) p = way([c, P[e]], seg(t, .16 + d, .5 + d)); if (k === 3) { p = P[e]; o = {to: c, ring: t > .5 ? 0 : 1}; }
                        A.push(ACT(p, col, o)); const g = 30 * z; if (k === 1) arr.push([toward(P[a], P[b], g), toward(P[b], P[a], g), 0, 'deux']); if (k === 2) arr.push([toward(c, P[e], g), toward(P[e], c, g)], [toward(P[e], P[b], g), toward(P[b], P[e], g), .16]); if (k === 3) { const m0 = mid(P[b], P[e], .5), m = [m0[0] + (c[0] - m0[0]) * .24, m0[1] + (c[1] - m0[1]) * .24]; if (far(m, c) > 60 * z) arr.push([toward(m, c, g), c]); }
                    });
                    return {A, arr};
                },
                lines: (G, L) => G.d.Q.forEach(q => { q.P.forEach((p, i) => L.dash(p, q.P[(i + 1) % q.P.length])); q.T.forEach(p => L.post(p)); }),
            },
            que: {
                pad: -14, ms: [2600, 7000, 5600], pic: [0, 0, 1], groups: n => [['Tout le monde', 1, n]],
                prep(G) {
                    const n = G.n, rho = n < 10 ? [.32, .76] : [.24, .52, .78], sum = rho.reduce((a, b) => a + b), cnt = rho.map(r => max(1, round(n * r / sum))); cnt[cnt.length - 1] += n - cnt.reduce((a, b) => a + b); const P = []; cnt.forEach((m, k) => { for (let j = 0; j < m; j++) P.push({r: rho[k], a: j / m * TAU + k * .7, d: k % 2 ? -1 : 1, k}); });
                    const pos = (i, t) => { const q = P[i], a = q.a + q.d * .82 / q.r * pas(t); return G.pol(a, q.r); }, lost = new Map(), S = max(2, floor(n * .42)), last = [];
                    for (let s = 0; s < S; s++) { const ts = .16 + .7 * s / S, W = P.map((_, i) => pos(i, ts)); let b = null; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j && P[i].k !== P[j].k && !lost.has(i) && !lost.has(j) && last[last.length - 1] !== i) { const e = far(W[i], W[j]); if (!b || e < b.e) b = {i, j, e}; } if (b) { lost.set(b.j, {t: ts, by: b.i}); last.push(b.i); } }
                    const win = [...lost.values()].map(x => x.by).find(i => !lost.has(i)) ?? 0, end = P.map((_, i) => pos(i, 1)), C = G.at(0, 0), others = P.map((_, i) => i).filter(i => i !== win).sort((a, b) => atan2((end[a][1] - C[1]) / G.H, (end[a][0] - C[0]) / G.W) - atan2((end[b][1] - C[1]) / G.H, (end[b][0] - C[0]) / G.W)), out = [];
                    // autour du terrain, à distances égales, dans l'ordre où ils sont
                    const E = Array.from({length: 361}, (_, i) => { return toward(G.edge(i / 360 * TAU - PI), C, -34 * G.z); }), D = [0]; for (let i = 1; i <= 360; i++) D.push(D[i - 1] + far(E[i], E[i - 1])); const A0 = p => atan2((p[1] - C[1]) / G.H, (p[0] - C[0]) / G.W); let best = null;
                    const slots = sh => others.map((_, j) => { const w = ((j + sh) / others.length % 1) * D[360]; let i = 1; while (i < 360 && D[i] < w) i++; return E[i]; }); for (let s = 0; s < 12; s++) { const Q = slots(s / 12).sort((a, b) => A0(a) - A0(b)), e = others.reduce((x, o, j) => x + far(end[o], Q[j]), 0); if (!best || e < best.e) best = {e, Q}; } others.forEach((o, j) => { out[o] = best.Q[j]; });
                    return {P, pos, lost, win, end, out, C};
                },
                scene(G, k, t) {
                    const {P, pos, lost, win, end, out, C} = G.d, A = [], z = G.z, fly = [], got = i => [...lost.values()].filter(x => x.by === i && (k === 2 || (k === 1 && t > x.t + .05))).length;
                    P.forEach((q, i) => {
                        let p = pos(i, k === 1 ? t : k ? 1 : 0); const L = lost.get(i), ahead = pos(i, .02), o = {to: k ? C : [p[0] * 2 - C[0], p[1] * 2 - C[1]], tail: 1, w: t * (k === 1 ? 22 : 9) + i}; if (k < 2) o.to = k ? pos(i, min(1, t + .04)) : [p[0] + (ahead[0] - p[0]) * 9, p[1] + (ahead[1] - p[1]) * 9];
                        if (L && k) { o.tail = k === 1 && t < L.t ? 1 : 0; if (k === 1 && t >= L.t && t < L.t + .05) fly.push([p, pos(L.by, t), seg(t, L.t, L.t + .05)]); o.hit1 = k === 1 ? seg(t, L.t, L.t + .1) : 0; } o.got = got(i);
                        if (k === 2) { if (i === win) { p = way([p, C], seg(t, .3, .7)); o.to = G.at(0, 1); o.pose = t > .72 ? 'haut' : ''; o.got = got(i) + round(4 * seg(t, .3, .6)); } else { const d = L ? .02 : .3 + .02 * (i % 6); p = way([end[i], out[i]], seg(t, d, d + .46)); o.to = C; if (t > d) o.got = 0; if (!L && t > d) { o.tail = 0; if (t < d + .07) fly.push([end[i], C, seg(t, d, d + .07)]); } if (t > .86) o.pose = i % 2 ? 'haut' : ''; } }
                        A.push(ACT(p, 1, o));
                    });
                    return {A, fly, big: k === 2 && t > .74 ? [[C[0], C[1] + 62 * z], 'gagné !'] : null, tag: k === 0 ? [[G.tall ? [G.CX, 34] : [G.CX, G.H - 34], 'un foulard dans le dos']] : [], arr: k === 1 ? P.map((q, i) => i).filter(i => i % (G.n > 14 ? 4 : 2) === 0).map(i => [toward(pos(i, 0), pos(i, .2), 32 * z), toward(pos(i, .44), pos(i, .3), 10), P[i].d * .12]) : []};
                },
                lines: () => {},
            },
            dix: {
                pad: -12, ms: [2400, 5600, 4600, 6400], pic: [0, 0, 0, .8], groups: n => [['Équipe 1', 1, half(n)], ['Équipe 2', 2, half(n)], ...(n % 2 ? [['L’arbitre', 0, 1, 'calme']] : [])],
                prep(G) {
                    const h = half(G.n), st = h < 5 ? 1 : round(h * .38), A = (j, r) => j / h * TAU + (r ? PI / h : 0) + .35, go = [0, 1, 2, 3].map(i => i * st % h), a = i => G.at(cos(A(i)) * .78, sin(A(i)) * .78), b = i => G.at(cos(A(i, 1)) * .46, sin(A(i, 1)) * .46), from = a(go[3]), all = i => Array.from({length: h}, (_, j) => i(j)), Y = all(b), next = i => (i + st) % h; // l'interception : une vraie passe, assez longue pour se voir, et personne entre la balle et celui qui l'attrape
                    const seen = q => [...all(a), ...Y].every(p => p === q || far(p, from) < 1 || far(p, q) < 1 || aside(p, from, q) > 28 * G.z), cut = Y.map((q, i) => [far(q, from) + (far(q, from) < 200 ? 1e3 : 0) + (seen(q) ? 0 : 1e4), i]).sort((x, y) => x[0] - y[0])[0][1], B = [cut]; for (let i = 0; i < 8; i++) B.push(next(B[i])); const C = G.at(0, 0), throws = [0, 1, 2].map(i => { const P = a(go[i]), Q = a(go[i + 1]), m = toward(toward(P, C, 32 * G.z), Q, 18 * G.z), n = toward(Q, P, 32 * G.z); return [m, n, veer(m, n, [...all(a), ...Y].filter(q => far(q, P) > 1 && far(q, Q) > 1), 34 * G.z, .1), 'balle', i + 1]; });
                    return {h, go, a, b, A, B, C, throws};
                },
                scene(G, k, t) {
                    const {h, go, A: ang, B, C, throws} = G.d, A = [], z = G.z, sway = (i, r) => .15 / h * 7 * sin(t * TAU + i * 2.1) * bump(t) * (r ? -1 : 1), pa = i => { const a = ang(i) + sway(i) * .5; return G.at(cos(a) * .78, sin(a) * .78); }, pb = i => { const a = ang(i, 1) + sway(i, 1); return G.at(cos(a) * .46, sin(a) * .46); }, hand = p => toward(p, C, 32 * z);
                    let ball = {p: hand(pa(go[0])), h: 0}, nb = '', who = ['a', go[0]]; const pass = (P, w, t0, dt, gap, from) => { for (let i = 0; i < P.length - 1; i++) { const s = t0 + i * gap; if (t >= s) { const e = seg(t, s, s + dt); who = [w, P[i + (e >= 1 ? 1 : 0)], P[i + 1]]; ball = {p: mid(hand((w === 'a' ? pa : pb)(P[i])), hand((w === 'a' ? pa : pb)(P[i + 1])), e), h: bump(e) * 55}; if (e >= 1) nb = from + i; else if (i) nb = from + i - 1; } } };
                    if (k === 1) pass(go, 'a', .08, .2, .3, 1); if (k === 2) { ball.p = hand(pa(go[3])); who = ['a', go[3]]; if (t > .1) { const e = seg(t, .1, .32); ball = {p: mid(hand(pa(go[3])), hand(pb(B[0])), e), h: bump(e) * 45}; who = ['b', B[0], B[0]]; } if (t > .32) nb = t < .74 ? 0 : 1; if (t > .56) { const e = seg(t, .56, .74); ball = {p: mid(hand(pb(B[0])), hand(pb(B[1])), e), h: bump(e) * 45}; who = ['b', B[e >= 1 ? 1 : 0], B[1]]; } }
                    if (k === 3) { ball.p = hand(pb(B[1])); who = ['b', B[1]]; nb = 4; pass(B.slice(1, 8), 'b', .04, .09, .135, 5); if (t > .93) { ball = {p: mid(hand(pb(B[7])), hand(pa(go[0])), seg(t, .93, 1)), h: bump(seg(t, .93, 1)) * 50}; who = ['a', go[0]]; } }
                    for (let i = 0; i < h; i++) A.push(ACT(pa(i), 1, {to: ball.p, pose: who[0] === 'a' && (who[1] === i || who[2] === i) ? 'haut' : ''})); for (let i = 0; i < h; i++) A.push(ACT(pb(i), 2, {to: ball.p, pose: who[0] === 'b' && (who[1] === i || who[2] === i) ? 'haut' : k < 3 && who[0] === 'a' ? 'tend' : ''}));
                    if (G.n % 2) A.push(ACT(G.at(0, -1, 0, -48), 0, {to: ball.p}));
                    return {A, ball, big: k === 3 && t > .85 ? [C, 'un point !'] : nb !== '' ? [[G.CX - G.off(G.X, G.Y).map(abs)[0] + 54, G.CY - G.off(G.X, G.Y).map(abs)[1] - (G.tall ? 34 : 42)], String(nb), 56] : null, arr: k === 1 ? throws : k === 2 ? [[hand(pa(go[3])), toward(pb(B[0]), pa(go[3]), 30 * z), 0, 'balle']] : []};
                },
                lines: () => {},
            },
            pou: {
                pad: 44, ms: [3200, 5200, 4400, 5000], pic: [0, 0, .3, 1], groups: n => { const m = floor(n / 3), r = n % 3; return [['Les poules', 1, m + (r > 0 ? 1 : 0)], ['Les vipères', 3, m + (r > 1 ? 1 : 0)], ['Les renards', 2, m]]; },
                prep(G) {
                    const S = GAMES.pou.groups(G.n), z = G.z, C = (G.rond ? [[0, -.58], [.54, .3], [-.54, .3]] : [[0, -.56], [G.X < 300 ? .66 : .74, .54], [G.X < 300 ? -.66 : -.74, .54]]).map(q => G.at(...q)), rc = max(56, 33 * z * sqrt(max(...S.map(x => x[2])) - .5) + 36 * z), P = S.map((x, j) => Array.from({length: x[2]}, (_, i) => { const a = i * 2.4 + j, d = 34.5 * z * sqrt(i + (x[2] > 1 ? .55 : 0)); return [C[j][0] + cos(a) * d, C[j][1] + sin(a) * d]; }));
                    const prey = j => (j + 1) % 3, hunt = P.map((L, j) => near(L, C[prey(j)])), bait = P.map((L, j) => near(P[prey(j)], C[j], [hunt[prey(j)]])), jail = P.map((_, j) => toward(C[j], C[prey(j)], rc + 30 * z)), save = near(P[0], C[2], [hunt[0], bait[2]]), rescue = save < 0 ? hunt[0] : save;
                    return {S, C, rc, P, prey, hunt, bait, jail, rescue, meet: P.map((_, j) => mid(C[prey(j)], C[j], .5))};
                },
                scene(G, k, t) {
                    const {S, C, rc, P, prey, hunt, bait, jail, rescue, meet} = G.d, z = G.z, A = [], O = G.at(0, 0), hop = (p, i) => { const e = 5 * bump(t); return [p[0] + sin(t * 11 + i * 2.2) * e, p[1] + cos(t * 9 + i * 1.4) * e]; }, all = S[1][2], a0 = atan2(C[1][1] - C[0][1], C[1][0] - C[0][0]), R = rc + 30 * z, step = min(TAU / all, 56 * z / R), slot = i => { const q = (i + 1 >> 1) * (i % 2 ? 1 : -1); return [C[0][0] + cos(a0 + q * step) * R, C[0][1] + sin(a0 + q * step) * R]; };
                    const vip = [bait[0], ...P[1].map((_, i) => i).filter(i => i !== bait[0])], q2 = jail[2], back = toward(q2, C[0], 34 * z);
                    P.forEach((L, j) => L.forEach((h, i) => {
                        const J = (j + 2) % 3, caught = bait[J] === i, hunter = hunt[j] === i; let p = hop(h, i + j * 5), o = {to: k ? O : C[prey(j)]};
                        if (caught) { const m = meet[J], w = toward(m, C[j], 20 * z); if (k === 1) { p = t < .44 ? way([h, w], seg(t, .04, .4)) : way([w, jail[J]], seg(t, .54, .98)); o = {to: C[J], k: `p${J}`, hit1: seg(t, .44, .58), pose: t > .94 ? 'bras' : ''}; if (t > .94) o.to = C[j]; } if (k > 1) { p = jail[J]; o = {to: C[j], pose: 'bras', k: `p${J}`}; } if (k === 2 && j === 0) { p = t < .46 ? q2 : way([q2, h], seg(t, .54, 1)); o = {to: C[0], pose: t < .52 ? 'bras' : '', k: 'libre'}; } if (k === 3 && j === 0) { p = h; o = {to: C[1]}; } if (k === 3 && j === 2) { p = way([jail[1], h], seg(t, .1, .7)); o = {to: C[2]}; } }
                        if (hunter && k === 1) { const w = toward(meet[j], C[j], 24 * z); p = t < .44 ? way([h, w], seg(t, .1, .44)) : way([w, h], seg(t, .54, 1)); o = {to: C[prey(j)], pose: t > .3 && t < .6 ? 'tend' : '', k: `p${j}`}; }
                        if (k === 2 && j === 0 && i === rescue && !caught) { p = t < .46 ? way([h, back], seg(t, .08, .44)) : way([back, h], seg(t, .5, .96)); o = {to: q2, pose: t > .3 && t < .5 ? 'tend' : '', k: 'libre', hit1: seg(t, .45, .58)}; }
                        if (k === 3 && j === 1) { const s = vip.indexOf(i), q = slot(s); p = way([caught ? jail[0] : h, q], seg(t, caught ? 0 : .04 + .02 * s, caught ? .3 : .62 + .02 * s)); o = {to: C[1], k: 'file', pose: t > .84 ? 'cote' : ''}; } if (k === 3 && j === 0 && t > .84) o.pose = 'haut';
                        A.push(ACT(p, S[j][1], o));
                    }));
                    const e = rc + 14 * z, tag = C.map((c, j) => { const up = c[1] < G.CY ? -1 : 1, x = f => G.CX + (c[0] - G.CX) * f, y = s => c[1] + s * (rc + 26), ok = ([f, s]) => (G.rond ? hypot(abs(x(f) - G.CX) + 78, abs(y(s) - G.CY) + 20) < G.X + G.pad - 6 : abs(y(s) - G.CY) + 26 < G.off(G.X + G.pad, G.Y + G.pad).map(abs)[1]), [f, s] = [[1, up], [.8, up], [.6, up], [.3, up]].find(ok) || [1, -up]; return [[x(f), y(s)], ['les poules', 'les vipères', 'les renards'][j], S[j][1]]; });
                    const wide = !G.rond && G.X > 300, won = !wide ? [[G.CX, G.CY + (G.rond ? 232 : 294)], 440] : G.tall ? [G.at(.88, -.46), 310] : [G.at(0, .54), 2 * (abs(C[1][0] - G.CX) - rc) - 24];
                    return {A, tag: k === 3 ? tag.filter((_, j) => (j ? wide || t < .84 : t < .1)) : tag, big: k === 3 && t > .84 ? [won[0], 'les poules ont gagné !', 34, won[1]] : null, arr: k === 0 ? C.map((c, j) => [toward(c, C[prey(j)], e), toward(C[prey(j)], c, e), -.1]) : k === 1 ? C.map((c, j) => [toward(c, C[prey(j)], e), toward(C[prey(j)], c, e), 0]) : k === 2 ? [[toward(C[0], q2, e), back, .1]] : []};
                },
                lines: (G, L) => G.d.C.forEach(c => L.ring(c, G.d.rc)),
            },
            cha: {
                pad: 48, ms: [3400, 3600, 5000, 4200], pic: [0, .92, .3, 0], groups: n => [['Celui qui tourne', 1, 1], ['Assis en rond', 2, n - 1]],
                prep(G) { const m = G.n - 1, R = clamp(m * 15, 150, min(G.Y, G.X) + G.pad - 88 * G.z - 8), ch = floor(.36 * m); return {m, R, ch, C: G.at(0, 0), a: i => i / m * TAU - PI / 2, S: -PI / 2 - PI / m, P: ch / m * TAU - PI / 2}; },
                scene(G, k, t) {
                    const {m, R, ch, C, a, S, P} = G.d, z = G.z, A = [], on = (an, r) => { const [x, y] = G.off(cos(an) * r, sin(an) * r); return [C[0] + x, C[1] + y]; }, Rw = R + 55 * z, seat = on(P, R), drop = on(P, R + 46 * z), E0 = P + 1.1, E1 = P + TAU;
                    let w = S + (P - S) * .5 * pas(t); if (k === 1) w = t < .5 ? S + (P - S) * (.5 + .5 * pas(seg(t, 0, .46))) : P + 1.1 * pas(seg(t, .56, 1)); if (k === 2) w = E0 + (E1 - E0) * pas(seg(t, .1, 1)); let pr = on(w, Rw), pc = seat, wc = P; const up = k === 3 || (k === 2 && t > .14);
                    if (k === 2 && up) { wc = P + (TAU - .62) * pas(seg(t, .2, 1)); pc = on(wc, R + 55 * z * smooth(seg(t, .14, .26))); } if (k === 3) { wc = E1 - .62 + 1.9 * pas(seg(t, .3, 1)); pc = on(wc, Rw); pr = mid(on(E1, Rw), seat, pas(seg(t, .02, .3))); } const sat = k === 3 && t > .3;
                    for (let i = 0; i < m; i++) if (i !== ch) A.push(ACT(on(a(i), R), 2, {to: k === 2 && t > .25 ? on(w, Rw) : C, sit: 1}));
                    A.push(ACT(pc, 2, {to: up ? on(wc + .3, Rw) : k === 2 ? drop : C, sit: up ? 0 : 1, it: up ? 'mouchoir' : '', k: 'c', ring: k === 3 && t > .36 ? 1 : 0}), ACT(pr, 1, {to: k === 3 ? C : on(w + .3, Rw), sit: sat ? 1 : 0, it: k === 0 || (k === 1 && t < .5) ? 'mouchoir' : '', k: 'c', ring: k === 3 && t > .3 ? 0 : 1}));
                    const arc = (x, y) => [[Array.from({length: 25}, (_, i) => on(lerp(x, y, i / 24), Rw + 4)), 0]];
                    return {A, tag: k === 1 && t >= .5 ? [[G.X > 300 ? [drop[0] + (G.tall ? 0 : 122), drop[1] + (G.tall ? 50 : 0)] : C, 'le mouchoir']] : [], cloth: (k === 1 && t >= .5) || (k === 2 && !up) ? drop : null, arr: k === 0 ? arc(S + .3, P - .1) : k === 2 ? arc(E0 + .3, E1 - .1) : k === 3 ? [[on(E1, Rw - 28 * z), on(P, R - 8)]] : []};
                },
                lines: (G, L) => L.track(G.d.C, G.d.R + 55 * G.z),
            },
        };
        const ORDER = Object.keys(GAMES), game = c => (GAMES[c.game] ? c.game : 'ber'), count = c => clamp(round(Number(c.n) || 14), 6, 30), memo = new Map();
        /** le terrain et les places d'un jeu, pour n personnes ; z : la taille des personnes, réduite tant que deux se marchent dessus */
        function world(c) {
            const k = game(c), n = count(c), sh = c.shape === 'carre' || c.shape === 'rond' ? c.shape : 'long', tall = !!c._tall, key = [k, n, sh, tall].join(); if (memo.has(key)) return memo.get(key); if (memo.size > 60) memo.clear();
            const W = tall ? 760 : 1000, H = tall ? 1000 : 760, CX = W / 2, CY = H / 2, long = sh === 'long', rond = sh === 'rond', turn = tall && long, X = long ? 420 : rond ? 306 : 292, Y = long ? 276 : X, off = (dx, dy) => (turn ? [-dy, dx] : [dx, dy]); // un terrain carré ou rond n'a pas besoin d'être dressé
            const G = {k, n, W, H, CX, CY, X, Y, rond, tall: turn, off, z: 1.5, pad: GAMES[k].pad || 0, pol: (a, r = 1) => { const [x, y] = off(cos(a) * r * X, sin(a) * r * Y); return [CX + x, CY + y]; }, edge: a => G.pol(a, sh === 'carre' ? 1 / max(abs(cos(a)), abs(sin(a))) : 1), at: (u, v, dx = 0, dy = 0) => { const a = rond ? u * sqrt(max(0, 1 - v * v / 2)) : u, b = rond ? v * sqrt(max(0, 1 - u * u / 2)) : v, [x, y] = off(a * X + dx, b * Y + dy); return [CX + x, CY + y]; }};
            for (let i = 0; i < 24; i++) { G.d = GAMES[k].prep(G); if ((gap(G) >= 51 * G.z && (G.d.rc || 0) < 114 && (G.d.rp || 0) < (G.rond ? 146 : 158) && G.z <= (G.d.zmax || 2)) || G.z < .52) break; G.z *= .95; } memo.set(key, G); return G;
        }
        /** la plus petite distance entre deux personnes, au début et à la fin de chaque étape (sans compter celles qui se touchent exprès) */
        function gap(G) {
            let d = 1e9; const e = 25 * G.z; GAMES[G.k].ms.forEach((_, k) => { for (const t of [0, 1]) { const {A} = GAMES[G.k].scene(G, k, t); if (A.some(p => p.x < e || p.y < e || p.x > G.W - e || p.y > G.H - e)) d = 0; for (let i = 0; i < A.length; i++) for (let j = 0; j < i; j++) if (!A[i].k || A[i].k !== A[j].k) d = min(d, hypot(A[i].x - A[j].x, A[i].y - A[j].y)); } }); return d;
        }
        const scene = (c, k, t) => { const G = world(c), g = GAMES[G.k]; return g.scene(G, clamp(k, 0, g.ms.length - 1), clamp(t)); };

        /** pour chacun, dans l'ordre de la scène : [son groupe, son rang dans la liste du groupe] ; au béret, le rang est le numéro qu'il porte. -1 : quelqu'un en plus */
        function seats(k, n, A) {
            const L = GAMES[k].groups(n), seen = {}; let q = -1, left = 0; return A.map(o => { if (k === 'coi') { if (!left) left = L[++q][2]; return [q, L[q][2] - left--]; } const g = L.findIndex(x => x[1] === o.c), j = seen[o.c] = (seen[o.c] ?? -1) + 1; return [g, o.n ? o.n - 1 : j]; });
        }
        /* ── les équipes, d'après une liste de personnes {id, name, age (ou null), branch, g} ── */
        const groups = c => GAMES[game(c)].groups(count(c)).map(([name, col, n, how]) => ({name, col, n, calm: how === 'calme'}));
        /** répartit les personnes dans les groupes d'un jeu : how = 'hasard' | 'egal' (âges mêlés) | 'age' (les jeunes ensemble) | 'branche' (les branches ensemble). Rend [[personnes du groupe], …] */
        function teams(list, sizes, how, rand) {
            const R = Array.from(list), out = sizes.map(() => []); for (let i = R.length - 1; i > 0; i--) { const j = floor(rand() * (i + 1)); [R[i], R[j]] = [R[j], R[i]]; }
            const room = j => sizes[j].n - out[j].length, age = p => (p.age == null ? 35 : p.age), take = (p, j) => { out[j].push(p); R.splice(R.indexOf(p), 1); };
            sizes.forEach((s, j) => { if (s.n !== 1 || sizes.length < 2) return; if (R.length) take(s.calm ? R.reduce((a, b) => (age(b) > age(a) ? b : a)) : R[0], j); }); // une place à part : au hasard ; celle où l'on ne court pas, au plus âgé
            const T = sizes.map((_, j) => j).filter(j => room(j) > 0); if (!T.length) return out;
            if (how === 'hasard') { for (const p of [...R]) { const j = T.filter(x => room(x) > 0).sort((a, b) => out[a].length / sizes[a].n - out[b].length / sizes[b].n)[0]; if (j == null) break; take(p, j); } }
            else if (how === 'age') { const L = [...R].sort((a, b) => age(a) - age(b)); let q = 0; const total = T.reduce((x, j) => x + room(j), 0), cut = min(L.length, total); T.forEach((j, i) => { const m = i === T.length - 1 ? cut - q : min(room(j), round(cut * room(j) / total)); L.slice(q, q + m).forEach(p => take(p, j)); q += m; }); }
            else if (how === 'branche') {
                const B = new Map(); for (const p of R) { const b = p.branch ?? ''; B.set(b, [...(B.get(b) || []), p]); } const L = [...B.values()].sort((a, b) => b.length - a.length); const total = T.reduce((x, j) => x + room(j), 0), full = min(1, R.length / total), cap = T.map(j => ceil(room(j) * full));
                const left = j => min(room(j), cap[T.indexOf(j)] - out[j].length); while (L.length) { const b = L.shift(), j = T.filter(x => left(x) > 0).sort((x, y) => left(y) - left(x))[0]; if (j == null) break; const fits = T.filter(x => left(x) >= b.length).sort((x, y) => left(x) - left(y))[0], k = fits ?? j, m = left(k); b.slice(0, m).forEach(p => take(p, k)); if (b.length > m) { L.push(b.slice(m)); L.sort((x, y) => y.length - x.length); } }
            } else { // équilibrées : du plus âgé au plus jeune, chacun va dans l'équipe la moins remplie, puis la moins fournie en gens de sa branche
                for (const p of [...R].sort((a, b) => age(b) - age(a))) { const j = T.filter(x => room(x) > 0).sort((a, b) => out[a].length / sizes[a].n - out[b].length / sizes[b].n || out[a].filter(q => q.branch != null && q.branch === p.branch).length - out[b].filter(q => q.branch != null && q.branch === p.branch).length || out[a].reduce((x, q) => x + age(q), 0) - out[b].reduce((x, q) => x + age(q), 0))[0]; if (j == null) break; take(p, j); }
            }
            return out;
        }

        API.cour = {
            GAMES, ORDER, world, scene, seats, gap, groups, teams, steps: k => (GAMES[k] || GAMES.ber).ms, pics: k => (GAMES[k] || GAMES.ber).pic,
            size: c => (c._tall ? [760, 1000] : [1000, 760]),
            /** les couleurs des équipes (0 : le meneur, l'arbitre) et des queues de renard */
            /** la couleur de chacun : 0 le meneur ou l'arbitre, 1 à 3 les équipes, 4 à 6 les groupes en plus aux quatre coins (des couleurs que personne n'a) ; mono : la fiche imprimée en noir et blanc */
            colors(c, D) { if (c.mono) return {0: D.C.white, 1: D.C.black, 2: D.C.white, 3: D.C.white, 4: D.C.black, 5: D.C.white, 6: D.C.white, tail: D.C.white}; const E = [c.c1 || D.PLAYERS[0], c.c2 || D.PLAYERS[1], c.c3 || D.PLAYERS[2]], more = D.PLAYERS.filter(x => !E.includes(x)); return {0: c.c0 || D.C.ink, 1: E[0], 2: E[1], 3: E[2], 4: more[0], 5: more[1], 6: more[2], tail: c.c4 || D.PLAYERS[1]}; },
            create: () => ({turn: 0, step: 0, still: true, over: false}),
            legal: s => (s.over ? [] : [{a: 'n'}]),
            play(s, m, c) { const n = GAMES[game(c)].ms.length; s.still = false; if (s.step >= n - 1) s.over = true; else s.step++; return {snd: 'pose', anim: s.over ? null : {ms: GAMES[game(c)].ms[s.step]}}; },
            tell: () => ['L’étape suivante', {}],
            status: (s, c) => ['Étape {n} sur {total}', {n: s.step + 1, total: GAMES[game(c)].ms.length}],
            points: s => (s.over ? [] : [{id: 'n', k: 'btn', main: true, label: ['L’étape suivante', {}]}]),
            tap: () => ({move: {a: 'n'}}),
            result: () => ({win: [], draw: true, text: ['À montrer à tout le monde, puis dehors !', {}]}),
        };

        /* ═══ le dessin de la cour (à part : les places et les chemins au-dessus n’en ont pas besoin) ═══
         * Le terrain est un plateau blanc cerné de noir ; un camp ou une prison, un motif ; chacun est un pion ; un trajet est une flèche bleue, pointillée pour la balle. */
        const RAD = 24, SHAPES = ['losange', 'rond', 'carre', 'triangle', 'rond', 'carre', 'triangle'];
        /** le tour du terrain ; la queue du renard se joue dans un ovale */
        const form = G => q => { const [w, h] = G.off(G.X + G.pad, G.Y + G.pad).map(abs); if (G.rond || (G.k === 'que' && G.X !== G.Y)) q.ellipse(G.CX, G.CY, w, h, 0, 0, TAU); else q.rect(G.CX - w, G.CY - h, 2 * w, 2 * h); };
        /** le terrain : sa couleur, celle de ses traits (blancs sur un terrain foncé) */
        const floorOf = (c, v, D) => { const {C} = D, own = c.board === 'noir' || c.board === 'mien', fill = {bleu: C.pale, noir: C.black, mien: c.boardc || D.PLAYERS[2]}[c.board] || C.paper; return {own, fill, ink: v.line || (own ? D.ink(fill) : C.line)}; };
        /** les outils du tracé au sol : lines() d'un jeu s'en sert */
        function ground(g, D, c, v, G) {
            const {C} = D, {own: dark, fill, ink} = floorOf(c, v, D), soft = dark ? D.mixColor(fill, D.ink(fill), .3) : C.mid, kind = c.fill || 'hachures';
            const zone = trace => D.outline(g, trace, {lw: 4, line: ink, fill: kind === 'uni' ? (dark || c.board === 'bleu' ? D.mixColor(fill, D.ink(fill), .14) : C.pale) : fill, motif: kind, mc: soft, step: kind === 'points' ? 16 : 14, mw: 2.4, box: [0, 0, G.W, G.H]});
            const run = (a, b) => Array.from({length: 41}, (_, i) => G.at(lerp(a[0], b[0], i / 40), lerp(a[1], b[1], i / 40))), out = (u, w) => { const [x, y] = G.off(u, w); return [G.CX + x, G.CY + y]; }, poly = P => q => { P.forEach((p, i) => (i ? q.lineTo(...p) : q.moveTo(...p))); q.closePath(); };
            if (c.around && c.around !== 'uni') D.motif(g, null, c.around, [0, 0, G.W, G.H], {color: C.mid, step: 26, lw: c.around === 'points' ? 2.4 : 1.6});
            D.outline(g, form(G), {lw: 6, shadow: 13, fill, line: v.line || C.line}); g.save(); g.beginPath(); form(G)(g); g.clip();
            GAMES[G.k].lines(G, {
                ends: w => { for (const s of [-1, 1]) zone(poly([...run([-1.4, s * w], [1.4, s * w]), out(900, s * 900), out(-900, s * 900)])); }, sides: u => { for (const s of [-1, 1]) zone(poly([...run([s * u, -1.4], [s * u, 1.4]), out(s * 900, 900), out(s * 900, -900)])); },
                line: (a, b) => D.line(g, run(a, b), {w: 5, color: ink}), ring: (p, r) => zone(q => q.arc(p[0], p[1], r, 0, TAU)), dash: (a, b) => D.line(g, [a, b], {w: 3, color: ink, dash: [14, 10]}),
                track: (p, r) => { g.strokeStyle = ink; g.lineWidth = 3 * C.k; g.setLineDash([14, 10]); g.beginPath(); g.arc(p[0], p[1], r, 0, TAU); g.stroke(); g.setLineDash([]); },
                post: ([x, y]) => { const q = 17 * G.z; D.box(g, x - q, y - q, 2 * q, 2 * q, {lw: 3, fill: ink, line: ink}); g.fillStyle = fill; g.beginPath(); g.arc(x, y, q * .56, 0, TAU); g.fill(); },
            });
            g.restore(); D.outline(g, form(G), {lw: 6, fill: '', line: v.line || C.line});
        }
        /** les trajets, tous à la fois (là où deux flèches se croisent, aucune ne coupe l'autre) : [a, b, bend (de quel côté elle tourne), 'balle' (pointillé) ou 'deux' (deux pointes), son numéro] ou [suite de points] */
        function trails(g, D, v, L, A) {
            const {C} = D, w = 8 * C.k * (v.mini ? .6 : 1), nbs = [], tip = (e, q, h) => { const t = atan2(e[1] - q[1], e[0] - q[0]), n = [-sin(t) * h * .46, cos(t) * h * .46]; return [e, [q[0] + n[0], q[1] + n[1]], [q[0] - n[0], q[1] - n[1]]]; };
            const T = L.map(([a, b, bend, kind, nb]) => {
                const many = Array.isArray(a[0]), m = many ? null : [(a[0] + b[0]) / 2 - (b[1] - a[1]) * (bend || 0), (a[1] + b[1]) / 2 + (b[0] - a[0]) * (bend || 0)]; let P = Array.from({length: 61}, (_, i) => { const k = i / 60; return many ? way(a, k, true) : [0, 1].map(e => (1 - k) ** 2 * a[e] + 2 * k * (1 - k) * m[e] + k * k * b[e]); });
                const len = P.reduce((n, p, i) => n + (i ? far(p, P[i - 1]) : 0), 0), h = min((30 + 6 * C.k) * (v.mini ? 1.35 : 1), len * (kind === 'deux' ? .34 : .62)), mark = nb && P.slice(9, 48).map(p => [min(...A.map(o => far(p, [o.x, o.y])), ...nbs.map(q => far(p, q) * .7)), p]).sort((x, y) => y[0] - x[0])[0][1], heads = [], cut = () => { const e = P[P.length - 1]; let i = P.length - 1; while (i > 1 && far(P[i], e) < h) i--; heads.push(tip(e, toward(e, P[i], h), h)); P = [...P.slice(0, i + 1), toward(e, P[i], h - 3)]; };
                if (len < 24) return null; if (nb) nbs.push(mark); cut(); if (kind === 'deux') { P.reverse(); cut(); } return {P, heads, mark, nb, dash: kind === 'balle' ? [16, 9] : null};
            }).filter(Boolean);
            for (const {P, heads} of T) { D.line(g, P, {w: w + 6, color: C.paper}); for (const h of heads) D.line(g, h, {w: 7, color: C.paper, close: true}); }
            for (const {P, heads, dash} of T) { D.line(g, P, {w, color: C.blue, dash}); g.fillStyle = C.blue; for (const h of heads) { D.poly(g, h); g.fill(); } } if (!v.mini) for (const {mark, nb} of T) if (nb) D.tag(g, String(nb), ...mark, v.size(26), {fill: C.paper, line: C.blue, c: C.blue, lw: 4});
        }
        /** un béret, un mouchoir, une balle, une queue de renard : vus de haut, eux aussi */
        const beret = (g, D, x, y, r, line) => { const {C} = D; D.pawn(g, x, y, r, {color: C.ink, line}); g.strokeStyle = C.paper; g.lineWidth = max(2, r * .1); g.beginPath(); g.arc(x, y, r * .66, 0, TAU); g.stroke(); g.fillStyle = C.paper; g.beginPath(); g.arc(x, y, r * .2, 0, TAU); g.fill(); };
        const cloth = (g, D, x, y, r) => { const {C} = D; D.pawn(g, x, y, r, {shape: 'losange', color: C.white}); g.strokeStyle = C.blue; g.lineWidth = max(2, r * .12); g.beginPath(); for (const k of [-.36, .36]) { g.moveTo(x + (k - .45) * r, y + (k + .45) * r); g.lineTo(x + (k + .45) * r, y + (k - .45) * r); g.moveTo(x + (k - .45) * r, y + (-k - .45) * r); g.lineTo(x + (k + .45) * r, y + (-k + .45) * r); } g.stroke(); };
        const ball = (g, D, x, y, r, h, col) => { D.pawn(g, x, y, r, {color: col, depth: r * .24 + h * .16}); D.cross(g, x, y, r * .8, {plus: true, w: r * .15}); };
        const tail = (g, D, x, y, a, z, col) => { const {C} = D, l = 30 * z, w = 10 * z; D.poly(g, [[x - sin(a) * w, y + cos(a) * w], [x + sin(a) * w, y - cos(a) * w], [x + cos(a) * l, y + sin(a) * l]]); g.lineJoin = 'miter'; g.fillStyle = col; g.strokeStyle = C.line; g.lineWidth = max(1.8, 3 * z) * C.k; g.fill(); g.stroke(); };
        /** quelqu'un parle : une étiquette et sa pointe */
        function bubble(g, D, v, G, p, t, z) {
            if (!t) return; const s = v.size(30); g.font = `800 ${s}px ${D.F}`; const w = g.measureText(t).width + s * 1.1, h = s * 1.7, up = p[1] - RAD * z - h - 34 > 6, x = clamp(p[0], w / 2 + 12, G.W - w / 2 - 22), y = up ? p[1] - RAD * z - 30 - h : p[1] + RAD * z + 30, e = up ? y + h : y, q = clamp(p[0], x - w / 2 + 22, x + w / 2 - 22), P = [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h], [x - w / 2, y + h]], T = [[q - 13, e], [clamp(p[0], q - 13, q + 13), e + (up ? 24 : -24)], [q + 13, e]];
            P.splice(up ? 3 : 1, 0, ...(up ? T.reverse() : T)); D.outline(g, () => D.poly(g, P), {lw: 4, shadow: 7}); D.txt(g, t, x, y + h / 2 + s * .05, s);
        }
        /** une étiquette qui reste dans la feuille ; m : sa largeur, au plus */
        const word = (g, D, G, t, x, y, s, o, m) => { if (!t) return; g.font = `800 ${s}px ${D.F}`; let w = g.measureText(t).width / 2 + s * .5; if (m && 2 * w > m) { s *= m / 2 / w; w = m / 2; } D.tag(g, t, clamp(x, w + 6, G.W - w - 16), clamp(y, s, G.H - s - 6), s, o); };
        /** quelqu'un : un pion de la couleur de son équipe, ou blanc cerclé de cette couleur ; dessus, un numéro ou des initiales */
        const pion = (g, D, x, y, r, col, o = {}) => { const k = o.shape || 'rond'; if (k === 'losange') r *= .88; const t = String(o.text ?? ''), low = k === 'triangle' ? r * .22 : r * .05; D.pawn(g, x, y, r, {color: o.ring ? D.C.paper : col, shape: k, depth: o.sit ? 0 : r * .2, line: o.line}); if (o.ring) { g.save(); g.strokeStyle = col; g.lineWidth = r * .24; g.lineJoin = 'miter'; D.shape(g, k, x, y, r * .75); g.stroke(); g.restore(); } if (t) tight(g, D, t, x, y + low, r * (o.ring || k === 'triangle' ? .74 : /^\d+$/.test(t) ? 1.06 : .96), {m: r * (o.ring ? 1.12 : k === 'triangle' ? 1 : 1.42), c: D.ink(o.ring ? D.C.paper : col)}); };

        Object.assign(API.cour, {
            draw(g, s, c, v) {
                const {D} = v, {C} = D, G = world(c), K = GAMES[G.k], k = clamp(s.step, 0, K.ms.length - 1), t = s.still ? K.pic[k] : clamp(v.t), cols = API.cour.colors(c, D), S = K.scene(G, k, t), z = G.z, r = RAD * z, e = .012, O = K.scene(G, k, t >= e ? t - e : t + e), at = seats(G.k, G.n, S.A), {ink} = floorOf(c, v, D), {blue, shade, pale} = C; if (c.mono) Object.assign(C, {blue: C.ink, shade: C.mid, pale: C.mid}); // la fiche imprimée en noir et blanc
                v.cache(`sol-${[G.k, G.n, G.X, G.rond, G.W, !!c.mono].join('-')}`, q => ground(q, D, c, v, G));
                if (S.hat) beret(g, D, ...S.hat, 27 * clamp(z, .8, 1.1), ink); if (S.cloth) cloth(g, D, ...S.cloth, 22 * clamp(z, .8, 1.1)); if (s.still || t < .1) trails(g, D, v, S.arr || [], S.A);
                // d'en haut à gauche vers en bas à droite : l'ombre de l'un ne passe jamais sur l'autre ; ceux qui courent, par-dessus
                const L = S.A.map((o, i) => { const to = o.to || [o.x, o.y - 1], [q, j] = at[i]; return {...o, a: atan2(to[1] - o.y, to[0] - o.x), run: hypot(o.x - O.A[i].x, o.y - O.A[i].y) > .8 ? 1 : 0, text: q < 0 || r < (o.n ? 13 : 18) || (c.mark === 'rien' && !o.n) ? '' : o.n || (c.mark === 'num' ? j + 1 : v.who?.[q]?.[j] || '')}; }).sort((a, b) => a.run - b.run || a.x + a.y - b.x - b.y);
                // les mains qui se tiennent, le bras tendu
                const hands = L.filter(o => o.pose === 'cote'); hands.forEach((a, i) => hands.slice(i + 1).forEach(b => { if (far([a.x, a.y], [b.x, b.y]) < 68 * z) D.line(g, [[a.x, a.y], [b.x, b.y]], {w: 9 * z, color: ink}); })); for (const o of L) if (o.pose === 'bras') D.line(g, [[o.x, o.y], [o.x + cos(o.a) * r * 1.5, o.y + sin(o.a) * r * 1.5]], {w: 7 * z, color: ink});
                for (const o of L) {
                    const {x, y} = o, n = (o.tail ? 1 : 0) + min(4, o.got || 0); for (let q = 0; q < n; q++) { const w = o.a + PI + (q % 2 ? 1 : -1) * ceil(q / 2) * .72; tail(g, D, x + cos(w) * r * .8, y + sin(w) * r * .8, w, z, cols.tail); }
                    pion(g, D, x, y, r, cols[o.c], {ring: c.pion === 'anneau', shape: v.sign ? SHAPES[o.c] : 'rond', sit: o.sit, text: o.text, line: ink});
                    if (o.it) (o.it === 'beret' ? beret : cloth)(g, D, x + cos(o.a) * r * 1.05, y + sin(o.a) * r * 1.05, 13 * z, ink); if (o.hit1 > 0 && o.hit1 < 1) D.mark(g, x, y, r, 'take'); else if (o.ring) D.mark(g, x, y, r, 'sel');
                }
                if (S.hit && S.hit[1] > 0 && S.hit[1] < 1) D.mark(g, ...S.hit[0], r, 'take'); for (const [a, b, q] of S.fly || []) { const p = mid(a, b, q); tail(g, D, p[0], p[1], atan2(b[1] - a[1], b[0] - a[0]) + PI, z, cols.tail); }
                if (S.ball) ball(g, D, ...S.ball.p, 15 * clamp(z, .8, 1.1), S.ball.h, c.mono ? C.paper : D.PLAYERS[5]);
                for (const [p, w, q] of S.tag || []) word(g, D, G, v.T(w), p[0], p[1], v.size(26), q == null ? {} : {fill: cols[q], line: C.line, lw: 3}); if (S.big) word(g, D, G, v.T(S.big[1]), S.big[0][0], S.big[0][1], v.size(S.big[2] || 40), {shadow: 8}, S.big[3]); if (S.say) bubble(g, D, v, G, S.say.p, v.T(...S.say.t), z);
                Object.assign(C, {blue, shade, pale});
            },
            /** les vignettes des réglages : w × h ; un jeu en petit, la forme du terrain, le motif, les pions */
            mini(g, D, k, val, w, h) {
                const {C} = D, one = (x, r, o) => pion(g, D, x, h / 2, r, D.PLAYERS[x > w / 2 ? 1 : 0], o);
                if (k === 'game') { const c = {game: val, n: val === 'coi' ? 10 : 8, shape: 'long', mark: 'rien'}, s = {step: ['ber', 'pou'].includes(val) ? 0 : 1, still: true}, q = min(w / 1000, h / 760), lw = C.k; C.k = lw * 2.4; g.save(); g.translate((w - 1000 * q) / 2, (h - 760 * q) / 2); g.scale(q, q); this.draw(g, s, c, {D, t: 0, mini: true, T: () => '', size: n => n, cache: (_, fn) => fn(g)}); g.restore(); C.k = lw; }
                else if (k === 'shape') D.outline(g, q => (val === 'rond' ? q.arc(w / 2 - 2, h / 2 - 2, 27, 0, TAU) : q.rect(w / 2 - (val === 'long' ? 42 : 27), h / 2 - 28, val === 'long' ? 80 : 50, 50)), {lw: 3, shadow: 5});
                else if (k === 'board') { D.box(g, 14, 10, w - 32, h - 24, {lw: 3, shadow: 6, fill: {bleu: C.pale, noir: C.black}[val] || C.paper}); if (val === 'mien') [0, 1, 2].forEach(i => { g.fillStyle = D.PLAYERS[i]; g.fillRect(15.5 + i * (w - 35) / 3, 11.5, (w - 35) / 3, h - 27); }); }
                else if (k === 'fill') { D.box(g, 12, 9, w - 28, h - 22, {lw: 3, shadow: 5}); for (const x of [12, w - 44]) D.box(g, x, 9, 28, h - 22, {lw: 2, fill: val === 'uni' ? C.pale : C.paper, motif: val, step: 7, mw: 1.4}); }
                else for (const x of [w * .3, w * .7]) one(x, 19, {ring: val === 'anneau', text: {nom: x > w / 2 ? 'JM' : 'RL', num: x > w / 2 ? 2 : 1}[val] || ''});
            },
        });
    }

    if (node) module.exports = API;
    root.LCNDA_JEUX_TRAD3 = API;
})(typeof window !== 'undefined' ? window : globalThis);
