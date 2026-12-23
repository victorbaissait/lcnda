/* 🎲 Jeux traditionnels, 7e lot : 🐦 le coucou (assets/js/app-jeu-trad7.js, app-jeu-trad7-moteur.js), sans navigateur : tests/lib/jeux-trad.js. */
'use strict';
const assert = require('assert'), J = require('./lib/jeux-trad.js'), Z = J.lot(7), E = Z.engines.coucou, D = Z.defs.get('coucou').d, copy = x => JSON.parse(JSON.stringify(x));
let ok = 0; const t = (n, f) => { const t0 = Date.now(); const r = f(); ok++; console.log(`✓ ${n} (${Date.now() - t0} ms)${r ? ' — ' + r : ''}`); };
const conf = (n, r = {}, seed = 'essai') => J.config(Z, D, {...r, joueurs: n}, seed), X = (c, i) => Z.Z.makeX(c, [], i);
/** la carte de rang r (As 1 … Roi 13) et de couleur s (0 ♥ 1 ♦ 2 ♠ 3 ♣) */
const K = (r, s = 0) => s * 13 + r - 1;
/** pose ces cartes dans les mains, sans en perdre une : le reste va au paquet (le dernier de « dessus » sera tiré le premier) */
function pose(s, c, mains, dessus = []) { const tout = E.vue(s, 0, c).pack; s.hand = mains.slice(); s.know = mains.map((h, k) => mains.map((x, p) => (p === k ? x : -1))); s.deck = [...tout.filter(x => !mains.includes(x) && !dessus.includes(x)), ...dessus]; }
const toutes = (s, c) => { const l = [...s.deck, ...s.hand.filter(h => h >= 0)].sort((a, b) => a - b), p = E.vue(s, 0, c).pack.slice().sort((a, b) => a - b); assert.deepEqual(l, p, 'toutes les cartes sont là, une seule fois'); };

