/* 🎲 Jeux traditionnels, 1er lot (assets/js/app-jeu-trad1.js, app-jeu-trad1-moteur.js), sans navigateur : tests/lib/jeux-trad.js. */
'use strict';
const assert = require('assert'), J = require('./lib/jeux-trad.js'), Z = J.lot(1);
let ok = 0; const t = (n, f) => { const t0 = Date.now(); const r = f(); ok++; console.log(`✓ ${n} (${Date.now() - t0} ms)${r ? ' — ' + r : ''}`); };
t('🐚 Surakarta : parties entières, ordinateur, dessin', () => { const b = J.eprouver(Z, 'surakarta', {parties: 3, reglages: [{}, {grid: '7', must: true, loop: 40}, {piece: 'portrait'}]}); return `${b.coups.join(', ')} coups ; ${b.ia.join(' ; ')}`; });
t('🐚 Surakarta : on ne prend qu’en passant par une boucle', () => {
    const E = Z.engines.surakarta, c = J.config(Z, Z.defs.get('surakarta').d), s = E.create(c); s.b.fill(-1); const at = (x, y) => (6 - y) * 6 + (x.charCodeAt(0) - 65);
    s.b[at('B', 1)] = 0; s.b[at('B', 6)] = 1; s.b[at('E', 4)] = 1; const L = E.legal(s, c).filter(m => m.c); // B1 et B6 sont sur la même colonne, sans boucle entre eux en ligne droite
    assert.ok(L.every(m => m.k >= 1), 'au moins une boucle'); const path = E.path(L[0], c); assert.ok(path.length > 19, 'le chemin passe par le coin');
    const d = E.legal(s, c).filter(m => !m.c); assert.equal(d.length, 5, 'un pion au bord a cinq voisins');
});

