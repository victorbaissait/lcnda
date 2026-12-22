'use strict';
/**
 * Test du 📦 Pousse-cartons des archives, partie 2 « Salles spéciales ».
 *     node tests/test-jeux-cartons2.js          (NO_BROWSER=1 : sans la partie navigateur)
 * 1. Chaque mécanisme par de petits cas, positifs et négatifs : 🕳️ trappe, 🧴 parquet ciré, ➡️ sens unique, 🏷️ cartons cotés,
 *    🗄️ grand carton, 🪨 carton lourd, 🛒 chariot, 🔑 clé et porte, ⚖️ dalle à bascule, 🛗 monte-charge, 🔦 salle sans lumière,
 *    ⏱️ poussées comptées, 👥 deux archivistes ; le résolveur (le moins de poussées, impossible détecté, cases mortes).
 * 2. Tous les niveaux (app-jeu-cartons2-niveaux.js, faits par tools/cartons2-gen/) : 23 chapitres (1 à 22 : 300 chacun ;
 *    23 « Extrême » : SIZE23, autant que le générateur en a trouvé de plus durs que tout le chapitre 21), 13 × 12 au plus, la solution gardée gagne quand on la rejoue avec move, dans la limite de poussées et de tirages ;
 *    pas de doublon (rotations et miroirs compris, partie 1 comprise) ; la difficulté monte dans chaque chapitre ; grands mélanges :
 *    3 mécanismes ou plus par niveau, qui servent tous, chaque chapitre les couvre tous, 21 < 22 < 23, et 23 au-dessus de tout ;
 *    💡 répond depuis le départ, en route et hors du chemin, vite.
 * 3. Continuité : les 1 820 niveaux déjà publiés gardent identifiant, contenu, records « p2:<id> » et numéro (560 à 2379, comparés à
 *    tools/cartons2-gen/base1820.json) ; les nouveaux (300 par chapitre) prennent 2380 et plus.
 * 4. L'écran (app-jeu-cartons2.js) sans navigateur : pages de 20, touches, règles, dessin, brouillard ; chargement à la demande.
 * 5. Le navigateur (php -S + Playwright) : niveaux chargés une fois au passage en partie 2, une salle jouée au clavier, record,
 *    croix de flèches, pages et ✓, partie 1 ↔ 2, reprise après rechargement, 390 px clair et sombre, aucune erreur.
 */
const assert = require('node:assert/strict');
const path = require('node:path');
const crypto = require('node:crypto');
const C = require('../assets/js/app-jeu-cartons2-moteur.js');
require('../assets/js/app-jeu-cartons2-niveaux.js');
const D = require('../assets/js/app-jeu-defis-moteur.js');
require('../assets/js/app-jeu-defis-niveaux.js');