t('La fiche : 4 à 20 joueurs, cartes cachées, et la salle des téléphones assez grande', () => {
    assert.equal(D.players.min, 4); assert.equal(D.players.max, 20); assert.equal(D.players.def, 7); assert.ok(D.secret && D.ai);
    const salle = require('fs').readFileSync(require('path').join(__dirname, '..', 'electron', 'jeu-cousinade-salle.js'), 'utf8'), max = Number(/MAX_PLAYERS\s*=\s*(\d+)/.exec(salle)?.[1]); assert.ok(max >= 20, `la salle prend ${max} joueurs`); return `la salle en prend ${max}`;
});
t('Parties entières : règle, réglages, ordinateur, dessin', () => { const b = J.eprouver(Z, 'coucou', {parties: 1, max: 2500, seul: true, reglages: [{joueurs: 4}, {joueurs: 7, beans: 5, ties: 'un'}, {joueurs: 20, beans: 1, shape: 'longue', deck: '32'}, {joueurs: 5, shape: 'ovale', board: 'mien', boardc: '#2f6a24', fill: 'quadrille', fillc: '#ffffff', around: 'points', big: true, contrast: true, beanCol: '#ffffff'}, {joueurs: 9, board: 'noir', fill: 'ondes', names: false, fond: 'sombre', back: '#198754', cry: 'Halte !'}, {joueurs: 17, board: 'bleu', fill: 'damier', around: 'hachures'}]}); return `${b.coups.join(', ')} coups ; ${b.ia.join(' ; ')}`; });
t('À chaque nombre de joueurs et à chaque niveau : cartes comptées à chaque coup, haricots aussi, et un seul gagnant', () => {
    let coups = 0, parties = 0; for (let n = 4; n <= 20; n++) for (const niveau of ['facile', 'moyen', ...(n % 4 === 0 ? ['difficile'] : [])]) {
        const c = conf(n, {beans: 1 + n % 3, deck: n % 2 ? '52' : '32', ties: n % 3 ? 'tous' : 'un'}, `n${n}${niveau}`), s = E.create(c, X(c, 0)); let k = 0;
        while (!s.over && k < 4000) { toutes(s, c); assert.equal(s.pot + s.beans.reduce((a, b) => a + b, 0), n * c.beans, 'aucun haricot perdu'); const m = E.ai(copy(s), c, niveau, X(c, `ia${k}`)); assert.ok(E.legal(s, c).some(x => x.t === m.t), 'coup permis'); E.play(s, m, c, X(c, ++k)); }
        assert.ok(s.over, `${n} joueurs : la partie finit`); assert.equal(s.beans.filter(b => b > 0).length, 1); assert.equal(E.result(s, c).win[0], s.winner); coups += k; parties++;
    } return `${parties} parties, ${coups} coups`;
});
t('Le dessin : à chaque nombre de joueurs et pour chaque forme, rien ne se touche et aucune flèche ne passe sous une plaque', () => {
    const touche = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]; let fleches = 0;
    for (const shape of ['ronde', 'ovale', 'longue']) for (let n = 4; n <= 20; n++) {
        const c = {players: Array(n).fill({}), shape}, z = E.places(c), [W, H] = E.size(c), ou = `${shape}, ${n} joueurs`, U = z.P.map(p => [Math.min(p.x, p.kx - z.cw / 2), p.y, Math.max(p.x + z.pw, p.kx + z.cw / 2), p.y + z.h]), [tx, ty, tw, th] = z.table, table = [tx, ty, tx + tw + 12, ty + th + 12], air = (a, b) => Math.max(a[0] - b[2], b[0] - a[2], a[1] - b[3], b[1] - a[3]);
        assert.equal(U.length, n, ou); const q = z.ps / 2, pot = [z.pot[0] - q, z.pot[1] - q, z.pot[0] + q, z.pot[1] + q], pq = [z.deck[0] - z.dw / 2 - 5, z.deck[1] - z.dw * .7 - 5, z.deck[0] + z.dw / 2 + 7, z.deck[1] + z.dw * .7 + 7]; assert.ok(!touche(pot, pq), `${ou} : le paquet ne touche pas le pot`); for (const r of [pot, pq]) assert.ok(r[0] >= tx + 5 && r[1] >= ty + 5 && r[2] <= tx + tw - 5 && r[3] <= ty + th - 5, `${ou} : le paquet et le pot tiennent sur la table`);
        U.forEach((a, i) => { assert.ok(a[0] >= 8 && a[1] >= 8 && a[2] <= W - 8 && a[3] <= H - 8, `${ou} : la plaque ${i + 1} reste dans l’image`); assert.ok(air(a, table) > 16, `${ou} : la table touche la plaque ${i + 1}`); U.forEach((b, j) => assert.ok(j <= i || air(a, b) > 9, `${ou} : les plaques ${i + 1} et ${j + 1} se touchent`)); });
        for (let i = 0; i < n; i++) for (let j = -1; j < n; j++) { if (i === j) continue; const L = E.chemin(z, i, j); fleches++; // à n'importe quel voisin (les autres peuvent être sortis), ou au paquet (−1)
            for (let k = 1; k < L.length; k++) { const [a, b] = [L[k - 1], L[k]], R = [Math.min(a[0], b[0]) - 3, Math.min(a[1], b[1]) - 3, Math.max(a[0], b[0]) + 3, Math.max(a[1], b[1]) + 3]; assert.ok(Math.abs(a[0] - b[0]) < .6 || Math.abs(a[1] - b[1]) < .6, `${ou}, ${i}→${j} : la flèche est droite`); U.forEach((p, w) => assert.ok(!touche(R, w === i || w === j ? [p[0] + 6, p[1] + 6, p[2] - 6, p[3] - 6] : p), `${ou}, ${i}→${j} : la flèche passe sous la plaque ${w + 1}`)); assert.ok(!touche(R, j < 0 ? pot : table), `${ou}, ${i}→${j} : la flèche passe sur ${j < 0 ? 'le pot' : 'la table'}`); } }
    } return `51 plateaux, ${fleches} flèches`;
});
t('Garder, échanger, puis montrer : la plus petite carte perd un haricot', () => {
    const c = conf(4), s = E.create(c, X(c, 0)); assert.equal(s.dealer, 3); assert.equal(s.turn, 0); pose(s, c, [K(2), K(9), K(5), K(12)], [K(6, 1)]);
    E.play(s, {t: 'change'}, c, X(c, 1)); assert.deepEqual(s.hand, [K(9), K(2), K(5), K(12)], 'les deux cartes sont échangées'); assert.equal(s.know[0][1], K(2), 'je sais ce que j’ai donné'); assert.equal(s.know[1][0], K(9)); assert.equal(s.know[2][0], -1, 'les autres ne savent pas');
    E.play(s, {t: 'garde'}, c, X(c, 2)); E.play(s, {t: 'garde'}, c, X(c, 3)); assert.equal(s.turn, 3); E.play(s, {t: 'change'}, c, X(c, 4)); assert.equal(s.hand[3], K(6, 1), 'celui qui donne échange avec le paquet'); assert.equal(s.deck[0], K(12), 'sa carte va sous le paquet');
    assert.equal(s.phase, 'fin'); assert.deepEqual(s.lost, [1]); assert.deepEqual(s.beans, [3, 2, 3, 3]); assert.equal(s.pot, 1); E.play(s, {t: 'donne'}, c, X(c, 5)); assert.equal(s.dealer, 0, 'on donne à tour de rôle'); assert.equal(s.turn, 1); toutes(s, c);
});
t('Un roi crie « Coucou ! » et refuse ; un roi tiré du paquet aussi', () => {
    const c = conf(4, {cry: 'Halte !'}), s = E.create(c, X(c, 0)); pose(s, c, [K(2), K(13), K(5), K(8)], [K(13, 2)]); const m = {t: 'change'}; assert.ok(!/roi/.test(E.tell(s, m, c)[0]), 'avant de jouer, rien ne dit que le voisin a un roi');
    const r = E.play(s, m, c, X(c, 1)); assert.deepEqual(s.hand, [K(2), K(13), K(5), K(8)], 'rien ne change de main'); assert.equal(s.cry, 1); assert.equal(r.say[1].cry, 'Halte !'); assert.ok(s.know.every(k => k[1] === K(13)), 'tout le monde a vu le roi'); assert.equal(m.r, 1);
    E.play(s, {t: 'garde'}, c, X(c, 2)); E.play(s, {t: 'garde'}, c, X(c, 3)); E.play(s, {t: 'change'}, c, X(c, 4)); assert.equal(s.hand[3], K(8), 'il garde sa carte'); assert.equal(s.top, K(13, 2)); toutes(s, c); assert.deepEqual(s.lost, [0]);
});
t('Ex æquo : tous perdent, ou un seul ; et le tour ne compte pas si plus personne n’avait de haricot', () => {
    const joue = (ties, beans, mains) => { const c = conf(4, {ties, beans}), s = E.create(c, X(c, 0)); pose(s, c, mains); for (let i = 1; i < 5; i++) E.play(s, {t: 'garde'}, c, X(c, i)); return s; };
    assert.deepEqual(joue('tous', 2, [K(3), K(9), K(3, 1), K(8)]).lost, [0, 2]); assert.deepEqual(joue('un', 2, [K(9), K(3), K(3, 1), K(8)]).lost, [1], 'le premier qui a parlé');
    const s = joue('tous', 1, [K(7), K(7, 1), K(7, 2), K(7, 3)]); assert.ok(s.nul && !s.over); assert.deepEqual(s.beans, [1, 1, 1, 1]); const v = joue('tous', 1, [K(7), K(7, 1), K(7, 2), K(8)]); assert.ok(v.over); assert.equal(v.winner, 3); assert.deepEqual(v.out, [true, true, true, false]);
});
t('L’ordinateur ne triche pas : changer les cartes qu’il ne voit pas ne change jamais son coup', () => {
    let vus = 0; for (let z = 0; z < 60; z++) {
        const c = conf(5 + z % 9, {deck: z % 2 ? '32' : '52'}, `triche${z}`), s = E.create(c, X(c, 0)); let k = 0; while (!s.over && k < 14 + z % 9) { const m = E.ai(copy(s), c, 'facile', X(c, `a${k}`)); E.play(s, m, c, X(c, ++k)); if (s.phase === 'fin' || s.over) continue;
            const i = s.turn, su = s.know[i], cache = s.hand.map((h, p) => p).filter(p => s.hand[p] >= 0 && su[p] < 0), b = copy(s), R = Z.L.rng(`mel${z}:${k}`), pot = [...cache.map(p => s.hand[p]), ...s.deck]; for (let q = pot.length - 1; q > 0; q--) { const j = Math.floor(R() * (q + 1)); [pot[q], pot[j]] = [pot[j], pot[q]]; }
            cache.forEach((p, q) => { b.hand[p] = pot[q]; b.know[p][p] = pot[q]; }); b.deck = pot.slice(cache.length); toutes(b, c);
            for (const niveau of ['facile', 'moyen', 'difficile']) { assert.equal(E.ai(copy(b), c, niveau, X(c, 'x')).t, E.ai(copy(s), c, niveau, X(c, 'x')).t, `${niveau} : même coup`); vus++; } }
    } return `${vus} coups comparés`;
});
t('Difficile perd moins de haricots que facile, et moyen aussi', () => {
    const perd = {}; for (const [a, b] of [['difficile', 'facile'], ['moyen', 'facile'], ['difficile', 'moyen']]) { const n = [0, 0]; for (let z = 0; z < 500; z++) { const c = conf(6, {}, `duel${a}${b}${z}`), s = E.create(c, X(c, 0)); s.dealer = z % 6; s.turn = (s.dealer + 1) % 6; for (let k = 0; s.phase === 'jeu'; k++) E.play(s, E.ai(s, c, s.turn % 2 ? b : a, X(c, `d${k}`)), c, X(c, k + 1)); s.lost.forEach(i => n[i % 2]++); } perd[`${a} / ${b}`] = n; }
    assert.ok(perd['difficile / facile'][0] < perd['difficile / facile'][1] * .85, JSON.stringify(perd)); assert.ok(perd['moyen / facile'][0] < perd['moyen / facile'][1] * .9, JSON.stringify(perd)); return Object.entries(perd).map(([k, v]) => `${k} : ${v.join(' et ')}`).join(' ; ');
});
t('Le téléphone de chacun : sa carte, et pas celle des autres', () => {
    const c = conf(6), s = E.create(c, X(c, 0)); pose(s, c, [K(2), K(9), K(5), K(12), K(7), K(8)]); const txt = i => E.lines(s, c, i).map(x => Z.w.LCNDA_I18N.t(x[0], x[1])).join(' | '); assert.match(txt(3), /Dame de cœur/); assert.ok(!/Dame/.test(txt(2))); assert.match(txt(0), /Ton voisin/); assert.match(txt(5), /tu peux échanger avec le paquet/);
    const vu = i => { const p = {E, c, s, people: J.gens(6), moves: []}; return J.dessin(Z, 'coucou', p, {me: i, people: J.gens(6)}).texts; }; assert.ok(vu(3).includes('D') && !vu(2).includes('D') && !vu(null).includes('D'), 'l’image du voisin ne montre pas ma carte');
    assert.equal(E.open(s), false, 'pendant le tour, les cartes sont cachées'); { const z = copy(s); z.phase = 'fin'; assert.equal(E.open(z), true, 'à la fin du tour, tout le monde les voit'); }
    for (const x of E.points(s, c, null, {me: 0})) assert.ok(!/ de (cœur|pique|trèfle|carreau)/.test(JSON.stringify(x.label)), 'le grand écran ne dit pas la carte');
});
t('Première partie : une personne, l’ordinateur en face, avec les prénoms des ancêtres', () => {
    const c = {...D.defaults(), players: Array.from({length: 7}, (_, i) => ({name: `Joueur ${i + 1}`, color: '#0066cc', ai: ''})), seed: 'z'}; Z.Z.cleanFields(D, c); D.clean(c); assert.deepEqual(c.players.map(p => p.ai), ['', ...Array(6).fill('moyen')]); c.players[3].ai = ''; D.clean(c); assert.equal(c.players[3].ai, '', 'ensuite, on garde le choix');
    const g = D.pick(J.gens(7), c), r = D.prepare(c, g); assert.equal(r.players[0].name, 'Joueur 1'); assert.equal(r.players[1].name, g[1].first); assert.equal(new Set(r.players.map(p => p.name)).size, 7, 'tous différents'); assert.equal(D.prepare({...c, anc: false}, g).players[1].name, 'Joueur 2');
});
console.log(`${ok} vérifications ✓`);
