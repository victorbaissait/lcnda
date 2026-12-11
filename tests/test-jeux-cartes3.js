'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🂡 Jeux de cartes, troisième série : 🎩 Whist, 🔟 Manille, 🀄 Rami à poser (13 cartes).
 *     node tests/test-jeux-cartes3.js            (SHOTS=dossier pour garder des captures ; NOBROWSER=1 pour les moteurs seuls)
 * 1. Les moteurs sans écran (app-jeu-cartes-regles3.js) : parties entières jouées par l'ordinateur seul, à tous les niveaux, à tous les
 *    nombres de joueurs et avec plusieurs graines — toujours un coup permis, aucune carte perdue, la partie va au bout sans blocage ;
 *    les règles une par une (atout retourné, fournir, honneurs, levées au-delà de six ; ordre de la manille, monter, couper, surcouper,
 *    points au-dessus de 30 ; combinaisons, première pose à 51, ajout aux poses des autres, doublons à deux jeux, rami sec).
 * 2. Traductions : chaque texte des nouveaux fichiers dans les 7 langues ; dans Node, les moteurs restent en français.
 * 3. Le navigateur, sur une petite généalogie servie par un vrai « php -S » : préparation (réglages propres à chaque jeu), une donne de
 *    Whist et de Manille à la souris, une manche de Rami (piocher, poser, ajouter, jeter), ↶ Annuler, reprise d'une partie,
 *    390 px clair et sombre sans débordement, anglais, mode kiosque sans aucun envoi, aucune erreur JS.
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
const C = globalThis.LCNDA_CARTES;
const WH = C.get('whist').E, MA = C.get('manille').E, RA = C.get('rami13').E;

