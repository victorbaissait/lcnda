'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🂡 Jeux de cartes, quatrième série : 🎴 Piquet, 👑 Écarté, 🧔 Barbu ; et ⚅ Dix mille (dés).
 *     node tests/test-jeux-cartes4.js            (SHOTS=dossier pour garder des captures ; NOBROWSER=1 pour les moteurs seuls)
 * 1. Les moteurs sans écran (app-jeu-cartes-regles4.js, app-jeu-dixmille-moteur.js) : parties entières jouées par l'ordinateur seul,
 *    à tous les niveaux et avec plusieurs graines — toujours un coup permis, aucune carte perdue, la partie va au bout sans blocage ;
 *    les règles une par une ; le niveau difficile gagne plus souvent que le facile.
 * 2. Traductions : chaque texte des nouveaux fichiers dans les 7 langues ; dans Node, les moteurs restent en français.
 * 3. Le navigateur, sur une petite généalogie servie par un vrai « php -S » : préparation (réglages propres à chaque jeu), une donne de
 *    Piquet (écart puis levées), d'Écarté (proposer, accepter, écarter) et de Barbu (choix du contrat) à la souris, quelques tours de
 *    Dix mille, ↶ Annuler, reprise d'une partie, 390 px clair et sombre sans débordement, anglais, mode kiosque sans aucun envoi, aucune erreur JS.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
global.window = globalThis;
require('../assets/js/app-jeu-patience-regles.js');
require('../assets/js/app-jeu-cartes-regles.js');
require('../assets/js/app-jeu-cartes-regles2.js');
require('../assets/js/app-jeu-cartes-regles3.js');
require('../assets/js/app-jeu-cartes-regles4.js');
const DM = require('../assets/js/app-jeu-dixmille-moteur.js');
const C = globalThis.LCNDA_CARTES, rng = globalThis.LCNDA_PATIENCES.rng;
const PQ = C.get('piquet').E, EC = C.get('ecarte').E, BA = C.get('barbu').E;

