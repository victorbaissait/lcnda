'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * Test des 5 jeux de plateau du groupe « plateau2 » : 🟤 Backgammon, 🌰 Awalé, 🔳 Jeu du moulin, ✡ Dames chinoises, ⚂ 421.
 *     node tests/test-jeux-plateau2.js          (SHOTS=dossier pour garder des captures)
 * 1. Les moteurs sans écran (require) : backgammon (départ, doubles, obligation de jouer le plus de dés et le plus fort, rentrée,
 *    prises, sortie, gammon / backgammon, videau, ordinateur) ; awalé (semis, saut du trou de départ, prises en chaîne, grand chelem,
 *    interdiction d'affamer, fins) ; moulin (géométrie 9 et 12, pose, moulin, pions protégés, vol à 3, défaites, nulles) ;
 *    dames chinoises (étoile de 121 trous, sauts en chaîne, 2/3/4/6 joueurs, victoire malgré un pion resté chez lui) ;
 *    421 (rangs et valeurs des combinaisons, charge, décharge et nombre de lancers, nénette, belle, fin) ; ordinateurs légaux et classés.
 * 2. Le navigateur, sur une petite généalogie servie par un vrai « php -S » : une partie de chaque (clics, ↶, ordinateur qui répond),
 *    reprise après rechargement, portraits / prénoms d'ancêtres (jamais un vivant ni une fiche confidentielle), aucun POST,
 *    390 px clair et sombre sans débordement, anglais, mode consultation (kiosque), aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');
const L = require('../assets/js/app-jeu-famille-logique.js');
const B = require('../assets/js/app-jeu-backgammon-moteur.js');
const A = require('../assets/js/app-jeu-awale-moteur.js');
const M = require('../assets/js/app-jeu-moulin-moteur.js');
const H = require('../assets/js/app-jeu-halma-moteur.js');
const Q = require('../assets/js/app-jeu-421-moteur.js');

let failures = 0;
const ok = msg => console.log('  ✓ ' + msg);
async function t(name, fn) { try { await fn(); ok(name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n    ')); } }
const KEYS = ['backgammon', 'awale', 'moulin', 'halma', 'q421'];

(async () => {
    console.log('🟤 Backgammon (moteur)');
    const bg = (pts, {turn = 0, dice = [], bar = [0, 0], off = [0, 0]} = {}) => { const s = B.create(); s.b.fill(0); Object.entries(pts).forEach(([i, v]) => { s.b[Number(i)] = v; }); Object.assign(s, {turn, dice: dice.slice(), rolled: dice.slice(0, 2), bar: bar.slice(), off: off.slice(), opening: false}); return s; };
    await t('départ : 15 dames chacun, 167 points à parcourir, jet d’ouverture sans égalité', () => {
        const s = B.create();
        assert.equal(s.b.filter(x => x > 0).reduce((a, b) => a + b, 0), 15); assert.equal(-s.b.filter(x => x < 0).reduce((a, b) => a + b, 0), 15);
        assert.deepEqual([B.pip(s, 0), B.pip(s, 1)], [167, 167]);
        for (let k = 0; k < 30; k++) { const o = B.openingRoll(B.create(), L.rng('o' + k)); assert.notEqual(o.dice[0], o.dice[1]); assert.equal(o.turn, o.dice[0] > o.dice[1] ? 0 : 1); assert.equal(o.opening, false); }
        const d = B.roll(B.create(), () => 0.5); assert.deepEqual(d.dice, [4, 4, 4, 4], 'un double se joue 4 fois');
    });
    await t('il faut jouer le plus de dés possible, et le plus fort quand un seul passe', () => {
        // une dame en 10 (b[9]) ; 6 et 5 : b[3] bloqué par l'autre, b[4] libre ; après le 5 (b[4]), le 6 ne passe plus (b[-2])
        const s = bg({9: 1, 3: -2, 22: -2}, {dice: [6, 5]});
        const st = B.legalSteps(s); assert.deepEqual(st.map(m => [m.from, m.to, m.die]), [[9, 4, 5]], 'seul le 5 passe');
        // un seul dé jouable des deux (l'un ou l'autre) : le plus fort
        const s2 = bg({20: 1, 14: -2, 13: -2, 8: -2}, {dice: [6, 1]}); // 20-6=14 fermé ; 20-1=19 puis 19-6=13 fermé ; donc un seul dé : 1… ou 6 ? 6 fermé → le 1
        assert.deepEqual(B.legalSteps(s2).map(m => m.die), [1]);
        const s3 = bg({20: 1, 13: -2, 12: -2, 8: -2}, {dice: [6, 1]}); // 20-6=14 libre puis 14-1=13 fermé ; 20-1=19 puis 19-6=13 fermé → un seul dé : le 6
        assert.deepEqual(B.legalSteps(s3).map(m => m.die), [6], 'le plus fort quand un seul des deux passe');
        assert.equal(B.maxDepth(B.clone(s3)), 1);
    });
    await t('frapper un blot (il va sur la barre), rentrée obligatoire, entrée fermée = aucun coup', () => {
        const s = bg({10: 1, 7: -1, 0: -14}, {dice: [3, 2]});
        assert.ok(B.play(s, {from: 10, to: 7, die: 3}));
        assert.deepEqual([s.b[7], s.bar[1]], [1, 1]);
        B.endTurn(s); s.dice = [4, 1];
        assert.ok(B.legalSteps(s).every(m => m.from === B.BAR), 'la barre d’abord');
        assert.deepEqual(B.legalSteps(s).map(m => m.to).sort((a, b) => a - b), [0, 3]);
        const shut = bg({0: 2, 1: 2, 2: 2, 3: 2, 4: 2, 5: 2, 12: -14}, {turn: 1, dice: [6, 3], bar: [0, 1]});
        assert.equal(B.legalSteps(shut).length, 0, 'jan fermé : on ne rentre pas');
    });
    await t('sortie : dé exact, dé plus fort depuis la dame la plus éloignée, interdite si une dame est dehors', () => {
        const s = bg({0: 2, 2: 3, 23: -15}, {dice: [6, 3], off: [10, 0]});
        const st = B.legalSteps(s);
        assert.ok(st.some(m => m.from === 2 && m.to === B.OFF && m.die === 3), 'le 3 sort la dame de la flèche 3');
        assert.ok(st.some(m => m.from === 2 && m.to === B.OFF && m.die === 6), 'le 6 sort la plus éloignée');
        assert.ok(!st.some(m => m.from === 0 && m.die === 6), 'pas une autre');
        const out = bg({0: 2, 2: 2, 8: 1, 23: -15}, {dice: [5, 4], off: [10, 0]});
        assert.ok(!B.legalSteps(out).some(m => m.to === B.OFF), 'une dame dehors (flèche 9) : pas de sortie tout de suite');
        assert.ok(B.play(out, {from: 8, to: 4, die: 4}));
        assert.ok(B.legalSteps(out).some(m => m.to === B.OFF && m.die === 5), 'toutes rentrées : le 5 sort la plus éloignée');
        const all = bg({0: 1, 23: -15}, {dice: [2, 1], off: [14, 0]});
        assert.ok(B.play(all, B.legalSteps(all)[0])); assert.equal(B.status(all).over, true);
    });
    await t('gammon (×2), backgammon (×3), mise du videau ; le videau change de main', () => {
        assert.deepEqual(B.status(bg({20: -15}, {off: [15, 0]})).kind, 'gammon');
        const g = B.status(bg({3: -15}, {off: [15, 0]})); assert.deepEqual([g.kind, g.mult], ['backgammon', 3]);
        const simple = B.status(bg({20: -14}, {off: [15, 1]})); assert.deepEqual([simple.kind, simple.points], ['simple', 1]);
        const s = bg({5: 15, 18: -15}); assert.equal(B.canDouble(s), true); B.doubleTaken(s); assert.deepEqual([s.cube, s.owner], [2, 1]);
        assert.equal(B.canDouble(s), false, 'le videau est chez l’autre'); B.endTurn(s); assert.equal(B.canDouble(s), true);
        assert.equal(B.canDouble(s, true), false, 'partie Crawford');
        const w = bg({20: -15}, {off: [15, 0]}); w.cube = 4; assert.equal(B.status(w).points, 8);
    });
    await t('l’ordinateur : tours toujours légaux, il finit ses parties, le moyen bat le facile', () => {
        let wins = 0;
        for (let k = 0; k < 8; k++) {
            const s = B.create(); B.openingRoll(s, L.rng('bgo' + k)); const R = L.rng('bg' + k), lv = k % 2 ? ['facile', 'moyen'] : ['moyen', 'facile']; let n = 0;
            while (!B.status(s).over && n < 1500) { if (!s.dice.length) B.roll(s, R); for (const m of B.aiSteps(s, lv[s.turn], R)) assert.ok(B.play(s, m), 'coup légal'); B.endTurn(s); n++; }
            const st = B.status(s); assert.ok(st.over); if (lv[st.winner] === 'moyen') wins++;
            assert.equal(s.off[st.winner], 15);
        }
        assert.ok(wins >= 6, `${wins} / 8`);
        const s = B.create(); B.openingRoll(s, L.rng('dif')); const t0 = Date.now(); B.aiSteps(s, 'difficile'); assert.ok(Date.now() - t0 < 2000);
    });

    console.log('🌰 Awalé (moteur)');
    const aw = (pits, turn = 0, store = [0, 0]) => { const s = A.create(); s.pits = pits.slice(); s.turn = turn; s.store = store.slice(); s.keys = []; s.total = 48; return s; };
    await t('semis : une graine par trou, 12 graines ou plus sautent le trou de départ', () => {
        const s = A.create(); const r = A.play(s, 2); assert.ok(r.ok); assert.deepEqual(s.pits, [4, 4, 0, 5, 5, 5, 5, 4, 4, 4, 4, 4]); assert.equal(s.turn, 1);
        const big = aw([0, 0, 0, 0, 0, 13, 1, 1, 1, 1, 1, 1]); const rb = A.play(big, 5);
        assert.equal(big.pits[5], 0, 'le trou de départ reste vide'); assert.equal(rb.last, 7, '13 graines : on saute le trou 5'); assert.deepEqual([rb.caps, big.store[0]], [[7, 6], 6]);
    });
    await t('prises de 2 ou 3 en remontant, seulement chez l’autre ; grand chelem sans prise', () => {
        const s = aw([0, 0, 0, 0, 2, 2, 1, 2, 4, 1, 1, 1]); // le trou 5 (2 graines) va en 6, 7 → 2, 3 : prise de 7 (3) puis 6 (2)
        const r = A.play(s, 5); assert.deepEqual(r.caps, [7, 6]); assert.equal(s.store[0], 5);
        const s2 = aw([1, 0, 0, 0, 0, 2, 1, 1, 0, 0, 0, 0]); const r2 = A.play(s2, 5); // tout prendre : grand chelem
        assert.equal(r2.slam, true); assert.deepEqual(r2.caps, []); assert.equal(s2.store[0], 0); assert.deepEqual(s2.pits.slice(6, 8), [2, 2]);
        const s3 = aw([1, 0, 0, 0, 0, 1, 1, 2, 0, 0, 0, 0]); A.play(s3, 5); assert.equal(s3.store[0], 2, 'le trou 6 fait 2 : prise, puis le trou 5 est chez soi : on s’arrête');
    });
    await t('ne pas affamer : seuls les coups qui nourrissent ; sinon la partie s’arrête et chacun ramasse', () => {
        const s = aw([1, 0, 0, 0, 3, 0, 0, 0, 0, 0, 0, 0], 0, [20, 24]);
        assert.deepEqual(A.legal(s), [4], 'le trou 4 nourrit, le trou 0 non');
        const s2 = aw([1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 1, [22, 24]); A.play(s2, 0);
        const s3 = aw([0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 0, [23, 24]); s3.turn = 0; // le joueur 0 ne peut nourrir le 1 (trou 1 → 2)
        assert.deepEqual(A.legal(s3), []);
        const e = aw([0, 1, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0], 1, [21, 24]); A.play(e, 7); // le 1 joue, le 0 a encore 1 graine
        assert.equal(e.store[0] + e.store[1] + e.pits.reduce((a, b) => a + b, 0), 48);
    });
    await t('fin : 25 graines gagnent, 24-24 nulle ; l’ordinateur (difficile > moyen > facile)', () => {
        const s = aw([0, 0, 0, 0, 0, 1, 2, 0, 0, 1, 0, 0], 0, [22, 22]); A.play(s, 5); assert.deepEqual([s.over, s.winner, s.reason], [true, 0, 'majorite']);
        const match = (a, b, n) => { let w = 0; for (let k = 0; k < n; k++) { const x = A.create(); const R = L.rng('aw' + k); x.turn = k % 2; let g = 0; while (!x.over && g++ < 500) { const i = A.bestMove(x, {level: x.turn === 0 ? a : b, rand: R, ms: 150}); assert.ok(A.play(x, i).ok); } assert.ok(x.over); if (x.winner === 0) w++; } return w; };
        assert.ok(match('moyen', 'facile', 6) >= 5); assert.ok(match('difficile', 'facile', 4) >= 4);
    });

    console.log('🔳 Jeu du moulin (moteur)');
    await t('géométrie : 24 points, 32 lignes et 16 moulins (9 pions) ; 48 lignes et 20 moulins (12 pions)', () => {
        const edges = G => G.adj.reduce((a, x) => a + x.length, 0) / 2;
        assert.deepEqual([edges(M.GEO[9]), M.GEO[9].mills.length, edges(M.GEO[12]), M.GEO[12].mills.length], [32, 16, 40, 20]);
        assert.deepEqual(M.pos(0), [0, 0]); assert.deepEqual(M.pos(20), [4, 4]); assert.deepEqual(M.pos(9), [3, 1]);
    });
    await t('pose, moulin, pion retiré hors moulin (ou dans un moulin si tous le sont), vol à 3 pions', () => {
        const s = M.create(9); s.b[0] = 1; s.b[1] = 1; s.b[8] = 2; s.b[16] = 2; s.b[10] = 2; s.b[12] = 2; s.b[14] = 2; s.hand = [7, 4];
        const mill = M.legal(s).filter(m => m.to === 2); assert.deepEqual(mill.map(m => m.cap).sort((a, b) => a - b), [8, 10, 12, 14, 16]);
        assert.ok(M.play(s, mill.find(m => m.cap === 10))); assert.equal(s.b[10], 0); assert.equal(s.hand[0], 6);
        const t2 = M.create(9); [0, 1, 2].forEach(i => { t2.b[i] = 2; }); t2.b[5] = 1; t2.b[4] = 1; t2.hand = [1, 0]; t2.b[20] = 2;
        const caps = new Set(M.legal(t2).filter(m => m.to === 6).map(m => m.cap)); assert.deepEqual([...caps].sort((a, b) => a - b), [20], 'le pion hors moulin seulement');
        t2.b[20] = 0; t2.hand = [1, 0]; const all = new Set(M.legal(t2).filter(m => m.to === 6).map(m => m.cap)); assert.deepEqual([...all].sort((a, b) => a - b), [0, 1, 2], 'tous dans un moulin : n’importe lequel');
        const f = M.create(9); f.hand = [0, 0]; [0, 9, 18].forEach(i => { f.b[i] = 1; }); [3, 5, 7, 12].forEach(i => { f.b[i] = 2; });
        assert.equal(M.phase(f), 'vol'); assert.equal(M.legal(f).filter(m => m.from === 0).length, 24 - 7, 'vol : partout');
        const nf = M.create(9, {fly: false}); Object.assign(nf, {hand: [0, 0], b: f.b.slice()}); assert.equal(M.phase(nf), 'jeu');
    });
    await t('on perd à 2 pions ou bloqué ; nulle à la répétition', () => {
        const lose = M.create(9); lose.hand = [0, 0]; [0, 1, 3].forEach(i => { lose.b[i] = 1; }); [12, 14].forEach(i => { lose.b[i] = 2; }); lose.turn = 1; M.checkEnd(lose);
        assert.deepEqual([lose.over, lose.winner, lose.reason], [true, 0, 'pions']);
        const blk = M.create(9); blk.hand = [0, 0]; blk.fly = false; [0, 2].forEach(i => { blk.b[i] = 1; }); [1, 7, 3, 9, 8, 10].forEach(i => { blk.b[i] = 2; }); blk.b[16] = 2; blk.b[23] = 1; blk.b[22] = 2; blk.b[15] = 2; blk.turn = 0; M.checkEnd(blk);
        assert.deepEqual([blk.over, blk.winner, blk.reason], [true, 1, 'bloque']);
        const r = M.create(9); r.hand = [0, 0]; [0, 4].forEach(i => { r.b[i] = 1; }); r.b[19] = 1; [10, 14, 23].forEach(i => { r.b[i] = 2; }); r.keys = [];
        const go = (f, to) => assert.ok(M.play(r, {from: f, to, cap: -1}));
        const seq = [[0, 1], [10, 11], [1, 0], [11, 10]]; let k = 0;
        while (!r.over && k < 16) { go(...seq[k % 4]); k++; }
        assert.deepEqual([r.over, r.reason, k], [true, 'repetition', 9], 'la troisième fois');
    });
    await t('l’ordinateur : coups légaux, il gagne contre le facile, le difficile répond en moins de 2 s', () => {
        let w = 0;
        for (let k = 0; k < 4; k++) { const s = M.create(9); s.turn = k % 2; const R = L.rng('mo' + k); let n = 0; while (!s.over && n++ < 400) { const m = M.bestMove(s, {level: s.turn === 0 ? 'moyen' : 'facile', rand: R, ms: 200}); assert.ok(M.play(s, m)); } if (s.winner === 0) w++; }
        assert.ok(w >= 3, `${w} / 4`);
        const s = M.create(12), t0 = Date.now(); M.bestMove(s, {level: 'difficile', ms: 600}); assert.ok(Date.now() - t0 < 2000);
    });

    console.log('✡ Dames chinoises (moteur)');
    await t('l’étoile : 121 trous, 6 pointes de 10, places de départ à 2, 3, 4 et 6 joueurs', () => {
        assert.equal(H.CELLS.length, 121); assert.deepEqual(H.TRI.map(x => x.length), [10, 10, 10, 10, 10, 10]);
        for (const n of [2, 3, 4, 6]) { const s = H.create(n); for (let p = 0; p < n; p++) assert.equal(s.b.filter(x => x === p).length, 10); }
        assert.throws(() => H.create(5));
        assert.deepEqual(H.SEATS[2].map(H.target), [0, 3]);
        assert.ok(H.legal(H.create(2)).every(m => !m.jump || m.path.length >= 1), 'au départ');
    });
    await t('pas simples et sauts en chaîne (jamais deux fois le même trou), option « pas d’arrêt chez les autres »', () => {
        const s = H.create(2); s.b.fill(-1); const c = (q, r) => H.at(q, r);
        s.b[c(0, 0)] = 0; s.b[c(0, -1)] = 1; s.b[c(0, -3)] = 1; s.turn = 0;
        const ms = H.movesFrom(s, c(0, 0)), to = new Set(ms.map(m => m.to));
        assert.ok(to.has(c(0, -2)) && to.has(c(0, -4)), 'deux sauts à la suite'); assert.equal(ms.find(m => m.to === c(0, -4)).path.length, 2);
        assert.equal(ms.filter(m => !m.jump).length, 5, 'cinq pas (le sixième trou est pris)');
        const ns = H.create(3, {noStay: true}); ns.b.fill(-1); ns.b[c(-5, 1)] = 0; ns.turn = 0; // pointe 4 (q < −4) : ni la sienne (3) ni sa cible (0)
        assert.ok(H.REGION[c(-5, 1)] === 4); const nm = H.movesFrom(ns, c(-5, 1)); assert.ok(nm.every(m => H.REGION[m.to] !== 4), 'pas d’arrêt dans la pointe 4');
    });
    await t('victoire : remplir la pointe d’en face, même avec un pion d’un autre resté chez lui ; classement', () => {
        const s = H.create(2); s.b.fill(-1);
        H.TRI[0].forEach((i, k) => { s.b[i] = k === 0 ? 1 : 0; }); // un pion du joueur 1 resté chez lui
        assert.equal(H.done(s, 0), true);
        s.b[H.TRI[0][0]] = -1; assert.equal(H.done(s, 0), false);
        const r = H.create(2); r.b.fill(-1); const last = H.TRI[0].find(i => H.CELLS[i].r === -5); H.TRI[0].filter(i => i !== last).forEach(i => { r.b[i] = 0; });
        const nb = H.NB[last].find(j => j >= 0 && r.b[j] < 0); r.b[nb] = 0; r.b[H.TRI[3][0]] = 1; r.turn = 0;
        assert.ok(H.play(r, {from: nb, to: last})); assert.deepEqual([r.over, r.ranks[0]], [true, 0]);
    });
    await t('l’ordinateur : 2, 3, 4 et 6 joueurs vont au bout, coups légaux ; difficile bat moyen', () => {
        for (const n of [2, 3, 4, 6]) { const s = H.create(n, {toEnd: true}), R = L.rng('h' + n); let k = 0; while (!s.over && k++ < 4000) assert.ok(H.play(s, H.bestMove(s, {level: ['facile', 'moyen', 'difficile'][s.turn % 3], rand: R}))); assert.ok(s.over); assert.equal(s.ranks.length, n); }
        let w = 0; for (let k = 0; k < 6; k++) { const s = H.create(2), R = L.rng('hd' + k), lv = k % 2 ? ['moyen', 'difficile'] : ['difficile', 'moyen']; while (!s.over) H.play(s, H.bestMove(s, {level: lv[s.turn], rand: R})); if (lv[s.ranks[0]] === 'difficile') w++; }
        assert.ok(w >= 5, `${w} / 6`);
    });

    console.log('⚂ 421 (moteur)');
    await t('les combinaisons : rangs et valeurs (421 > 111 > 116 > 666 > … > suites > autres > nénette)', () => {
        const order = ['421', '111', '116', '666', '115', '555', '112', '222', '654', '321', '653', '652', '432x', '221'].filter(k => k.length === 3);
        const st = order.map(k => Q.combo(k.split('').map(Number)).strength);
        for (let i = 1; i < st.length; i++) assert.ok(st[i - 1] > st[i], `${order[i - 1]} > ${order[i]}`);
        assert.deepEqual(['421', '111', '116', '666', '554', '432', '221', '631'].map(k => Q.combo(k.split('').map(Number)).value), [10, 7, 6, 6, 1, 2, 2, 1]);
        assert.equal(Q.combo([1, 2, 4]).key, '421', 'l’ordre des dés ne compte pas'); assert.equal(Q.combo([2, 1, 2]).nenette, true);
    });
    await t('la charge : un lancer chacun, le plus petit prend dans le pot ; puis la décharge, 3 lancers au plus fixés par le premier', () => {
        const s = Q.create(3, {tokens: 21});
        const dice = [[4, 2, 1], [6, 5, 3], [3, 2, 1]]; // 421 (10), rien, suite : le joueur 1 prend 10
        dice.forEach(d => { assert.ok(Q.roll(s, () => 0)); s.round.hands[Q.current(s)] = d; });
        // la main est gardée au moment du lancer : on refait proprement avec des dés imposés
        const s2 = Q.create(3, {tokens: 21}); const force = d => { let k = 0; return () => (d[k++] - 1) / 6 + 0.01; };
        Q.roll(s2, force([4, 2, 1])); Q.roll(s2, force([6, 5, 3])); Q.roll(s2, force([3, 2, 1]));
        assert.deepEqual([s2.pot, s2.tokens[1], s2.last.n, s2.last.loser, s2.last.winner], [11, 10, 10, 1, 0]);
        assert.equal(Q.current(s2), 1, 'le perdant commence');
        // vider le pot
        let g = 0; while (s2.phase === 'charge' && g++ < 50) Q.roll(s2, L.rng('c' + g));
        assert.equal(s2.phase, 'decharge'); assert.equal(s2.pot, 0); assert.equal(s2.tokens.reduce((a, b) => a + b, 0), 21);
        if (!s2.over) {
            const first = Q.current(s2); Q.roll(s2, L.rng('d1')); Q.stop(s2); // le premier s'arrête après 1 lancer
            assert.equal(s2.round.limit, 1, 'les autres : 1 lancer au plus'); assert.notEqual(Q.current(s2), first);
        }
    });
    await t('nénette : 2 jetons de plus ; égalité pour la plus petite : la belle ; fin quand un joueur a tous les jetons', () => {
        const s = Q.create(2, {tokens: 21}); const force = d => { let k = 0; return () => (d[k++] - 1) / 6 + 0.01; };
        Q.roll(s, force([6, 6, 6])); Q.roll(s, force([2, 2, 1]));
        assert.deepEqual([s.last.n, s.tokens[1], s.last.nenette], [8, 8, true]);
        const b = Q.create(3, {tokens: 21}); Q.roll(b, force([6, 5, 4])); Q.roll(b, force([6, 3, 2])); Q.roll(b, force([6, 3, 2]));
        assert.ok(b.round.barrage, 'la belle'); assert.deepEqual(b.round.order, [1, 2]);
        Q.roll(b, force([1, 1, 1])); Q.roll(b, force([5, 3, 2]));
        assert.deepEqual([b.last.loser, b.last.winner, b.last.n], [2, 0, 2], 'la suite du premier tour (2 jetons) va au perdant de la belle');
        const end = Q.create(2, {tokens: 11}); let k = 0; while (!end.over && k++ < 500) Q.aiTurn(end, 'moyen', L.rng('e' + k));
        assert.ok(end.over); assert.equal(end.tokens[end.loser], 11);
    });
    await t('l’ordinateur : toujours dans les règles ; le difficile perd moins que le facile', () => {
        const lost = [0, 0];
        for (let g = 0; g < 30; g++) { const s = Q.create(2, {starter: g % 2}), R = L.rng('qq' + g); let n = 0; while (!s.over && n++ < 3000) { Q.aiTurn(s, Q.current(s) === 0 ? 'difficile' : 'facile', R); assert.equal(s.pot + s.tokens.reduce((a, b) => a + b, 0), 21); } assert.ok(s.over); lost[s.loser]++; }
        assert.ok(lost[0] < lost[1], `${lost}`);
    });

    await browserPart();
    console.log(failures ? `\n${failures} échec(s)` : '\nTout est bon.');
    process.exit(failures ? 1 : 0);
})();

/* ═════ 2. Navigateur ═════ */
async function browserPart() {
    console.log('Navigateur');
    if (process.env.NO_BROWSER) { console.log('  (NO_BROWSER : partie navigateur sautée)'); return; }
    let pw; try { pw = require('/opt/node22/lib/node_modules/playwright'); } catch (_) { try { pw = require('playwright'); } catch (__) { console.log('  (Playwright absent : partie navigateur sautée)'); return; } }
    const appRoot = path.resolve(__dirname, '..'), phpPath = findPhp([devBundledPhp()]);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-plateau2-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $p = db();
$names = [['Jeanne','MAZAUD'],['Pierre','LACOMBE'],['Marie','DURAND'],['Louis','VALOMBRE'],['Anne','MAZAUD'],['Jean','LACOMBE'],['Rose','DURAND'],['Paul','VALOMBRE']];
foreach ($names as $i => $n) $p->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,0)")->execute([$n[0], $n[1], $i % 2 ? 'male' : 'female', 'deceased']);
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Vivant','Toujours','male','living')");
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES('Cachée','Secrète','female','deceased',1)");
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (r.status !== 0 || !/ok$/.test(r.stdout.trim())) { failures++; console.log('  ✗ base de test\n' + (r.stderr || r.stdout)); return; }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const shots = process.env.SHOTS || '';
    const browser = await pw.chromium.launch();
    const errors = [], posts = []; let watch = false;
    const hook = (page, tag) => {
        page.on('pageerror', e => errors.push(`${tag} : ${e.message}`));
        page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push(`${tag} console : ${m.text()}`); });
        page.on('request', q => {
            if (!watch || /^(GET|HEAD)$/.test(q.method())) return;
            let keys = []; try { const b = JSON.parse(q.postData() || '{}'); keys = [...Object.keys(b.set || {}), ...(b.remove || [])]; } catch (_) {}
            if (/action=save_settings/.test(q.url()) && keys.length && !keys.some(k => /jeux/.test(k))) return;
            posts.push(q.method() + ' ' + q.url() + ' ' + keys.join(','));
        });
    };
    const openPage = async ({w = 1440, lang = ''} = {}) => {
        const ctx = await browser.newContext({viewport: {width: w, height: 950}});
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => rt.abort());
        await ctx.addInitScript(l => { try { if (!sessionStorage.getItem('p2-set')) { if (l) localStorage.setItem('lcnda-langue', l); else localStorage.removeItem('lcnda-langue'); sessionStorage.setItem('p2-set', '1'); } localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} }, lang);
        const page = await ctx.newPage(); hook(page, `${lang || 'fr'} ${w}px`);
        await page.goto(base);
        await page.waitForFunction(k => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_APP?.state?.csrf && k.every(x => window.LCNDA_JEUX_FAMILLE?.KEYS?.includes(x)), KEYS, {timeout: 30000});
        await page.evaluate(async () => { document.documentElement.classList.add('a11y-calm'); await window.LCNDA_APP.setModule('jeu'); });
        await page.waitForSelector('select[name="variant"]');
        return page;
    };
    const setup = async (page, key) => {
        if (!await page.$('select[name="variant"]')) { await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]'); }
        await page.selectOption('select[name="variant"]', key); await page.waitForSelector(`.jf-${key} #jf-setup-form`);
    };
    const game = page => page.evaluate(() => window.LCNDA_JEUX_FAMILLE._games()[0]);
    const startGame = async (page, key) => { await page.evaluate(() => document.querySelector('#jf-setup-form [type=submit]').click()); await page.waitForSelector('[data-jf-play] .jp-bar'); const g = await game(page); assert.equal(g.kind, key); return g; };
    // une condition écrite en texte devient une fonction : la règle de sécurité de l’app (CSP, sans « unsafe-eval ») refuse d’évaluer du texte à chaque essai
    const until = (page, fn, arg, timeout = 10000) => page.waitForFunction(typeof fn === 'string' ? new Function(`return (${fn});`) : fn, arg, {timeout});
    try {
        const page = await openPage();
        await t('les 5 jeux sont dans « Jeu ▾ » avec les autres', async () => {
            const opts = await page.$$eval('select[name="variant"] option', l => l.map(o => o.value));
            [...KEYS, 'echecs', 'yams'].forEach(k => assert.ok(opts.includes(k), k));
        });
        await t('🟤 backgammon contre l’ordinateur : déplacer une dame, ↶, l’ordinateur joue, portraits d’ancêtres, reprise', async () => {
            await setup(page, 'backgammon'); await page.click('[data-jf-seg="fam"][data-v="portraits"]');
            const g0 = await startGame(page, 'backgammon'); watch = true;
            assert.equal(g0.fams.length, 2); assert.ok(!g0.fams.some(a => /Vivant|Cachée/.test(a.name)), 'jamais un vivant ni une fiche confidentielle');
            assert.ok(await page.$('.jp2-badge'), 'l’ancêtre à côté du joueur');
            // jouer jusqu'à ce que ce soit aux blancs (l'ordinateur noir joue tout seul)
            await until(page, () => { const g = window.LCNDA_JEUX_FAMILLE._games()[0]; return g.s.turn === 0; }, null, 15000);
            let g = await game(page);
            if (!g.s.dice.length) { await page.click('[data-jpb-roll]'); await until(page, () => window.LCNDA_JEUX_FAMILLE._games()[0].s.dice.length > 0 || window.LCNDA_JEUX_FAMILLE._games()[0].s.turn === 1); g = await game(page); }
            if (g.s.turn === 0 && g.s.dice.length) {
                const m = await page.evaluate(() => { const s = window.LCNDA_JEUX_FAMILLE._games()[0].s; return window.LCNDA_BACKGAMMON.legalSteps(s)[0]; });
                const before = g.s.dice.length;
                await page.click(`.jpb-board [data-pt="${m.from === 24 ? 'bar' : m.from}"]`);
                assert.ok(await page.$('.jpb-board .is-to'), 'les arrivées sont marquées');
                await page.click(`.jpb-board [data-pt="${m.to === 25 ? 'off' : m.to}"]`);
                await until(page, n => { const s = window.LCNDA_JEUX_FAMILLE._games()[0].s; return s.dice.length < n || s.turn === 1; }, before);
                await page.click('[data-jp-undo]');
                await until(page, n => { const s = window.LCNDA_JEUX_FAMILLE._games()[0].s; return s.turn === 0 && s.dice.length === n; }, before);
            }
            // reprise : on recharge la page, on rouvre la partie depuis la colonne de gauche
            const id = (await game(page)).id, snap = JSON.stringify((await game(page)).s.b);
            await page.reload(); await page.waitForFunction(() => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_JEUX_FAMILLE?.KEYS?.includes('backgammon'));
            await page.evaluate(async () => { document.documentElement.classList.add('a11y-calm'); await window.LCNDA_APP.setModule('jeu'); });
            await page.waitForSelector(`[data-jf-open="${id}"]`); await page.click(`[data-jf-open="${id}"]`); await page.waitForSelector('.jpb-board');
            assert.equal(JSON.stringify((await game(page)).s.b), snap, 'la même position');
            await page.click('[data-jp-rules]'); await page.waitForSelector('dialog[open] .jp-rules'); assert.match(await page.textContent('dialog[open]'), /videau/);
            await page.click('dialog[open] [data-h-close]'); await page.waitForFunction(() => !document.querySelector('dialog[open]'));
            if (shots) await page.screenshot({path: path.join(shots, 'backgammon.png'), fullPage: true});
            watch = false;
        });
        await t('🌰 awalé à deux : semer, la main passe, ↶ ; prénoms d’ancêtres', async () => {
            await setup(page, 'awale'); await page.selectOption('.jf-player[data-i="1"] select[name="pai"]', ''); await page.click('[data-jf-seg="fam"][data-v="prenoms"]');
            const g0 = await startGame(page, 'awale'); watch = true;
            assert.ok(await page.$('.jp2-badge.is-name'));
            await page.click('.jpa-board [data-pit="2"]'); await until(page, () => window.LCNDA_JEUX_FAMILLE._games()[0].s.turn === 1);
            assert.deepEqual((await game(page)).s.pits, [4, 4, 0, 5, 5, 5, 5, 4, 4, 4, 4, 4]);
            await page.click('.jpa-board [data-pit="8"]'); await until(page, () => window.LCNDA_JEUX_FAMILLE._games()[0].s.turn === 0);
            await page.click('[data-jp-undo]'); await until(page, () => window.LCNDA_JEUX_FAMILLE._games()[0].s.turn === 1);
            assert.equal(g0.s.turn, 0);
            // au clavier : flèches puis Entrée
            await page.focus('.jpa-board [tabindex="0"]'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter');
            if (shots) await page.screenshot({path: path.join(shots, 'awale.png'), fullPage: true});
            watch = false;
        });
        await t('🔳 moulin contre l’ordinateur : poser, il répond ; un moulin demande le pion à retirer', async () => {
            await setup(page, 'moulin'); await startGame(page, 'moulin'); watch = true;
            await page.click('.jpo-board [data-pt="0"]'); await until(page, () => { const g = window.LCNDA_JEUX_FAMILLE._games()[0]; return g.s.turn === 0 && g.hist.length >= 2; });
            assert.equal((await game(page)).s.b[0], 1);
            // forcer une position : deux blancs alignés, le troisième fait un moulin
            await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]');
            await page.evaluate(() => { const g = window.LCNDA_JEUX_FAMILLE._games()[0]; g.s.b = Array(24).fill(0); g.s.b[0] = 1; g.s.b[1] = 1; g.s.b[12] = 2; g.s.b[14] = 2; g.s.hand = [7, 7]; g.s.turn = 0; window.LCNDA_JEUX_FAMILLE._write(g); });
            const id = (await game(page)).id; await page.click(`[data-jf-open="${id}"]`); await page.waitForSelector('.jpo-board');
            await page.click('.jpo-board [data-pt="2"]'); await page.waitForSelector('.jpo-board .is-cap');
            await page.click('.jpo-board [data-pt="12"]');
            // l’ordinateur répond en une demi-seconde et peut reprendre cette case : on regarde aussi la position d’avant sa réponse
            await until(page, () => { const g = window.LCNDA_JEUX_FAMILLE._games()[0], last = g.hist.length ? JSON.parse(g.hist[g.hist.length - 1]) : null; return g.s.b[12] === 0 || (g.s.turn === 0 && last?.turn === 1 && last.b[12] === 0); });
            if (shots) await page.screenshot({path: path.join(shots, 'moulin.png'), fullPage: true});
            watch = false;
        });
        await t('✡ dames chinoises à 3 (une personne, deux ordinateurs) : un pas, les ordinateurs répondent ; 5 joueurs refusé', async () => {
            await setup(page, 'halma');
            while ((await page.$$('.jf-player')).length < 5) await page.click('[data-jf-padd]');
            await page.evaluate(() => document.querySelector('#jf-setup-form [type=submit]').click());
            await page.waitForSelector('[data-jf-err] .ui-notice, [data-jf-err] *'); assert.match(await page.textContent('[data-jf-err]'), /pas à 5/);
            while ((await page.$$('.jf-player')).length > 3) await page.click('[data-jf-pdel="3"]');
            await startGame(page, 'halma'); watch = true;
            assert.equal(await page.$$eval('.jph-board [data-h]', l => l.length), 121);
            const m = await page.evaluate(() => window.LCNDA_HALMA.legal(window.LCNDA_JEUX_FAMILLE._games()[0].s).find(x => !x.jump));
            await page.click(`.jph-board [data-h="${m.from}"]`); await page.click(`.jph-board [data-h="${m.to}"]`);
            await until(page, () => { const g = window.LCNDA_JEUX_FAMILLE._games()[0]; return g.s.ply >= 3 && g.s.turn === 0; });
            if (shots) await page.screenshot({path: path.join(shots, 'halma.png'), fullPage: true});
            watch = false;
        });
        await t('⚂ 421 à 3 : lancer, garder un dé, s’arrêter ; les ordinateurs jouent ; les jetons font toujours le compte', async () => {
            await setup(page, 'q421'); await startGame(page, 'q421'); watch = true;
            for (let k = 0; k < 4; k++) {
                await until(page, () => { const s = window.LCNDA_JEUX_FAMILLE._games()[0].s; return s.over || s.round.order[s.round.idx] === 0; }, null, 20000);
                if ((await game(page)).s.over) break;
                await page.click('[data-jpq-roll]');
                const s = (await game(page)).s;
                if (s.round.thrown && s.round.thrown < s.round.limit) { await page.click('[data-jpq-die="0"]'); assert.equal((await game(page)).s.round.keep[0], true); await page.click('[data-jpq-stop]'); }
                const g = await game(page); assert.equal(g.s.pot + g.s.tokens.reduce((a, b) => a + b, 0), 21);
            }
            assert.ok((await game(page)).s.roundNo >= 3);
            if (shots) await page.screenshot({path: path.join(shots, '421.png'), fullPage: true});
            watch = false;
        });
        await t('aucun POST pendant les parties', () => assert.deepEqual(posts, []));
        await t('390 px, clair puis sombre : préparation et parties sans débordement', async () => {
            await page.setViewportSize({width: 390, height: 844});
            for (const theme of ['light', 'dark']) {
                await page.evaluate(th => { document.documentElement.dataset.theme = th; }, theme);
                for (const k of KEYS) {
                    await page.click('[data-jf-new]').catch(() => {}); await page.waitForTimeout(150);
                    await page.evaluate(() => localStorage.setItem('lcnda-jeux-famille-v1', '[]'));
                    await setup(page, k);
                    const o1 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); assert.ok(o1 <= 1, `${theme} ${k} préparation : ${o1}px de trop`);
                    await startGame(page, k); await page.waitForTimeout(250);
                    const o2 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); assert.ok(o2 <= 1, `${theme} ${k} partie : ${o2}px de trop`);
                    if (shots) await page.screenshot({path: path.join(shots, `${k}-390-${theme}.png`), fullPage: true});
                }
            }
        });
        await page.context().close();
        await t('en anglais : les 5 préparations et parties n’ont presque plus de français', async () => {
            const R = require('../scripts/i18n-remaining.js'), isFr = R.make('en'), en = await openPage({lang: 'en'}), bad = {};
            const texts = () => en.evaluate(() => {
                const el = document.querySelector('.goose-page')?.parentElement || document.querySelector('main'), out = new Set();
                const skip = '[data-i18n-off], script, style, textarea, svg, .jf-player input, .side-button strong, .ui-avatar, .jp-pl-n, .jp2-badge, .jph-left li, .jpq-who li, .jpq-round th, .jpa-store small';
                const tw = document.createTreeWalker(el, 5); let n = el;
                do { if (n.nodeType === 1) { if (n.closest(skip) || n.closest('[hidden]')) continue; ['title', 'placeholder', 'aria-label'].forEach(a => n.getAttribute(a) && out.add(n.getAttribute(a))); } else if (n.nodeType === 3 && !n.parentElement.closest(skip) && !n.parentElement.closest('[hidden]')) { const s = n.nodeValue.replace(/\s+/g, ' ').trim(); if (s) out.add(s); } } while ((n = tw.nextNode()));
                el.querySelectorAll('select option').forEach(o => out.add(o.textContent.trim()));
                return [...out];
            });
            for (const k of KEYS) {
                await en.evaluate(() => localStorage.setItem('lcnda-jeux-famille-v1', '[]'));
                await setup(en, k); let left = (await texts()).filter(isFr).filter(s => !/Joueur|Player/.test(s)); if (left.length > 4) bad[`préparation ${k}`] = left;
                await startGame(en, k); await en.waitForTimeout(400); left = (await texts()).filter(isFr).filter(s => !/Joueur \d/.test(s)); if (left.length > 2) bad[`partie ${k}`] = left;
                await en.click('[data-jp-rules]'); await en.waitForSelector('dialog[open] .jp-rules'); const rl = (await en.$$eval('dialog[open] .jp-rules li, dialog[open] .jp-rules p', l => l.map(x => x.textContent.trim()))).filter(isFr); if (rl.length) bad[`règles ${k}`] = rl;
                await en.click('dialog[open] [data-h-close]'); await en.waitForFunction(() => !document.querySelector('dialog[open]'));
            }
            assert.deepEqual(bad, {}, JSON.stringify(bad, null, 1));
            await en.context().close();
        });
        await t('mode consultation (kiosque) : les jeux se lancent et se jouent, rien n’est écrit sur le serveur', async () => {
            const kp = await openPage();
            const kin = await kp.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message)); assert.equal(kin, true);
            try {
                await kp.goto(base); await kp.waitForFunction(() => document.body.classList.contains('is-kiosk') && window.LCNDA_LAZY?.load('jeux') && window.LCNDA_JEUX_FAMILLE?.KEYS?.includes('awale'), null, {timeout: 30000});
                await kp.evaluate(async () => { document.documentElement.classList.add('a11y-calm'); await window.LCNDA_APP.setModule('jeu'); }); await kp.waitForSelector('select[name="variant"]');
                watch = true; posts.length = 0;
                await kp.evaluate(() => localStorage.setItem('lcnda-jeux-famille-v1', '[]'));
                for (const k of KEYS) { await setup(kp, k); await startGame(kp, k); }
                await kp.click('[data-jf-open]'); await kp.waitForTimeout(300);
                assert.deepEqual(posts, []);
                watch = false;
            } finally { await kp.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null)); await kp.context().close(); }
        });
        await t('aucune erreur JavaScript', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
}
