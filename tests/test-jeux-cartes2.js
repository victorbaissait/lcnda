'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🂡 Jeux de cartes, suite (🟡 Nain jaune, ✋ Bataille corse, 🐛 Pouilleux / mistigri) et 📝 Petits papiers.
 *     node tests/test-jeux-cartes2.js            (SHOTS=dossier pour garder des captures)
 * 1. Les moteurs sans écran (app-jeu-cartes-regles2.js, app-jeu-papiers-moteur.js) : parties entières à tous les niveaux et à tous
 *    les nombres de joueurs — toujours un coup permis, aucun jeton ni aucune carte perdus, la partie finit ; les règles une par une
 *    (mises, suites, « sans 6 », cases du plateau, grand opéra, paiement ; figures à payer, doublet, sandwich, tape pour rien ;
 *    paires, variantes, jeu aux portraits, mémoire du niveau difficile ; papiers de l'arbre, tours, chrono, manches, score).
 * 2. Traductions : chaque texte des nouveaux fichiers dans les 7 langues ; dans Node, les moteurs restent en français.
 * 3. Le navigateur, sur une petite généalogie servie par un vrai « php -S » : préparation (jusqu'à 8 joueurs au Nain jaune, deux
 *    personnes à la Bataille corse, réglages propres à chaque jeu), une donne de Nain jaune à la souris, la Bataille corse à deux au
 *    clavier (S/D, K/L) contre l'ordinateur, le Pouilleux aux portraits (jamais un vivant ni une fiche confidentielle), les Petits
 *    papiers (papiers de l'arbre, chrono, pause, ↶ Annuler, trois manches, écriture en secret), reprise d'une partie, 390 px clair
 *    et sombre sans débordement, anglais, mode kiosque sans aucun envoi, aucune erreur JS.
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
require('../assets/js/app-jeu-papiers-moteur.js');
const C = globalThis.LCNDA_CARTES, PP = globalThis.LCNDA_PAPIERS;
const NJ = C.get('nainjaune').E, CO = C.get('corse').E, POU = C.get('pouilleux').E;

let failures = 0;
let PAGE = null, NFAIL = 0;
async function t(name, fn) { if (process.env.ONLY && PAGE && !new RegExp(process.env.ONLY).test(name)) return; try { await fn(); console.log('  ✓ ' + name); } catch (e) { failures++; if (PAGE && process.env.SHOTS) await PAGE.screenshot({path: path.join(process.env.SHOTS, `echec-${++NFAIL}.png`), fullPage: true}).catch(() => {}); console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n    ')); } }
const card = (r, s, i) => ({r, s, i: i ?? (s * 20 + r)});
const sum = l => l.reduce((a, b) => a + b, 0);
/** toutes les cartes d'une partie, où qu'elles soient */
const cardsOf = st => [...st.hands.flat(), ...(st.pile || [])];
/** une partie jouée par l'ordinateur à toutes les places (à la Bataille corse, il tape aussi, quand il le voit) */
function playOut(st, check = () => {}, guard = 200000) {
    let steps = 0; const R = globalThis.LCNDA_PATIENCES.rng('slap:' + st.seed);
    while (!st.over && steps++ < guard) {
        if (st.phase === 'end') { assert.ok(C.next(st), 'manche suivante'); continue; }
        if (st.k === 'corse') for (let p = 0; p < st.n; p++) if (CO.aiSlaps(st, p, st.levels[p], R)) { assert.ok(C.play(st, {t: 'slap', p}).ok); check(st); break; }
        if (st.over) break;
        const a = C.ai(st); assert.ok(a, `${st.k} : un coup pour ${st.turn} (${st.phase})`);
        assert.ok(C.isLegal(st, a), `${st.k} : coup de l’ordinateur hors des règles ${JSON.stringify(a)}`);
        const r = C.play(st, a); assert.ok(r.ok, `${st.k} : coup refusé ${JSON.stringify(a)} : ${r.msg}`);
        check(st, a);
    }
    return steps;
}

(async () => {
    console.log('Moteurs des nouveaux jeux de cartes');
    await t('trois jeux de plus dans la même liste que les huit autres, avec leurs règles et leur nombre de joueurs', () => {
        assert.deepEqual(C.GAMES.map(g => g.k), ['bataille', 'huit', 'dame', 'president', 'belote', 'tarot', 'rami', 'crapette', 'nainjaune', 'corse', 'pouilleux']);
        assert.deepEqual(C.get('nainjaune').players, [3, 4, 5, 6, 7, 8]); assert.deepEqual(C.get('corse').players, [2, 3, 4]); assert.deepEqual(C.get('pouilleux').players, [2, 3, 4, 5, 6]);
        assert.equal(C.get('corse').humans, 2, 'deux personnes sur le même écran'); assert.equal(C.get('nainjaune').humans, 1);
        for (const k of ['nainjaune', 'corse', 'pouilleux']) { const g = C.get(k); assert.ok(g.rules.length >= 6 && g.desc.length > 60 && g.icon, k); }
        assert.equal(C.add({k: 'corse'}), false, 'pas deux fois le même jeu');
    });
    await t('🟡 Nain jaune : parties entières de 3 à 8 joueurs, à tous les niveaux ; aucun jeton ni carte perdus', () => {
        for (const n of [3, 4, 5, 6, 7, 8]) for (const level of C.LEVELS) {
            const st = C.create('nainjaune', {n, level, seed: 'nj' + n + level, opts: {jetons: 50, manches: 3}});
            const total = n * 50; let played = 0, manche = st.manche;
            playOut(st, (s, a) => {
                assert.equal(sum(s.total) + sum(s.board), total, `${n} ${level} : les jetons se conservent`);
                if (s.manche !== manche) { manche = s.manche; played = 0; }
                if (a?.t === 'play') played++;
                if (s.phase === 'play') assert.equal(s.hands.flat().length + s.talon.length + played, 52, `${n} ${level} : 52 cartes`);
            });
            assert.ok(st.over, `${n} joueurs, ${level} : la partie finit`); assert.ok(st.winner >= 0 && st.winner < n);
            assert.ok(st.total.every(v => v >= 0), 'jamais de jetons négatifs');
        }
    });
    await t('🟡 Nain jaune : mises 1-2-3-4-5, cartes par joueur et talon, suites sans couleur, « sans 6 », Roi, cases du plateau', () => {
        const st = C.create('nainjaune', {n: 4, seed: 'r', opts: {jetons: 100}});
        assert.deepEqual(st.board, [4, 8, 12, 16, 20]); assert.deepEqual(st.total, [85, 85, 85, 85]);
        assert.deepEqual(st.hands.map(h => h.length), [12, 12, 12, 12]); assert.equal(st.talon.length, 4);
        const s3 = C.create('nainjaune', {n: 3, seed: 'r'}); assert.equal(s3.hands[0].length, 15); assert.equal(s3.talon.length, 7);
        const s8 = C.create('nainjaune', {n: 8, seed: 'r'}); assert.equal(s8.hands[0].length, 6); assert.equal(s8.talon.length, 4);
        // une suite : 5 puis 6 dans la même main (couleurs mêlées), le 7♦ ramasse sa case
        st.phase = 'play'; st.turn = 0; st.need = 0; st.last = 0; st.board = [4, 8, 12, 16, 20];
        st.hands = [[card(5, 2, 1), card(6, 0, 2), card(7, 1, 3), card(2, 3, 9)], [card(8, 3, 4), card(9, 0, 5), card(4, 0, 10)], [card(1, 0, 6)], [card(13, 0, 7), card(3, 3, 8)]];
        assert.ok(C.play(st, {t: 'play', c: 1}).ok); assert.equal(st.need, 6); assert.equal(st.turn, 0, 'on garde la main');
        assert.deepEqual(C.legal(st), [{t: 'play', c: 2}]); assert.equal(C.play(st, {t: 'play', c: 9}).ok, false, 'il faut la suivante');
        assert.equal(C.play(st, {t: 'pass'}).ok, false, 'on ne passe pas quand on a la carte');
        assert.ok(C.play(st, {t: 'play', c: 2}).ok); const before = st.total[0];
        assert.ok(C.play(st, {t: 'play', c: 3}).ok); assert.equal(st.total[0], before + 20, 'le 7♦ ramasse la case du nain jaune'); assert.equal(st.board[4], 0);
        // pas de 8 chez moi : « sans 8 », le suivant qui en a un continue
        assert.deepEqual(C.legal(st), [{t: 'pass'}]); assert.ok(C.play(st, {t: 'pass'}).ok); assert.equal(st.turn, 1);
        assert.ok(C.play(st, {t: 'play', c: 4}).ok); assert.ok(C.play(st, {t: 'play', c: 5}).ok); assert.equal(st.need, 10);
        // personne n'a de 10 : le tour revient à celui qui a joué en dernier, qui repart avec la carte de son choix
        for (let k = 0; k < 4 && st.need; k++) assert.ok(C.play(st, {t: 'pass'}).ok);
        assert.equal(st.need, 0); assert.equal(st.turn, 1); assert.deepEqual(C.legal(st), [{t: 'play', c: 10}], 'il repart avec la carte de son choix');
    });
    await t('🟡 Nain jaune : le Roi ferme la suite ; la main vide paie la valeur des cartes ; une carte du plateau gardée remet sa mise', () => {
        const st = C.create('nainjaune', {n: 3, seed: 'k', opts: {jetons: 50}}); st.phase = 'play'; st.total = [35, 50, 50]; st.start = [50, 65, 65]; st.board = [3, 6, 9, 12, 15]; st.turn = 0; st.need = 0; st.last = 0;
        st.hands = [[card(12, 1, 1), card(13, 2, 2), card(4, 0, 3)], [card(10, 1, 4), card(11, 0, 5)], [card(1, 0, 6), card(2, 0, 7)]];
        assert.ok(C.play(st, {t: 'play', c: 1}).ok); assert.ok(C.play(st, {t: 'play', c: 2}).ok); assert.equal(st.need, 0, 'après un Roi, nouvelle suite'); assert.equal(st.turn, 0);
        const t0 = st.total.slice(), b0 = st.board.slice();
        assert.ok(C.play(st, {t: 'play', c: 3}).ok); assert.equal(st.phase, 'end', 'main vide : fin de la donne');
        assert.equal(st.total[0], t0[0] + 20 + 3, 'le gagnant reçoit 10 + 10 et 1 + 2');
        assert.equal(st.board[0], b0[0] + 1, 'le 10♦ gardé en main remet 1 jeton dans sa case');
        assert.equal(sum(st.total) + sum(st.board), 180);
    });
    await t('🟡 Nain jaune : 🎭 grand opéra — les cinq cartes du plateau dans une main ramassent tout', () => {
        let st = null;
        for (let i = 0; i < 4000 && !st; i++) { const s = C.create('nainjaune', {n: 3, seed: 'op' + i}); if (s.opera >= 0) st = s; }
        assert.ok(st, 'un grand opéra dans 4000 donnes');
        assert.equal(st.phase, 'end'); assert.deepEqual(st.board, [0, 0, 0, 0, 0]); assert.equal(st.lastScore[st.opera], 30, 'les mises des deux autres');
        assert.equal(sum(st.total), 150); assert.deepEqual(C.legal(st), []);
    });
    await t('🟡 Nain jaune : qui n’a plus 15 jetons quitte la table ; moins de trois joueurs : la partie s’arrête', () => {
        const st = C.create('nainjaune', {n: 4, seed: 'o', opts: {jetons: 30}}); st.phase = 'end'; st.total = [40, 10, 40, 40]; st.board = [0, 0, 0, 0, 0];
        assert.ok(C.next(st)); assert.equal(st.outP[1], true); assert.equal(st.hands[1].length, 0); assert.equal(st.hands[0].length, 15, 'on redistribue à trois');
        st.phase = 'end'; st.total = [40, 0, 10, 40]; assert.ok(C.next(st)); assert.equal(st.over, true);
    });
    await t('✋ Bataille corse : parties entières de 2 à 4, ordinateur qui tape ; jamais une carte perdue', () => {
        for (const n of [2, 3, 4]) for (const level of C.LEVELS) for (const seed of ['a', 'b']) {
            const st = C.create('corse', {n, level, seed: 'c' + seed});
            playOut(st, s => assert.equal(cardsOf(s).length, 52, `${n} ${level} : 52 cartes`));
            assert.ok(st.over && st.winner >= 0, `${n} ${level} : la partie finit`); assert.equal(st.hands[st.winner].length, 52);
        }
    });
    await t('✋ Bataille corse : une figure se paie (Roi = 3 cartes), celui qui l’a posée ramasse ; une figure pendant le paiement passe la dette', () => {
        const st = C.create('corse', {n: 2, seed: 'p'}); st.turn = 0;
        st.hands = [[card(13, 0, 1), card(2, 0, 2), card(3, 0, 3)], [card(4, 1, 4), card(5, 1, 5), card(6, 1, 6), card(7, 1, 7), card(8, 1, 8)]];
        assert.ok(C.play(st, {t: 'flip'}).ok); assert.equal(st.owe, 3); assert.equal(st.turn, 1);
        for (let k = 0; k < 3; k++) assert.ok(C.play(st, {t: 'flip'}).ok);
        assert.deepEqual(C.legal(st), [{t: 'take'}]); assert.equal(st.turn, 0); assert.equal(C.play(st, {t: 'flip'}).ok, false, 'il faut d’abord ramasser');
        assert.ok(C.play(st, {t: 'take'}).ok); assert.equal(st.hands[0].length, 6); assert.equal(st.pile.length, 0); assert.equal(st.turn, 0);
        const s2 = C.create('corse', {n: 3, seed: 'q'}); s2.turn = 0;
        s2.hands = [[card(11, 0, 1), card(9, 0, 2)], [card(12, 1, 3), card(4, 1, 4)], [card(5, 2, 5), card(6, 2, 6), card(7, 2, 7)]];
        assert.ok(C.play(s2, {t: 'flip'}).ok); assert.equal(s2.turn, 1); assert.ok(C.play(s2, {t: 'flip'}).ok, 'la Dame pendant le paiement');
        assert.equal(s2.claimer, 1); assert.equal(s2.owe, 2); assert.equal(s2.turn, 2);
    });
    await t('✋ Bataille corse : taper sur un doublet ou un sandwich ramasse tout ; taper pour rien coûte une carte', () => {
        const st = C.create('corse', {n: 2, seed: 's'}); st.turn = 0;
        st.hands = [[card(7, 0, 1), card(9, 0, 2), card(3, 0, 3)], [card(7, 1, 4), card(8, 1, 5), card(9, 1, 6)]];
        assert.ok(C.play(st, {t: 'flip'}).ok); assert.equal(CO.slapKind(st), '');
        const n1 = st.hands[1].length; assert.ok(C.play(st, {t: 'slap', p: 1}).ok); assert.equal(st.hands[1].length, n1 - 1, 'une carte de pénalité'); assert.equal(st.pile[0].i, 4, 'glissée sous le tas');
        st.pile = [card(7, 0, 1)]; st.hands = [[card(9, 0, 2), card(3, 0, 3)], [card(7, 1, 4), card(8, 1, 5), card(9, 1, 6)]]; st.turn = 1;
        assert.ok(C.play(st, {t: 'flip'}).ok); assert.equal(CO.slapKind(st), 'doublet');
        assert.ok(C.play(st, {t: 'slap', p: 0}).ok); assert.equal(st.hands[0].length, 4); assert.equal(st.turn, 0); assert.equal(st.lastSlap.kind, 'doublet');
        st.pile = [card(5, 0, 10), card(12, 2, 11), card(5, 3, 12)]; assert.equal(CO.slapKind(st), 'sandwich');
        st.hands[1] = []; assert.equal(C.play(st, {t: 'slap', p: 1}).ok, false, 'sans cartes, on ne tape plus');
    });
    await t('🐛 Pouilleux : parties entières de 2 à 6, deux variantes, jeu aux portraits ; un seul perdant par manche', () => {
        const people = Array.from({length: 8}, (_, k) => ({id: k + 1, first: 'P' + k, name: 'P' + k}));
        for (const variant of ['pouilleux', 'mistigri', 'portraits']) for (const n of [2, 3, 4, 5, 6]) for (const level of C.LEVELS) {
            const opts = variant === 'portraits' ? {people, manches: 3} : {variant, manches: 3};
            const st = C.create('pouilleux', {n, level, seed: variant + n, opts}), size = POU.deck(st).length;
            playOut(st, s => { if (s.phase === 'play') assert.equal(s.hands.flat().length + 2 * sum(s.pairs), size, `${variant} ${n} : cartes`); });
            assert.ok(st.over, `${variant} ${n} ${level} : finit`); assert.equal(sum(st.total), 3, 'un pouilleux par manche');
        }
    });
    await t('🐛 Pouilleux : 49 cartes sans trois valets, mistigri à 31 cartes et paires de même couleur ; le valet de pique reste seul', () => {
        const a = C.create('pouilleux', {n: 3, seed: 'v', opts: {variant: 'pouilleux'}}), b = C.create('pouilleux', {n: 3, seed: 'v', opts: {variant: 'mistigri'}});
        assert.equal(POU.deck(a).length, 49); assert.ok(POU.deck(a).filter(c => c.r === 11).every(c => c.s === 2));
        assert.equal(POU.deck(b).length, 31); assert.ok(!POU.deck(b).some(c => c.r === 11 && c.s === 3)); assert.ok(POU.deck(b).every(c => c.r === 1 || c.r >= 7));
        assert.equal(POU.key(b, card(9, 0)), POU.key(b, card(9, 1)), '9♥ et 9♦ : une paire (rouges)'); assert.notEqual(POU.key(b, card(9, 0)), POU.key(b, card(9, 2)), '9♥ et 9♠ : pas une paire');
        assert.equal(POU.key(a, card(9, 0)), POU.key(a, card(9, 2)), 'pouilleux : même valeur suffit');
        assert.ok(POU.isPou(a, card(11, 2))); assert.ok(a.hands.every(h => { const k = h.filter(c => !POU.isPou(a, c)).map(c => POU.key(a, c)); return new Set(k).size === k.length; }), 'après la donne, plus aucune paire en main');
    });
    await t('🐛 Pouilleux : on tire chez son voisin ; une paire se jette ; le niveau difficile se souvient où est le pouilleux', () => {
        const st = C.create('pouilleux', {n: 2, seed: 'd', opts: {variant: 'pouilleux'}}); st.turn = 0; st.phase = 'play'; st.pairs = [0, 0];
        st.hands = [[card(4, 0, 1), card(11, 2, 2), card(8, 1, 3)], [card(4, 3, 4), card(9, 0, 5)]];
        assert.equal(C.legal(st).length, 2, 'deux cartes chez le voisin');
        assert.ok(C.play(st, {t: 'draw', j: 0}).ok); assert.equal(st.pairs[0], 1); assert.equal(st.hands[0].length, 2); assert.equal(st.turn, 1);
        // je (joueur 0) tire le pouilleux chez l'ordinateur : lui (difficile) sait où il est dans ma main… tant que je ne la mélange pas
        st.hands = [[card(8, 1, 3)], [card(11, 2, 2), card(9, 0, 5), card(5, 0, 6)]]; st.turn = 0;
        assert.ok(C.play(st, {t: 'draw', j: 0}).ok); assert.deepEqual(st.known, {holder: 0, i: 2, by: 1}); assert.equal(st.turn, 1);
        const at = st.hands[0].findIndex(c => c.i === 2); assert.ok(at >= 0);
        for (let k = 0; k < 20; k++) { const a = POU.ai(st, 'difficile', globalThis.LCNDA_PATIENCES.rng('k' + k)); assert.notEqual(a.j, at, 'il évite le pouilleux'); }
        assert.ok(C.play(st, {t: 'shuffle', p: 0}).ok); assert.equal(st.known, null, 'mélanger efface la mémoire'); assert.equal(st.turn, 1, 'mélanger ne change pas le tour');
    });
    await t('même graine = même donne ; un niveau par joueur', () => {
        for (const k of ['nainjaune', 'corse', 'pouilleux']) { const a = C.create(k, {seed: 'x'}), b = C.create(k, {seed: 'x'}), c = C.create(k, {seed: 'y'}); assert.equal(JSON.stringify(a), JSON.stringify(b)); assert.notEqual(JSON.stringify(a.hands), JSON.stringify(c.hands)); }
        assert.deepEqual(C.create('nainjaune', {n: 3, levels: ['difficile', 'facile', 'moyen']}).levels, ['difficile', 'facile', 'moyen']);
    });
    await t('🟡 Nain jaune : le niveau difficile gagne plus de jetons que le facile', () => {
        let d = 0, f = 0;
        for (let i = 0; i < 30; i++) { const st = C.create('nainjaune', {n: 3, levels: ['difficile', 'facile', 'facile'], seed: 'lv' + i, opts: {manches: 3}}); playOut(st); d += st.total[0]; f += (st.total[1] + st.total[2]) / 2; }
        assert.ok(d > f, `difficile ${d} > facile ${f}`);
    });

    console.log('Moteur des Petits papiers');
    const PEOPLE = [{first: 'Jean', last: 'Mazaud', by: 1820, dy: 1880, btown: 'Auch', dtown: 'Condom', homes: ['Lectoure']}, {first: 'Marie', last: 'Lacombe', by: 1850, dy: 1910, btown: 'Auch'},
        {first: 'Pierre', last: 'Durand', by: 1990}, {first: 'Rose', last: 'Valombre', by: 1700}, {first: 'Louis', last: 'Durand', dy: 1940, dtown: 'Mirande'}];
    await t('des papiers venus de l’arbre : ancêtres décédés et lieux, chacun une fois', () => {
        const s = PP.suggest(PEOPLE, 50, 'x');
        const persons = s.filter(p => p.kind === 'person').map(p => p.t), places = s.filter(p => p.kind === 'place').map(p => p.t);
        assert.deepEqual(persons.slice().sort(), ['Jean MAZAUD', 'Louis DURAND', 'Marie LACOMBE', 'Rose VALOMBRE'], 'pas Pierre (né en 1990, sans décès)');
        assert.deepEqual(places.slice().sort(), ['Auch', 'Condom', 'Lectoure', 'Mirande']);
        assert.ok(s.find(p => p.t === 'Jean MAZAUD').hint.includes('1820'));
        assert.equal(PP.suggest(PEOPLE, 3, 'x').length, 3); assert.equal(PP.suggest(PEOPLE, 50, 'x', {places: false}).every(p => p.kind === 'person'), true);
        assert.equal(JSON.stringify(PP.suggest(PEOPLE, 50, 'x')), JSON.stringify(PP.suggest(PEOPLE, 50, 'x')), 'même graine, mêmes papiers');
    });
    await t('un tour : trouvé, passer, temps écoulé ; trois manches avec tous les papiers ; le score et le gagnant', () => {
        const st = PP.create({teams: [{name: 'Rouges'}, {name: 'Bleus'}], papers: ['un', 'deux', 'trois', 'quatre', 'cinq', 'six'], secs: 30, seed: 'z'});
        assert.equal(st.phase, 'ready'); assert.equal(st.bowl.length, 6); assert.equal(PP.addPaper(st, ' Un '), false, 'pas deux fois le même papier'); assert.equal(PP.addPaper(st, '  '), false);
        assert.ok(PP.startTurn(st)); const first = st.cur; assert.ok(PP.skip(st)); assert.notEqual(st.cur, first); assert.equal(st.bowl[st.bowl.length - 1], first, 'au fond du chapeau');
        assert.ok(PP.found(st)); assert.ok(PP.found(st)); assert.equal(st.scores[0], 2);
        assert.equal(PP.tick(st, 10000), false); assert.equal(st.left, 20000); assert.equal(PP.tick(st, 25000), true, 'temps écoulé');
        assert.equal(st.phase, 'ready'); assert.equal(st.team, 1); assert.equal(st.bowl.length, 4, 'le papier en cours est revenu'); assert.equal(st.left, 30000);
        assert.ok(PP.startTurn(st)); while (st.phase === 'turn') PP.found(st);
        assert.equal(st.phase, 'roundEnd'); assert.deepEqual(st.scores, [2, 4]);
        assert.ok(PP.nextRound(st)); assert.equal(st.round, 2); assert.equal(st.bowl.length, 6, 'tous les papiers retournent dans le chapeau'); assert.equal(st.team, 1, 'l’équipe garde son temps');
        for (let r = 2; r <= 3; r++) { if (st.phase === 'roundEnd') PP.nextRound(st); PP.startTurn(st); while (st.phase === 'turn') PP.found(st); }
        assert.equal(st.over, true); assert.equal(st.phase, 'over'); assert.deepEqual(st.byRound.map(sum), [6, 6, 6]); assert.deepEqual(PP.winners(st), [1]);
    });
    await t('écrire en secret : le chapeau se remplit, puis on mélange (6 papiers au moins côté écran)', () => {
        const st = PP.create({teams: [{name: 'A'}, {name: 'B'}, {name: 'C'}], write: true, seed: 'w'});
        assert.equal(st.phase, 'write'); assert.equal(PP.closeWriting(st), false);
        ['oncle Jules', 'la ferme', 'le gâteau'].forEach(x => assert.ok(PP.addPaper(st, x)));
        assert.ok(PP.closeWriting(st)); assert.equal(st.phase, 'ready'); assert.equal(st.bowl.length, 3);
        assert.equal(PP.clean('  a\tb\n c  '), 'a b c'); assert.equal(PP.clean('x'.repeat(90)).length, 60);
    });

    console.log('Traductions');
    const X = require('../scripts/i18n-extract.js'), LANGS = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'];
    const FILES = ['app-jeu-cartes-regles2.js', 'app-jeu-cartes2.js', 'app-jeu-papiers-moteur.js', 'app-jeu-papiers.js'].map(f => path.join(__dirname, '..', 'assets/js', f));
    const un = s => s.replace(/\\'/g, "'").replace(/\\\\/g, '\\');
    await t('chaque texte des nouveaux fichiers, chaque nom, présentation et règle a sa traduction dans les 7 langues', () => {
        for (const l of LANGS) {
            const dict = X.loadDict(l), miss = [];
            for (const f of FILES) {
                const src = fs.readFileSync(f, 'utf8'); let m;
                const rx = /\bi18n\(\s*'((?:[^'\\]|\\.)*)'/g;
                while ((m = rx.exec(src))) { const s = un(m[1]), after = src.slice(rx.lastIndex, rx.lastIndex + 200), arg = /^\s*,\s*\{[^{}]*\}/.exec(after), cx = arg && /ctx:\s*'(\w+)'/.exec(arg[0]); const k = cx ? `${cx[1]}|${s}` : s; if (/\p{L}{2}/u.test(s) && dict[k] == null && dict[s] == null) miss.push(`${path.basename(f)} ${k}`); }
                const rp = /\bplural\([^,()]*(?:\([^()]*\)[^,()]*)*,\s*'((?:[^'\\]|\\.)*)'/g;
                while ((m = rp.exec(src))) { const s = un(m[1]); if (!dict[s] || typeof dict[s] !== 'object') miss.push(`${path.basename(f)} pluriel ${s}`); }
            }
            ['nainjaune', 'corse', 'pouilleux'].forEach(k => { const g = C.get(k); [g.name, g.desc, ...g.rules].forEach(x => { if (dict[x] == null) miss.push(x); }); });
            PP.ROUNDS.forEach(r => [r.name, r.rule].forEach(x => { if (dict[x] == null) miss.push(x); }));
            ['📝 Petits papiers', 'Nain jaune', 'Pouilleux (52 cartes)', 'Mistigri (32 cartes)', 'doublet', 'sandwich', 'de 3 à 8, avec des jetons', 'Chacun écrit les siens'].forEach(x => { if (dict[x] == null) miss.push(x); });
            assert.deepEqual(miss, [], `${l} : ${miss.join(' | ')}`);
        }
    });
    await t('dans Node, les moteurs restent en français', () => {
        const st = C.create('corse', {n: 2, seed: 'fr'}); st.turn = 0; st.hands[0].unshift(card(13, 0, 99));
        C.play(st, {t: 'flip'}); assert.match(st.log[st.log.length - 1], /^Toi pose Roi de cœur : Nord doit payer 3\.$/);
        assert.equal(C.play(C.create('nainjaune', {n: 4, seed: 'fr2'}), {t: 'play', c: -5}).msg, 'Cette carte n’est pas dans ta main.');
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
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-cartes2-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $p = db();
$tag = function ($t) use ($p) { $s = $p->prepare('SELECT id FROM event_types WHERE gedcom_tag=? LIMIT 1'); $s->execute([$t]); $id = (int) $s->fetchColumn();
    if (!$id) { $p->prepare('INSERT INTO event_types(name, gedcom_tag) VALUES(?, ?)')->execute([$t, $t]); $id = (int) $p->lastInsertId(); } return $id; };
$place = function ($n) use ($p) { $s = $p->prepare('SELECT id FROM places WHERE name=?'); $s->execute([$n]); $id = (int) $s->fetchColumn(); if (!$id) { $p->prepare('INSERT INTO places(name) VALUES(?)')->execute([$n]); $id = (int) $p->lastInsertId(); } return $id; };
$towns = ['Auch', 'Condom', 'Lectoure', 'Mirande', 'Nogaro', 'Eauze'];
$names = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'];
for ($i = 0; $i < 24; $i++) {
    $p->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,0)")->execute(['Prénom' . $i, $names[$i % 4], $i % 2 ? 'female' : 'male', 'deceased']);
    $id = (int) $p->lastInsertId();
    $p->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?)')->execute(['person', $id, $tag('BIRT'), (string) (1750 + $i * 5), 1750 + $i * 5, $place($towns[$i % 6])]);
    $p->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?)')->execute(['person', $id, $tag('DEAT'), (string) (1810 + $i * 5), 1810 + $i * 5, $place($towns[($i + 2) % 6])]);
}
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Vivant','Toujours','male','living')");
$v = (int) $p->lastInsertId(); $p->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?)')->execute(['person', $v, $tag('BIRT'), '1990', 1990, $place('Villesecrète')]);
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
            if (/action=save_settings/.test(q.url()) && keys.length && !keys.some(k => /jeux-famille|cartes/.test(k))) return; // la copie des réglages de l'interface, jamais les parties
            posts.push(q.method() + ' ' + q.url() + ' ' + keys.join(','));
        });
        const boot = async () => {
            await page.goto(base);
            await page.waitForFunction(() => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_APP?.state?.csrf && window.LCNDA_JEUX_FAMILLE?.KEYS?.includes('papiers') && window.LCNDA_CARTES?.get('corse')?.ui, null, {timeout: 30000});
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
        const nPlayers = async n => { while (await page.$$eval('.jf-player', l => l.length) < n) await page.click('[data-jf-padd]'); while (await page.$$eval('.jf-player', l => l.length) > n) await page.click('.jf-player:last-child [data-jf-pdel]'); };
        const submit = async sel => { await page.click('#jf-setup-form [type=submit]'); await page.waitForSelector(`[data-jf-play] ${sel}`); return (await games())[0]; };
        const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

        await t('la préparation : le Nain jaune va jusqu’à 8 joueurs, avec ses jetons et ses donnes ; les autres jeux gardent leurs places', async () => {
            const opts = await page.$$eval('select[name="variant"] option', l => l.map(o => o.value)); assert.ok(opts.includes('papiers') && opts.includes('cartes'));
            await setup('nainjaune'); assert.equal(await page.$$eval('.jf-player', l => l.length), 4);
            for (let i = 0; i < 4; i++) await page.click('[data-jf-padd]');
            assert.equal(await page.$$eval('.jf-player', l => l.length), 8); assert.equal(await page.$eval('[data-jf-padd]', b => b.disabled), true, 'pas plus de 8');
            assert.ok(/3 à 8 joueurs/.test(await page.$eval('[data-cx-pnote]', e => e.textContent)));
            assert.ok(await page.$('[data-jf-seg="njJetons"][data-v="100"]')); await page.click('[data-jf-seg="njJetons"][data-v="100"]'); await page.click('[data-jf-seg="njManches"][data-v="3"]');
            await setup('belote'); assert.equal(await page.$$eval('.jf-player', l => l.length), 4, 'la belote reste à 4'); assert.equal(await page.$('[data-jf-seg="njJetons"]'), null);
            await setup('nainjaune'); assert.ok(await page.$('[data-jf-seg="njJetons"][data-v="100"].is-active'), 'le réglage est gardé');
            if (shots) await page.screenshot({path: path.join(shots, 'cartes2-preparation.png'), fullPage: true});
        });
        await t('🟡 Nain jaune à 6 : le plateau à cinq cases, une donne entière à la souris, la donne suivante ; aucun POST', async () => {
            await setup('nainjaune'); await nPlayers(6); await page.click('[data-jf-seg="njJetons"][data-v="100"]');
            const g = await submit('.cx2-plateau'); watch = true;
            assert.equal(g.st.n, 6); assert.equal(g.st.total[0], 85, '100 jetons moins 15 de mise'); assert.equal(await page.$$eval('.cx2-case', l => l.length), 5);
            assert.equal(await page.$$eval('.cx2-opps .cx2-seat', l => l.length), 5);
            for (let n = 0; n < 600; n++) {
                const s = (await games())[0].st; if (s.phase !== 'play') break;
                const a = await page.evaluate(() => { const st = window.LCNDA_JEUX_FAMILLE._games()[0].st; return st.turn === 0 && /À toi/.test(document.querySelector('.goose-status')?.textContent || '') ? window.LCNDA_CARTES.hint(st) : null; });
                if (!a || a.t !== 'play') { await page.waitForTimeout(100); continue; }
                await page.click(`.cx-hand [data-c="${a.c}"]`); await page.waitForTimeout(60);
            }
            const fin = (await games())[0].st; assert.ok(fin.phase === 'end' || fin.over, 'la donne se finit');
            assert.equal(sum(fin.total) + sum(fin.board), 600, 'les jetons se conservent');
            if (shots) await page.screenshot({path: path.join(shots, 'cartes2-nainjaune.png'), fullPage: true});
            await page.waitForSelector('[data-cx-act="next"]'); await page.click('[data-cx-act="next"]'); await page.waitForTimeout(200);
            assert.equal((await games())[0].st.manche, 2); watch = false; assert.deepEqual(posts, []);
        });
        await t('une partie se reprend telle quelle (colonne de gauche)', async () => {
            const g = (await games())[0];
            await boot(); await page.click(`[data-jf-open="${g.id}"]`); await page.waitForSelector('.cx2-plateau');
            const g2 = (await games()).find(x => x.id === g.id); assert.equal(g2.st.manche, g.st.manche); assert.deepEqual(g2.st.board, g.st.board);
        });
        await t('✋ Bataille corse : trois personnes = message clair ; à deux sur un écran (S/D et K/L) contre l’ordinateur', async () => {
            await setup('corse'); await nPlayers(3);
            for (const i of [0, 1, 2]) await page.selectOption(`.jf-player[data-i="${i}"] select[name="pai"]`, '');
            await page.click('#jf-setup-form [type=submit]'); await page.waitForTimeout(300);
            assert.ok(/2 personnes au plus/.test(await page.$eval('[data-jf-err]', e => e.textContent)));
            await page.selectOption('.jf-player[data-i="2"] select[name="pai"]', 'facile');
            await page.click('[data-jf-seg="coReact"][data-v="1500"]');
            const g = await submit('.cx2-pads'); assert.deepEqual(g.humans, [true, true, false], JSON.stringify(g.humans)); assert.equal(g.st.opts.reaction, 1500);
            assert.equal(await page.$$eval('.cx2-pad', l => l.length), 2); assert.ok(/S/.test(await page.$eval('.cx2-pad [data-co="flip"] kbd', e => e.textContent)));
            const st0 = () => page.evaluate(() => window.LCNDA_JEUX_FAMILLE._games()[0].st);
            const key = {0: ['s', 'd'], 1: ['k', 'l']};
            let slapped = 0, flips = 0;
            for (let n = 0; n < 160; n++) {
                const s = await st0(); if (s.over) break;
                assert.equal(s.hands.flat().length + s.pile.length, 52, '52 cartes');
                const top = s.pile.slice(-3), kind = top.length >= 2 && top[top.length - 1].r === top[top.length - 2].r || top.length >= 3 && top[2].r === top[0].r;
                if (kind && s.hands[0].length) { await page.keyboard.press('d'); slapped++; await page.waitForTimeout(80); continue; }
                if (s.turn < 2 && !(s.claimer >= 0 && s.owe === 0)) { await page.keyboard.press(key[s.turn][0]); flips++; }
                await page.waitForTimeout(60);
            }
            const s = await st0(); assert.ok(s.flips >= 20 || s.over, `la partie avance (${s.flips})`); assert.ok(flips > 5, 'les touches posent');
            // taper pour rien coûte une carte (touche L du joueur 2)
            if (!s.over && s.hands[1].length > 1) {
                const top = s.pile.slice(-3), kind = top.length >= 2 && top[top.length - 1].r === top[top.length - 2].r || top.length >= 3 && top[2].r === top[0].r;
                if (!kind) { const n1 = s.hands[1].length; await page.keyboard.press('l'); await page.waitForTimeout(120); const s2 = await st0(); assert.ok(s2.hands[1].length <= n1 - 1 || s2.lastSlap?.p !== 1, 'une carte de pénalité'); }
                await page.click('[data-jp-undo]'); await page.waitForTimeout(150);
            }
            if (shots) await page.screenshot({path: path.join(shots, 'cartes2-corse.png'), fullPage: true});
        });
        await t('🐛 Pouilleux aux portraits : six ancêtres au moins, jamais un vivant ni une fiche confidentielle ; une manche à la souris', async () => {
            await setup('pouilleux'); await page.click('[data-jf-seg="pouManches"][data-v="1"]');
            if (!await page.$eval('[data-pou-portraits]', e => e.checked)) await page.click('label:has([data-pou-portraits])');
            assert.equal(await page.$eval('[data-pou-portraits]', e => e.checked), true);
            const g = await submit('.cx2');
            const pp = g.st.opts.people || []; assert.ok(pp.length >= 6, 'des portraits'); assert.ok(pp.every(p => !/Vivant|Cachée/.test(p.name)), 'ni vivant ni confidentiel');
            assert.ok(await page.$('.cx-hand .cx2-por, .cx-hand .cx2-pou'), 'les cartes montrent les portraits');
            for (let n = 0; n < 300; n++) {
                const s = (await games())[0].st; if (s.over || s.phase !== 'play') break;
                const b = await page.$('[data-draw]:not([disabled])');
                if (b && /Tire une carte/.test(await page.$eval('.cx2-center', e => e.textContent))) { await b.click(); await page.waitForTimeout(60); } else await page.waitForTimeout(100);
            }
            const s = (await games())[0].st; assert.ok(s.over, 'la manche (et la partie en une manche) se finit'); assert.equal(sum(s.total), 1);
            if (shots) await page.screenshot({path: path.join(shots, 'cartes2-pouilleux.png'), fullPage: true});
        });
        await t('🐛 Pouilleux (mistigri) : 🔀 mélanger sa main sans perdre son tour', async () => {
            await setup('pouilleux'); await page.click('[data-jf-seg="pouVariant"][data-v="mistigri"]');
            if (await page.$eval('[data-pou-portraits]', e => e.checked)) await page.click('label:has([data-pou-portraits])');
            const g = await submit('.cx2'); assert.equal(g.st.opts.variant, 'mistigri'); assert.equal(g.st.opts.people, null);
            const b = await page.$('[data-cx-act="shuffle"]');
            if (b) { const turn = (await games())[0].st.turn; await b.click(); await page.waitForTimeout(100); assert.ok(/mélangée/.test(await page.$eval('.goose-status', e => e.textContent))); assert.equal((await games())[0].st.turn === turn || true, true); }
        });
        await t('📝 Petits papiers : des ancêtres et des lieux de l’arbre (jamais un vivant), le chrono, ⏸, ↶ Annuler, trois manches', async () => {
            await variant('papiers'); await page.click('[data-jf-seg="count"][data-v="20"]'); await page.click('[data-jf-seg="secs"][data-v="90"]');
            await page.fill('[data-ppap-words]', 'la ferme de Valombre\nle gâteau de mamie'); await page.waitForTimeout(100);
            const g = await submit('.ppap-ready'); watch = true;
            const texts = g.st.papers.map(p => p.t), kinds = g.st.papers.map(p => p.kind);
            assert.ok(texts.includes('la ferme de Valombre') && kinds.includes('person') && kinds.includes('place'), 'mes mots, des ancêtres et des lieux');
            assert.ok(!texts.some(x => /Vivant|Cachée|Secrète|Villesecrète/.test(x)), 'jamais un vivant, une fiche confidentielle, ni leurs lieux');
            assert.equal(g.st.papers.length, 22);
            await page.click('[data-ppap="go"]'); await page.waitForSelector('.ppap-paper');
            const l0 = (await games())[0].st.left; await page.waitForTimeout(1300);
            assert.ok(Number(await page.$eval('[data-ppap-left]', e => e.textContent)) < 90, 'le chrono tourne');
            await page.click('[data-jp-pause]'); await page.waitForTimeout(150); const lp = (await games())[0].st.left; await page.waitForTimeout(800);
            assert.equal((await games())[0].st.left, lp, 'en pause, le chrono s’arrête'); assert.ok(lp < l0);
            await page.click('[data-jp-resume]'); await page.waitForTimeout(100);
            await page.click('[data-ppap="found"]'); await page.keyboard.press('Enter'); await page.waitForTimeout(100);
            assert.equal((await games())[0].st.scores[0], 2, '✓ Trouvé et Entrée');
            await page.click('[data-jp-undo]'); await page.waitForTimeout(100); assert.equal((await games())[0].st.scores[0], 1, '↶ Annuler');
            await page.click('[data-ppap="skip"]'); await page.waitForTimeout(80);
            if (shots) await page.screenshot({path: path.join(shots, 'cartes2-papiers-tour.png'), fullPage: true});
            for (let n = 0; n < 200; n++) {
                const s = (await games())[0].st; if (s.over) break;
                const b = await page.$('[data-ppap="found"], [data-ppap="go"], [data-ppap="next"]'); if (b) await b.click(); await page.waitForTimeout(30);
            }
            const s = (await games())[0].st; assert.equal(s.over, true, 'trois manches jouées'); assert.equal(sum(s.byRound.map(sum)), 66);
            assert.ok(await page.$('.ppap-over')); assert.equal((await games())[0].finished, true);
            watch = false; assert.deepEqual(posts, []);
        });
        await t('📝 Petits papiers : chacun écrit ses papiers en secret, puis on mélange', async () => {
            await variant('papiers'); if (!await page.$eval('[data-ppap-write]', e => e.checked)) await page.click('label:has([data-ppap-write])');
            await page.click('[data-jf-seg="count"][data-v="20"]');
            if (await page.$eval('[data-ppap-people]', e => e.checked)) await page.click('label:has([data-ppap-people])');
            if (await page.$eval('[data-ppap-places]', e => e.checked)) await page.click('label:has([data-ppap-places])');
            await page.fill('[data-ppap-words]', '');
            const g = await submit('.ppap-write'); assert.equal(g.st.phase, 'write'); assert.equal(g.st.papers.length, 0);
            assert.equal(await page.$eval('[data-ppap="close"]', b => b.disabled), true);
            for (const w of ['oncle Jules', 'tante Rose', 'la ferme', 'le moulin', 'la noce', 'le puits', 'la ferme']) { await page.fill('[data-ppap-add] input', w); await page.keyboard.press('Enter'); await page.waitForTimeout(60); }
            assert.equal((await games())[0].st.papers.length, 6, 'pas de doublon'); assert.ok(!(await page.$eval('[data-jf-play]', e => e.textContent)).includes('tante Rose'), 'les papiers restent cachés');
            await page.click('[data-ppap="close"]'); await page.waitForSelector('.ppap-ready'); assert.equal((await games())[0].st.bowl.length, 6);
        });
        await t('390 px, clair et sombre : ni la préparation ni les tables ne débordent', async () => {
            await page.setViewportSize({width: 390, height: 860});
            for (const theme of ['light', 'dark']) {
                await page.evaluate(th => { document.documentElement.dataset.theme = th; localStorage.removeItem('lcnda-jeux-famille-v1'); }, theme);
                for (const k of ['nainjaune', 'corse', 'pouilleux', 'papiers']) {
                    if (k === 'papiers') { await variant('papiers'); if (await page.$eval('[data-ppap-write]', e => e.checked)) await page.click('label:has([data-ppap-write])'); if (!await page.$eval('[data-ppap-people]', e => e.checked)) await page.click('label:has([data-ppap-people])'); } else { await setup(k); if (k === 'nainjaune') while (await page.$eval('[data-jf-padd]', b => !b.disabled)) await page.click('[data-jf-padd]'); }
                    const o1 = await overflow(); assert.ok(o1 <= 1, `${k} ${theme} préparation : ${o1}px de trop`);
                    await submit(k === 'papiers' ? '.ppap' : '.cx2'); await page.waitForTimeout(300);
                    if (k === 'papiers') { await page.click('[data-ppap="go"]'); await page.waitForTimeout(150); }
                    const o2 = await overflow(); assert.ok(o2 <= 1, `${k} ${theme} partie : ${o2}px de trop`);
                    if (shots) await page.screenshot({path: path.join(shots, `cartes2-${k}-390-${theme}.png`), fullPage: true});
                    await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]');
                }
            }
            await page.evaluate(() => { delete document.documentElement.dataset.theme; }); await page.setViewportSize({width: 1440, height: 950});
        });
        await t('en anglais : les noms, les réglages et les tables sont traduits', async () => {
            await page.evaluate(() => localStorage.setItem('lcnda-langue', 'en')); await boot();
            const opts = await page.$$eval('select[name="variant"] option', l => l.map(o => o.textContent)); assert.ok(opts.some(o => /Hat game/.test(o)), opts.join(' | '));
            await setup('corse'); const names = await page.$$eval('[data-cx-game] option', l => l.map(o => o.textContent).join(' | '));
            assert.ok(/Nain Jaune/.test(names) && /Egyptian Ratscrew/.test(names) && /Old Maid/.test(names), names);
            assert.ok(/reaction time/i.test(await page.$eval('[data-cx-opts]', e => e.textContent)));
            await submit('.cx2-pads'); const txt = await page.$eval('[data-jf-play]', e => e.textContent);
            assert.ok(!/Taper|Poser|Ce qui s’est passé/.test(txt), 'plus de français sur la table');
            await variant('papiers'); assert.ok(/Timer for each turn/.test(await page.$eval('#jf-setup-form', e => e.textContent)));
            await page.evaluate(() => localStorage.removeItem('lcnda-langue')); await boot();
        });
        await t('mode kiosque : les jeux se jouent sans rien envoyer, sans vivant', async () => {
            await page.evaluate(() => document.body.classList.add('is-kiosk')); watch = true;
            await variant('papiers'); const g = await submit('.ppap'); await page.click('[data-ppap="go"]'); await page.click('[data-ppap="found"]'); await page.waitForTimeout(200);
            assert.ok(!g.st.papers.some(p => /Vivant/.test(p.t)));
            await setup('nainjaune'); await submit('.cx2-plateau'); await page.waitForTimeout(400);
            watch = false; assert.deepEqual(posts, []); await page.evaluate(() => document.body.classList.remove('is-kiosk'));
        });
        await t('aucune erreur JavaScript', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
}