let failures = 0;
let PAGE = null, NFAIL = 0;
async function t(name, fn) { if (process.env.ONLY && PAGE && !new RegExp(process.env.ONLY).test(name)) return; try { await fn(); console.log('  ✓ ' + name); } catch (e) { failures++; if (PAGE && process.env.SHOTS) await PAGE.screenshot({path: path.join(process.env.SHOTS, `echec-${++NFAIL}.png`), fullPage: true}).catch(() => {}); console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n    ')); } }
const card = (r, s, i) => ({r, s, i: i ?? (s * 20 + r)});
const sum = l => l.reduce((a, b) => a + b, 0);
/** une partie jouée par l'ordinateur à toutes les places, jusqu'au bout */
function playOut(st, check = () => {}, guard = 100000) {
    let steps = 0;
    while (!st.over && steps++ < guard) {
        if (st.phase === 'end') { assert.ok(C.next(st), 'donne suivante'); check(st, null); continue; }
        const a = C.ai(st); assert.ok(a, `${st.k} : un coup pour ${st.turn} (${st.phase})`);
        assert.ok(C.isLegal(st, a), `${st.k} : coup de l’ordinateur hors des règles ${JSON.stringify(a)}`);
        const r = C.play(st, a); assert.ok(r.ok, `${st.k} : coup refusé ${JSON.stringify(a)} : ${r.msg}`);
        check(st, a);
    }
    assert.ok(st.over, `${st.k} : la partie va au bout (${steps} coups)`);
    return steps;
}
const SEEDS = ['a', 'b', 'c', 'd', 'e'];
const uniqIds = l => new Set(l.map(c => c.i ?? c)).size;
/** une partie de Dix mille jouée par l'ordinateur à toutes les places */
function dmGame(levels, seed, opts = {}, check = () => {}) {
    const R = rng(seed), s = DM.create(levels.length, opts); let g = 0;
    while (!s.over && g++ < 20000) {
        const p = s.turn, a = DM.aiDecide(s, levels[p], R);
        if (a.roll) { assert.ok(DM.canRoll(s)); DM.roll(s, R); check(s); continue; }
        s.sel = a.keep.slice();
        assert.ok(DM.selPts(s) > 0, `les dés gardés comptent tous ${JSON.stringify(s.dice)} ${JSON.stringify(a.keep)}`);
        if (a.then === 'bank') { assert.ok(DM.canBank(s), 'l’ordinateur ne marque que s’il en a le droit'); DM.bank(s); } else DM.roll(s, R);
        check(s);
    }
    assert.ok(s.over, 'la partie de Dix mille va au bout');
    return s;
}

(async () => {
    console.log('Moteurs : Piquet, Écarté, Barbu, Dix mille');
    await t('trois jeux de cartes de plus au bout de la même liste, avec leurs règles et leur nombre de joueurs', () => {
        assert.deepEqual(C.GAMES.map(g => g.k).slice(-3), ['piquet', 'ecarte', 'barbu']);
        assert.ok(['bataille', 'belote', 'rami', 'nainjaune', 'whist', 'manille', 'rami13'].every(k => C.get(k)), 'les anciens jeux restent');
        assert.deepEqual(C.get('piquet').players, [2]); assert.deepEqual(C.get('ecarte').players, [2]); assert.deepEqual(C.get('barbu').players, [4]);
        for (const k of ['piquet', 'ecarte', 'barbu']) { const g = C.get(k); assert.ok(g.rules.length >= 6 && g.desc.length > 60 && g.icon, k); assert.ok(g.players.includes(g.def)); }
        assert.equal(C.add({k: 'piquet'}), false, 'pas deux fois le même jeu');
    });
    await t('🎴 Piquet : parties entières, ordinateurs seuls, 3 niveaux × 5 graines × 2 longueurs ; 32 cartes, 12 levées par donne', () => {
        for (const level of C.LEVELS) for (const seed of SEEDS) for (const deals of [6, 2]) {
            const st = C.create('piquet', {level, seed: 'p' + seed, opts: {deals}});
            playOut(st, s => {
                if (s.phase === 'ecart' || s.phase === 'play') { const all = [...s.hands.flat(), ...s.talon, ...s.ecart.flat(), ...s.played.filter(i => !s.hands.flat().some(c => c.i === i)).map(i => ({i}))]; assert.equal(uniqIds(all), 32, '32 cartes'); }
                if (s.phase === 'end' || s.over) assert.equal(sum(s.tc), 12, '12 levées');
            });
            assert.ok(st.manche >= deals && st.final && st.total[st.winner] > st.total[1 - st.winner]);
        }
        playOut(C.create('piquet', {levels: ['difficile', 'facile'], seed: 'mix'}));
    });
    await t('🎴 Piquet : l’écart (1 à 5 pour le premier, le reste pour le second), le point, la séquence, le quatorze, le jeu', () => {
        const st = C.create('piquet', {seed: 'r'});
        assert.deepEqual(st.hands.map(h => h.length), [12, 12]); assert.equal(st.talon.length, 8); assert.equal(st.phase, 'ecart'); assert.equal(st.turn, st.elder);
        assert.equal(st.dealer, 1, 'la première donne : Nord donne, tu es le premier');
        const e = st.elder, h = st.hands[e];
        assert.equal(C.play(st, {t: 'discard', cards: []}).ok, false, 'le premier doit écarter au moins une carte');
        assert.equal(C.play(st, {t: 'discard', cards: h.slice(0, 6).map(c => c.i)}).ok, false, 'pas plus de 5');
        assert.ok(C.play(st, {t: 'discard', cards: h.slice(0, 3).map(c => c.i)}).ok); assert.equal(st.talon.length, 5); assert.equal(st.hands[e].length, 12);
        assert.deepEqual(PQ.range(st, 1 - e), [0, 5], 'le second peut prendre ce qui reste');
        assert.ok(C.legal(st).some(a => a.t === 'discard' && !a.cards.length), 'le second peut garder sa main');
        assert.ok(C.play(st, {t: 'discard', cards: []}).ok); assert.equal(st.phase, 'play'); assert.equal(st.turn, e); assert.ok(st.decl);
        // les annonces d'une main
        const A = PQ.hand([card(1, 0, 1), card(13, 0, 2), card(12, 0, 3), card(11, 0, 4), card(10, 0, 5), card(9, 2, 6), card(1, 1, 7), card(1, 2, 8), card(1, 3, 9), card(7, 3, 10), card(8, 3, 11), card(13, 3, 12)]);
        assert.equal(A.point.n, 5); assert.equal(A.point.s, 0); assert.equal(A.seq.n, 5, 'quinte As-Roi-Dame-Valet-10 à cœur'); assert.equal(PQ.seqv(5), 15);
        assert.equal(A.set.r, 1); assert.equal(A.set.n, 4, 'quatorze d’As');
        // le jeu : il faut fournir ; 1 point pour l'entame, 1 pour prendre sur l'entame de l'autre, la dernière levée
        const s2 = C.create('piquet', {seed: 'j'}); s2.phase = 'play'; s2.elder = 0; s2.turn = 0; s2.sc = [0, 0]; s2.repique = [false, false]; s2.pique = false; s2.trick = []; s2.tc = [0, 0]; s2.tricks = 0;
        s2.hands = [[card(9, 0, 1), card(13, 2, 2)], [card(1, 0, 3), card(8, 2, 4)]];
        assert.ok(C.play(s2, {t: 'play', c: 1}).ok); assert.equal(s2.sc[0], 1, 'un point pour l’entame');
        assert.deepEqual(C.legal(s2), [{t: 'play', c: 3}], 'Nord doit fournir du cœur');
        assert.ok(C.play(s2, {t: 'play', c: 3}).ok); assert.equal(s2.sc[1], 1, 'un point pour la levée prise'); assert.equal(s2.turn, 1);
        // repic : 30 avec les seules annonces, l'autre rien
        const s3 = C.create('piquet', {seed: 'x'}); s3.phase = 'ecart'; s3.blanche = [false, false];
        s3.hands = [[card(1, 0, 1), card(13, 0, 2), card(12, 0, 3), card(11, 0, 4), card(10, 0, 5), card(9, 0, 6), card(1, 1, 7), card(1, 2, 8), card(1, 3, 9), card(13, 1, 10), card(13, 2, 11), card(13, 3, 12)],
            [card(7, 1, 20), card(8, 2, 21), card(9, 3, 22), card(7, 2, 23), card(8, 1, 24), card(9, 1, 25), card(12, 1, 26), card(11, 2, 27), card(10, 3, 28), card(7, 3, 29), card(8, 3, 30), card(12, 2, 31)]];
        PQ.startPlay(s3); assert.ok(s3.repique[0], 'repic'); assert.ok(s3.sc[0] >= 6 + 16 + 28 + 60, `point 6, sixième 16, deux quatorzes 28, +60 : ${s3.sc[0]}`); assert.equal(s3.sc[1], 0);
        // capot, rubicon
        const s4 = C.create('piquet', {seed: 'c', opts: {deals: 2}}); s4.manche = 2; s4.tc = [12, 0]; s4.sc = [10, 5]; s4.total = [50, 30]; s4.declSum = [10, 5];
        PQ.endManche(s4); assert.deepEqual(s4.lastScore, [50, 5], 'capot : +40'); assert.ok(s4.over); assert.equal(s4.final.rubicon, true); assert.equal(s4.final.pts, 100 + 35 + 100);
    });
    await t('👑 Écarté : parties entières, ordinateurs seuls, 3 niveaux × 5 graines × 2 longueurs ; 32 cartes, 5 levées par donne', () => {
        for (const level of C.LEVELS) for (const seed of SEEDS) for (const target of [5, 10]) {
            const st = C.create('ecarte', {level, seed: 'e' + seed, opts: {target}});
            playOut(st, s => {
                if (s.phase !== 'end' && !s.over) { const held = s.hands.flat(), all = [...held, ...s.talon, s.turned, ...s.played.filter(i => !held.some(c => c.i === i)).map(i => ({i}))]; assert.equal(uniqIds(all), 32, '32 cartes'); }
                if (s.phase === 'end' || s.over) assert.equal(sum(s.tc), 5, '5 levées');
            });
            assert.ok(Math.max(...st.total) >= target); assert.equal(st.total[st.winner], Math.max(...st.total));
        }
    });
    await t('👑 Écarté : le Roi au-dessus de l’As, prendre le pli, couper ; proposer, accepter, écarter ; jouer d’autorité ; la vole ; le Roi d’atout', () => {
        assert.ok(EC.pow(card(13, 0)) > EC.pow(card(12, 0)) && EC.pow(card(11, 0)) > EC.pow(card(1, 0)) && EC.pow(card(1, 0)) > EC.pow(card(10, 0)));
        const st = C.create('ecarte', {seed: 'r'}); assert.deepEqual(st.hands.map(h => h.length), [5, 5]); assert.equal(st.talon.length, 21); assert.equal(st.trump, st.turned.s);
        assert.equal(st.phase, 'propose'); assert.equal(st.turn, st.nd);
        assert.ok(C.play(st, {t: 'propose'}).ok); assert.equal(st.phase, 'answer'); assert.equal(st.turn, st.dealer);
        assert.ok(C.play(st, {t: 'accept'}).ok); assert.equal(st.phase, 'ecart'); assert.equal(st.turn, st.nd);
        const h0 = st.hands[st.nd].slice(0, 2).map(c => c.i);
        assert.equal(C.play(st, {t: 'discard', cards: []}).ok, false, 'au moins une carte');
        assert.ok(C.play(st, {t: 'discard', cards: h0}).ok); assert.equal(st.hands[st.nd].length, 5); assert.equal(st.talon.length, 19);
        assert.ok(C.play(st, {t: 'discard', cards: [st.hands[st.dealer][0].i]}).ok); assert.equal(st.phase, 'propose', 'on peut proposer encore'); assert.equal(st.exchanges, 1);
        assert.ok(C.play(st, {t: 'jouer'}).ok); assert.equal(st.phase, 'play'); assert.equal(st.forced, -1, 'après un échange, jouer n’engage pas à 3 levées');
        // prendre le pli, couper
        const s2 = C.create('ecarte', {seed: 'p'}); s2.phase = 'play'; s2.trump = 2; s2.turn = 0; s2.trick = []; s2.nd = 0;
        s2.hands = [[card(1, 0, 1), card(9, 1, 2)], [card(7, 0, 3), card(12, 0, 4), card(8, 2, 5)]];
        assert.ok(C.play(s2, {t: 'play', c: 1}).ok); assert.deepEqual(C.legal(s2), [{t: 'play', c: 4}], 'il faut prendre : la Dame bat l’As');
        s2.trick = [{p: 0, c: card(9, 1, 2)}]; assert.deepEqual(C.legal(s2), [{t: 'play', c: 5}], 'pas de carreau : il faut couper'); assert.match(C.play(JSON.parse(JSON.stringify(s2)), {t: 'play', c: 3}).msg, /couper/);
        // jouer d'autorité et perdre : 2 points à l'autre ; la vole : 2 ; sinon 1
        const s3 = C.create('ecarte', {seed: 'q'}); assert.ok(C.play(s3, {t: 'jouer'}).ok); assert.equal(s3.forced, s3.nd);
        const tot = s3.total.slice(); s3.tc = s3.nd === 0 ? [2, 3] : [3, 2]; EC.endManche(s3); assert.equal(s3.total[s3.dealer] - tot[s3.dealer], 2, 'il n’a pas fait 3 levées : 2 points pour l’autre');
        const s4 = C.create('ecarte', {seed: 'v'}); s4.phase = 'play'; s4.forced = -1; s4.tc = [5, 0]; const b4 = s4.total[0]; EC.endManche(s4); assert.equal(s4.total[0] - b4, 2, 'la vole');
        const s5 = C.create('ecarte', {seed: 'w'}); s5.phase = 'play'; s5.forced = -1; s5.tc = [1, 4]; const b5 = s5.total[1]; EC.endManche(s5); assert.equal(s5.total[1] - b5, 1);
        // le Roi d'atout annoncé, le Roi retourné
        const s6 = C.create('ecarte', {seed: 'k'}); s6.trump = 3; s6.hands[s6.dealer] = [card(13, 3, 40), card(7, 0, 41), card(8, 0, 42), card(9, 0, 43), card(10, 0, 44)]; s6.hands[s6.nd] = s6.hands[s6.nd].filter(c => !(c.s === 3 && c.r === 13));
        const k0 = s6.total[s6.dealer]; assert.ok(C.play(s6, {t: 'jouer'}).ok); assert.equal(s6.total[s6.dealer], k0 + 1, 'le Roi d’atout : 1 point'); assert.equal(s6.king, s6.dealer);
        let found = false; for (let i = 0; i < 200 && !found; i++) { const s = C.create('ecarte', {seed: 'rk' + i}); if (s.turned.r === 13) { found = true; assert.equal(s.total[s.dealer], 1, 'un Roi retourné : 1 point au donneur'); } }
        assert.ok(found);
    });
    await t('🧔 Barbu : parties entières, ordinateurs seuls, 3 niveaux × 5 graines (courtes) et complètes ; 52 cartes ; chacun ses 7 contrats', () => {
        for (const level of C.LEVELS) for (const seed of SEEDS) {
            const st = C.create('barbu', {level, seed: 'b' + seed, opts: {len: 'court'}});
            playOut(st, s => { if (s.phase === 'play' || s.phase === 'domino') { const held = s.hands.flat(); assert.equal(held.length + s.played.length, 52); assert.equal(uniqIds([...held, ...s.played.map(i => ({i}))]), 52); } });
            assert.equal(st.manche, 7); assert.deepEqual(st.used.slice().sort(), BA.BC.slice().sort(), 'chaque contrat une fois');
        }
        for (const seed of ['x', 'y']) { const st = C.create('barbu', {seed: 'full' + seed}); playOut(st); assert.equal(st.manche, 28); st.used.forEach(u => assert.deepEqual(u.slice().sort(), BA.BC.slice().sort(), 'chacun ses 7 contrats')); }
    });
    await t('🧔 Barbu : le contrat, l’entame à cœur, le Roi de cœur à se défausser, l’atout, les points de chaque contrat, la réussite', () => {
        const st = C.create('barbu', {seed: 'r', opts: {len: 'court'}});
        assert.equal(st.phase, 'contract'); assert.equal(st.turn, st.dealer); assert.equal(C.legal(st).length, 6 + 4, '6 contrats + l’atout dans 4 couleurs');
        assert.equal(C.play(st, {t: 'contract', c: 'atout'}).ok, false, 'l’atout demande une couleur');
        assert.ok(C.play(st, {t: 'contract', c: 'roi'}).ok); assert.equal(st.phase, 'play'); assert.ok(!BA.remaining(st, 1).includes('roi'), 'partie courte : le contrat est pris pour tous');
        st.turn = 0; st.trick = []; st.hands[0] = [card(5, 0, 1), card(13, 0, 2), card(9, 2, 3)];
        assert.ok(!C.legal(st).some(a => a.c === 1 || a.c === 2), 'pas d’entame à cœur quand on a autre chose');
        st.trick = [{p: 3, c: card(4, 3, 9)}]; assert.deepEqual(C.legal(st), [{t: 'play', c: 2}], 'pas de trèfle : le Roi de cœur doit partir');
        // les points de chaque contrat
        const pts = (K, set) => { const s = C.create('barbu', {seed: 'pt'}); s.contract = K; s.taken = [[], [], [], []]; s.tc = [0, 0, 0, 0]; s.tw = []; s.out = []; set(s); return BA.points(s); };
        assert.deepEqual(pts('plis', s => { s.tc = [5, 3, 4, 1]; }), [-10, -6, -8, -2]);
        assert.deepEqual(pts('coeurs', s => { s.taken[1] = [card(2, 0), card(3, 0), card(5, 1)]; }), [0, -4, 0, 0]);
        assert.deepEqual(pts('dames', s => { s.taken[2] = [card(12, 0), card(12, 3)]; }), [0, 0, -12, 0]);
        assert.deepEqual(pts('roi', s => { s.taken[3] = [card(13, 0)]; }), [0, 0, 0, -20]);
        assert.deepEqual(pts('derniers', s => { s.tw = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 1]; }), [0, -20, -10, 0]);
        assert.deepEqual(pts('atout', s => { s.tc = [4, 3, 5, 1]; }), [20, 15, 25, 5]);
        assert.deepEqual(pts('domino', s => { s.out = [2, 0, 3, 1]; }), [20, 0, 40, 10]);
        // l'atout : couper et surcouper
        const s2 = C.create('barbu', {seed: 'a', opts: {len: 'court'}}); C.play(s2, {t: 'contract', c: 'atout', s: 2}); assert.equal(s2.trump, 2);
        s2.turn = 1; s2.trick = [{p: 0, c: card(5, 0, 1)}, {p: 3, c: card(9, 2, 2)}]; s2.hands[1] = [card(7, 2, 3), card(12, 2, 4), card(3, 1, 5)];
        assert.deepEqual(C.legal(s2), [{t: 'play', c: 4}], 'surcouper avec la Dame d’atout');
        // la réussite : un Valet ouvre, puis on monte ou on descend ; on ne passe que si on ne peut pas
        const s3 = C.create('barbu', {seed: 'd', opts: {len: 'court'}}); C.play(s3, {t: 'contract', c: 'domino'}); assert.equal(s3.phase, 'domino');
        s3.turn = 0; s3.hands[0] = [card(11, 0, 1), card(10, 0, 2), card(5, 3, 3)]; s3.dom = [null, null, null, null];
        assert.deepEqual(C.legal(s3), [{t: 'play', c: 1}], 'seul le Valet se pose'); assert.equal(C.play(s3, {t: 'pass'}).ok, false, 'on ne passe pas quand on peut jouer');
        assert.ok(C.play(s3, {t: 'play', c: 1}).ok); assert.deepEqual(s3.dom[0], {lo: 11, hi: 11});
        s3.turn = 0; assert.deepEqual(C.legal(s3), [{t: 'play', c: 2}], 'le 10 se pose sous le Valet');
        s3.hands[0] = [card(5, 3, 3)]; assert.deepEqual(C.legal(s3), [{t: 'pass'}]); assert.ok(C.play(s3, {t: 'pass'}).ok);
        // la donne s'arrête quand le Roi de cœur est tombé
        let stopped = false; for (let i = 0; i < 30 && !stopped; i++) { const s = C.create('barbu', {seed: 'rs' + i, opts: {len: 'court'}}); C.play(s, {t: 'contract', c: 'roi'}); while (s.phase === 'play') C.play(s, C.ai(s)); if (s.tricks < 13) { stopped = true; assert.equal(s.lastScore.filter(v => v === -20).length, 1); } }
        assert.ok(stopped, 'une donne « Roi de cœur » s’arrête avant la fin');
    });
    await t('⚅ Dix mille : ce qui compte ; perdre son tour ; main pleine ; entrer à 500 ; le dernier tour', () => {
        assert.deepEqual([[1], [5], [1, 5], [1, 1, 1], [2, 2, 2], [6, 6, 6], [3, 3, 3, 3], [4, 4, 4, 4, 4], [1, 2, 3, 4, 5, 6], [2, 2, 3, 3, 6, 6], [1, 1, 1, 1, 5, 5]].map(d => DM.score(d).pts), [100, 50, 150, 1000, 200, 600, 600, 1600, 1500, 1000, 2100]);
        assert.equal(DM.score([1, 5, 2]).all, false, 'un 2 seul ne compte pas'); assert.equal(DM.best([2, 3, 4, 6, 6, 2]), 0);
        const s = DM.create(2, {}); assert.equal(s.entry, 500); assert.equal(s.target, 10000);
        assert.equal(DM.bank(s), false, 'pas de points avant d’avoir lancé');
        // un lancer sans rien : on perd le tour
        s.thrown = true; s.dice = [1, 2]; s.sel = [true, false]; s.turnPts = 300; const zero = () => 1 / 6 + 0.01; // chaque dé fait 2
        DM.roll(s, zero); assert.equal(s.turn, 1, 'rien ne compte : au suivant'); assert.equal(s.last.bust, true); assert.equal(s.last.lost, 400); assert.equal(s.scores[0], 0);
        // l'entrée à 500
        s.thrown = true; s.dice = [1, 5, 2]; s.sel = [true, true, false]; s.turnPts = 200; assert.equal(DM.canBank(s), false, '350 points : pas encore entré');
        s.turnPts = 400; assert.ok(DM.canBank(s)); DM.bank(s); assert.equal(s.scores[1], 550); assert.ok(s.entered[1]); assert.equal(s.turn, 0);
        // main pleine : les six dés se relancent
        s.thrown = true; s.dice = [1, 1, 1]; s.sel = [true, true, true]; s.turnPts = 0; const five = () => 4 / 6 + 0.01;
        DM.roll(s, five); assert.equal(s.dice.length, 6, 'main pleine : six dés'); assert.equal(s.turnPts, 1000); assert.equal(s.full, 1);
        // le dernier tour : celui qui atteint le but laisse jouer les autres une fois
        const f = DM.create(3, {entry: 0}); f.scores = [9900, 0, 0]; f.thrown = true; f.dice = [1]; f.sel = [true]; DM.bank(f);
        assert.equal(f.final, 0); assert.equal(f.over, false, 'les autres jouent encore'); f.turn = 2; f.thrown = true; f.dice = [5]; f.sel = [true]; DM.bank(f); assert.ok(f.over); assert.equal(f.winner, 0);
    });
    await t('⚅ Dix mille : parties entières, ordinateurs seuls, de 2 à 6 joueurs × 3 niveaux × graines ; les points font le compte', () => {
        for (const n of [2, 3, 4, 6]) for (const level of C.LEVELS) for (const seed of ['a', 'b', 'c']) {
            const s = dmGame(Array(n).fill(level), `dm${n}${level}${seed}`, {target: seed === 'c' ? 5000 : 10000, entry: seed === 'b' ? 750 : 500}, x => {
                assert.ok(x.dice.length <= 6 && x.kept.length + x.dice.length <= 6 || x.full);
            });
            const sumBanked = s.log.length; assert.ok(sumBanked > 0);
            assert.ok(Math.max(...s.scores) >= s.target || s.turns > 3000); assert.equal(s.scores[s.winner], Math.max(...s.scores));
            s.scores.forEach(v => assert.equal(v % 50, 0, 'des multiples de 50'));
        }
    });
    await t('le niveau difficile gagne plus souvent que le facile (Piquet, Écarté, Barbu, Dix mille)', () => {
        const duel = (k, N) => { let w = 0; for (let i = 0; i < N; i++) { const lv = i % 2 ? ['difficile', 'facile'] : ['facile', 'difficile'], st = C.create(k, {levels: lv, seed: 'lv' + i}); playOut(st); if (lv[st.winner] === 'difficile') w++; } return w; };
        const wp = duel('piquet', 16); assert.ok(wp > 10, `Piquet : difficile ${wp} / 16`);
        const we = duel('ecarte', 20); assert.ok(we > 12, `Écarté : difficile ${we} / 20`);
        let bd = 0, bf = 0; for (let i = 0; i < 6; i++) { const st = C.create('barbu', {levels: ['difficile', 'facile', 'difficile', 'facile'], seed: 'lv' + i, opts: {len: 'court'}}); playOut(st); bd += st.total[0] + st.total[2]; bf += st.total[1] + st.total[3]; }
        assert.ok(bd > bf, `Barbu : difficile ${bd} contre facile ${bf}`);
        let wd = 0; for (let i = 0; i < 24; i++) { const lv = i % 2 ? ['difficile', 'facile'] : ['facile', 'difficile'], s = dmGame(lv, 'dlv' + i); if (lv[s.winner] === 'difficile') wd++; }
        assert.ok(wd > 14, `Dix mille : difficile ${wd} / 24`);
    });
    await t('même graine = même donne ; jamais de partie sans fin', () => {
        for (const k of ['piquet', 'ecarte', 'barbu']) { const a = C.create(k, {seed: 'x'}), b = C.create(k, {seed: 'x'}), c = C.create(k, {seed: 'y'}); assert.equal(JSON.stringify(a), JSON.stringify(b)); assert.notEqual(JSON.stringify(a.hands), JSON.stringify(c.hands)); }
        const a = dmGame(['moyen', 'moyen'], 'same'), b = dmGame(['moyen', 'moyen'], 'same'); assert.deepEqual(a.scores, b.scores);
    });

    console.log('Traductions');
    const X = require('../scripts/i18n-extract.js'), LANGS = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'];
    const FILES = ['app-jeu-cartes-regles4.js', 'app-jeu-cartes4.js', 'app-jeu-dixmille.js'].map(f => path.join(__dirname, '..', 'assets/js', f));
    const un = s => s.replace(/\\'/g, "'").replace(/\\\\/g, '\\');
    await t('chaque texte des nouveaux fichiers, chaque nom, présentation et règle a sa traduction dans les 7 langues', () => {
        const reg = fs.readFileSync(FILES[2], 'utf8');
        for (const l of LANGS) {
            const dict = X.loadDict(l), miss = [];
            for (const f of FILES) {
                const src = fs.readFileSync(f, 'utf8'); let m;
                const rx = /\bi18n\(\s*'((?:[^'\\]|\\.)*)'/g;
                while ((m = rx.exec(src))) { const s = un(m[1]), after = src.slice(rx.lastIndex, rx.lastIndex + 200), arg = /^\s*,\s*\{[^{}]*\}/.exec(after), cx = arg && /ctx:\s*'(\w+)'/.exec(arg[0]); const k = cx ? `${cx[1]}|${s}` : s; if (/\p{L}{2}/u.test(s) && dict[k] == null && dict[s] == null) miss.push(`${path.basename(f)} ${k}`); }
                const rp = /\bplural\([^,()]*(?:\([^()]*\)[^,()]*)*,\s*'((?:[^'\\]|\\.)*)'/g;
                while ((m = rp.exec(src))) { const s = un(m[1]); if (!dict[s] || typeof dict[s] !== 'object') miss.push(`${path.basename(f)} pluriel ${s}`); }
            }
            ['piquet', 'ecarte', 'barbu'].forEach(k => { const g = C.get(k); [g.name, g.desc, ...g.rules].forEach(x => { if (dict[x] == null) miss.push(x); }); });
            [...Object.values(BA.BNAME), 'tierce', 'quatrième', 'quinte', 'sixième', 'septième', 'huitième', '⚅ Dix mille'].forEach(x => { if (dict[x] == null) miss.push(x); });
            for (const key of ['short', 'desc', 'rulesHint', 'namePh']) { const m = new RegExp(key + ": '((?:[^'\\\\]|\\\\.)*)'").exec(reg); if (m && dict[un(m[1])] == null) miss.push(un(m[1])); }
            assert.deepEqual(miss, [], `${l} : ${miss.join(' | ')}`);
        }
    });
    await t('dans Node, les moteurs restent en français', () => {
        const st = C.create('piquet', {seed: 'fr'}); assert.match(st.log[0], /^Donne 1 : Nord donne ; Toi écarte le premier/);
        assert.equal(C.play(C.create('barbu', {seed: 'fr2'}), {t: 'contract', c: 'rien'}).msg, 'Choisis un des contrats qui restent.');
    });

    if (!process.env.NOBROWSER) await browserPart();
    console.log(failures ? `\n${failures} échec(s)` : '\nTout est bon.');
    process.exit(failures ? 1 : 0);
})();