/* ═════ 🌋 Konane ═════ */
const jeu = (key, r = {}, n = 0) => { const d = Z.defs.get(key).d, c = J.config(Z, d, r), p = J.gens(n), s = d.engine().create(c, Z.Z.makeX(c, p, 0)); return {d, E: d.engine(), c, s, people: p}; };
const suite = l => l.slice().sort().join(' ');
/** des parties sans dessin entre deux niveaux ; ms : le temps de l'ordinateur par coup, court exprès ; rend [gagnées, perdues, nulles] pour a */
const duel = (key, r, a, b, n, ms) => {
    const w = [0, 0, 0]; for (let i = 0; i < n; i++) { const {E, c, s} = jeu(key, r), un = i % 2; let k = 0; while (!s.over && k++ < 900) { const L = E.legal(s, c), X = {rand: Z.L.rng(`${key}${i}:${k}`), people: [], ms}, m = E.ai(JSON.parse(JSON.stringify(s)), c, (s.turn === un) ? a : b, X); assert.ok(L.some(x => JSON.stringify(x) === JSON.stringify(m)), `${key} : l'ordinateur joue un coup permis (${JSON.stringify(m)})`); E.play(s, m, c, X); } const g = E.result(s, c); w[g.draw || !g.win.length ? 2 : g.win[0] === un ? 0 : 1]++; } return w;
};
t('🌋 Konane : parties entières, tailles, rectangle, départs, ancêtre à trouver, dessin', () => { const b = J.eprouver(Z, 'konane', {parties: 1, reglages: [{size: '6', fill: 'points'}, {size: '8', piece: 'mer', board: 'noir', count: false}, {size: '10', open: 'coin', first: 'blancs', piece: 'carre', board: 'mien', boardc: '#f2c230', fill: 'damier'}, {shape: 'rect', rows: 14, cols: 17, open: 'choix', first: 'sort'}, {shape: 'rect', rows: 7, cols: 9, mot: true, open: 'choix', help: false, piece: 'losange', board: 'bleu'}]}); return `${b.coups.join(', ')} coups ; ${b.ia.join(' ; ')}`; });
t('🌋 Konane : le saut, tout droit, une ou plusieurs fois, jamais en biais ; le pion sauté est retiré', () => {
    const {E, c, s} = jeu('konane', {size: '6'}), at = (x, y) => (6 - y) * 6 + (x.charCodeAt(0) - 65), noms = () => suite(E.legal(s, c).map(m => `${String.fromCharCode(65 + m.f % 6)}${6 - Math.floor(m.f / 6)}-${String.fromCharCode(65 + m.t % 6)}${6 - Math.floor(m.t / 6)}:${m.n}`));
    assert.equal(s.b.filter(z => z < 0).length, 2, 'deux cases vides au départ'); assert.deepEqual([s.b[at('C', 4)], s.b[at('D', 4)]], [-1, -1], 'au milieu, côte à côte'); assert.equal(noms(), 'A4-C4:1 C2-C4:1 C6-C4:1', 'trois premiers sauts possibles');
    s.b.fill(-1); s.b[at('A', 1)] = 0; for (const x of [['B', 1], ['D', 1], ['B', 2], ['C', 2], ['E', 2]]) s.b[at(...x)] = 1; s.b[at('A', 5)] = 0; s.b[at('A', 6)] = 1; s.b[at('F', 6)] = 1;
    assert.equal(noms(), 'A1-C1:1 A1-E1:2', 'un pion saute une ou deux fois, sans tourner ni prendre en biais (B2), ni sortir du plateau (A6)');
    const m = E.legal(s, c).find(x => x.n === 2); E.play(s, m, c); assert.deepEqual([s.b[at('B', 1)], s.b[at('D', 1)], s.b[at('E', 1)], s.b[at('A', 1)]], [-1, -1, 0, -1], 'les deux pions sautés sont retirés'); assert.deepEqual([E.score(s, c, 0), E.score(s, c, 1), s.turn], [2, 0, 1]);
    assert.equal(noms(), 'A6-A4:1', 'les blancs sautent à leur tour'); E.play(s, E.legal(s, c)[0], c); assert.equal(noms(), 'E1-E3:1'); E.play(s, E.legal(s, c)[0], c);
    assert.ok(s.over, 'les blancs ne peuvent plus sauter'); const g = E.result(s, c); assert.deepEqual([g.win, g.draw, g.text[0]], [[0], false, '{b} ne peut plus sauter : {a} gagne !']); assert.equal(E.legal(s, c).length, 0);
});
t('🌋 Konane : le départ (au milieu, dans un coin, chacun choisit) et qui commence', () => {
    const coin = jeu('konane', {open: 'coin'}); assert.deepEqual([coin.s.b[0], coin.s.b[1]], [-1, -1]); assert.equal(jeu('konane', {first: 'blancs'}).s.turn, 1);
    const {E, c, s} = jeu('konane', {open: 'choix', size: '8'}); assert.equal(suite(E.legal(s, c).map(m => E.tell(s, m, c)[1].a)), 'A8 D5 E4 H1', 'au milieu ou dans un coin, un pion noir'); E.play(s, {x: 27}, c); assert.equal(suite(E.legal(s, c).map(m => E.tell(s, m, c)[1].a)), 'C5 D4 D6 E5', 'puis un blanc, juste à côté'); E.play(s, {x: 28}, c); assert.deepEqual([s.ph, s.turn], ['jeu', 0]); assert.ok(E.legal(s, c).every(m => m.n === 1));
    const {d} = coin; assert.deepEqual([d.cut({size: '8', shape: 'carre'}), d.cut({shape: 'rect', rows: 7, cols: 9})], [[32, 32], [32, 31]], 'les pions à découper');
});
t('🌋 Konane : l’ancêtre à trouver, une lettre par pion pris', () => {
    const {d, E, c, s} = jeu('konane', {size: '6', mot: true}, 1); assert.equal(s.mot.t, 'Jean MAZAUD'); assert.equal(E.seen(s).n, 0); assert.ok(E.seen(s).chars.every(x => x === null || x === ' '), 'rien n’est montré au départ');
    E.play(s, E.legal(s, c)[0], c); assert.equal(E.seen(s).chars.filter(x => x && x !== ' ').length, 1, 'un pion pris, une lettre'); assert.ok(/data-jt1-guess/.test(d.panel(s, c)) && !/MAZAUD|Jean/.test(d.panel(s, c)), 'le nom n’est pas dans la page');
    assert.deepEqual([E.guess(s, 'jean mazaud'), E.guess(s, 'Mazaud, JEAN'), E.guess(s, 'Pierre Mazaud'), E.guess(s, 'Anne Durand'), E.guess(s, '')], [2, 2, 1, 0, 0]); const tour = s.turn; E.play(s, {nom: 'faux nom'}, c); assert.equal(E.seen(s).all, false); E.play(s, {nom: 'jean mazaud'}, c); assert.deepEqual([E.seen(s).all, s.mot.by, s.turn], [true, tour, tour], 'trouvé : tout le nom se montre, le tour ne change pas'); assert.equal(d.panel(s, c), '');
    const vide = jeu('konane', {mot: true}, 0); assert.equal(vide.s.mot, null); assert.ok(/pas d’ancêtre à trouver/.test(vide.d.panel(vide.s, vide.c)), 'une base sans ancêtre : une phrase claire');
    assert.equal(E.word({first: 'Élise', last: 'de la Combe'}, () => 0).t, 'Élise DE LA COMBE'); assert.deepEqual(d.pick([{first: 'Lou'}, {first: 'Anne', last: 'DURAND'}], c, () => .9), [{first: 'Anne', last: 'DURAND'}]);
});