let failures = 0;
const ok = msg => console.log('  ✓ ' + msg);
async function t(name, fn) { try { await fn(); ok(name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n    ')); } }
const P = (t, o, x = {}) => C.parse({id: 'test', t, o, ...x});
const at = (s, r, c) => r * s.w + c;
const boxAt = (s, r, c) => s.boxes.some(v => (v >> 3) === at(s, r, c));
const play = (s, steps) => [...steps].map(a => C.move(s, a));

(async () => {
    console.log('📦 Partie 2 · les mécanismes');
    await t('🕳️ trappe : un carton poussé dedans la bouche (elle devient du sol) ; l’archiviste n’entre pas dans une trappe ouverte ; le lourd n’y va pas', () => {
        let s = P('#######|#  O .#|#######', '|#@$');
        const r = C.move(s, 'r'); assert.ok(r.moved && r.pushed); assert.equal(r.ch.box.fell, at(s, 1, 3)); assert.equal(s.boxes.length, 0);
        assert.equal(C.holeOpen(s, at(s, 1, 3)), false, 'la trappe est bouchée');
        assert.ok(C.move(s, 'r').moved, 'on marche sur la trappe bouchée');
        s = P('#####|#  O#|#####', '|#@'); assert.ok(C.move(s, 'r').moved); assert.equal(C.move(s, 'r').moved, false, 'trappe ouverte : refusé');
        s = P('#######|#  O  #|#######', '|#@H'); assert.equal(C.move(s, 'r').moved, false, 'le lourd ne tombe pas');
        s = P('########|#   O .#|########', '|#@[]'); assert.equal(C.move(s, 'r').moved, false, 'le grand carton ne tombe pas');
    });
    await t('🧴 parquet ciré : le carton glisse jusqu’à la première case non cirée, ou s’arrête contre un obstacle ; l’archiviste ne glisse pas', () => {
        let s = P('########|#  ~~ .#|########', '|#@$');
        const r = C.move(s, 'r'); assert.equal(r.ch.box.to, at(s, 1, 5)); assert.equal(r.ch.box.slid, 3); assert.equal(s.pushes, 1);
        play(s, 'rr'); assert.ok(C.move(s, 'r').won, 'une poussée de plus : gagné');
        s = P('#######|#  ~~~#|#######', '|#@$'); C.move(s, 'r'); assert.ok(boxAt(s, 1, 5), 'arrêté par le mur, sur le ciré');
        s = P('########|#  ~~~ #|########', '|#@$  $'); C.move(s, 'r'); assert.ok(boxAt(s, 1, 4), 'arrêté par l’autre carton');
        s = P('#######|# ~~  #|#######', '|#@'); C.move(s, 'r'); assert.equal(s.ps[0], at(s, 1, 2), 'l’archiviste ne glisse pas');
        s = P('#######|# ~~O #|#######', '|#@$'); const r2 = C.move(s, 'r'); assert.equal(r2.ch.box.fell, at(s, 1, 4), 'une trappe sur le chemin avale le carton');
    });
    await t('➡️ sens unique : on entre et on sort dans le sens de la flèche (archiviste et carton) ; à contresens ou de côté : refusé', () => {
        let s = P('#######|#  > .#|#######', '|#@$');
        assert.ok(C.move(s, 'r').moved); assert.ok(C.move(s, 'r').moved); assert.ok(C.move(s, 'r').won);
        s = P('#######|#  < .#|#######', '|#@$'); assert.equal(C.move(s, 'r').moved, false, 'carton à contresens');
        s = P('#######|#  >  #|#######', '|#   @'); assert.equal(C.move(s, 'l').moved, false, 'archiviste à contresens');
        s = P('#####|#   #|# ^ #|#   #|#####', '||#@'); assert.equal(C.move(s, 'r').moved, false, 'de côté');
        s = P('#####|#   #|# ^ #|#   #|#   #|#####', '||||  @'); assert.ok(C.move(s, 'u').moved); assert.ok(C.move(s, 'u').moved, 'dans le sens'); assert.ok(C.move(s, 'u').moved);
        assert.equal(C.move(s, 'd').moved, false, 'redescendre à contresens : refusé');
    });
    await t('🏷️ cartons cotés : A sur a, B sur b ; échangés ou neutres : pas gagné', () => {
        assert.equal(C.won(P('#######|#ab. #|#######', '|#AB$@')), true);
        assert.equal(C.won(P('#######|#ab. #|#######', '|#BA$@')), false);
        assert.equal(C.won(P('#######|#ab. #|#######', '|#A$B@')), false);
        const s = P('########|#   a  #|########', '|#@A'); play(s, 'rr'); assert.ok(C.won(s));
    });
    await t('🗄️ grand carton : il avance en entier si les cases d’arrivée sont libres, couvre deux emplacements', () => {
        let s = P('########|#      #|########', '|#@[] $');
        assert.ok(C.move(s, 'r').moved); assert.equal(s.bigs[0] >> 1, at(s, 1, 3));
        assert.equal(C.move(s, 'r').moved, false, 'un carton derrière : bloqué (pas de poussée en chaîne)');
        s = P('#####|# . #|# . #|#   #|#   #|#   #|#####', '|||  {|  }|  @');
        assert.ok(C.move(s, 'u').moved); assert.equal(C.move(s, 'u').won, true, 'debout sur deux emplacements');
        assert.equal(C.move(s, 'u').moved, false, 'contre le mur');
        s = P('#######|#     #|#     #|#######', '|#@[]|#'); assert.equal(C.move(s, 'r').moved, true, 'poussé par sa case de gauche');
        s = P('#######|#     #|#     #|#     #|#######', '||#[]|#@'); assert.ok(C.move(s, 'u').moved, 'poussé par en dessous'); assert.equal(s.bigs[0] >> 1, at(s, 1, 1));
    });
    await t('🪨 carton lourd : il n’avance que si les deux cases devant lui sont libres', () => {
        let s = P('########|#      #|########', '|#@H'); assert.ok(C.move(s, 'r').moved); assert.ok(boxAt(s, 1, 3));
        s = P('########|#      #|########', '|#@H $'); assert.equal(C.move(s, 'r').moved, false, 'un carton deux cases plus loin');
        s = P('#######|#     #|#######', '|#  @H'); assert.equal(C.move(s, 'r').moved, false, 'le mur deux cases plus loin');
        s = P('#######|#   ~~#|#######', '|#@H'); C.move(s, 'r'); assert.ok(boxAt(s, 1, 3), 'pas de glissade');
    });
    await t('🛒 chariot : tirer recule l’archiviste et amène le carton ; limité au nombre de tirages ; pas sans chariot', () => {
        let s = P('#######|#     #|#######', '|# $@', {pulls: 1});
        const r = C.move(s, 'R'); assert.ok(r.moved && r.pulled); assert.ok(boxAt(s, 1, 3)); assert.equal(s.ps[0], at(s, 1, 4)); assert.equal(s.pl, 0); assert.equal(s.pulls, 1); assert.equal(s.pushes, 0);
        assert.equal(C.move(s, 'R').moved, false, 'plus de tirage');
        s = P('#######|#     #|#######', '|# $@'); assert.equal(C.move(s, 'R').moved, false, 'pas de chariot dans ce niveau');
        s = P('#######|#     #|#######', '|# H@', {pulls: 3}); assert.equal(C.move(s, 'R').moved, false, 'le lourd ne se tire pas');
        s = P('######|#    #|######', '|#$@', {pulls: 2}); assert.equal(C.move(s, 'R').moved, true); assert.ok(boxAt(s, 1, 2));
    });
    await t('🔑 clé et porte : ramasser la clé ouvre la porte du même numéro ; porte fermée = mur ; un carton ne va pas sur une clé', () => {
        let s = P('#######|#  1 .#|#######', '|#@1');
        assert.ok(C.doorShut(s, at(s, 1, 3)));
        const r = C.move(s, 'r'); assert.equal(r.ch.key, 1); assert.equal(C.doorShut(s, at(s, 1, 3)), false); assert.ok(C.move(s, 'r').moved, 'la porte ouverte se passe');
        s = P('#######|#  1 .#|#######', '|# @'); assert.equal(C.move(s, 'r').moved, false, 'sans clé : un mur');
        s = P('#######|#  2 .#|#######', '|#@1'); C.move(s, 'r'); assert.equal(C.move(s, 'r').moved, false, 'la clé 1 n’ouvre pas la porte 2');
        s = P('#######|#     #|#######', '|#@$1'); assert.equal(C.move(s, 'r').moved, false, 'un carton ne va pas sur une clé');
    });
    await t('⚖️ dalle à bascule : la grille est ouverte tant que la dalle porte quelque chose ; celui qui quitte la dalle la referme', () => {
        let s = P('#########|#  _ = .#|#########', '|#  $@'); assert.ok(C.plateHeld(s)); assert.ok(C.move(s, 'r').moved, 'un carton sur la dalle : on passe');
        s = P('#########|#  _ = .#|#########', '|#   @'); assert.equal(C.move(s, 'r').moved, false, 'dalle vide : la grille est un mur');
        s = P('#######|# _= .#|#######', '|# @'); assert.equal(C.move(s, 'r').moved, false, 'l’archiviste qui quitte la dalle ne compte pas');
        s = P('#########|#   _= .#|#########', '|#@$'); play(s, 'rr'); assert.ok(C.plateHeld(s)); assert.equal(C.move(s, 'r').moved, false, 'le carton sur la dalle bouche le passage vers la grille');
        s = P('##########|#  _ =  .#|##########', '|#@$ &'); play(s, 'r'); assert.ok(C.plateHeld(s)); play(s, 'x'); assert.ok(C.move(s, 'r').moved, 'l’autre archiviste passe la grille');
        assert.ok(C.move(s, 'r').moved); assert.ok(C.move(s, 'l').moved, 'et revient, tant que la dalle est tenue');
    });
    await t('🛗 monte-charge : un carton poussé dans l’un ressort par l’autre dans le même sens, si la sortie est libre ; l’archiviste aussi', () => {
        let s = P('##########|#  T#T  .#|##########', '|#@$');
        const r = C.move(s, 'r'); assert.ok(r.ch.box.lift); assert.ok(boxAt(s, 1, 6));
        assert.equal(C.move(s, 'r').moved, false, 'l’archiviste : sortie occupée par le carton');
        s = P('##########|#  T#T  .#|##########', '|# @'); const r2 = C.move(s, 'r'); assert.ok(r2.ch.lift); assert.equal(s.ps[0], at(s, 1, 6));
        s = P('########|#  T#T#|########', '|#@$'); assert.equal(C.move(s, 'r').moved, false, 'sortie murée');
        s = P('##########|#  T#T~~ #|##########', '|#@$'); C.move(s, 'r'); assert.ok(boxAt(s, 1, 8), 'sorti sur du ciré : il continue');
        s = P('##########|#  T#T  .#|##########', '|#@H'); assert.equal(C.move(s, 'r').moved, false, 'le lourd ne prend pas le monte-charge');
    });
    await t('🔦 salle sans lumière : rayon 1 ou 2 autour des archivistes ; le moteur ne change pas', () => {
        const s = P('#########|#       #|#       #|#       #|#       #|#       #|#########', '|||    @', {dark: 2});
        assert.equal(s.dark, 2); assert.equal(C.visible(s, 1).size, 9); assert.equal(C.visible(s, 2).size, 25);
        assert.ok(C.move(s, 'u').moved);
    });
    await t('⏱️ poussées comptées : la limite est lue ; au-delà, le conseil le dit ; le résolveur respecte la limite', () => {
        const lv = {id: 'tc', t: '########|#    .#|########', o: '|#@$', pushes: 3};
        const s = C.parse(lv); assert.equal(s.maxPushes, 3);
        assert.ok(C.search(s, {maxPushes: 3}).path); assert.equal(C.search(s, {maxPushes: 2}).path, null, 'trois poussées au moins');
        play(s, 'rl'); s.pushes = 4; assert.equal(C.hint(s, lv).over, true);
    });
    await t('👥 deux archivistes : x bascule ; chacun est un mur pour l’autre et pour les cartons', () => {
        let s = P('#######|#     #|#######', '|#@ &');
        assert.ok(C.move(s, 'r').moved); assert.equal(C.move(s, 'r').moved, false, 'l’autre est un mur');
        assert.ok(C.move(s, 'x').swapped); assert.equal(s.a, 1); assert.equal(C.move(s, 'l').moved, false); assert.ok(C.move(s, 'r').moved);
        s = P('#######|#     #|#######', '|#@$&'); assert.equal(C.move(s, 'r').moved, false, 'on ne pousse pas un carton dans l’autre archiviste');
        s = P('#####|#   #|#####', '|#@'); assert.equal(C.move(s, 'x').moved, false, 'un seul archiviste : pas de bascule');
    });
    await t('le résolveur : le moins de poussées, impossible détecté (cases mortes), et solutions qui marchent avec tous les pas', () => {
        let s = P('#########|#       #|#  #  . #|#.   #  #|#  ## . #|#       #|#   #   #|#########', '||  $  $|   $  |||  @');
        let r = C.search(s, {max: 200000}); assert.ok(r.path && r.full); assert.equal(C.replay(s, r.path).won, true); assert.equal(r.cost, 11);
        s = P('#####|#  .#|# @ #|#####', '|#$'); r = C.search(s); assert.equal(r.path, null); assert.equal(r.full, true, 'un carton dans un coin : perdu, et on le sait');
        // le chariot sort un carton du coin
        s = P('#####|#  .#|#   #|#####', '|#$|# @', {pulls: 2}); r = C.search(s); assert.ok(r.path, 'avec des tirages, le coin n’est pas mort'); assert.ok(C.replay(s, r.path).won);
        // ciré : une case « morte » en marche normale peut servir de passage
        s = P('#######|#     #|# ~~~.#|#######', '||#@$'); r = C.search(s); assert.equal(r.cost, 1, 'une seule poussée'); assert.ok(r.path); assert.ok(C.replay(s, r.path).won);
    });

    console.log(`📦 Partie 2 · les ${C.LEVELS.length} niveaux`);
    const L = C.LEVELS, CH = C.CHAPTERS, ofCh = n => L.filter(l => l.ch === n);
    const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
    const MIXED = [21, 22, 23], SIZE = n => COUNTS2[n], TOTAL = Object.values(COUNTS2).reduce((a, b) => a + b, 0);
    await t(`${TOTAL} niveaux, 23 chapitres : 300 dans les chapitres finis, et jamais moins qu'avant (1 à 13 : un mécanisme ; 14 à 17 : deux ; 18 à 20 : trois ou plus ; 21 à 23 : les grands mélanges)`, () => {
        assert.equal(L.length, TOTAL); CH.forEach(c => { assert.ok(SIZE(c.n) <= 300, `chapitre ${c.n}`); assert.ok(SIZE(c.n) >= (c.n <= 20 ? 80 : c.n <= 22 ? 100 : 20), `chapitre ${c.n} : moins qu'avant`); });
        assert.ok(CH.filter(c => SIZE(c.n) === 300).length >= 15, 'au moins 15 chapitres à 300'); assert.equal(CH.length, 23); assert.deepEqual(CH.map(c => c.n), Array.from({length: 23}, (_, k) => k + 1));
        for (const c of CH) {
            assert.equal(ofCh(c.n).length, SIZE(c.n), `chapitre ${c.n}`);
            ofCh(c.n).forEach((l, k) => assert.equal(l.rank, k + 1, `${l.id} : rang`));
            if (c.n <= 20) assert.equal(c.mech.length, c.n <= 13 ? 1 : c.n <= 17 ? 2 : c.mech.length >= 3 ? c.mech.length : -1, `mécanismes du chapitre ${c.n}`);
            else assert.deepEqual(c.mech.slice().sort(), C.MECHS.slice().sort(), `chapitre ${c.n} : tous les mécanismes`);
            c.mech.forEach(m => assert.ok(C.MECHS.includes(m), m));
        }
        assert.deepEqual([...new Set(CH.filter(c => c.n <= 13).flatMap(c => c.mech))].sort(), C.MECHS.slice().sort(), 'les 13 mécanismes ont chacun leur chapitre');
        assert.deepEqual(MIXED.map(n => CH[n - 1].name), ['Grand mélange · difficile', 'Grand mélange · très difficile', 'Extrême']);
        L.forEach(l => assert.equal(l.mix, l.ch >= 21, `${l.id} : mix`));
    });
    await t('chaque niveau se lit (13 × 12 au plus, un archiviste, des emplacements, pas déjà gagné) ; sa solution gagne quand on la rejoue avec move, dans les limites', () => {
        for (const lv of L) {
            const rows = lv.t.split('|'); assert.ok(rows.length <= 12 && Math.max(...rows.map(r => r.length)) <= 13, `${lv.id} trop grand`);
            const s = C.parse(lv); assert.ok(s.ps.length >= 1, lv.id); assert.ok(C.goals(s).length > 0, lv.id); assert.equal(C.won(s), false, `${lv.id} déjà gagné`);
            if (lv.mech.includes('deux')) assert.equal(s.ps.length, 2, `${lv.id} : deux archivistes`); else assert.equal(s.ps.length, 1, `${lv.id} : un archiviste`);
            const r = C.replay(s, lv.sol); assert.ok(r.ok, `${lv.id} : un pas refusé`); assert.ok(r.won, `${lv.id} : pas gagné`);
            if (lv.pushes) assert.ok(r.pushes <= lv.pushes, `${lv.id} : ${r.pushes} poussées > ${lv.pushes}`);
            if (lv.pulls) assert.ok(r.pulls <= lv.pulls, `${lv.id} : ${r.pulls} tirages > ${lv.pulls}`); else assert.equal(r.pulls, 0, `${lv.id} : tirages sans chariot`);
            if (lv.mech.includes('compte')) assert.ok(lv.pushes > 0, `${lv.id} : limite de poussées`); else assert.equal(lv.pushes, 0, `${lv.id} : limite sans ⏱️`);
            if (lv.mech.includes('chariot')) assert.ok(lv.pulls > 0 && r.pulls > 0, `${lv.id} : le chariot sert`);
            if (lv.mech.includes('noir')) assert.ok(lv.dark >= 1 && lv.dark <= 2, `${lv.id} : rayon de vue`); else assert.equal(lv.dark, 0, lv.id);
            if (lv.mech.includes('deux')) assert.ok(/x/.test(C.unpack(lv.sol)), `${lv.id} : on bascule`);
        }
    });
    await t('⏱️ la limite de poussées = la solution la plus courte (en poussées) + une petite marge qui diminue (aucune à la fin d’un chapitre ni dans les grands mélanges)', () => {
        for (const lv of L.filter(l => l.mech.includes('compte'))) {
            const best = C.search(C.parse({...lv, pushes: 0}), {max: 300000}); assert.ok(best.path, lv.id);
            const m = lv.pushes - best.cost; assert.ok(m >= 0 && m <= 3, `${lv.id} : marge ${m}`);
            if (lv.rank > ofCh(lv.ch).length * 0.7 || lv.ch >= 21) assert.equal(m, 0, `${lv.id} : sans marge`);
        }
    });
    await t('le mécanisme du chapitre sert vraiment (sans lui : impossible) — chariot, clés, dalles, monte-charge, trappes, deux archivistes', () => {
        const variant = (lv, f) => { const T = lv.t.split('|').map(r => [...r]), O = lv.o.split('|').map(r => [...r]), x = {...lv}; f(T, O, x); return {...x, t: T.map(r => r.join('')).join('|'), o: O.map(r => r.join('')).join('|')}; };
        const impossible = lv => { const r = C.search(C.parse(lv), {max: 400000}); return !r.path && r.full; };
        const wall = chs => (T => T.forEach(r => r.forEach((ch, c) => { if (chs.includes(ch)) r[c] = '#'; })));
        for (const lv of L.filter(l => l.ch <= 13 && l.rank % 10 === 0)) { // un sur dix (le test complet est fait par le générateur)
            const m = lv.mech[0];
            if (m === 'chariot') assert.ok(impossible({...lv, pulls: 0}), lv.id);
            if (m === 'cle') assert.ok(impossible(variant(lv, wall('123'))), lv.id);
            if (m === 'dalle') assert.ok(impossible(variant(lv, wall('='))), lv.id);
            if (m === 'monte') assert.ok(impossible(variant(lv, wall('T'))), lv.id);
            if (m === 'trappe') assert.ok(impossible(variant(lv, wall('O'))), lv.id);
            if (m === 'deux') assert.ok(impossible(variant(lv, (T, O) => O.forEach((r, y) => r.forEach((ch, c) => { if (ch === '&') { r[c] = ' '; T[y][c] = '#'; } })))), lv.id);
        }
    });
    /** ce que la solution gardée fait vraiment : les mécanismes qui servent en la rejouant */
    const used = lv => {
        const s = C.parse(lv), u = new Set();
        if (/[a-e]/.test(lv.t)) u.add('cotes'); if (lv.dark) u.add('noir'); if (lv.pushes) u.add('compte');
        for (const a of C.unpack(lv.sol)) {
            const r = C.move(s, a); if (r.swapped) { u.add('deux'); continue; }
            const ch = r.ch || {}, at = i => s.map[i];
            if ('<>^v'.includes(at(ch.to))) u.add('sens'); if ('123'.includes(at(ch.to))) u.add('cle'); if (at(ch.to) === '=') u.add('dalle'); if (ch.lift) u.add('monte');
            if (r.pulled) u.add('chariot');
            const b = ch.box; if (!b) continue;
            if (b.fell !== undefined) u.add('trappe'); if (b.slid >= 2) u.add('cire'); if (b.lift) u.add('monte'); if (b.heavy) u.add('lourd'); if (b.big) u.add('grand');
            if (b.to >= 0 && '<>^v'.includes(at(b.to))) u.add('sens'); if (b.to >= 0 && at(b.to) === '=') u.add('dalle');
        }
        return u;
    };
    const ROOM = ['trappe', 'cire', 'sens', 'cotes', 'grand', 'lourd', 'chariot', 'cle', 'dalle', 'monte', 'deux'];
    await t('grands mélanges (21 à 23) : chaque niveau mélange 3 mécanismes ou plus, dont 2 de la salle au moins, et chacun sert dans la solution ; chaque chapitre les couvre tous, de façon variée', () => {
        for (const n of MIXED) {
            const G = ofCh(n), count = Object.fromEntries(C.MECHS.map(m => [m, 0])), combos = new Set();
            for (const lv of G) {
                assert.ok(lv.mech.length >= 3, `${lv.id} : ${lv.mech.length} mécanismes`); assert.equal(new Set(lv.mech).size, lv.mech.length, lv.id);
                assert.ok(lv.mech.filter(m => ROOM.includes(m)).length >= 2, `${lv.id} : 2 mécanismes de la salle`);
                const u = used(lv); lv.mech.forEach(m => { assert.ok(u.has(m), `${lv.id} : ${m} ne sert pas`); count[m]++; });
                combos.add(lv.mech.slice().sort().join('+'));
            }
            C.MECHS.forEach(m => assert.ok(count[m] > 0, `chapitre ${n} : aucun niveau avec ${m}`));
            assert.ok(combos.size >= 0.6 * Math.min(G.length, 15) && combos.size >= Math.min(G.length, 15) * 0.6, `chapitre ${n} : ${combos.size} mélanges différents`);
            if (G.length >= 100) assert.ok(Math.max(...Object.values(count)) <= G.length * 0.6, `chapitre ${n} : un mécanisme trop présent ${JSON.stringify(count)}`);
        }
    });
    await t('pas de doublon : ni entre les niveaux de la partie 2, ni avec la partie 1 (rotations et miroirs compris)', () => {
        const seen = new Map();
        for (const lv of L) { const k = C.canon(lv); assert.ok(!seen.has(k), `${lv.id} = ${seen.get(k)}`); seen.set(k, lv.id); }
        for (const rows of D.soko.LEVELS) {
            const tt = rows.map(r => r.replace(/[$*@+]/g, ch => (ch === '*' || ch === '+' ? '.' : ' '))).join('|');
            const oo = rows.map(r => [...r].map(ch => (ch === '$' || ch === '*' ? '$' : ch === '@' || ch === '+' ? '@' : ' ')).join('')).join('|');
            assert.ok(!seen.has(C.canon({t: tt, o: oo})), 'un niveau de la partie 1');
        }
        // les formes canoniques voient bien les rotations et les miroirs
        const a = {t: '######|#  . #|#    #|######', o: '|  @$'}, b = {t: '######|# .  #|#    #|######', o: '|  $@'};
        assert.equal(C.canon(a), C.canon(b));
    });
    await t('la difficulté monte dans chaque chapitre ; les 3 premiers (apprentissage) sont les plus simples ; 21 < 22 < 23 en moyenne, et 23 au-dessus de tout', () => {
        for (const c of CH) {
            const ds = ofCh(c.n).map(l => l.d);
            for (let k = 1; k < ds.length; k++) assert.ok(ds[k] >= ds[k - 1], `chapitre ${c.n}, niveau ${k + 1}`);
            if (c.n > 20) continue;
            assert.ok(Math.max(...ds.slice(0, 3)) <= Math.min(...ds.slice(3)), `chapitre ${c.n} : apprentissage`);
            const pushes = ofCh(c.n).map(l => C.replay(C.parse(l), l.sol).pushes);
            assert.ok(avg(pushes.slice(0, 3)) <= 8, `chapitre ${c.n} : apprentissage court`);
            assert.ok(avg(ds.slice(-20)) > avg(ds.slice(0, 20)) * 1.5, `chapitre ${c.n} : la fin plus dure que le début`);
        }
        const d = n => ofCh(n).map(l => l.d), A = n => avg(d(n));
        const single = avg(L.filter(l => l.ch <= 13).map(l => l.d)), two = avg(L.filter(l => l.ch >= 14 && l.ch <= 17).map(l => l.d)), big = avg(L.filter(l => l.ch >= 18 && l.ch <= 20).map(l => l.d));
        assert.ok(two > single, `deux mécanismes ${two.toFixed(1)} > un ${single.toFixed(1)}`);
        assert.ok(big > single, `trois ou plus ${big.toFixed(1)} > un ${single.toFixed(1)}`);
        const all20 = avg(L.filter(l => l.ch <= 20).map(l => l.d)), top20 = Math.max(...CH.filter(c => c.n <= 20).map(c => A(c.n)));
        assert.ok(A(21) > all20 * MIX_RULES.a21, `21 : ${A(21).toFixed(1)} > ${MIX_RULES.a21} × ${all20.toFixed(1)} (1 à 20)`);
        assert.ok(A(21) > top20, `21 : ${A(21).toFixed(1)} > le chapitre 1–20 le plus dur ${top20.toFixed(1)}`);
        assert.ok(A(22) > A(21) * MIX_RULES.a22, `22 : ${A(22).toFixed(1)} > ${MIX_RULES.a22} × 21 ${A(21).toFixed(1)}`);
        assert.ok(A(23) > A(22) * MIX_RULES.a23, `23 : ${A(23).toFixed(1)} > ${MIX_RULES.a23} × 22 ${A(22).toFixed(1)}`);
        assert.ok(Math.min(...d(22)) >= Math.max(...d(21)) * MIX_RULES.min22, '21 et 22 ne se chevauchent pas (ou à peine)');
        // 23 au-dessus de tout : en moyenne au-dessus de chaque chapitre ; chacun de ses niveaux plus dur que tout le chapitre 21 ;
        // presque tous (19 sur 20) dans le 1 % le plus dur du jeu (l'exception possible : le niveau 👥, dont la salle reste petite)
        CH.filter(c => c.n !== 23).forEach(c => assert.ok(A(23) > A(c.n), `23 (${A(23).toFixed(1)}) > chapitre ${c.n} (${A(c.n).toFixed(1)})`));
        assert.ok(Math.min(...d(23)) > Math.max(...d(21)), `23 : le plus facile ${Math.min(...d(23))} > le plus dur du 21 (${Math.max(...d(21))})`);
        const others = L.filter(l => l.ch !== 23).map(l => l.d).sort((x, y) => x - y), p99 = others[Math.floor(others.length * 0.99)];
        assert.ok(d(23).filter(x => x >= p99).length >= 19, `23 : ${d(23).filter(x => x >= p99).length} niveaux sur 20 dans le 1 % le plus dur (≥ ${p99})`);
    });
    await t('💡 depuis le départ et depuis un état sur le chemin : la solution gardée, tout de suite (< 1 s)', () => {
        for (const lv of L) {
            let s = C.parse(lv), t0 = Date.now(), h = C.hint(s, lv);
            assert.ok(h.a && h.from === 'trail', `${lv.id} au départ`); assert.equal(h.a, C.unpack(lv.sol)[0]);
            assert.ok(Date.now() - t0 < 1000, `${lv.id} : ${Date.now() - t0} ms`);
            const steps = C.unpack(lv.sol), half = Math.floor(steps.length / 2);
            s = C.parse(lv); for (const a of steps.slice(0, half)) C.move(s, a);
            t0 = Date.now(); h = C.hint(s, lv); assert.ok(h.a, `${lv.id} en route`); assert.ok(Date.now() - t0 < 1000);
            // suivre le conseil jusqu'au bout gagne
            if (lv.rank % 7 === 0 || lv.ch === 23) { for (let k = 0; k < 900 && !C.won(s); k++) { const x = C.hint(s, lv); if (!x.a) break; C.move(s, x.a); } assert.ok(C.won(s), `${lv.id} : en suivant 💡`); }
        }
    });
    await t('💡 hors du chemin : la marche pour rejoindre la solution, sinon le résolveur borné (≈ 700 ms), sinon un message honnête', () => {
        let slow = 0, n = 0;
        for (const lv of L.filter(l => l.rank % 4 === 1)) {
            const s = C.parse(lv), first = C.unpack(lv.sol)[0];
            const other = ['u', 'd', 'l', 'r'].find(a => a !== first && C.next(s, a)); if (!other) continue;
            C.move(s, other); n++;
            const t0 = Date.now(), h = C.hint(s, lv, {max: 150000, ms: 700}), ms = Date.now() - t0;
            assert.ok(h.a || h.none || h.unknown, `${lv.id}`); assert.ok(ms < 1500, `${lv.id} : ${ms} ms`); if (ms > 1000) slow++;
            if (h.a) { const r = C.move(s, h.a); assert.ok(r.moved, `${lv.id} : le conseil est jouable`); }
        }
        assert.ok(slow <= Math.ceil(n / 100), `${slow} conseils lents sur ${n}`);
    });

    console.log('📦 Partie 2 · identifiants, numéros et records');
    await t('continuité : les 1 820 déjà publiés gardent leur identifiant, leur contenu, leurs records « p2:<id> » et leur numéro (560 à 2379) ; les nouveaux suivent (2380 et plus)', () => {
        const ids = L.map(l => l.id); assert.equal(new Set(ids).size, L.length);
        L.forEach(l => { assert.match(l.id, l.ch <= 20 ? /^p2-c\d\d-\d{2,3}$/ : /^p2-c\d\d-\d\d\d$/); assert.equal(Number(l.id.slice(4, 6)), l.ch); });
        // les 1 820 d'avant (tools/cartons2-gen/base1820.json, tirée du fichier publié) : même identifiant, même salle, même solution, même numéro
        const B = JSON.parse(require('node:fs').readFileSync(path.join(__dirname, '../tools/cartons2-gen/base1820.json'), 'utf8')).levels;
        assert.equal(B.length, 1820);
        for (const b of B) { const l = C.byId.get(b.id); assert.ok(l, `${b.id} a disparu`); assert.equal(l.t, b.t, b.id); assert.equal(l.o, b.o, b.id); assert.equal(l.ch, b.ch, b.id); assert.equal(l.num, b.num, `${b.id} : numéro`); assert.equal(l.sol, b.sol, b.id); }
        const isOld = new Set(B.map(b => b.id));
        const old = L.filter(l => l.ch <= 20 && Number(l.id.slice(7)) <= 20).sort((a, b) => a.ch - b.ch || (a.id < b.id ? -1 : 1));
        assert.equal(old.length, 400);
        old.forEach((l, k) => assert.equal(l.num, 560 + k, `${l.id} : numéro`));
        const fp = crypto.createHash('sha256').update(old.map(l => `${l.id}:${l.t}/${l.o}`).join('\n')).digest('hex').slice(0, 16);
        assert.equal(fp, FINGERPRINT, 'les 400 premiers niveaux ont changé : leurs records « p2:<id> » viseraient un autre niveau');
        // les 3 d'apprentissage d'avant restent en tête de leur chapitre
        for (let n = 1; n <= 20; n++) assert.deepEqual(ofCh(n).slice(0, 3).map(l => l.id), [1, 2, 3].map(k => `p2-c${String(n).padStart(2, '0')}-0${k}`), `chapitre ${n}`);
        // les 1 420 suivants (publiés ensuite) : numéros 960… dans l'ordre des chapitres puis des identifiants ; leur empreinte
        const fresh = L.filter(l => isOld.has(l.id) && !old.includes(l)).sort((a, b) => a.ch - b.ch || Number(a.id.slice(7)) - Number(b.id.slice(7)));
        assert.equal(fresh.length, 1420);
        fresh.forEach((l, k) => assert.equal(l.num, 960 + k, `${l.id} : numéro`));
        // les nouveaux de cette version : après tous ceux d'avant (2380…), dans l'ordre des chapitres puis des identifiants
        const added = L.filter(l => !isOld.has(l.id)).sort((a, b) => a.ch - b.ch || Number(a.id.slice(7)) - Number(b.id.slice(7)));
        assert.equal(added.length, L.length - 1820);
        added.forEach((l, k) => assert.equal(l.num, 2380 + k, `${l.id} : numéro`));
        for (const c of CH) { const ns = ofCh(c.n).map(l => Number(l.id.slice(7))).sort((a, b) => a - b); ns.forEach((x, k) => assert.equal(x, k + 1, `chapitre ${c.n} : identifiants sans trou`)); }
        assert.equal(C.NUM_BASE, 560); assert.equal(C.numOf('p2-c01-01'), 560); assert.equal(C.numOf('p2-c20-20'), 959); assert.equal(C.numOf('p2-c01-21'), 960); assert.equal(C.idOfNum(2379), 'p2-c23-020'); assert.equal(C.idOfNum(2380), added[0].id); assert.equal(C.idOfNum(560 + L.length), '');
        L.forEach(l => assert.equal(C.idOfNum(C.numOf(l.id)), l.id)); assert.equal(C.recordKey('p2-c03-07'), 'p2:p2-c03-07');
        assert.ok(C.NUM_BASE >= D.soko.count, `la partie 1 a ${D.soko.count} niveaux : les numéros de la partie 2 commencent après`);
        const fp2 = crypto.createHash('sha256').update(fresh.map(l => `${l.id}:${l.t}/${l.o}`).join('\n')).digest('hex').slice(0, 16);
        assert.equal(fp2, FINGERPRINT2, 'les 1 420 niveaux publiés ensuite ont changé : leurs records « p2:<id> » viseraient un autre niveau');
        const fp3 = crypto.createHash('sha256').update(added.map(l => `${l.id}:${l.t}/${l.o}`).join('\n')).digest('hex').slice(0, 16);
        assert.equal(fp3, FINGERPRINT3, `les niveaux ajoutés ont changé (${fp3}) : leurs records « p2:<id> » viseraient un autre niveau`);
    });

    console.log('📦 Partie 2 · l’écran (sans navigateur)');
    await t('app-jeu-cartons2.js : chapitres, niveaux par pages de 20, touches, règles des 13 mécanismes, dessin, brouillard, annuler, clés de record', () => {
        global.window = globalThis; globalThis.LCNDA_CARTONS2 = C;
        require(path.join(__dirname, '../assets/js/app-jeu-cartons2.js'));
        const U = globalThis.LCNDA_CARTONS2_UI; assert.ok(U); assert.equal(U.loaded(), true);
        assert.equal(U.chapters().length, 23); assert.equal(U.levelsOfChapter(7).length, 300); assert.equal(U.recordKey('p2-c03-07'), 'p2:p2-c03-07');
        assert.equal(U.PAGE, 20); assert.equal(U.pagesOf(7).length, 15); assert.deepEqual(U.pagesOf(7)[14], [280, 299]); assert.equal(U.pagesOf(21).length, 15); assert.equal(U.pagesOf(20).length, Math.ceil(COUNTS2[20] / 20)); assert.equal(U.pagesOf(23).length, Math.ceil(SIZE23 / 20)); assert.deepEqual(U.pagesOf(23).at(-1), [20 * Math.floor((SIZE23 - 1) / 20), SIZE23 - 1]);
        C.MECHS.forEach(m => { const h = U.rulesHtml(m); assert.ok(h.length > 60, m); assert.ok(U.MECH[m].tip, m); });
        assert.ok(U.chapterRulesHtml(18).includes('🛒'));
        // la bulle : au premier niveau d'un chapitre ; dans les grands mélanges, à chaque niveau, ses mécanismes
        assert.ok(U.tipHtml(U.start('p2-c05-01')).includes('🗄️')); assert.equal(U.tipHtml(U.start(ofCh(5)[1].id)), '');
        const mx = ofCh(22)[37], tip = U.tipHtml(U.start(mx.id)); assert.ok(tip.includes('Dans cette salle'));
        mx.mech.forEach(m => assert.ok(tip.includes(U.MECH[m].icon), m)); assert.equal((U.levelRulesHtml(mx.id).match(/c2-rule"/g) || []).length, mx.mech.length);
        // les chapitres et les pages : « 21–40 ✓ » quand toute la page est réussie
        const ch7 = ofCh(7), solved = id => ch7.slice(20, 40).some(l => l.id === id) || id === ch7[0].id;
        const lh = U.levelsHtml(7, ch7[25].id, solved, 1);
        assert.ok(lh.includes('>1–20<') && lh.includes('>21–40 ✓<') && lh.includes('>41–60<') && lh.includes('>281–300<'), 'les onglets des pages');
        assert.equal((lh.match(/data-c2-lv=/g) || []).length, 20); assert.ok(lh.includes('>26✓<')); assert.ok(lh.includes(`data-c2-lv="${ch7[39].id}"`)); assert.ok(!lh.includes(`data-c2-lv="${ch7[0].id}"`));
        const chh = U.chaptersHtml(23, () => false); assert.equal((chh.match(/data-c2-ch=/g) || []).length, 23); assert.ok(chh.includes('data-c2-ch="23" aria-pressed="true"'));
        assert.equal((U.levelsHtml(23, ofCh(23)[0].id).match(/data-c2-page=/g) || []).length, Math.ceil(SIZE23 / 20), 'les onglets des pages du chapitre 23');
        // les touches
        const p2 = U.start(L.find(l => l.mech.includes('deux')).id), pc = U.start(L.find(l => l.mech[0] === 'chariot').id), p1 = U.start('p2-c01-01');
        assert.equal(U.keyToAction({key: 'ArrowUp'}, p1), 'u'); assert.equal(U.keyToAction({key: 'Tab'}, p1), ''); assert.equal(U.keyToAction({key: 'Tab'}, p2), 'x');
        assert.equal(U.keyToAction({key: 'ArrowLeft', shiftKey: true}, pc), 'L'); assert.equal(U.keyToAction({key: 'ArrowLeft', shiftKey: true}, p1), 'l');
        assert.equal(U.keyToAction({key: 'ArrowLeft', metaKey: true}, p1), '');
        pc.pull = true; assert.equal(U.keyToAction({key: 'ArrowRight'}, pc), 'R');
        // le dessin : une case par case de la grille, les nouvelles cases
        const h = U.boardHtml(p1); assert.equal((h.match(/class="c2-c/g) || []).length, p1.s.w * p1.s.h); assert.ok(h.includes('🕳️'));
        assert.ok(U.hudHtml(p2).includes('data-c2-swap')); assert.ok(U.hudHtml(pc).includes('data-c2-pull'));
        const pk = U.start(L.find(l => l.mech.includes('compte')).id); assert.ok(U.hudHtml(pk).includes(`/ ${pk.s.maxPushes}`));
        // jouer, annuler, recommencer, gagner
        const lv = U.level('p2-c02-01'), p = U.start(lv.id);
        for (const a of C.unpack(lv.sol)) U.act(p, a);
        assert.ok(p.finished); assert.ok(U.undo(p)); assert.equal(p.finished, false); assert.ok(U.restart(p)); assert.equal(p.s.moves, 0);
        // le brouillard : des cases noires au départ, puis vues en gris
        const ld = L.find(l => l.dark), pd = U.start(ld.id); const hd = U.boardHtml(pd); assert.ok(hd.includes('is-dark'), 'des cases pas encore vues');
        const n0 = pd.seen.length; for (const a of C.unpack(ld.sol).slice(0, 6)) U.act(pd, a); assert.ok(pd.seen.length >= n0);
        const hint = U.hint(U.start('p2-c10-10')); assert.ok(hint.a && hint.text);
        // niveau suivant : dans l'ordre affiché, puis le chapitre d'après
        assert.equal(U.nextId(ofCh(4)[10].id), ofCh(4)[11].id); assert.equal(U.nextId(ofCh(4)[299].id), ofCh(5)[0].id); assert.equal(U.nextId(ofCh(23).at(-1).id), '');
    });
    await t('chargement à la demande : avant, l’écran attend (identifiants gardés, pas de départ) ; un seul chargement même demandé deux fois ; après, les 23 chapitres', async () => {
        const vm = require('node:vm'), fs = require('node:fs'), read = f => fs.readFileSync(path.join(__dirname, '../assets/js', f), 'utf8');
        let loads = 0;
        const ctx = {console, setTimeout, Promise}; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
        ctx.LCNDA_LAZY = {files: g => (g === 'cartons2' ? ['app-jeu-cartons2-niveaux.js?v=2'] : []), load: g => { loads++; return new Promise(res => setTimeout(() => { vm.runInContext(read('app-jeu-cartons2-niveaux.js'), ctx); res(g === 'cartons2'); }, 20)); }};
        vm.runInContext(read('app-jeu-cartons2-moteur.js'), ctx); vm.runInContext(read('app-jeu-cartons2.js'), ctx);
        const U = ctx.LCNDA_CARTONS2_UI; assert.ok(U);
        assert.equal(U.loaded(), false); assert.equal(U.first(), 'p2-c01-01'); assert.equal(U.cleanId('p2-c05-33'), 'p2-c05-33'); assert.equal(U.cleanId('p2-c22-100'), 'p2-c22-100');
        assert.equal(U.cleanId('n12'), 'p2-c01-01'); assert.equal(U.start('p2-c01-01'), null); assert.equal(U.chapters().length, 0);
        const [a, b] = await Promise.all([U.ensure(), U.ensure()]); assert.ok(a && b); assert.equal(loads, 1, 'un seul chargement');
        assert.equal(await U.ensure(), true); assert.equal(loads, 1);
        assert.equal(U.loaded(), true); assert.equal(U.chapters().length, 23); assert.equal(U.cleanId('p2-c05-301'), 'p2-c01-01'); assert.equal(U.cleanId('p2-c05-299'), 'p2-c05-299'); assert.equal(U.cleanId('p2-c05-33'), 'p2-c05-33'); assert.ok(U.start('p2-c22-100'));
        // le fichier des niveaux reste compact (≈ 120 octets par salle ; il n'est chargé qu'au passage en partie 2)
        const kb = fs.statSync(path.join(__dirname, '../assets/js/app-jeu-cartons2-niveaux.js')).size / 1024; assert.ok(kb < 1500 && kb * 1024 / L.length < 240, `${kb.toFixed(0)} Ko`);
    });

    if (process.env.NO_BROWSER) console.log('Navigateur\n  (NO_BROWSER : partie navigateur sautée)'); else await browserPart();
    console.log(failures ? `\n✗ ${failures} test(s) en échec` : '\n✓ tout est bon');
    process.exitCode = failures ? 1 : 0;
})();

/* ═════ Navigateur : le vrai écran, servi par « php -S » ═════ */
async function browserPart() {
    console.log('📦 Partie 2 · le navigateur');
    const fs = require('node:fs'), os = require('node:os'), net = require('node:net');
    const { spawn, spawnSync } = require('node:child_process');
    const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
    let pw; try { pw = require('/opt/node22/lib/node_modules/playwright'); } catch (_) { try { pw = require('playwright'); } catch (__) { console.log('  (Playwright absent : partie navigateur sautée)'); return; } }
    const appRoot = path.resolve(__dirname, '..'), phpPath = findPhp([devBundledPhp()]);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-cartons2-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $p = db();
foreach (['Jean', 'Marie', 'Pierre', 'Louise'] as $i => $f) $p->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,0)")->execute([$f, 'MAZAUD', $i % 2 ? 'female' : 'male', 'deceased']);
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (r.status !== 0 || !/ok$/.test(r.stdout.trim())) { failures++; console.log('  ✗ base de test\n' + (r.stderr || r.stdout)); return; }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await pw.chromium.launch();
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 950}});
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => rt.abort());
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} });
        const page = await ctx.newPage(), errors = [], niv = [];
        page.on('pageerror', e => errors.push(String(e.message)));
        page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push(m.text()); });
        page.on('request', q => { if (/app-jeu-cartons2-niveaux\.js/.test(q.url())) niv.push(q.url()); });
        const J = (fn, arg) => page.evaluate(fn, arg);
        const game = () => J(() => window.LCNDA_JEUX_FAMILLE._games()[0]);
        const KEY = {u: 'ArrowUp', d: 'ArrowDown', l: 'ArrowLeft', r: 'ArrowRight'};
        const playSol = async sol => { for (const a of sol) { await page.focus('.c2-board'); if (a === 'x') await page.keyboard.press('Tab'); else if (a === a.toUpperCase()) await page.keyboard.press('Shift+' + KEY[a.toLowerCase()]); else await page.keyboard.press(KEY[a]); } };
        const ready = async () => {
            await page.waitForFunction(() => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_APP?.state?.csrf && window.LCNDA_JEUX_FAMILLE?.KEYS?.includes('cartons') && window.LCNDA_CARTONS2_UI, null, {timeout: 30000});
        };
        await page.goto(base); await ready();
        await J(async () => { document.documentElement.classList.add('a11y-calm'); localStorage.removeItem('lcnda-jeux-famille-v1'); await window.LCNDA_APP.setModule('jeu'); });
        await page.waitForSelector('select[name="variant"]');

        await t('les jeux chargés, les niveaux de la partie 2 pas encore (fichier à part, à la demande)', async () => {
            assert.equal(await J(() => !!window.LCNDA_CARTONS2.LEVELS), false); assert.equal(niv.length, 0);
            assert.equal(await J(() => window.LCNDA_CARTONS2_UI.loaded()), false);
        });
        await t('choisir « Partie 2 » charge les niveaux une fois : 23 chapitres, 300 salles au chapitre 5, par pages de 20', async () => {
            await page.selectOption('select[name="variant"]', 'cartons'); await page.waitForSelector('.jf-cartons #jf-setup-form');
            await page.click('#jf-setup-form [data-jf-seg="part"][data-v="2"]');
            await page.waitForSelector('#jf-setup-form [data-jf-seg="ch2"]', {timeout: 20000});
            assert.equal(niv.length, 1, 'une seule requête'); assert.equal(await J(() => window.LCNDA_CARTONS2.LEVELS.length), C.LEVELS.length);
            assert.equal(await page.$$eval('#jf-setup-form [data-jf-seg="ch2"]', l => l.length), 23);
            await page.click('#jf-setup-form [data-jf-seg="ch2"][data-v="5"]');
            assert.equal(await page.$$eval('#jf-setup-form [data-jf-seg="level2"]', l => l.length), 20, 'une page de 20');
            assert.equal(await page.$$eval('#jf-setup-form [data-jf-seg="lv2page"]', l => l.length), 15, '15 pages');
            await (await page.$$('#jf-setup-form [data-jf-seg="lv2page"]'))[14].click();
            assert.deepEqual(await page.$$eval('#jf-setup-form [data-jf-seg="level2"]', l => [l.length, l[0].textContent.trim(), l.at(-1).textContent.trim()]), [20, '281', '300']);
            await (await page.$$('#jf-setup-form [data-jf-seg="lv2page"]'))[0].click();
            // revenir en partie 1 puis en partie 2 : pas de nouveau chargement
            await page.click('#jf-setup-form [data-jf-seg="part"][data-v="1"]'); await page.click('#jf-setup-form [data-jf-seg="part"][data-v="2"]');
            await page.waitForSelector('#jf-setup-form [data-jf-seg="ch2"]'); assert.equal(niv.length, 1);
            await page.click('#jf-setup-form [data-jf-seg="ch2"][data-v="5"]');
        });
        await t('une salle jouée au clavier : record « p2:<id> », niveau suivant', async () => {
            await page.click('#jf-setup-form [type=submit]'); await page.waitForSelector('.c2-board');
            let g = await game(); assert.equal(g.part, 2); assert.equal(g.p2.lv, 'p2-c05-01');
            const sol = await J(() => window.LCNDA_CARTONS2.unpack(window.LCNDA_CARTONS2.byId.get('p2-c05-01').sol));
            await playSol(sol); g = await game(); assert.equal(g.p2.finished, true, 'réussi');
            const rec = await J(() => JSON.parse(localStorage.getItem('genealogie-jeux-plateau-records') || '{}').cartons?.['p2:p2-c05-01']); assert.equal(rec.w, 1);
            await page.click('[data-c2-next]'); g = await game(); assert.equal(g.p2.lv, await J(() => window.LCNDA_CARTONS2.byCh.get(5)[1].id));
        });
        await t('la croix de flèches : ↑ au-dessus, ← ↓ → en dessous', async () => {
            const box = d => page.$eval(`.c2-pad [data-c2-dir="${d}"]`, b => { const r = b.getBoundingClientRect(); return {x: r.x + r.width / 2, y: r.y + r.height / 2, h: r.height}; });
            const [u, l, d, rr] = await Promise.all(['u', 'l', 'd', 'r'].map(box));
            assert.ok(u.y < d.y - d.h / 2, '↑ au-dessus'); assert.ok(Math.abs(l.y - d.y) < 2 && Math.abs(rr.y - d.y) < 2, '← ↓ → sur une ligne');
            assert.ok(l.x < d.x && d.x < rr.x, '← ↓ →'); assert.ok(Math.abs(u.x - d.x) < 2, '↑ au-dessus de ↓');
        });
        await t('chapitre 21 : 15 pages de 20, la page 3 montre 41 à 60, la bulle « Dans cette salle » ; une page réussie est cochée', async () => {
            await page.click('[data-c2-ch="21"]');
            assert.deepEqual(await page.$$eval('[data-c2-page]', l => l.map(b => b.textContent.trim())), Array.from({length: 15}, (_, k) => `${20 * k + 1}–${20 * k + 20}`));
            await page.click('[data-c2-page="2"]');
            assert.deepEqual(await page.$$eval('[data-c2-lv]', l => l.map(b => b.textContent.trim())), Array.from({length: 20}, (_, k) => String(41 + k)));
            await page.click('[data-c2-lv]:nth-child(3)'); let g = await game(); assert.equal(g.p2.lv, await J(() => window.LCNDA_CARTONS2.byCh.get(21)[42].id));
            assert.match(await page.textContent('.c2-tip-mix'), /Dans cette salle/);
            await J(() => { const R = JSON.parse(localStorage.getItem('genealogie-jeux-plateau-records') || '{}'); R.cartons = R.cartons || {}; window.LCNDA_CARTONS2.byCh.get(21).slice(0, 20).forEach(l => { R.cartons['p2:' + l.id] = {w: 1, d: 0, l: 0, best: null}; }); localStorage.setItem('genealogie-jeux-plateau-records', JSON.stringify(R)); });
            await page.click('[data-c2-page="0"]');
            assert.equal((await page.textContent('[data-c2-page="0"]')).trim(), '1–20 ✓'); assert.equal((await page.textContent('[data-c2-page="1"]')).trim(), '21–40');
        });
        await t('partie 1 ↔ partie 2 sans recharger ; après rechargement, la partie gardée reprend en partie 2 (niveaux rechargés à la demande)', async () => {
            const lv = (await game()).p2.lv;
            await page.click('[data-c2-part1]'); await page.waitForSelector('.jso-board'); assert.equal((await game()).part, 1);
            await page.click('[data-jso-part2]'); await page.waitForSelector('.c2-board'); assert.equal((await game()).part, 2); assert.equal((await game()).p2.lv, lv);
            const id = (await game()).id; niv.length = 0;
            await page.reload(); await ready();
            // la page rouvre d'elle-même la partie en cours (en partie 2 : les niveaux se chargent alors) ; sinon on la rouvre
            await J(async () => { document.documentElement.classList.add('a11y-calm'); if (!document.querySelector('.c2-board')) await window.LCNDA_APP.setModule('jeu'); });
            if (!await page.$('.c2-board')) {
                if (!await page.$(`[data-jf-open="${id}"]`)) await page.click('[data-jf-new]').catch(() => {});
                await page.waitForSelector(`[data-jf-open="${id}"]`); await page.click(`[data-jf-open="${id}"]`);
            }
            await page.waitForSelector('.c2-board', {timeout: 20000}); assert.equal((await game()).part, 2); assert.equal((await game()).p2.lv, lv);
            assert.equal(niv.length, 1, 'chargés une seule fois après le rechargement');
        });
        await t('390 px, clair et sombre : rien ne dépasse ; les 23 onglets des chapitres tiennent, lisibles, sans se chevaucher ; les 15 onglets des pages aussi', async () => {
            await page.setViewportSize({width: 390, height: 844});
            for (const theme of ['', 'dark']) {
                await J(th => { if (th) document.documentElement.dataset.theme = th; else delete document.documentElement.dataset.theme; }, theme); await page.click('[data-c2-ch="21"]');
                const o = await J(() => document.documentElement.scrollWidth - window.innerWidth); assert.ok(o <= 1, `${theme || 'clair'} : ${o}px de trop`);
                const tabs = await page.$$eval('[data-c2-ch]', l => l.map(b => { const r = b.getBoundingClientRect(), cs = getComputedStyle(b); return {x: r.x, y: r.y, w: r.width, h: r.height, f: parseFloat(cs.fontSize), sw: b.scrollWidth, cw: b.clientWidth}; }));
                assert.equal(tabs.length, 23);
                tabs.forEach((b, k) => { assert.ok(b.x >= 0 && b.x + b.w <= 390, `onglet ${k + 1} dehors`); assert.ok(b.w >= 40 && b.h >= 28, `onglet ${k + 1} : ${b.w}×${b.h}`); assert.ok(b.f >= 12, `onglet ${k + 1} : ${b.f}px`); assert.ok(b.sw <= b.cw + 1, `onglet ${k + 1} : texte coupé`); });
                for (let i = 0; i < tabs.length; i++) for (let j = i + 1; j < tabs.length; j++) { const a = tabs[i], b = tabs[j]; assert.ok(a.x + a.w <= b.x + 0.5 || b.x + b.w <= a.x + 0.5 || a.y + a.h <= b.y + 0.5 || b.y + b.h <= a.y + 0.5, `onglets ${i + 1} et ${j + 1} se chevauchent`); }
                const pages = await page.$$eval('[data-c2-page]', l => l.map(b => { const r = b.getBoundingClientRect(); return {x: r.x, w: r.width}; }));
                assert.equal(pages.length, 15); pages.forEach(b => assert.ok(b.x >= 0 && b.x + b.w <= 390, 'onglet de page dehors'));
            }
            await J(() => { delete document.documentElement.dataset.theme; });
        });
        await t('aucune erreur JavaScript', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
}
const FINGERPRINT = '7bdf3df8bc204c0d'; // l'empreinte des 400 premiers niveaux (identifiant, décor, objets)
const FINGERPRINT2 = 'c0400f7474ff6b11'; // l'empreinte des 1 420 suivants
const FINGERPRINT3 = '2c508131e809170e'; // l'empreinte des niveaux ajoutés pour arriver à 300 par chapitre
/** le nombre de niveaux par chapitre. But : 300 partout (23 : autant que possible). Pas encore atteint (le générateur n'a pas fini :
 *  voir tools/cartons2-gen/README.md) : 13, 16 à 20 et 22. Quand il manque des niveaux, le chapitre garde tous ceux d'avant. */
const COUNTS2 = {1: 300, 2: 300, 3: 300, 4: 300, 5: 300, 6: 300, 7: 300, 8: 300, 9: 300, 10: 300, 11: 300, 12: 300, 13: 232, 14: 300, 15: 300, 16: 271, 17: 229, 18: 166, 19: 271, 20: 148, 21: 300, 22: 180, 23: 22};
const SIZE23 = COUNTS2[23];
const MIX_RULES = {a21: 1.3, a22: 1.1, a23: 1.1, min22: 0.9}; // les grands mélanges : de plus en plus durs (voir le test)