/* ═════ 3. Navigateur ═════ */
async function browserPart() {
    console.log('Navigateur');
    let pw; try { pw = require('/opt/node22/lib/node_modules/playwright'); } catch (_) { try { pw = require('playwright'); } catch (__) { console.log('  (Playwright absent : partie navigateur sautée)'); return; } }
    const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
    const appRoot = path.resolve(__dirname, '..'), phpPath = findPhp([devBundledPhp()]);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-cartes4-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $p = db();
$names = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'];
for ($i = 0; $i < 16; $i++) {
    $p->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,0)")->execute(['Prénom' . $i, $names[$i % 4], $i % 2 ? 'female' : 'male', 'deceased']);
}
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
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 950}});
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => rt.abort());
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} });
        const page = await ctx.newPage(); PAGE = page;
        const errors = [], posts = []; let watch = false;
        page.on('pageerror', e => errors.push(String(e.message)));
        page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push(m.text()); });
        page.on('request', q => {
            if (!watch || /^(GET|HEAD)$/.test(q.method())) return;
            let keys = []; try { const b = JSON.parse(q.postData() || '{}'); keys = [...Object.keys(b.set || {}), ...(b.remove || [])]; } catch (_) {}
            if (/action=save_settings/.test(q.url()) && keys.length && !keys.some(k => /jeux-famille|cartes/.test(k))) return;
            posts.push(q.method() + ' ' + q.url() + ' ' + keys.join(','));
        });
        const boot = async () => {
            await page.goto(base);
            await page.waitForFunction(() => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_APP?.state?.csrf && window.LCNDA_JEUX_FAMILLE?.KEYS?.includes('cartes') && window.LCNDA_CARTES?.get('barbu')?.ui && window.LCNDA_DIXMILLE, null, {timeout: 30000});
            await page.evaluate(async () => { await window.LCNDA_APP.setModule('jeu'); });
            await page.waitForSelector('select[name="variant"], [data-jf-play]');
        };
        await boot(); await page.evaluate(() => localStorage.removeItem('lcnda-jeux-famille-v1'));
        const games = () => page.evaluate(() => window.LCNDA_JEUX_FAMILLE._games());
        const variant = async v => {
            if (!await page.$('select[name="variant"]')) { await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]'); }
            await page.selectOption('select[name="variant"]', v); await page.waitForSelector(`.jf-${v} #jf-setup-form`);
            if (await page.$('[data-jf-seg="scope"][data-v="all"]')) await page.click('[data-jf-seg="scope"][data-v="all"]');
        };
        const setup = async game => { await variant('cartes'); await page.selectOption('[data-cx-game]', game); await page.waitForTimeout(150); await page.click('[data-jf-seg="speed"][data-v="rapide"]');
            for (const i of await page.$$eval('.jf-player', l => l.map(x => x.dataset.i).filter(i => i !== '0'))) await page.selectOption(`.jf-player[data-i="${i}"] select[name="pai"]`, 'moyen'); };
        const submit = async sel => { await page.click('#jf-setup-form [type=submit]'); await page.waitForSelector(`[data-jf-play] ${sel}`); return (await games())[0]; };
        const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        const st0 = async () => (await games())[0].st;
        const mineNow = async () => /À toi|⛔/.test(await page.$eval('.goose-status', e => e.textContent));
        /** jouer à la souris les coups conseillés, jusqu'à la fin de la donne */
        async function playHints(max = 800, seen = {}) {
            for (let n = 0; n < max; n++) {
                const s = await st0(); if (s.phase === 'end' || s.over) break;
                if (s.turn !== 0 || !await mineNow()) { await page.waitForTimeout(60); continue; }
                const a = await page.evaluate(() => window.LCNDA_CARTES.hint(window.LCNDA_JEUX_FAMILLE._games()[0].st));
                seen[a.t] = (seen[a.t] || 0) + 1;
                if (a.t === 'play') await page.click(`.cx-hand [data-c="${a.c}"]`);
                else if (a.t === 'discard') { for (const i of a.cards) await page.click(`.cx-hand [data-c="${i}"]`); await page.click('[data-cx-act="ecart"]'); }
                else if (a.t === 'contract') await page.click(`[data-cx4-k="${a.c}"][data-s="${a.s ?? -1}"]`);
                else await page.click(`[data-cx-act="${a.t}"]`);
                await page.waitForTimeout(40);
            }
            return seen;
        }

        await t('la préparation : Piquet, Écarté et Barbu dans la liste, avec leurs réglages ; Dix mille dans « Jeu ▾ »', async () => {
            await setup('piquet'); assert.equal(await page.$$eval('.jf-player', l => l.length), 2);
            const names = await page.$$eval('[data-cx-game] option', l => l.map(o => o.value)); assert.ok(['piquet', 'ecarte', 'barbu', 'whist', 'belote'].every(k => names.includes(k)), names.join(','));
            assert.ok(await page.$('[data-jf-seg="pqDeals"][data-v="2"]'));
            await setup('ecarte'); assert.ok(await page.$('[data-jf-seg="ecTarget"][data-v="10"]'));
            await setup('barbu'); assert.ok(await page.$('[data-jf-seg="buLen"][data-v="court"]')); assert.equal(await page.$$eval('.jf-player', l => l.length), 4);
            assert.ok(/chacun pour soi/.test(await page.$eval('[data-cx-pnote]', e => e.textContent)));
            const v = await page.$$eval('select[name="variant"] option', l => l.map(o => o.value)); assert.ok(v.includes('dixmille') && v.includes('q421'));
            if (shots) await page.screenshot({path: path.join(shots, 'cartes4-preparation.png'), fullPage: true});
        });
        await t('🎴 Piquet : l’écart à la souris, les annonces, une donne entière (12 levées), la donne suivante ; aucun POST', async () => {
            await setup('piquet'); await page.click('[data-jf-seg="pqDeals"][data-v="2"]');
            const g = await submit('.cx4-piquet'); watch = true;
            assert.equal(g.st.opts.deals, 2); assert.equal(await page.$$eval('.cx-hand [data-c]', l => l.length), 12);
            assert.ok(await page.$('.cx4-talon'), 'le talon pendant l’écart');
            // une carte de trop : refusée ; puis l'écart du premier
            await page.waitForFunction(() => /À toi/.test(document.querySelector('.goose-status')?.textContent || ''));
            const ids = await page.$$eval('.cx-hand [data-c]', l => l.slice(0, 6).map(b => b.dataset.c));
            for (const i of ids) await page.click(`.cx-hand [data-c="${i}"]`);
            assert.match(await page.$eval('.goose-status', e => e.textContent), /⛔/, 'pas plus de 5 cartes');
            assert.equal(await page.$$eval('.cx-hand .is-sel', l => l.length), 5);
            await page.click('[data-cx-act="ecart"]'); await page.waitForTimeout(200);
            assert.equal((await st0()).took[0], 5);
            await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].st.phase === 'play');
            assert.ok(await page.$('.cx4-decl'), 'les annonces sont montrées');
            await playHints();
            const fin = await st0(); assert.ok(fin.phase === 'end' || fin.over, 'la donne se finit'); assert.equal(sum(fin.tc), 12);
            assert.ok(/Levées/.test(await page.$eval('.cx-end', e => e.textContent)));
            if (shots) await page.screenshot({path: path.join(shots, 'cartes4-piquet.png'), fullPage: true});
            if (!fin.over) { await page.click('[data-cx-act="next"]'); await page.waitForTimeout(200); assert.equal((await st0()).manche, 2); }
            watch = false; assert.deepEqual(posts, []);
        });
        await t('👑 Écarté : proposer ou jouer, une carte interdite refusée avec la règle, ↶ Annuler, une donne entière', async () => {
            await setup('ecarte'); const g = await submit('.cx4-ecarte'); assert.equal(g.st.n, 2); assert.equal(await page.$$eval('.cx-hand [data-c]', l => l.length), 5);
            assert.ok(/Atout/.test(await page.$eval('.cx3-trump', e => e.textContent)));
            await page.waitForFunction(() => /À toi/.test(document.querySelector('.goose-status')?.textContent || ''));
            assert.ok(await page.$('[data-cx-act="propose"]') && await page.$('[data-cx-act="jouer"]'));
            await page.click('[data-cx-act="propose"]'); await page.waitForTimeout(100);
            const s1 = await st0(); assert.ok(['answer', 'ecart', 'propose', 'play'].includes(s1.phase));
            await page.click('[data-jp-undo]'); await page.waitForTimeout(150); const s2 = await st0(); assert.equal(s2.phase, 'propose', '↶ Annuler'); assert.equal(s2.turn, 0);
            let tried = false;
            for (let n = 0; n < 300 && !tried; n++) {
                const s = await st0(); if (s.phase === 'end' || s.over) break;
                if (s.turn === 0 && await mineNow()) {
                    const off = await page.$('.cx-hand [data-c].is-off');
                    if (s.phase === 'play' && off) { await off.click(); await page.waitForTimeout(80); assert.match(await page.$eval('.goose-status', e => e.textContent), /⛔/); tried = true; break; }
                    await playHints(1);
                }
                await page.waitForTimeout(60);
            }
            const seen = await playHints();
            const fin = await st0(); assert.ok(fin.phase === 'end' || fin.over); assert.equal(sum(fin.tc), 5);
            assert.ok(/Levées/.test(await page.$eval('.cx-end', e => e.textContent)));
            if (shots) await page.screenshot({path: path.join(shots, 'cartes4-ecarte.png'), fullPage: true});
            console.log(`    (carte interdite essayée : ${tried} ; coups : ${JSON.stringify(seen)})`);
        });
        await t('🧔 Barbu (partie courte) : choisir le contrat au clic, jouer la donne jusqu’au bout ; reprise de la partie', async () => {
            await setup('barbu'); await page.click('[data-jf-seg="buLen"][data-v="court"]');
            const g = await submit('.cx4-barbu'); assert.equal(g.st.opts.len, 'court'); assert.equal(await page.$$eval('.cx-hand [data-c]', l => l.length), 13);
            // la première donne : c'est toi qui donnes et qui choisis
            await page.waitForSelector('[data-cx4-k]'); assert.equal(await page.$$eval('[data-cx4-k]', l => l.length), 10);
            await page.click('[data-cx4-k="plis"]'); await page.waitForTimeout(100);
            assert.equal((await st0()).contract, 'plis'); assert.match(await page.$eval('.cx4-contract', e => e.textContent), /Pas de plis/);
            await playHints();
            const fin = await st0(); assert.ok(fin.phase === 'end'); assert.equal(sum(fin.lastScore), -26);
            if (shots) await page.screenshot({path: path.join(shots, 'cartes4-barbu.png'), fullPage: true});
            await page.click('[data-cx-act="next"]'); await page.waitForTimeout(200);
            const before = await st0(); assert.equal(before.manche, 2);
            await boot(); await page.click(`[data-jf-open="${g.id}"]`); await page.waitForSelector('.cx4-barbu');
            const after = (await games()).find(x => x.id === g.id).st; assert.equal(after.manche, 2); assert.deepEqual(after.used, before.used);
        });
        await t('🧔 Barbu : la réussite (domino) à la souris', async () => {
            await setup('barbu'); await page.click('[data-jf-seg="buLen"][data-v="court"]'); await submit('.cx4-barbu');
            await page.waitForSelector('[data-cx4-k="domino"]'); await page.click('[data-cx4-k="domino"]'); await page.waitForSelector('.cx4-dom');
            await playHints();
            const fin = await st0(); assert.equal(fin.phase, 'end'); assert.deepEqual(fin.lastScore.slice().sort((a, b) => a - b), [0, 10, 20, 40]);
            if (shots) await page.screenshot({path: path.join(shots, 'cartes4-domino.png'), fullPage: true});
        });
        const dmSetup = async () => {
            await variant('dixmille');
            for (const i of await page.$$eval('.jf-player', l => l.map(x => x.dataset.i).filter(i => i !== '0'))) await page.selectOption(`.jf-player[data-i="${i}"] select[name="pai"]`, 'difficile');
        };
        const dmGame0 = () => page.evaluate(() => window.LCNDA_JEUX_FAMILLE._games()[0]);
        await t('⚅ Dix mille à 3 : lancer, garder des dés, relancer ou marquer ; les ordinateurs jouent ; reprise', async () => {
            await dmSetup(); assert.ok(await page.$('[data-jf-seg="entry"][data-v="750"]')); await page.click('[data-jf-seg="target"][data-v="5000"]');
            await page.click('#jf-setup-form [type=submit]'); await page.waitForSelector('[data-jf-play] .jdm'); watch = true;
            let g = await dmGame0(); assert.equal(g.kind, 'dixmille'); assert.equal(g.s.target, 5000); assert.equal(g.s.n, 3);
            let myTurns = 0;
            for (let k = 0; k < 200 && myTurns < 3; k++) {
                await page.waitForFunction(() => { const s = window.LCNDA_JEUX_FAMILLE._games()[0].s; return s.over || (s.turn === 0 && document.querySelector('[data-jdm-roll]')); }, null, {timeout: 30000});
                g = await dmGame0(); if (g.s.over) break;
                const t0 = g.s.turns;
                await page.click('[data-jdm-roll]');
                for (let j = 0; j < 30; j++) {
                    const s = (await dmGame0()).s; if (s.turn !== 0 || s.turns !== t0) break;
                    const a = await page.evaluate(() => { const D = window.LCNDA_DIXMILLE; return D.aiDecide(D.clone(window.LCNDA_JEUX_FAMILLE._games()[0].s), 'moyen'); });
                    for (let i = 0; i < a.keep.length; i++) if (a.keep[i]) await page.click(`[data-jdm-die="${i}"]`);
                    assert.ok((await dmGame0()).s.sel.some(Boolean), 'des dés gardés');
                    if (a.then === 'bank' && await page.$('[data-jdm-bank]:not([disabled])')) await page.click('[data-jdm-bank]'); else await page.click('[data-jdm-roll]');
                    await page.waitForTimeout(30);
                }
                myTurns++;
            }
            g = await dmGame0(); assert.ok(g.s.turns >= 4, `plusieurs tours (${g.s.turns})`); assert.ok(g.s.log.length >= 3);
            g.s.scores.forEach(v => assert.equal(v % 50, 0));
            if (shots) await page.screenshot({path: path.join(shots, 'dixmille.png'), fullPage: true});
            watch = false; assert.deepEqual(posts, []);
            const before = g.s; await boot(); await page.click(`[data-jf-open="${g.id}"]`); await page.waitForSelector('.jdm');
            const after = (await games()).find(x => x.id === g.id).s; assert.deepEqual(after.scores, before.scores);
        });
        await t('390 px, clair et sombre : ni la préparation ni les tables ne débordent', async () => {
            await page.setViewportSize({width: 390, height: 860});
            for (const theme of ['light', 'dark']) {
                await page.evaluate(th => { document.documentElement.dataset.theme = th; localStorage.removeItem('lcnda-jeux-famille-v1'); }, theme);
                for (const k of ['piquet', 'ecarte', 'barbu', 'dixmille']) {
                    if (k === 'dixmille') await dmSetup(); else await setup(k);
                    const o1 = await overflow(); assert.ok(o1 <= 1, `${k} ${theme} préparation : ${o1}px de trop`);
                    if (k === 'dixmille') { await page.click('#jf-setup-form [type=submit]'); await page.waitForSelector('[data-jf-play] .jdm'); } else await submit('.cx4');
                    await page.waitForTimeout(600);
                    const o2 = await overflow(); assert.ok(o2 <= 1, `${k} ${theme} partie : ${o2}px de trop`);
                    if (shots) await page.screenshot({path: path.join(shots, `cartes4-${k}-390-${theme}.png`), fullPage: true});
                    await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]');
                }
            }
            await page.evaluate(() => { delete document.documentElement.dataset.theme; }); await page.setViewportSize({width: 1440, height: 950});
        });
        await t('en anglais : les noms, les réglages et les tables sont traduits', async () => {
            await page.evaluate(() => localStorage.setItem('lcnda-langue', 'en')); await boot();
            await setup('barbu'); const names = await page.$$eval('[data-cx-game] option', l => l.map(o => o.textContent).join(' | '));
            assert.ok(/Piquet/.test(names) && /Barbu/.test(names), names);
            assert.ok(/28 deals/.test(await page.$eval('[data-cx-opts]', e => e.textContent)));
            await page.click('[data-jf-seg="buLen"][data-v="court"]'); await submit('.cx4-barbu'); await page.waitForSelector('[data-cx4-k]');
            const txt = await page.$eval('[data-jf-play]', e => e.textContent);
            assert.ok(/No tricks/.test(txt) && !/Pas de plis|Choisis|Donneur|Ce qui s’est passé/.test(txt), 'plus de français sur la table');
            await setup('ecarte'); await submit('.cx4-ecarte'); await page.waitForTimeout(300); assert.ok(/Trumps/.test(await page.$eval('.cx3-trump', e => e.textContent)));
            await variant('dixmille'); assert.ok(/Ten thousand/.test(await page.$eval('.jf-dixmille', e => e.textContent)));
            await page.click('#jf-setup-form [type=submit]'); await page.waitForSelector('[data-jf-play] .jdm');
            const t2 = await page.$eval('[data-jf-play]', e => e.textContent); assert.ok(!/Ce tour|Lancer|Je marque|pas encore entré/.test(t2), 'le Dix mille en anglais');
            await page.evaluate(() => localStorage.removeItem('lcnda-langue')); await boot();
        });
        await t('mode kiosque : les jeux se jouent sans rien envoyer', async () => {
            await page.evaluate(() => document.body.classList.add('is-kiosk')); watch = true;
            await setup('piquet'); await submit('.cx4-piquet'); await page.waitForTimeout(400);
            await dmSetup(); await page.click('#jf-setup-form [type=submit]'); await page.waitForSelector('[data-jf-play] .jdm'); await page.waitForTimeout(400);
            watch = false; assert.deepEqual(posts, []); await page.evaluate(() => document.body.classList.remove('is-kiosk'));
        });
        await t('aucune erreur JavaScript', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
}