/* ═════ 🐇 Le lièvre et les trois chiens ═════ */
t('🐇 Lièvre : parties entières, camps, long terrain, gardes et braconnier, dessin', () => { const b = J.eprouver(Z, 'lievre', {parties: 2, reglages: [{}, {camp: 'chiens', max: 5, fill: 'uni', board: 'noir', coat: 'tache'}, {size: '17', cast: 'gardes', names: true, name3: 'Le rusé'}, {cast: 'gardes', who: {id: 100, name: 'Jean MAZAUD'}, err: 'deux', fill: 'hachures', board: 'bleu', way: '#d93636', hop: true}]}); return `${b.coups.join(', ')} coups ; ${b.ia.join(' ; ')}`; });
t('🐇 Lièvre : le terrain, les chiens ne reculent jamais, les quatre fins', () => {
    for (const n of [11, 17]) { const {E} = jeu('lievre'), B = E.board(n); assert.equal(B.E.length, n === 11 ? 22 : 36, `${n} clairières : les chemins`); assert.ok(B.near.every((l, i) => l.every(j => B.near[j].includes(i)))); }
    const {E, c, s} = jeu('lievre'); assert.deepEqual([s.d, s.h, s.turn, s.hare], [[0, 1, 3], 10, 1, 0], 'les chiens commencent ; le joueur 1 est le lièvre'); assert.equal(jeu('lievre', {camp: 'chiens'}).s.turn, 0, 'le joueur 1 mène les chiens : il commence');
    const R = Z.L.rng('chiens'); let vu = 0; for (let k = 0; k < 60; k++) { const x = jeu('lievre', {size: k % 2 ? '17' : '11'}), Q = E.board(x.s.n); while (!x.s.over) { const L = E.legal(x.s, x.c); for (const m of L) { assert.ok(Q.near[m.f].includes(m.t) && m.t !== x.s.h && !x.s.d.includes(m.t)); if (m.k >= 0) assert.ok(Q.col[m.t] >= Q.col[m.f], 'un chien ne recule pas'); else if (Q.col[m.t] < Q.col[m.f]) vu++; } E.play(x.s, L[Math.floor(R() * L.length)], x.c); } } assert.ok(vu > 50, 'le lièvre, lui, recule');
    const fin = (d, h, turn, m, still = 0) => { const x = {...JSON.parse(JSON.stringify(s)), d, h, turn, still}; E.play(x, m, c); return [x.why, x.over ? E.result(x, c).win : null]; };
    assert.deepEqual(fin([7, 8, 6], 10, 1, {k: 2, f: 6, t: 9}), ['bloque', [1]], 'le lièvre bloqué dans la pointe : les chiens gagnent'); assert.deepEqual(fin([5, 7, 9], 4, 0, {k: -1, f: 4, t: 1}), ['passe', [0]], 'le lièvre est passé derrière'); assert.deepEqual(fin([5, 7, 9], 2, 0, {k: -1, f: 2, t: 0}), ['passe', [0]]);
    assert.deepEqual(fin([1, 4, 6], 8, 1, {k: 0, f: 1, t: 2}, 9), ['mou', [0]], 'dix coups sans avancer : le lièvre gagne'); assert.deepEqual(fin([1, 4, 6], 8, 1, {k: 0, f: 1, t: 2}, 3), ['', null], 'au quatrième, la partie continue');
});
t('🐇 Lièvre : l’ordinateur sans erreur (chiens toujours gagnants), ses erreurs réglées', () => {
    const X = k => ({rand: Z.L.rng(`l${k}`), people: []}); let n = 0; for (const size of ['11', '17']) for (const max of [5, 10, 30]) for (let k = 0; k < 6; k++) { const {E, c, s} = jeu('lievre', {size, max}); while (!s.over) { const L = E.legal(s, c), hare = s.turn === s.hare; E.play(s, hare && k ? L[Math.floor(X(`${k}${n}`).rand() * L.length)] : E.ai(s, c, 'difficile', X(n)), c); n++; } assert.equal(s.why, 'bloque', `${size} clairières, ${max} coups : les chiens gagnent`); }
    // combien de coups, sur 600, ne sont pas parmi les meilleurs
    const {E, c, s} = jeu('lievre', {size: '17'}), bons = new Set(Array.from({length: 50}, (_, i) => JSON.stringify(E.best(s, () => i / 50)))); assert.ok(bons.size < E.legal(s, c).length, 'tous les coups ne se valent pas');
    const rate = (err, level) => { let n = 0; for (let k = 0; k < 600; k++) if (!bons.has(JSON.stringify(E.ai(s, {...c, err}, level, X(k))))) n++; return n; }, N = {jamais: rate('jamais', 'facile'), dix: rate('dix', 'facile'), trois: rate('trois', 'difficile'), deux: rate('deux', 'difficile')};
    assert.equal(N.jamais, 0); assert.ok(N.dix > 0 && N.trois > 2 * N.dix && N.deux > N.trois, JSON.stringify(N)); assert.deepEqual([rate('niveau', 'facile'), rate('niveau', 'moyen'), rate('niveau', 'difficile')], [N.trois, N.dix, 0], 'selon son niveau : facile une fois sur trois, moyen une fois sur dix, difficile jamais'); return `coups ratés sur 600 : ${JSON.stringify(N)}`;
});
t('🐇 Lièvre : le visage choisi, les noms, une personne non permise', () => {
    const {d, E, c, s} = jeu('lievre', {cast: 'gardes', names: true, who: {id: 102, name: 'Pierre DURAND'}}), l = J.gens(5); assert.equal(d.people(c), 1); assert.deepEqual(d.pick(l, c).map(p => p.id), [102]); assert.equal(d.check(c, [l[2]]), null); assert.ok(/Choisis un ancêtre décédé/.test(d.check({...c, who: {id: 999, name: 'Lou'}}, [])), 'une personne vivante : une phrase claire');
    assert.equal(d.people({...c, cast: 'betes'}), 0); assert.deepEqual([E.tell(s, {k: 0, f: 0, t: 2}, c), E.tell(s, {k: -1, f: 10, t: 8}, {...c, names: false})], [['{name} va de {a} à {b}', {name: 'MAZAUD', a: 'A2', b: 'B2'}], ['le braconnier va de {a} à {b}', {a: 'E2', b: 'D2'}]]); assert.deepEqual([d.cut({camp: 'lievre'}), d.cut({camp: 'chiens'})], [[1, 3], [3, 1]]);
});

