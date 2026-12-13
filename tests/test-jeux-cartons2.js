'use strict';
/**
 * Test du 📦 Pousse-cartons des archives, partie 2 « Salles spéciales » — le moteur, dans Node (pas de navigateur).
 *     node tests/test-jeux-cartons2.js
 * 1. Chaque mécanisme par de petits cas, positifs et négatifs : 🕳️ trappe, 🧴 parquet ciré, ➡️ sens unique, 🏷️ cartons cotés,
 *    🗄️ grand carton, 🪨 carton lourd, 🛒 chariot, 🔑 clé et porte, ⚖️ dalle à bascule, 🛗 monte-charge, 🔦 salle sans lumière,
 *    ⏱️ poussées comptées, 👥 deux archivistes ; le résolveur (le moins de poussées, impossible détecté, cases mortes).
 * 2. Les 400 niveaux (app-jeu-cartons2-niveaux.js) : lus, 13 × 12 au plus, la solution gardée gagne quand on la rejoue avec move,
 *    dans la limite de poussées et de tirages ; pas de doublon (rotations et miroirs compris, partie 1 comprise) ; la difficulté monte
 *    dans chaque chapitre, et les mélanges sont en moyenne plus durs ; 💡 répond depuis le départ, en route et hors du chemin, vite.
 * 3. Les clés de record (`p2:${id}`) : identifiants stables (forme, unicité, empreinte des niveaux).
 * 4. L'écran (app-jeu-cartons2.js) chargé sans navigateur : touches, règles des 13 mécanismes, dessin de la grille, brouillard.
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

    console.log('📦 Partie 2 · les 400 niveaux');
    const L = C.LEVELS, CH = C.CHAPTERS;
    await t('400 niveaux, 20 chapitres de 20 ; chapitres 1 à 13 : un mécanisme ; 14 à 17 : deux ; 18 à 20 : trois ou plus', () => {
        assert.equal(L.length, 400); assert.equal(CH.length, 20);
        for (const c of CH) {
            assert.equal(L.filter(l => l.ch === c.n).length, 20, `chapitre ${c.n}`);
            assert.equal(c.mech.length, c.n <= 13 ? 1 : c.n <= 17 ? 2 : c.mech.length >= 3 ? c.mech.length : -1, `mécanismes du chapitre ${c.n}`);
            c.mech.forEach(m => assert.ok(C.MECHS.includes(m), m));
        }
        assert.deepEqual([...new Set(CH.flatMap(c => c.mech))].sort(), C.MECHS.slice().sort(), 'les 13 mécanismes ont chacun leur chapitre');
    });
    await t('chaque niveau se lit (13 × 12 au plus, un archiviste, des emplacements, pas déjà gagné) ; sa solution gagne quand on la rejoue avec move, dans les limites', () => {
        for (const lv of L) {
            const rows = lv.t.split('|'); assert.ok(rows.length <= 12 && Math.max(...rows.map(r => r.length)) <= 13, `${lv.id} trop grand`);
            const s = C.parse(lv); assert.ok(s.ps.length >= 1, lv.id); assert.ok(C.goals(s).length > 0, lv.id); assert.equal(C.won(s), false, `${lv.id} déjà gagné`);
            if (lv.mech.includes('deux')) assert.equal(s.ps.length, 2, `${lv.id} : deux archivistes`);
            const r = C.replay(s, lv.sol); assert.ok(r.ok, `${lv.id} : un pas refusé`); assert.ok(r.won, `${lv.id} : pas gagné`);
            if (lv.pushes) assert.ok(r.pushes <= lv.pushes, `${lv.id} : ${r.pushes} poussées > ${lv.pushes}`);
            if (lv.pulls) assert.ok(r.pulls <= lv.pulls, `${lv.id} : ${r.pulls} tirages > ${lv.pulls}`); else assert.equal(r.pulls, 0, `${lv.id} : tirages sans chariot`);
            if (lv.mech.includes('compte')) assert.ok(lv.pushes > 0, `${lv.id} : limite de poussées`);
            if (lv.mech.includes('chariot')) assert.ok(lv.pulls > 0 && r.pulls > 0, `${lv.id} : le chariot sert`);
            if (lv.mech.includes('noir')) assert.ok(lv.dark >= 1 && lv.dark <= 2, `${lv.id} : rayon de vue`);
            if (lv.mech.includes('deux')) assert.ok(/x/.test(C.unpack(lv.sol)), `${lv.id} : on bascule`);
        }
    });
    await t('⏱️ la limite de poussées = la solution la plus courte (en poussées) + une petite marge qui diminue', () => {
        for (const lv of L.filter(l => l.mech.includes('compte'))) {
            const best = C.search(C.parse({...lv, pushes: 0}), {max: 300000}); assert.ok(best.path, lv.id);
            const m = lv.pushes - best.cost; assert.ok(m >= 0 && m <= 3, `${lv.id} : marge ${m}`);
            if (lv.rank >= 15) assert.equal(m, 0, `${lv.id} : sans marge à la fin du chapitre`);
        }
    });
    await t('le mécanisme du chapitre sert vraiment (sans lui : impossible) — chariot, clés, dalles, monte-charge, trappes, deux archivistes', () => {
        const variant = (lv, f) => { const T = lv.t.split('|').map(r => [...r]), O = lv.o.split('|').map(r => [...r]), x = {...lv}; f(T, O, x); return {...x, t: T.map(r => r.join('')).join('|'), o: O.map(r => r.join('')).join('|')}; };
        const impossible = lv => { const r = C.search(C.parse(lv), {max: 400000}); return !r.path && r.full; };
        const wall = chs => (T => T.forEach(r => r.forEach((ch, c) => { if (chs.includes(ch)) r[c] = '#'; })));
        for (const lv of L.filter(l => l.ch <= 13 && l.rank % 5 === 0)) { // un sur cinq (le test complet est fait par le générateur)
            const m = lv.mech[0];
            if (m === 'chariot') assert.ok(impossible({...lv, pulls: 0}), lv.id);
            if (m === 'cle') assert.ok(impossible(variant(lv, wall('123'))), lv.id);
            if (m === 'dalle') assert.ok(impossible(variant(lv, wall('='))), lv.id);
            if (m === 'monte') assert.ok(impossible(variant(lv, wall('T'))), lv.id);
            if (m === 'trappe') assert.ok(impossible(variant(lv, wall('O'))), lv.id);
            if (m === 'deux') assert.ok(impossible(variant(lv, (T, O) => O.forEach((r, y) => r.forEach((ch, c) => { if (ch === '&') { r[c] = ' '; T[y][c] = '#'; } })))), lv.id);
        }
    });
    await t('pas de doublon : ni entre les 400 niveaux, ni avec la partie 1 (rotations et miroirs compris)', () => {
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
    await t('la difficulté monte dans chaque chapitre ; les 3 premiers niveaux (apprentissage) sont les plus simples ; les mélanges sont plus durs en moyenne', () => {
        const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
        for (const c of CH) {
            const ds = L.filter(l => l.ch === c.n).map(l => l.d);
            for (let k = 1; k < ds.length; k++) assert.ok(ds[k] >= ds[k - 1], `chapitre ${c.n}, niveau ${k + 1}`);
            assert.ok(Math.max(...ds.slice(0, 3)) <= Math.min(...ds.slice(3)), `chapitre ${c.n} : apprentissage`);
            const pushes = L.filter(l => l.ch === c.n).map(l => C.replay(C.parse(l), l.sol).pushes);
            assert.ok(avg(pushes.slice(0, 3)) <= 8, `chapitre ${c.n} : apprentissage court`);
        }
        const single = avg(L.filter(l => l.ch <= 13).map(l => l.d)), two = avg(L.filter(l => l.ch >= 14 && l.ch <= 17).map(l => l.d)), big = avg(L.filter(l => l.ch >= 18).map(l => l.d));
        assert.ok(two > single, `deux mécanismes ${two.toFixed(1)} > un ${single.toFixed(1)}`);
        assert.ok(big > single, `trois ou plus ${big.toFixed(1)} > un ${single.toFixed(1)}`);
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
            if (lv.rank % 7 === 0) { for (let k = 0; k < 600 && !C.won(s); k++) { const x = C.hint(s, lv); if (!x.a) break; C.move(s, x.a); } assert.ok(C.won(s), `${lv.id} : en suivant 💡`); }
        }
    });
    await t('💡 hors du chemin : la marche pour rejoindre la solution, sinon le résolveur borné (≈ 700 ms), sinon un message honnête', () => {
        let slow = 0;
        for (const lv of L.filter(l => l.rank % 4 === 1)) {
            const s = C.parse(lv), first = C.unpack(lv.sol)[0];
            const other = ['u', 'd', 'l', 'r'].find(a => a !== first && C.next(s, a)); if (!other) continue;
            C.move(s, other);
            const t0 = Date.now(), h = C.hint(s, lv, {max: 150000, ms: 700}), ms = Date.now() - t0;
            assert.ok(h.a || h.none || h.unknown, `${lv.id}`); assert.ok(ms < 1500, `${lv.id} : ${ms} ms`); if (ms > 1000) slow++;
            if (h.a) { const r = C.move(s, h.a); assert.ok(r.moved, `${lv.id} : le conseil est jouable`); }
        }
        assert.ok(slow <= 3, `${slow} conseils lents`);
    });

    console.log('📦 Partie 2 · identifiants et records');
    await t('identifiants stables : « p2-cNN-RR » (chapitre, rang), uniques ; records « p2:<id> » ; empreinte des niveaux inchangée', () => {
        const ids = L.map(l => l.id); assert.equal(new Set(ids).size, 400);
        L.forEach(l => { assert.match(l.id, /^p2-c\d\d-\d\d$/); assert.equal(Number(l.id.slice(4, 6)), l.ch); assert.equal(Number(l.id.slice(7, 9)), l.rank); });
        assert.equal(L[0].id, 'p2-c01-01'); assert.equal(L[399].id, 'p2-c20-20');
        // la correspondance numérique (après les 560 niveaux de la partie 1) : 560 à 959, aller-retour
        assert.equal(C.NUM_BASE, 560); assert.equal(C.numOf('p2-c01-01'), 560); assert.equal(C.numOf('p2-c20-20'), 959); assert.equal(C.idOfNum(560 + 47), L[47].id);
        L.forEach(l => assert.equal(C.idOfNum(C.numOf(l.id)), l.id)); assert.equal(C.recordKey('p2-c03-07'), 'p2:p2-c03-07');
        assert.ok(C.NUM_BASE >= D.soko.count, `la partie 1 a ${D.soko.count} niveaux : les numéros de la partie 2 commencent après`);
        const fp = crypto.createHash('sha256').update(L.map(l => `${l.id}:${l.t}/${l.o}`).join('\n')).digest('hex').slice(0, 16);
        assert.equal(fp, FINGERPRINT, 'les niveaux ont changé : leurs records « p2:<id> » viseraient un autre niveau (changer d’identifiant, ou mettre à jour l’empreinte en connaissance de cause)');
    });

    console.log('📦 Partie 2 · l’écran (sans navigateur)');
    await t('app-jeu-cartons2.js : chapitres, niveaux, touches, règles des 13 mécanismes, dessin, brouillard, annuler, clés de record', () => {
        global.window = globalThis; globalThis.LCNDA_CARTONS2 = C;
        require(path.join(__dirname, '../assets/js/app-jeu-cartons2.js'));
        const U = globalThis.LCNDA_CARTONS2_UI; assert.ok(U);
        assert.equal(U.chapters().length, 20); assert.equal(U.levelsOfChapter(7).length, 20); assert.equal(U.recordKey('p2-c03-07'), 'p2:p2-c03-07');
        C.MECHS.forEach(m => { const h = U.rulesHtml(m); assert.ok(h.length > 60, m); assert.ok(U.MECH[m].tip, m); });
        assert.ok(U.chapterRulesHtml(18).includes('🛒'));
        // la bulle : au premier niveau d'un chapitre seulement
        assert.ok(U.tipHtml(U.start('p2-c05-01')).includes('🗄️')); assert.equal(U.tipHtml(U.start('p2-c05-02')), '');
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
    });

    console.log(failures ? `\n✗ ${failures} test(s) en échec` : '\n✓ tout est bon');
    process.exitCode = failures ? 1 : 0;
})();
const FINGERPRINT = '7bdf3df8bc204c0d'; // l'empreinte des 400 niveaux (identifiant, décor, objets)