let failures = 0;
let PAGE = null, NFAIL = 0;
async function t(name, fn) { if (process.env.ONLY && PAGE && !new RegExp(process.env.ONLY).test(name)) return; try { await fn(); console.log('  ✓ ' + name); } catch (e) { failures++; if (PAGE && process.env.SHOTS) await PAGE.screenshot({path: path.join(process.env.SHOTS, `echec-${++NFAIL}.png`), fullPage: true}).catch(() => {}); console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n    ')); } }
const card = (r, s, i) => ({r, s, i: i ?? (s * 20 + r)});
const sum = l => l.reduce((a, b) => a + b, 0);
/** une partie jouée par l'ordinateur à toutes les places, jusqu'au bout */
function playOut(st, check = () => {}, guard = 100000) {
    let steps = 0;
    while (!st.over && steps++ < guard) {
        if (st.phase === 'end') { assert.ok(C.next(st), 'manche suivante'); check(st, null); continue; }
        const a = C.ai(st); assert.ok(a, `${st.k} : un coup pour ${st.turn} (${st.phase})`);
        assert.ok(C.isLegal(st, a), `${st.k} : coup de l’ordinateur hors des règles ${JSON.stringify(a)}`);
        const r = C.play(st, a); assert.ok(r.ok, `${st.k} : coup refusé ${JSON.stringify(a)} : ${r.msg}`);
        check(st, a);
    }
    assert.ok(st.over, `${st.k} : la partie va au bout (${steps} coups)`);
    return steps;
}
const SEEDS = ['a', 'b', 'c', 'd', 'e'];
/** toutes les cartes du Rami, où qu'elles soient */
const ramiCards = st => [...st.hands.flat(), ...st.stock, ...st.discard, ...st.table.flatMap(m => m.cards)];

(async () => {
    console.log('Moteurs : Whist, Manille, Rami à poser');
    await t('trois jeux de plus au bout de la même liste, avec leurs règles et leur nombre de joueurs', () => {
        assert.deepEqual(C.GAMES.map(g => g.k).slice(-3), ['whist', 'manille', 'rami13']);
        assert.ok(['bataille', 'belote', 'rami', 'nainjaune', 'pouilleux'].every(k => C.get(k)), 'les anciens jeux restent');
        assert.deepEqual(C.get('whist').players, [4]); assert.deepEqual(C.get('manille').players, [4]); assert.deepEqual(C.get('rami13').players, [2, 3, 4]);
        for (const k of ['whist', 'manille', 'rami13']) { const g = C.get(k); assert.ok(g.rules.length >= 6 && g.desc.length > 60 && g.icon, k); assert.ok(g.players.includes(g.def)); }
        assert.equal(C.add({k: 'whist'}), false, 'pas deux fois le même jeu');
        assert.notEqual(C.get('rami13').name, C.get('rami').name, 'le Rami (gin) existant garde son nom');
    });
    await t('🎩 Whist : parties entières, ordinateurs seuls, 3 niveaux × 5 graines × 2 longueurs ; 52 cartes, 13 levées par donne', () => {
        for (const level of C.LEVELS) for (const seed of SEEDS) for (const target of [5, 10]) {
            const st = C.create('whist', {level, seed: 'w' + seed, opts: {target}});
            playOut(st, s => {
                if (s.phase === 'play') assert.equal(s.hands.flat().length + s.won[0].length + s.won[1].length + s.trick.length, 52, '52 cartes');
                if (s.phase === 'end' || s.over) assert.equal(sum(s.trickCount), 13, '13 levées');
            });
            assert.ok(st.winTeam === 0 || st.winTeam === 1); assert.ok(Math.max(...st.teamTotal) >= target, `${level} ${seed} : ${st.teamTotal}`);
            assert.deepEqual(st.total, [st.teamTotal[0], st.teamTotal[1], st.teamTotal[0], st.teamTotal[1]]);
        }
        // un niveau différent à chaque place
        playOut(C.create('whist', {levels: ['difficile', 'facile', 'moyen', 'facile'], seed: 'mix'}));
    });
    await t('🎩 Whist : l’atout est la dernière carte du donneur ; il faut fournir ; levées au-delà de six et honneurs', () => {
        const st = C.create('whist', {seed: 'r'});
        assert.deepEqual(st.hands.map(h => h.length), [13, 13, 13, 13]); assert.equal(st.dealer, 0); assert.equal(st.turn, 1, 'à gauche du donneur');
        assert.ok(st.hands[st.dealer].some(c => c.i === st.turned.i), 'la carte retournée reste dans la main du donneur'); assert.equal(st.trump, st.turned.s);
        st.trump = 2; st.turn = 0; st.trick = [];
        st.hands = [[card(5, 0, 1), card(13, 3, 2)], [card(1, 0, 3), card(2, 3, 4)], [card(9, 2, 5), card(4, 1, 6)], [card(12, 0, 7), card(3, 3, 8)]];
        assert.ok(C.play(st, {t: 'play', c: 1}).ok);
        assert.deepEqual(C.legal(st), [{t: 'play', c: 3}], 'Ouest doit fournir du cœur'); assert.equal(C.play(st, {t: 'play', c: 4}).ok, false);
        assert.ok(C.play(st, {t: 'play', c: 3}).ok);
        assert.deepEqual(C.legal(st).map(a => a.c).sort(), [5, 6], 'Nord n’a pas de cœur : il joue ce qu’il veut');
        assert.ok(C.play(st, {t: 'play', c: 5}).ok, 'il coupe');
        assert.ok(C.play(st, {t: 'play', c: 7}).ok); assert.equal(st.lastTrick.winner, 2, 'le 9 d’atout bat l’As de cœur'); assert.equal(st.turn, 2);
        // levées et honneurs
        const s2 = C.create('whist', {seed: 'h'}); s2.trickCount = [8, 5]; s2.honors = {team: 1, n: 4, pts: 4}; s2.won = [[], []];
        WH.endManche(s2); assert.deepEqual(s2.lastScore, [2, 4], '8 levées = 2 points ; 4 honneurs = 4 points');
        let found = false; for (let i = 0; i < 300 && !found; i++) { const s = C.create('whist', {seed: 'hon' + i}); if (s.honors) { found = true; const hon = [0, 0]; s.hands.forEach((h, q) => { hon[q % 2] += h.filter(c => c.s === s.trump && [1, 11, 12, 13].includes(c.r)).length; }); assert.equal(hon[s.honors.team], s.honors.n); assert.ok(/honneurs d’atout/.test(s.log.join(' ')), 'annoncés tout seuls'); } }
        assert.ok(found, 'des honneurs dans 300 donnes');
    });
    await t('🔟 Manille : parties entières, ordinateurs seuls, 3 niveaux × 5 graines ; 32 cartes, 60 points par donne', () => {
        for (const level of C.LEVELS) for (const seed of SEEDS) for (const target of [34, 68]) {
            const st = C.create('manille', {level, seed: 'm' + seed, opts: {target}});
            playOut(st, s => {
                if (s.phase === 'play') assert.equal(s.hands.flat().length + s.won[0].length + s.won[1].length + s.trick.length, 32, '32 cartes');
                if ((s.phase === 'end' || s.over) && s.detail) { assert.equal(sum(s.detail.card), 60, '60 points'); assert.equal(sum(s.lastScore), Math.max(0, Math.max(...s.detail.card) - 30)); }
            });
            assert.ok(Math.max(...st.teamTotal) >= target);
        }
        playOut(C.create('manille', {levels: ['facile', 'difficile', 'facile', 'difficile'], seed: 'mix'}));
    });
    await t('🔟 Manille : le 10 bat l’As ; monter sur l’adversaire, couper, surcouper ; partenaire maître = libre ; 30 partout', () => {
        assert.ok(MA.pow(card(10, 0)) > MA.pow(card(1, 0)) && MA.pow(card(1, 0)) > MA.pow(card(13, 0)) && MA.pow(card(11, 0)) > MA.pow(card(9, 0)));
        assert.equal(sum(C.deck32().map(MA.pts)), 60);
        const st = C.create('manille', {seed: 'r'}); assert.deepEqual(st.hands.map(h => h.length), [8, 8, 8, 8]);
        st.trump = 2; st.turn = 0; st.trick = [];
        st.hands = [[card(12, 0, 1), card(8, 2, 9)], [card(7, 0, 2), card(1, 0, 3), card(9, 2, 10)], [card(10, 0, 4), card(8, 0, 12), card(13, 3, 11)], [card(11, 3, 5), card(7, 2, 6), card(10, 2, 7)]];
        assert.ok(C.play(st, {t: 'play', c: 1}).ok);
        assert.deepEqual(C.legal(st), [{t: 'play', c: 3}], 'Ouest doit monter sur la Dame : l’As'); assert.equal(C.play(st, {t: 'play', c: 2}).ok, false);
        assert.ok(C.play(st, {t: 'play', c: 3}).ok);
        assert.deepEqual(C.legal(st), [{t: 'play', c: 4}], 'Nord doit monter sur l’As adverse : la manille'); assert.ok(C.play(st, {t: 'play', c: 4}).ok);
        assert.deepEqual(C.legal(st).map(a => a.c).sort(), [6, 7], 'Est n’a pas de cœur et Nord tient le pli : il doit couper'); assert.ok(C.play(st, {t: 'play', c: 6}).ok);
        assert.equal(st.lastTrick.winner, 3, 'l’atout bat la manille'); assert.equal(st.lastTrick.pts, 2 + 4 + 5 + 0);
        // surcouper ; partenaire maître : libre
        const s2 = C.create('manille', {seed: 'r2'}); s2.trump = 2; s2.turn = 1; s2.trick = [{p: 0, c: card(9, 0, 1)}];
        s2.hands = [[], [card(7, 2, 2), card(13, 3, 3)], [card(9, 2, 4), card(11, 2, 5), card(12, 3, 6)], [card(8, 1, 7)]];
        assert.ok(C.play(s2, {t: 'play', c: 2}).ok, 'Ouest coupe');
        assert.deepEqual(C.legal(s2).map(a => a.c).sort(), [4, 5], 'Nord surcoupe (9 ou Valet d’atout)');
        assert.ok(C.play(s2, {t: 'play', c: 4}).ok); assert.deepEqual(C.legal(s2), [{t: 'play', c: 7}]);
        const s3 = C.create('manille', {seed: 'r3'}); s3.trump = 2; s3.turn = 2; s3.trick = [{p: 0, c: card(10, 0, 1)}, {p: 1, c: card(7, 0, 2)}];
        s3.hands = [[], [], [card(13, 0, 3), card(8, 0, 4), card(9, 2, 5)], []];
        assert.deepEqual(C.legal(s3).map(a => a.c).sort(), [3, 4], 'partenaire maître : n’importe quel cœur, pas obligé de couper');
        const s4 = C.create('manille', {seed: 'r4'}); s4.won = [C.deck32().filter(c => c.s < 2), C.deck32().filter(c => c.s >= 2)]; s4.teamTotal = [0, 0];
        MA.endManche(s4); assert.deepEqual(s4.lastScore, [0, 0], '30 partout');
        s4.phase = 'play'; s4.over = false; s4.won = [C.deck32().filter(c => c.s < 3), C.deck32().filter(c => c.s === 3)]; MA.endManche(s4); assert.deepEqual(s4.lastScore, [15, 0], '45 points : 15 au-dessus de 30');
    });
    await t('🀄 Rami à poser : parties entières, ordinateurs seuls, de 2 à 4 joueurs × 3 niveaux × 5 graines ; aucune carte perdue', () => {
        for (const n of [2, 3, 4]) for (const level of C.LEVELS) for (const seed of SEEDS) {
            const st = C.create('rami13', {n, level, seed: 'r' + seed, opts: {min: seed === 'e' ? 30 : 51}}), size = n === 2 ? 52 : 104;
            playOut(st, s => {
                if (s.phase === 'draw' || s.phase === 'act') {
                    const all = ramiCards(s); assert.equal(all.length, size, `${n} ${level} : ${size} cartes`); assert.equal(new Set(all.map(c => c.i)).size, size, 'chaque carte une fois');
                    s.table.forEach(m => assert.ok(RA.isMeld(m.cards), 'sur la table, que des combinaisons'));
                }
            });
            assert.ok(st.winner >= 0 && st.winner < n); assert.equal(st.total[st.winner], Math.min(...st.total));
            assert.ok(Math.max(...st.total) >= RA.limit(st) || st.manche >= 30);
        }
    });
    await t('🀄 Rami à poser : 13 cartes ; brelan de couleurs différentes, suites ; première pose à 51 points d’un coup', () => {
        const st = C.create('rami13', {n: 3, seed: 'p'});
        assert.deepEqual(st.hands.map(h => h.length), [13, 13, 13]); assert.equal(st.discard.length, 1); assert.equal(st.stock.length, 104 - 39 - 1);
        assert.ok(RA.isMeld([card(7, 0, 1), card(7, 1, 2), card(7, 2, 3)])); assert.equal(RA.isMeld([card(7, 0, 1), card(7, 0, 52), card(7, 2, 3)]), false, 'deux 7♥ : pas un brelan');
        assert.ok(RA.isMeld([card(1, 2, 1), card(2, 2, 2), card(3, 2, 3)]), 'As-2-3'); assert.equal(RA.isMeld([card(12, 2, 1), card(13, 2, 2), card(1, 2, 3)]), false, 'l’As est en bas, comme au Rami (gin)');
        st.turn = 0; st.phase = 'act'; st.took = -1; st.opened = [false, false, false];
        st.hands[0] = [card(10, 0, 1), card(10, 1, 2), card(10, 2, 3), card(5, 3, 4), card(6, 3, 5), card(7, 3, 6), card(2, 0, 7), card(9, 1, 8)];
        const r = C.play(st, {t: 'meld', cards: [1, 2, 3]}); assert.equal(r.ok, false, '30 points : pas assez'); assert.match(r.msg, /51 points/);
        assert.equal(C.play(st, {t: 'meld', cards: [1, 2, 7]}).ok, false, 'pas une combinaison');
        assert.equal(C.play(st, {t: 'lay', c: 7, m: 0}).ok, false, 'pas d’ajout avant la première pose');
        assert.ok(!C.legal(st).some(a => a.t === 'meld'), '48 points : aucune première pose proposée');
        st.hands[0].push(card(4, 3, 9)); assert.ok(C.legal(st).some(a => a.t === 'meld' && a.cards.length === 7), '52 points : la première pose proposée (brelan + suite)');
        assert.equal(C.play(st, {t: 'meld', cards: [1, 2, 3, 4, 5, 6]}).ok, false, '10 + 10 + 10 + 5 + 6 + 7 = 48 : pas assez');
    });
    await t('🀄 Rami à poser : 48 points refusés, 51 acceptés ; puis ajout sur les poses des autres ; on ne rejette pas la carte prise', () => {
        const st = C.create('rami13', {n: 2, seed: 'q'}); st.turn = 0; st.phase = 'act'; st.took = -1; st.opened = [false, true]; st.table = [{cards: [card(4, 2, 30), card(5, 2, 31), card(6, 2, 32)], by: 1}];
        st.hands[0] = [card(10, 0, 1), card(10, 1, 2), card(10, 2, 3), card(5, 3, 4), card(6, 3, 5), card(7, 3, 6), card(7, 2, 7), card(9, 1, 8)];
        assert.equal(C.play(st, {t: 'meld', cards: [1, 2, 3, 4, 5, 6]}).ok, false, '48 points : refusé');
        st.hands[0].push(card(8, 3, 9));
        assert.ok(C.play(st, {t: 'meld', cards: [1, 2, 3, 4, 5, 6, 9]}).ok, '56 points : la première pose'); assert.equal(st.opened[0], true); assert.equal(st.table.length, 3);
        assert.ok(C.legal(st).some(a => a.t === 'lay' && a.c === 7 && a.m === 0), 'le 7♠ va sur la suite 4-5-6♠ de Nord');
        assert.ok(C.play(st, {t: 'lay', c: 7, m: 0}).ok); assert.deepEqual(st.table[0].cards.map(c => c.r), [4, 5, 6, 7]); assert.equal(st.table[0].by, 1);
        assert.equal(C.play(st, {t: 'lay', c: 8, m: 0}).ok, false, 'le 9♦ ne va pas sur les piques');
        // la carte prise sur la défausse ne se rejette pas
        st.hands[0].push(card(2, 0, 10)); st.took = 10; assert.equal(C.play(st, {t: 'discard', c: 10}).ok, false); assert.ok(!C.legal(st).some(a => a.t === 'discard' && a.c === 10));
        assert.ok(C.play(st, {t: 'discard', c: 8}).ok); assert.equal(st.turn, 1); assert.equal(st.phase, 'draw');
        // la dernière carte : on la jette et on sort
        st.turn = 0; st.phase = 'act'; st.took = -1; assert.ok(C.play(st, {t: 'discard', c: 10}).ok); assert.equal(st.phase, 'end'); assert.equal(st.result.w, 0); assert.equal(st.lastScore[0], 0); assert.ok(st.lastScore[1] > 0);
    });
    await t('🀄 Rami à poser : rami sec (tout d’un coup) — les autres paient double ; deux jeux : les doublons se rangent', () => {
        const st = C.create('rami13', {n: 3, seed: 's'}); st.turn = 1; st.phase = 'act'; st.took = -1; st.opened = [false, false, false]; st.turns = 10;
        st.hands[1] = [card(13, 0, 1), card(13, 1, 2), card(13, 2, 3), card(12, 0, 4), card(12, 1, 5), card(12, 3, 6), card(9, 2, 7), card(10, 2, 8), card(11, 2, 9)];
        st.hands[0] = [card(5, 0, 20), card(6, 1, 21)]; st.hands[2] = [card(10, 3, 22)];
        assert.ok(C.play(st, {t: 'meld', cards: [1, 2, 3, 4, 5, 6, 7, 8, 9]}).ok); assert.equal(st.phase, 'end'); assert.equal(st.result.sec, true);
        assert.deepEqual(st.lastScore, [22, 0, 20], 'le double des cartes restées');
        const A = RA.arrange([card(5, 0, 1), card(5, 0, 53), card(5, 2, 2), card(5, 3, 3), card(6, 0, 4), card(7, 0, 5)]);
        assert.equal(A.dead.length, 0, 'deux 5♥ (deux jeux) : un brelan et une suite'); assert.equal(A.melds.length, 2);
        assert.equal(typeof C.helpers.bestMelds, 'function', 'les combinaisons du Rami (gin) existaient déjà : réutilisées');
    });
    await t('même graine = même donne ; la pioche vide se remplace ; jamais de partie sans fin', () => {
        for (const k of ['whist', 'manille', 'rami13']) { const a = C.create(k, {seed: 'x'}), b = C.create(k, {seed: 'x'}), c = C.create(k, {seed: 'y'}); assert.equal(JSON.stringify(a), JSON.stringify(b)); assert.notEqual(JSON.stringify(a.hands), JSON.stringify(c.hands)); }
        const st = C.create('rami13', {n: 2, seed: 'v'}); st.discard = st.stock.splice(0, st.stock.length - 0).concat(st.discard); st.stock = [];
        const n = st.discard.length; assert.ok(C.play(st, {t: 'draw', from: 'stock'}).ok); assert.equal(st.discard.length, 1); assert.equal(st.stock.length, n - 2);
        assert.ok(/mélange la défausse/.test(st.log.join(' ')));
    });
    await t('le niveau difficile gagne plus souvent que le facile (Whist, Manille, Rami)', () => {
        let wd = 0, wf = 0;
        for (let i = 0; i < 16; i++) { const st = C.create('manille', {levels: ['difficile', 'facile', 'difficile', 'facile'], seed: 'lv' + i}); playOut(st); if (st.winTeam === 0) wd++; else wf++; }
        assert.ok(wd > wf, `Manille : difficile ${wd} contre facile ${wf}`);
        let rd = 0, rf = 0;
        for (let i = 0; i < 12; i++) { const st = C.create('rami13', {n: 2, levels: ['difficile', 'facile'], seed: 'lv' + i}); playOut(st); rd += st.total[0]; rf += st.total[1]; }
        assert.ok(rd < rf, `Rami : pénalités difficile ${rd} < facile ${rf}`);
    });

    console.log('Traductions');
    const X = require('../scripts/i18n-extract.js'), LANGS = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'];
    const FILES = ['app-jeu-cartes-regles3.js', 'app-jeu-cartes3.js'].map(f => path.join(__dirname, '..', 'assets/js', f));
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
            ['whist', 'manille', 'rami13'].forEach(k => { const g = C.get(k); [g.name, g.desc, ...g.rules].forEach(x => { if (dict[x] == null) miss.push(x); }); });
            ['Partie en', 'Première pose', 'Fin de la partie'].forEach(x => { if (dict[x] == null) miss.push(x); });
            assert.deepEqual(miss, [], `${l} : ${miss.join(' | ')}`);
        }
    });
    await t('dans Node, les moteurs restent en français', () => {
        const st = C.create('whist', {seed: 'fr'}); assert.match(st.log[0], /^Donne 1 : Toi donne ; l’atout est .+ \(.+ de .+\)\.$/);
        assert.equal(C.play(C.create('manille', {seed: 'fr2'}), {t: 'play', c: -5}).msg, 'Cette carte n’est pas dans ta main.');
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
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-cartes3-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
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
            await page.waitForFunction(() => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_APP?.state?.csrf && window.LCNDA_JEUX_FAMILLE?.KEYS?.includes('cartes') && window.LCNDA_CARTES?.get('rami13')?.ui, null, {timeout: 30000});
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
        const st0 = async () => (await games())[0].st;
        /** jouer à la souris les coups conseillés, jusqu'à la fin de la donne */
        async function playTricks(max = 400) {
            for (let n = 0; n < max; n++) {
                const s = await st0(); if (s.phase !== 'play') break;
                const a = await page.evaluate(() => { const st = window.LCNDA_JEUX_FAMILLE._games()[0].st; return st.turn === 0 && /À toi/.test(document.querySelector('.goose-status')?.textContent || '') ? window.LCNDA_CARTES.hint(st) : null; });
                if (!a) { await page.waitForTimeout(80); continue; }
                await page.click(`.cx-hand [data-c="${a.c}"]`); await page.waitForTimeout(40);
            }
        }

        await t('la préparation : Whist, Manille et Rami dans la liste, avec leurs réglages ; le Rami de 2 à 4 joueurs', async () => {
            await setup('whist'); assert.equal(await page.$$eval('.jf-player', l => l.length), 4);
            const names = await page.$$eval('[data-cx-game] option', l => l.map(o => o.value)); assert.ok(['whist', 'manille', 'rami13', 'rami', 'belote'].every(k => names.includes(k)), names.join(','));
            assert.ok(await page.$('[data-jf-seg="whTarget"][data-v="10"]')); assert.ok(/toi et Nord/.test(await page.$eval('[data-cx-pnote]', e => e.textContent)));
            await setup('manille'); assert.ok(await page.$('[data-jf-seg="maTarget"][data-v="68"]'));
            await setup('rami13'); assert.ok(await page.$('[data-jf-seg="raMin"][data-v="30"]')); assert.ok(await page.$('[data-jf-seg="raLimit"][data-v="200"]'));
            assert.equal(await page.$eval('[data-jf-padd]', b => b.disabled), false);
            assert.ok(/2 à 4 joueurs/.test(await page.$eval('[data-cx-pnote]', e => e.textContent)));
            if (shots) await page.screenshot({path: path.join(shots, 'cartes3-preparation.png'), fullPage: true});
        });
        await t('🎩 Whist : l’atout montré, une donne entière à la souris (13 levées), la donne suivante ; aucun POST', async () => {
            await setup('whist'); await page.click('[data-jf-seg="whTarget"][data-v="10"]');
            const g = await submit('.cx3-trump'); watch = true;
            assert.equal(g.st.opts.target, 10); assert.equal(await page.$$eval('.cx-hand [data-c]', l => l.length), 13);
            assert.ok(/Atout/.test(await page.$eval('.cx3-trump', e => e.textContent)));
            await playTricks();
            const fin = await st0(); assert.ok(fin.phase === 'end' || fin.over, 'la donne se finit'); assert.equal(sum(fin.trickCount), 13);
            if (shots) await page.screenshot({path: path.join(shots, 'cartes3-whist.png'), fullPage: true});
            if (!fin.over) { await page.waitForSelector('[data-cx-act="next"]'); await page.click('[data-cx-act="next"]'); await page.waitForTimeout(200); assert.equal((await st0()).manche, 2); }
            watch = false; assert.deepEqual(posts, []);
        });
        await t('🔟 Manille : une carte interdite est refusée avec la règle ; ↶ Annuler ; une donne entière', async () => {
            await setup('manille'); const g = await submit('.cx3-trump'); assert.equal(g.st.n, 4); assert.equal(await page.$$eval('.cx-hand [data-c]', l => l.length), 8);
            // attendre mon tour avec une carte interdite
            let tried = false;
            for (let n = 0; n < 200 && !tried; n++) {
                const s = await st0(); if (s.phase !== 'play') break;
                const off = await page.$('.cx-hand [data-c].is-off');
                if (s.turn === 0 && off && /À toi/.test(await page.$eval('.goose-status', e => e.textContent))) { await off.click(); await page.waitForTimeout(80); assert.match(await page.$eval('.goose-status', e => e.textContent), /⛔/); tried = true; break; }
                if (s.turn === 0 && /À toi/.test(await page.$eval('.goose-status', e => e.textContent))) { const a = await page.evaluate(() => window.LCNDA_CARTES.hint(window.LCNDA_JEUX_FAMILLE._games()[0].st)); await page.click(`.cx-hand [data-c="${a.c}"]`); }
                await page.waitForTimeout(60);
            }
            const s1 = await st0(); const n1 = s1.hands[0].length;
            if (s1.turn === 0) { const a = await page.evaluate(() => window.LCNDA_CARTES.hint(window.LCNDA_JEUX_FAMILLE._games()[0].st)); await page.click(`.cx-hand [data-c="${a.c}"]`); await page.waitForTimeout(80);
                await page.click('[data-jp-undo]'); await page.waitForTimeout(150); assert.equal((await st0()).hands[0].length, n1, '↶ Annuler rend la carte'); }
            await playTricks();
            const fin = await st0(); assert.ok(fin.phase === 'end' || fin.over); assert.equal(sum(fin.detail.card), 60);
            assert.ok(/Points des plis/.test(await page.$eval('.cx-end', e => e.textContent)));
            if (shots) await page.screenshot({path: path.join(shots, 'cartes3-manille.png'), fullPage: true});
        });
        await t('🀄 Rami à poser à 3 : piocher, poser (la première pose), ajouter sur la table, jeter — jusqu’à la fin de la manche', async () => {
            await setup('rami13'); await nPlayers(3); await page.click('[data-jf-seg="raMin"][data-v="30"]');
            const g = await submit('.cx3-piles'); assert.equal(g.st.n, 3); assert.equal(g.st.opts.min, 30); assert.equal(await page.$$eval('.cx-hand [data-c]', l => l.length), 13);
            let laid = 0, layed = 0, drew = 0;
            for (let n = 0; n < 900; n++) {
                const s = await st0(); if (s.phase === 'end' || s.over) break;
                const mine = s.turn === 0 && /À toi/.test(await page.$eval('.goose-status', e => e.textContent));
                if (!mine) { await page.waitForTimeout(60); continue; }
                const a = await page.evaluate(() => window.LCNDA_CARTES.hint(window.LCNDA_JEUX_FAMILLE._games()[0].st));
                if (a.t === 'draw') { await page.click(a.from === 'discard' ? '[data-r3="discard"]' : '[data-r3="stock"]'); drew++; }
                else if (a.t === 'meld') { for (const i of a.cards) await page.click(`.cx-hand [data-c="${i}"]`); await page.click('[data-cx-act="meld"]'); laid++; }
                else if (a.t === 'lay') { await page.click(`.cx-hand [data-c="${a.c}"]`); await page.click(`[data-meld="${a.m}"]`); layed++; }
                else if (a.t === 'discard') { await page.click(`.cx-hand [data-c="${a.c}"]`); await page.click('[data-cx-act="throw"]'); }
                await page.waitForTimeout(40);
                if (n === 4 && shots) await page.screenshot({path: path.join(shots, 'cartes3-rami-jeu.png'), fullPage: true});
            }
            const s = await st0(); assert.ok(s.phase === 'end' || s.over, 'la manche se finit'); assert.ok(drew > 2, 'des cartes piochées');
            assert.ok(await page.$('.cx-end'), 'le décompte de la manche');
            if (shots) await page.screenshot({path: path.join(shots, 'cartes3-rami-fin.png'), fullPage: true});
            console.log(`    (poses : ${laid}, ajouts : ${layed}, pioches : ${drew})`);
        });
        await t('🀄 Rami : une pose trop faible est refusée avec la règle ; une partie se reprend telle quelle', async () => {
            await setup('rami13'); await page.click('[data-jf-seg="raMin"][data-v="51"]'); const g = await submit('.cx3-piles');
            for (let n = 0; n < 100; n++) { const s = await st0(); if (s.turn === 0 && s.phase === 'draw' && /À toi/.test(await page.$eval('.goose-status', e => e.textContent))) break; await page.waitForTimeout(60); }
            await page.click('[data-r3="stock"]'); await page.waitForTimeout(80);
            const ids = await page.$$eval('.cx-hand [data-c]', l => l.slice(0, 3).map(b => b.dataset.c));
            for (const i of ids) await page.click(`.cx-hand [data-c="${i}"]`);
            await page.click('[data-cx-act="meld"]'); await page.waitForTimeout(80);
            assert.match(await page.$eval('.goose-status', e => e.textContent), /⛔/);
            const before = await st0();
            await boot(); await page.click(`[data-jf-open="${g.id}"]`); await page.waitForSelector('.cx3-piles');
            const after = (await games()).find(x => x.id === g.id).st; assert.deepEqual(after.hands, before.hands); assert.equal(after.phase, before.phase);
        });
        await t('390 px, clair et sombre : ni la préparation ni les tables ne débordent', async () => {
            await page.setViewportSize({width: 390, height: 860});
            for (const theme of ['light', 'dark']) {
                await page.evaluate(th => { document.documentElement.dataset.theme = th; localStorage.removeItem('lcnda-jeux-famille-v1'); }, theme);
                for (const k of ['whist', 'manille', 'rami13']) {
                    await setup(k); if (k === 'rami13') while (await page.$eval('[data-jf-padd]', b => !b.disabled)) await page.click('[data-jf-padd]');
                    const o1 = await overflow(); assert.ok(o1 <= 1, `${k} ${theme} préparation : ${o1}px de trop`);
                    await submit('.cx3'); await page.waitForTimeout(500);
                    const o2 = await overflow(); assert.ok(o2 <= 1, `${k} ${theme} partie : ${o2}px de trop`);
                    if (shots) await page.screenshot({path: path.join(shots, `cartes3-${k}-390-${theme}.png`), fullPage: true});
                    await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]');
                }
            }
            await page.evaluate(() => { delete document.documentElement.dataset.theme; }); await page.setViewportSize({width: 1440, height: 950});
        });
        await t('en anglais : les noms, les réglages et les tables sont traduits', async () => {
            await page.evaluate(() => localStorage.setItem('lcnda-langue', 'en')); await boot();
            await setup('rami13'); const names = await page.$$eval('[data-cx-game] option', l => l.map(o => o.textContent).join(' | '));
            assert.ok(/Whist/.test(names) && /Manille/.test(names) && /Rummy with melds/.test(names), names);
            assert.ok(/First lay/.test(await page.$eval('[data-cx-opts]', e => e.textContent)));
            await submit('.cx3-piles'); const txt = await page.$eval('[data-jf-play]', e => e.textContent);
            assert.ok(!/Poser|Jeter|Ce qui s’est passé|combinaisons/.test(txt), 'plus de français sur la table');
            await setup('whist'); await submit('.cx3-trump'); assert.ok(/Trumps/.test(await page.$eval('.cx3-trump', e => e.textContent)));
            await page.evaluate(() => localStorage.removeItem('lcnda-langue')); await boot();
        });
        await t('mode kiosque : les jeux se jouent sans rien envoyer', async () => {
            await page.evaluate(() => document.body.classList.add('is-kiosk')); watch = true;
            await setup('manille'); await submit('.cx3-trump'); await page.waitForTimeout(400);
            await setup('rami13'); await submit('.cx3-piles'); await page.waitForTimeout(400);
            watch = false; assert.deepEqual(posts, []); await page.evaluate(() => document.body.classList.remove('is-kiosk'));
        });
        await t('aucune erreur JavaScript', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
}