/* ═════ 🏝 Cinq jeux tracés dans le sable ═════ */
const sable = (variant, o = {}, r = {}) => { const x = jeu('sable', {variant, ...r}); Object.assign(x.s, o); return x; }, pose = (n, a, b) => Array.from({length: n}, (_, i) => (a.includes(i) ? 0 : b.includes(i) ? 1 : -1)), coups = x => suite(x.E.legal(x.s, x.c).map(m => (m.stop ? 'fin' : m.p != null ? `${m.p}` : `${m.f}-${m.t}${m.x != null ? `x${m.x}` : ''}`)));
t('🏝 Sable : parties entières des cinq jeux, tracés, pions, règle, dessin', () => { const b = J.eprouver(Z, 'sable', {parties: 2, reglages: [{variant: 'pong', piece: 'mer', shape: 'cases'}, {variant: 'yote', shape: 'traits', board: 'bleu'}, {variant: 'seega', piece: 'portrait', fam: 'MAZAUD', shape: 'trous'}, {variant: 'achi', shape: 'trous', where: 'dessous', fill: 'croise'}, {variant: 'kono', shape: 'cases', trace: false, board: 'noir'}, {variant: 'kono', big: true, sign: true}]}); return `${b.coups.join(', ')} coups ; ${b.ia.join(' ; ')}`; });
t('🏝 Pong hau k’i : bloqué = perdu ; sans erreur, personne ne gagne ; 60 coups = nul', () => {
    const x = sable('pong'); assert.equal(coups(x), '3-2 4-2', 'un seul point libre, au milieu'); const y = sable('pong', {b: pose(5, [0, 3], [1, 4])}); y.E.play(y.s, {f: 0, t: 2}, y.c); assert.deepEqual([y.s.over, y.s.why, y.E.result(y.s, y.c).win], [true, 'bloque', [0]]);
    assert.equal(x.E.table('pong').get(x.s.b, 0).v, 0, 'nul si personne ne se trompe'); const z = sable('pong', {n: 59}); z.E.play(z.s, {f: 3, t: 2}, z.c); assert.deepEqual([z.s.why, z.E.result(z.s, z.c).draw], ['nul', true]);
});
t('🏝 Yoté : poser, avancer, prendre deux pions d’un coup, la réserve, les fins', () => {
    const x = sable('yote'); assert.equal(x.E.legal(x.s, x.c).length, 30, 'on pose où l’on veut'); const y = sable('yote', {b: pose(30, [0], [1, 9, 29]), hand: [0, 5]}); assert.equal(coups(y), '0-2x29 0-2x9 0-6', 'un pas tout droit, ou le saut avec un second pion au choix'); y.E.play(y.s, {f: 0, t: 2, x: 29}, y.c); assert.equal(suite(y.s.b.map((z, i) => (z < 0 ? '' : `${i}:${z}`)).filter(Boolean)), '2:0 9:1'); assert.equal(y.s.turn, 1, 'un seul saut par tour');
    const r = sable('yote', {b: pose(30, [0, 20, 21, 22], [1]), hand: [0, 5]}); assert.ok(coups(r).includes('0-2x99')); r.E.play(r.s, {f: 0, t: 2, x: 99}, r.c); assert.deepEqual([r.s.hand, r.E.total(r.s, 1)], [[0, 4], 4], 'plus de pion sur le plateau : le second vient de la réserve');
    const f = sable('yote', {b: pose(30, [0, 20, 21, 22], [1]), hand: [0, 0]}); assert.ok(coups(f).includes('0-2 ')); f.E.play(f.s, {f: 0, t: 2}, f.c); assert.deepEqual([f.s.why, f.E.result(f.s, f.c).win], ['tout', [0]]);
    const p = sable('yote', {b: pose(30, [0, 20, 21], [1, 9, 10, 11]), hand: [0, 0]}); p.E.play(p.s, {f: 0, t: 2, x: 9}, p.c); assert.deepEqual([p.s.why, p.E.result(p.s, p.c).draw], ['peu', true], 'trois pions ou moins chacun : nul');
    const l = sable('yote', {b: pose(30, [0, 20, 21, 22, 23], [10, 11, 28, 29]), hand: [0, 0], n: 39}); l.E.play(l.s, {f: 0, t: 1}, l.c); assert.deepEqual([l.s.why, l.E.result(l.s, l.c).win, l.E.result(l.s, l.c).pts], ['lent', [0], [5, 4]], '40 coups sans rien : le plus de pions gagne');
    const b = sable('yote', {b: pose(30, [1, 2, 6, 13], [0]), hand: [0, 0]}); b.E.play(b.s, {f: 13, t: 12}, b.c); assert.deepEqual([b.s.why, b.E.result(b.s, b.c).win], ['coince', [0]], 'bloqué dans son coin : le plus de pions gagne');
});
t('🏝 Seega : la pose, serrer un pion, continuer, le milieu, se glisser sans danger, passer', () => {
    const x = sable('seega'); assert.equal(x.E.legal(x.s, x.c).length, 24, 'partout, sauf au milieu'); x.E.play(x.s, {p: 0}, x.c); assert.equal(x.s.turn, 0, 'deux pions de suite'); x.E.play(x.s, {p: 1}, x.c); assert.equal(x.s.turn, 1);
    const O = {hand: [0, 0]}, y = sable('seega', {...O, b: pose(25, [5, 2, 13, 24], [1, 7, 18, 20])}); y.E.play(y.s, {f: 5, t: 0}, y.c); assert.equal(y.s.b[1], -1, 'serré entre 0 et 2 : pris'); assert.equal(y.s.turn, 1);
    const m = sable('seega', {...O, b: pose(25, [6, 13], [12, 20, 21])}); m.E.play(m.s, {f: 6, t: 11}, m.c); assert.equal(m.s.b[12], 1, 'au milieu, on ne craint rien'); const g = sable('seega', {...O, b: pose(25, [6, 24], [0, 2, 20])}); g.E.play(g.s, {f: 6, t: 1}, g.c); assert.equal(g.s.b[1], 0, 'se glisser entre deux adversaires ne risque rien');
    const e = sable('seega', {...O, b: pose(25, [5, 2, 15], [1, 24, 23, 10])}); e.E.play(e.s, {f: 5, t: 0}, e.c); assert.deepEqual([e.s.b[1], e.s.chain, coups(e)], [-1, 0, '0-5 fin'], 'le même pion peut prendre encore, ou s’arrêter'); e.E.play(e.s, {f: 0, t: 5}, e.c); assert.deepEqual([e.s.b[10], e.s.chain, e.s.turn], [-1, -1, 1]);
    const s = sable('seega', {...O, b: pose(25, [5, 2], [1, 24])}); s.E.play(s.s, {f: 5, t: 0}, s.c); assert.deepEqual([s.s.why, s.E.result(s.s, s.c).win], ['seul', [0]], 'un seul pion : perdu');
    const q = sable('seega', {...O, b: pose(25, [2, 6, 10, 11, 7], [0, 1, 5])}), i = q.E.play(q.s, {f: 7, t: 8}, q.c); assert.deepEqual([q.s.turn, i.say && i.say[0]], [0, '{name} est bloqué et passe son tour.'], 'bloqué : il passe, la partie continue');
});
t('🏝 Achi : trois à la file ; bloqué = perdu ; celui qui commence gagne s’il ne se trompe pas', () => {
    const x = sable('achi', {b: pose(9, [0, 4], [1, 2]), hand: [2, 2]}); x.E.play(x.s, {p: 8}, x.c); assert.deepEqual([x.s.why, x.E.result(x.s, x.c).win], ['file', [0]]); const y = sable('achi', {b: pose(9, [0, 4, 5, 7], [1, 2, 3, 6]), hand: [0, 0]}); assert.equal(coups(y), '4-8 5-8 7-8', 'le long des traits, vers le point libre');
    const T = x.E.table('achi').get(Array(9).fill(-1), 0); assert.deepEqual([T.v, T.d], [1, 11], 'gagné en 11 coups'); for (const lv of ['facile', 'moyen']) { const w = duel('sable', {variant: 'achi'}, 'difficile', lv, 12); assert.ok(w[0] > w[1] + 3, `achi, difficile contre ${lv} : ${w}`); }
});
t('🏝 Cinq champs : toujours en biais, sans prendre ; les sept places de l’autre ; 100 coups', () => {
    const x = sable('kono'); assert.equal(x.s.b.filter(z => z === 0).length, 7); assert.ok(x.E.legal(x.s, x.c).every(m => Math.abs(m.f % 5 - m.t % 5) === 1 && Math.abs(Math.floor(m.f / 5) - Math.floor(m.t / 5)) === 1)); const but = x.E.VAR.kono.set[1];
    const y = sable('kono', {b: pose(25, [...but.slice(0, 6), 13], [20, 21, 22, 23, 24, 15, 11])}); assert.equal(y.E.arrived(y.s, 0), 6); y.E.play(y.s, {f: 13, t: 9}, y.c); assert.deepEqual([y.s.why, y.E.result(y.s, y.c).win], ['arrive', [0]]);
    const cent = (a, b, ...m) => { const z = sable('kono', {n: 100 - m.length, b: pose(25, a, b)}); m.forEach(q => z.E.play(z.s, q, z.c)); const g = z.E.result(z.s, z.c); return [z.s.why, g.win, g.pts]; };
    assert.deepEqual(cent([0, 2, 1, 12, 7, 13, 15], [20, 21, 6, 8, 3, 5, 9], {f: 15, t: 11}), ['lent', [0], [3, 2]], '100 coups : le plus de pions arrivés gagne');
    assert.deepEqual(cent([0, 6, 8, 1, 7, 11, 17], [20, 21, 2, 4, 3, 5, 9], {f: 17, t: 13}), ['pas', [0], [2, 2]], 'à égalité : celui à qui il manque le moins de pas');
    assert.deepEqual(cent(...x.E.VAR.kono.set, {f: 15, t: 11}, {f: 9, t: 13}), ['pas', [], [0, 0]], 'tout pareil : nul');
});
t('🏝 Sable : la règle en quatre lignes, à côté, en dessous ou cachée ; le nom de la famille', () => {
    const d = Z.defs.get('sable').d; for (const [v] of d.fields[0].choices) { const h = d.rules({variant: v}); assert.equal(h.match(/<li>/g).length, 4, v); assert.ok(/wikipedia\.org\/wiki\/[^"]+"/.test(h) && !/\{n\}/.test(h)); } assert.ok(/Yot%C3%A9/.test(d.rules({variant: 'yote'})) && /fr\.wikipedia/.test(d.rules({variant: 'yote'})) && /en\.wikipedia/.test(d.rules({variant: 'achi'})));
    const side = {hidden: false}, root = {closest: () => ({querySelector: () => side})}; for (const [where, sous, cache] of [['cote', false, false], ['dessous', true, true], ['cachee', false, true]]) { const {c, s} = jeu('sable', {where}); assert.equal(/Comment on joue/.test(d.panel(s, c)), sous); d.onPanel(root, {c}); assert.equal(side.hidden, cache, where); }
    const E = d.engine(); assert.deepEqual([E.size({variant: 'pong'})[1], E.size({variant: 'pong', fam: 'MAZAUD'})[1]], [900, 992]);
});
t('Konane, lièvre, sable : les places à toucher sont assez grandes, dans la feuille et jamais l’une sur l’autre', () => {
    let vus = 0; for (const [key, L] of [['konane', [{size: '6'}, {size: '8'}, {size: '10'}, {shape: 'rect', rows: 14, cols: 17}, {shape: 'rect', rows: 14, cols: 6}, {shape: 'rect', rows: 6, cols: 17, mot: true}]], ['lievre', [{size: '11'}, {size: '17'}]], ['sable', ['pong', 'yote', 'seega', 'achi', 'kono'].map(variant => ({variant, fam: 'MAZAUD'}))]]) for (const r of L) {
        const {E, c} = jeu(key, r, 1), [W, H] = E.size(c), P = key === 'konane' ? (z => Array.from({length: z.R * z.C}, (_, i) => z.XY(i)))(E.lay(c)) : key === 'lievre' ? (b => b.col.map((_, i) => b.XY(i)))(E.board(Number(c.size))) : E.VAR[c.variant].P, p = jeu(key, {...r, open: 'milieu'}, 1), R = E.points(p.s, p.c, null, {me: p.s.turn}).map(x => x.r), q = Math.min(...R), nom = `${key} ${JSON.stringify(r)}`;
        assert.ok(q >= 20, `${nom} : ${q}`); P.forEach(([x, y], i) => { assert.ok(x - q >= 0 && x + q <= W && y - q >= 110 && y + q <= H, `${nom} : une place sort de la feuille, ou passe sous les noms`); for (let j = 0; j < i; j++) assert.ok(Math.hypot(x - P[j][0], y - P[j][1]) >= 2 * q - .01, `${nom} : deux places se touchent`); }); vus += P.length;
    } return `${vus} places`;
});
t('L’ordinateur : difficile bat facile, moyen aussi (réflexion raccourcie)', () => {
    const o = []; for (const [k, r, lv, n, ms, plus] of [['konane', {size: '6'}, 'difficile', 8, 40, 5], ['sable', {variant: 'pong'}, 'difficile', 16, 0, 5], ['sable', {variant: 'yote'}, 'difficile', 4, 40, 2], ['sable', {variant: 'seega'}, 'difficile', 4, 40, 2], ['sable', {variant: 'kono'}, 'difficile', 4, 20, 2], ['konane', {size: '8'}, 'moyen', 4, 40, 2], ['sable', {variant: 'yote'}, 'moyen', 6, 40, 3], ['sable', {variant: 'seega'}, 'moyen', 4, 40, 2], ['sable', {variant: 'kono'}, 'moyen', 8, 40, 5]]) { const w = duel(k, r, lv, 'facile', n, ms); o.push(`${r.variant || k}, ${lv} ${w.join('-')}`); assert.ok(w[0] >= w[1] + plus, `${r.variant || k}, ${lv} contre facile : ${w}`); } return `${o.join(' ; ')} (gagnées-perdues-nulles)`;
});
console.log(`${ok} vérifications ✓`);
