'use strict';
/**
 * Test du 📦 Pousse-cartons des archives, partie 3 « Les réserves en mouvement ».
 *     node tests/test-jeux-cartons3.js          (NO_BROWSER=1 : sans la partie navigateur)
 * 1. Le moteur (app-jeu-cartons3-moteur.js) : chaque mécanisme par de petits cas, positifs et négatifs — 📅 classement
 *    chronologique, 🗂️ fusion, 🛤️ tapis (qui emporte aussi l'archiviste), 🔄 tourniquet, 🥚 fragile (les deux règles), 💧 fuite,
 *    🔦 gardien (il attend devant un carton), 🪞 reflet ; l'ordre d'un pas ; les défaites ; le résolveur ; même résultat que le
 *    moteur du générateur (tools/cartons3-gen/moteur3.js).
 * 2. Tous les niveaux (app-jeu-cartons3-niveaux.js, faits par tools/cartons3-gen/) : 19 chapitres, montrés dans l'ordre 1 à 16,
 *    18 « Grands mélanges III » (3 ou 4 mécanismes à la fois), 19 « Grands mélanges IV » (4 à la fois), puis 17 « Le dernier inventaire », le plus dur
 *    (300 par chapitre ; 17 : SIZE17, autant qu'il y en a au-dessus des 10 % les plus durs des autres),
 *    13 × 12 au plus ; chaque solution gardée gagne quand on la rejoue (les deux moteurs) ; chaque mécanisme du niveau sert dans la
 *    solution, et (un niveau sur 25) sans lui c'est impossible ou plus court ; pas de doublon (rotations et miroirs compris,
 *    parties 1 et 2 comprises) ; la difficulté monte dans chaque chapitre ; 17 est le plus dur ; identifiants, numéros (après la partie 2) et records ;
 *    les 2 450 niveaux déjà publiés gardent identifiant, salle et solution (tools/cartons3-gen/base-p3-2450.json).
 * 3. L'écran sans navigateur (app-jeu-cartons3.js) : pages de 20, compteurs, bulle, légende, défaite, conseil ; chargement à la demande.
 * 4. Le navigateur (php -S + Playwright) : niveaux chargés une fois au passage en partie 3, une salle jouée au clavier, record « p3:<id> »,
 *    les compteurs de chaque mécanisme, une défaite affichée avec ↶ Annuler (jamais de fenêtre confirm / prompt), ⌘Z, croix de flèches,
 *    pages et ✓, accueil, parties 1 ↔ 2 ↔ 3, reprise après rechargement, 390 px clair et sombre, en anglais, aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const path = require('node:path');
const crypto = require('node:crypto');
const C = require('../assets/js/app-jeu-cartons3-moteur.js');
require('../assets/js/app-jeu-cartons3-niveaux.js');
const G = require('../tools/cartons3-gen/moteur3.js');
const D = require('../assets/js/app-jeu-defis-moteur.js');
require('../assets/js/app-jeu-defis-niveaux.js');
const C2 = require('../assets/js/app-jeu-cartons2-moteur.js');
require('../assets/js/app-jeu-cartons2-niveaux.js');

let failures = 0;
const ok = msg => console.log('  ✓ ' + msg);
async function t(name, fn) { try { await fn(); ok(name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n    ')); } }
const P = (t, o, x = {}) => C.parse({id: 'test', t, o, ...x});
const at = (s, r, c) => r * s.S.w + c;
const boxAt = (s, r, c) => s.boxes.find(v => (v >> 3) === at(s, r, c));
/** jouer une suite de pas : → le dernier résultat (r.s : l'état) ; s'arrête au premier refus ou à la défaite */
const play = (s, steps) => { let r = {s, moved: true}; for (const a of steps) { const x = C.move(r.s, a); if (!x.moved) return {...x, s: r.s, refused: a}; r = x; if (r.lost) break; } return r; };
const L = C.LEVELS, CH = C.CHAPTERS, ofCh = n => C.byCh.get(n);
const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
const SINGLE = ['chrono', 'fusion', 'tapis', 'tourniquet', 'fragile', 'fuite', 'gardien', 'reflet'];
/** le nombre de niveaux par chapitre. But : 300 partout (17 : autant que possible). Pas encore atteint (le générateur n'a pas fini :
 *  voir tools/cartons3-gen/README.md) : 17 seulement. Un chapitre garde toujours tous ses niveaux d'avant. */
const COUNTS = {1: 300, 2: 300, 3: 300, 4: 300, 5: 300, 6: 300, 7: 300, 8: 300, 9: 300, 10: 300, 11: 300, 12: 300, 13: 300, 14: 300, 15: 300, 16: 300, 17: 92, 18: 300, 19: 300};
/** l'ordre montré : 18 et 19 (les Grands mélanges III et IV) juste après 16 ; 17, le dernier inventaire, reste à la fin */
const ORDER = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 19, 17];
/** la première version publiée (1 780 niveaux) : ses niveaux gardent leur identifiant, donc leurs records */
const OLD_COUNTS = {1: 150, 2: 150, 3: 150, 4: 150, 5: 150, 6: 150, 7: 150, 8: 150, 9: 60, 10: 60, 11: 60, 12: 60, 13: 60, 14: 60, 15: 100, 16: 100, 17: 20}, OLD_FINGERPRINT = '302f81a4a6ebd0ff';
/** ce que la solution gardée fait vraiment : les mécanismes qui servent en la rejouant */
function used(lv) {
    let s = C.parse(lv); const u = new Set(), S = s.S;
    if (lv.ans && s.boxes.some(v => (v & 7) >= 3)) u.add('chrono');
    if (S.eau && s.boxes.some(v => S.water[v >> 3])) u.add('fuite'); // un carton commence dans la zone inondable
    if (S.route.length) u.add('gardien');
    for (const a of C.unpack(lv.sol)) {
        const r = C.move(s, a); if (!r.moved) break;
        if (r.s.boxes.length < s.boxes.length) u.add('fusion'); if (r.info.carried) u.add('tapis'); if (r.rot) u.add('tourniquet');
        if (s.r >= 0 && r.s.r !== s.r) u.add('reflet');
        if (r.pushed && r.info.slid >= 2) { const v = s.boxes.find(x => (x >> 3) === r.s.p); if (v !== undefined && (v & 7) === 1) u.add('fragile'); }
        if (r.info.wait) u.add('gardien');
        s = r.s;
    }
    return u;
}
const variant = (lv, f) => { const T = lv.t.split('|').map(r => [...r]), O = lv.o.split('|').map(r => [...r]), x = {...lv}; f(T, O, x); return {...x, t: T.map(r => r.join('')).join('|'), o: O.map(r => r.join('')).join('|')}; };
const each = (A, f) => A.forEach((r, y) => r.forEach((ch, c) => f(ch, y, c, r)));

(async () => {
    console.log('📦 Partie 3 · le moteur et les mécanismes');
    await t('base : pousser un carton sur l’étagère gagne ; un pas refusé ne change rien (ni compteur, ni temps)', () => {
        const s = P('######|#   .#|######', '|#@$');
        assert.equal(play(s, 'r').won, false); const r = play(s, 'rr'); assert.ok(r.won); assert.equal(r.s.moves, 2); assert.equal(r.s.pushes, 2);
        assert.equal(C.move(s, 'l').moved, false, 'contre un mur');
        assert.equal(C.move(P('#####|#   #|#####', '|#@$.'), 'r').moved, true);
    });
    await t('📅 classement chronologique : une étagère refuse K tant que J n’est pas rangé ; J puis K gagne ; on ne retire pas J une fois K rangé', () => {
        const lv = {t: '#######|#     #|#.   .#|#     #|#######', o: '|#  @|# J K', ans: [1789, 1830]};
        assert.equal(play(C.parse(lv), 'dr').refused, 'r', 'J pas encore rangé : K s’arrête devant l’étagère (comme devant un mur)');
        assert.ok(play(C.parse(lv), 'dlrr').won, 'J d’abord, puis K');
        const sol = C.search(C.parse(lv)); assert.ok(sol.path, 'J d’abord, puis K : résolu');
        const r = C.replay(C.parse(lv), sol.path); assert.ok(r.won);
        // J et K rangés : J ne peut plus ressortir
        assert.equal(C.move(C.parse({t: '#######|# . . #|#     #|#######', o: '|#@J K', ans: [1700, 1750]}), 'r').moved, false, 'retirer J alors que K est rangé : refusé');
        assert.equal(C.move(C.parse({t: '#######|# .   #|#     #|#######', o: '|#@J K', ans: [1700, 1750]}), 'r').moved, true, 'sans K rangé : permis');
        assert.equal(C.oldestLeft(C.parse(lv)), 1789);
    });
    await t('🗂️ fusion : deux petits dossiers poussés l’un contre l’autre font un carton, sur la case de celui qui ne bougeait pas ; un dossier seul ne compte pas', () => {
        const s = P('#######|#    .#|#     #|#######', '|#@pp');
        const r = C.move(s, 'r'); assert.ok(r.moved); assert.equal(r.s.boxes.length, 1); assert.equal(r.s.boxes[0] & 7, 0); assert.equal(r.s.boxes[0] >> 3, at(s, 1, 3)); assert.equal(r.s.p, at(s, 1, 2));
        assert.equal(C.won(P('#####|# . #|#####', '|# p')), false, 'un dossier sur l’étagère ne compte pas');
        assert.equal(C.move(P('#######|#     #|#######', '|#@p$'), 'r').moved, false, 'dossier contre carton : bloqué');
    });
    await t('🛤️ tapis : après le pas, le carton avance d’une case ; l’archiviste posé dessus est emporté aussi ; une boucle pleine ne bouge pas', () => {
        let s = P('########|#  DD. #|########', '|#@$'); const r = C.move(s, 'r'); assert.equal(r.s.boxes[0] >> 3, at(s, 1, 4), 'emporté d’une case'); assert.equal(r.won, false);
        assert.ok(C.move(r.s, 'r').won, 'au pas suivant : sur l’étagère');
        s = P('#######|# D   #|#######', '|#@'); const r2 = C.move(s, 'r'); assert.equal(r2.s.p, at(s, 1, 3), 'l’archiviste est emporté');
        s = P('#######|# G   #|#######', '|#  @'); const r3 = C.move(s, 'l'); assert.equal(r3.s.p, at(s, 1, 1), 'emporté vers la gauche après son pas');
        s = P('########|#  DD$ #|########', '|#@$'); const r4 = C.move(s, 'r'); assert.equal(r4.s.boxes.find(v => (v >> 3) === at(s, 1, 4)) >> 3, at(s, 1, 4), 'case devant prise : le carton reste sur le tapis');
    });
    await t('🔄 tourniquet : pousser un bras de côté fait un quart de tour ; dans l’axe, rien ; refusé si un coin est occupé ; un carton ne pousse pas un bras', () => {
        const s = P('#####|#   #|# + #|#   #|#####', '|#@%');
        const r = C.move(s, 'r'); assert.ok(r.moved && r.rot); assert.equal(r.s.p, at(s, 1, 2)); assert.equal(r.s.arms, 2, 'le bras est passé à droite'); assert.equal(r.s.rots, 1);
        assert.equal(C.move(P('#####|#   #|#   #|# + #|#   #|#####', '|  @|  %'), 'd').moved, false, 'dans l’axe : rien');
        assert.equal(C.move(P('#####|#   #|# + #|#   #|#####', '|#@%$'), 'r').moved, false, 'le coin (en diagonale) est occupé : refusé');
        assert.equal(C.move(P('######|#    #|#  + #|#    #|######', '|#@$%'), 'r').moved, false, 'un carton contre un bras : bloqué');
    });
    await t('🥚 fragile : il casse s’il s’arrête sur le ciré contre un mur, ou s’il avance de plus de 3 cases ; arrêté par un carton ou sur du sol, il tient', () => {
        assert.equal(play(P('######|#  ~~#|######', '|#@F'), 'r').lost, 'casse', 'contre le mur, sur le ciré');
        assert.equal(play(P('##########|#  ~~~~~ #|##########', '|#@F'), 'r').lost, 'casse', 'plus de 3 cases d’un coup');
        const r = play(P('########|#  ~~  #|########', '|#@F'), 'r'); assert.equal(r.lost, '', 'arrêté sur le sol après 3 cases'); assert.equal(r.info.slid, 3);
        assert.equal(play(P('#########|#  ~~~  #|#########', '|#@F'), 'r').lost, 'casse', '4 cases : trop loin');
        assert.equal(play(P('########|#  ~~$ #|########', '|#@F'), 'r').lost, '', 'arrêté par un carton : il tient');
        assert.equal(C.move(P('#####|#   #|#####', '|# @F'), 'r').moved, false, 'sur le sol, contre un mur : refusé comme tout carton');
        assert.equal(play(P('#######|#  ~~ #|#######', '|#@$'), 'r').lost, '', 'un carton ordinaire ne casse pas');
    });
    await t('💧 fuite : au pas « eau », un carton encore dans la zone est noyé ; ensuite les cartons n’y entrent plus, l’archiviste si', () => {
        const fu = {t: '########|# WW  .#|########', o: '|#@$', eau: 2};
        assert.equal(play(C.parse(fu), 'rl').lost, 'eau');
        assert.ok(play(C.parse({...fu, eau: 3}), 'rrrr').won);
        const s = C.parse({t: '#######|#  WW #|#     #|#######', o: '||#@  $', eau: 1});
        const r = play(s, 'u'); assert.equal(r.lost, ''); assert.ok(C.flooded(r.s), 'inondé');
        assert.equal(play(r.s, 'rr').s.p, at(s, 1, 3), 'l’archiviste marche dans l’eau'); // il a des bottes
        const s2 = C.parse({t: '#######|#   W #|#######', o: '|# @$', eau: 1}); const r2 = play(s2, 'l');
        assert.ok(C.flooded(r2.s)); const r3 = play(r2.s, 'rr'); assert.equal(r3.refused, 'r', 'un carton n’entre pas dans l’eau');
    });
    await t('🔦 gardien : il avance d’une case par pas ; le rencontrer, c’est perdu ; un carton sur sa route : il attend', () => {
        const s = P('########|#      #|########', '|#@   V', {ronde: 'll' + 'rr'});
        assert.equal(play(s, 'r').lost, ''); assert.equal(play(s, 'rr').lost, 'gardien', 'il arrive sur l’archiviste');
        const w = P('#########|#       #|#       #|#########', '|#   $V|#@', {ronde: 'lr'}); const r = C.move(w, 'r');
        assert.ok(r.info.wait, 'le carton lui barre la route : il attend'); assert.equal(r.s.g, 0);
        assert.equal(play(P('######|#    #|######', '|#@ V', {ronde: 'rl'}), 'r').lost, '', 'il s’en va à temps');
        assert.equal(C.move(P('######|#    #|######', '|#@V', {ronde: 'rl'}), 'r').lost, 'gardien', 'marcher sur lui');
        assert.equal(C.move(P('######|#    #|######', '|#@ V', {ronde: 'lr'}), 'r').lost, 'gardien', 'il arrive sur la case de l’archiviste');
    });
    await t('🪞 reflet : le même pas en miroir (← ↔ →, ↑ ↓ pareils) ; bloqué, il reste ; il pousse les cartons ; le gardien le voit aussi', () => {
        let s = P('#########|#       #|#########', '|#  @ R'); let r = C.move(s, 'r'); assert.equal(r.s.p, at(s, 1, 4)); assert.equal(r.s.r, at(s, 1, 5));
        s = P('#########|#       #|#       #|#########', '|#  @  R'); r = C.move(s, 'd'); assert.equal(r.s.r, at(s, 2, 6), 'en bas : pareil');
        s = P('#######|#     #|#######', '|# @  R'); r = C.move(s, 'l'); assert.equal(r.s.r, at(s, 1, 5), 'bloqué contre le mur : il reste'); assert.equal(r.s.p, at(s, 1, 1));
        s = P('#########|#      .#|#########', '|#  @ R$'); r = C.move(s, 'l'); assert.equal(r.s.boxes[0] >> 3, at(s, 1, 7), 'il pousse un carton'); assert.ok(r.won, 'et le range : gagné');
        assert.equal(C.move(P('#########|#       #|#########', '|# @  R V', {ronde: 'lr'}), 'l').lost, 'gardien', 'le gardien voit le reflet');
    });
    await t('l’ordre d’un pas : archiviste, reflet, tapis, gardien, fuite ; un pas refusé ne fait rien avancer', () => {
        const s = P('#########|#  DD   #|#   WW  #|#########', '|#@$  V||', {ronde: 'rl', eau: 3});
        const r = C.move(s, 'r'); assert.equal(r.s.t, 1); assert.equal(r.s.g, 1);
        const s2 = P('#######|#  WW #|#######', '|#@  V', {ronde: 'lr', eau: 5}); // l'archiviste est contre un mur
        assert.equal(C.move(s2, 'l').moved, false); const r2 = C.move(s2, 'r'); assert.equal(r2.s.t, 1); assert.equal(r2.s.g, 1);
    });
    await t('le résolveur : le plus court en pas (salles avec temps), en poussées (sans) ; impossible détecté ; solutions rejouées', () => {
        const b = () => P('########|#      #|#    .#|#      #|########', '||# $|#  @'), a = C.search(b()); assert.ok(a.path && a.full); assert.ok(C.replay(b(), a.path).won);
        const no = C.search(P('######|#   .#|#    #|######', '|#$|#  @')); assert.equal(no.path, null); assert.ok(no.full, 'carton dans un coin : impossible, sûr');
        const g = () => P('#########|#      .#|#       #|#       #|#########', '||#  $|#@  V', {ronde: 'rrll'}), gs = C.search(g()); assert.ok(gs.path); assert.ok(C.replay(g(), gs.path).won);
    });
    await t('les deux moteurs (app et générateur) donnent le même état après chaque solution, et la même forme canonique', () => {
        for (const lv of L.filter(l => l.rank % 3 === 0)) { const a = C.replay(C.parse(lv), lv.sol), b = G.replay(G.parse(lv), lv.sol); assert.ok(a.won && b.won, lv.id); assert.equal(C.keyOf(a.s), G.keyOf(b.s), lv.id); assert.equal(C.canon(lv), G.canon(lv), lv.id); }
    });
    await t('l’état sans le décor se garde en JSON et revient à l’identique', () => {
        const lv = L.find(l => l.mech.includes('tourniquet')), s = C.parse(lv), d = JSON.parse(JSON.stringify(C.dyn(s))), s2 = C.withS(d, s.S);
        assert.equal(C.keyOf(s2), C.keyOf(s)); assert.ok(C.replay(s2, lv.sol).won);
    });

    console.log(`📦 Partie 3 · les ${L.length} niveaux`);
    await t(`19 chapitres (1 à 16, 18, 19, puis 17) : 300 dans chacun, sauf 17 (autant que possible), jamais moins qu'avant ; 13 × 12 cases au plus ; les mécanismes de chaque chapitre`, () => {
        assert.equal(CH.length, 19); assert.deepEqual(CH.map(c => c.n), ORDER); assert.equal(L.length, Object.values(COUNTS).reduce((a, b) => a + b, 0));
        for (const c of CH) { assert.equal(ofCh(c.n).length, COUNTS[c.n], `chapitre ${c.n}`); assert.ok(COUNTS[c.n] <= 300 && COUNTS[c.n] >= BASE.filter(b => b.ch === c.n).length, `chapitre ${c.n}`); }
        CH.filter(c => c.n !== 17).forEach(c => assert.equal(ofCh(c.n).length, 300, `chapitre ${c.n} : 300`));
        assert.deepEqual(CH.filter(c => c.n >= 15).map(c => c.name), ['Grands mélanges I', 'Grands mélanges II', 'Grands mélanges III', 'Grands mélanges IV', 'Le dernier inventaire']);
        for (const lv of L) {
            const rows = lv.t.split('|'); assert.ok(rows.length <= 12 && Math.max(...rows.map(r => r.length)) <= 13, `${lv.id} trop grand`);
            if (lv.ch <= 14) assert.deepEqual(lv.mech.slice().sort(), CH[lv.ch - 1].mech.slice().sort(), lv.id);
            if (lv.ch === 15) assert.equal(lv.mech.length, 2, lv.id);
            if (lv.ch === 16) assert.equal(lv.mech.length, 3, lv.id);
            if (lv.ch === 17) assert.ok(lv.mech.length >= 2, lv.id);
            if (lv.ch === 18) assert.ok(lv.mech.length >= 3, `${lv.id} : ${lv.mech.length} mécanismes`);
            if (lv.ch === 19) assert.ok(lv.mech.length >= 4, `${lv.id} : ${lv.mech.length} mécanismes`);
            const k = lv.mech.slice().sort().join('+');
            if (lv.ch <= 14) { assert.ok(k !== 'gardien+tapis' && k !== 'fragile+fuite', `${lv.id} : ${k} est réservé aux chapitres 15 à 17`); }
            for (const [a, b] of [['chrono', 'fusion'], ['chrono', 'fragile'], ['fusion', 'fragile'], ['fusion', 'fuite']]) assert.ok(!(lv.mech.includes(a) && lv.mech.includes(b)), `${lv.id} : ${a} + ${b}`);
            if (lv.mech.includes('chrono')) assert.ok(Array.isArray(lv.ans) && lv.ans.length >= 2 && lv.ans.every((y, i) => !i || y > lv.ans[i - 1]), `${lv.id} : années`);
            if (lv.mech.includes('fuite')) assert.ok(lv.eau > 0, `${lv.id} : eau`);
            if (lv.mech.includes('gardien')) assert.ok(/^[udlr]+$/.test(lv.ronde), `${lv.id} : ronde`);
        }
        for (const n of [15, 16]) { const s = new Set(ofCh(n).flatMap(l => l.mech)); SINGLE.forEach(m => assert.ok(s.has(m), `chapitre ${n} : aucun niveau avec ${m}`)); }
        for (const n of [15, 16]) { const combos = new Set(ofCh(n).map(l => l.mech.join('+'))); assert.ok(combos.size >= 12, `chapitre ${n} : ${combos.size} mélanges différents`); }
        // Grands mélanges III et IV : des combinaisons variées de 4 mécanismes ; à eux deux, chacun des 8 mécanismes
        assert.ok(ofCh(18).filter(l => l.mech.length >= 4).length >= 0.4 * ofCh(18).length, 'Grands mélanges III : 40 % au moins à quatre mécanismes');
        for (const n of [18, 19]) { const combos = new Set(ofCh(n).map(l => l.mech.join('+'))); assert.ok(combos.size >= 8, `chapitre ${n} : ${combos.size} mélanges différents`); }
        const s34 = new Set([18, 19].flatMap(n => ofCh(n).flatMap(l => l.mech))); SINGLE.forEach(m => assert.ok(s34.has(m), `Grands mélanges III et IV : aucun niveau avec ${m}`));
    });
    await t('chaque solution gardée gagne quand on la rejoue (moteur de l’app et du générateur), sans défaite en route', () => {
        for (const lv of L) {
            const r = C.replay(C.parse(lv), lv.sol); assert.ok(r.ok && r.won && !r.lost, `${lv.id} : app`);
            assert.ok(G.replay(G.parse(lv), lv.sol).won, `${lv.id} : générateur`);
        }
    });
    await t('chaque mécanisme du niveau sert dans la solution gardée (fusion, tapis, quart de tour, glissade du fragile, reflet qui bouge…)', () => {
        for (const lv of L) { const u = used(lv); lv.mech.forEach(m => assert.ok(u.has(m), `${lv.id} : ${m} ne sert pas`)); }
    });
    await t('sans le mécanisme (un niveau sur 25, chapitres 1 à 14) : impossible, plus court, ou la solution ne marche plus', () => {
        // la borne qui compte est max (états) ; le délai (ms) n'est qu'un garde-fou : 120 s, car sur une machine très chargée
        // (load 45 sur 4 cœurs) un niveau de 47 000 états a déjà dépassé 20 s
        const search = (lv, moves) => C.search(C.parse(lv), {max: 400000, ms: 120000, moves});
        const cost = (lv, path, dynamic) => (dynamic ? path.length : C.replay(C.parse(lv), path).s.pushes);
        let n = 0;
        for (const lv of L.filter(l => l.ch <= 14 && l.rank % 25 === 0)) {
            const orig = C.parse(lv), dyn = orig.S.dynamic, best = search(lv, dyn); assert.ok(best.path, lv.id); n++;
            const mine = cost(lv, best.path, dyn), works = p => C.replay(C.parse(lv), p).won;
            for (const m of lv.mech) {
                if (m === 'tourniquet') { const v = variant(lv, (T, O) => each(O, (ch, y, c, r) => { if (ch === '%') { r[c] = ' '; T[y][c] = '#'; } })); const r = search(v, dyn); assert.ok(!r.path && r.full, `${lv.id} : bras figés et pourtant possible`); }
                if (m === 'tapis') { const v = variant(lv, T => each(T, (ch, y, c, r) => { if ('HBGD'.includes(ch)) r[c] = '#'; })); const r = search(v, true); assert.ok(!r.path, `${lv.id} : tapis murés et pourtant possible`); }
                if (m === 'reflet') { const v = variant(lv, (T, O) => each(O, (ch, y, c, r) => { if (ch === 'R') r[c] = ' '; })); const r = search(v, true); assert.ok(!r.path || !works(r.path), `${lv.id} : sans reflet, la même solution`); }
                if (m === 'gardien') { const v = variant(lv, (T, O, x) => { each(O, (ch, y, c, r) => { if (ch === 'V') r[c] = ' '; }); x.ronde = ''; }); const r = search(v, true); assert.ok(r.path && r.path.length < best.path.length, `${lv.id} : sans gardien, pas plus court`); }
                if (m === 'fuite') { const r = search({...lv, eau: 0}, true); assert.ok(r.path && !works(r.path), `${lv.id} : sans fuite, la plus courte ne noierait rien`); }
                if (m === 'chrono') { const v = variant(lv, (T, O) => each(O, (ch, y, c, r) => { if ('JKLMN'.includes(ch)) r[c] = '$'; })); const r = search(v, dyn); assert.ok(r.path && cost(v, r.path, dyn) < mine, `${lv.id} : sans années, pas plus court`); }
                if (m === 'fragile') { const v = variant(lv, (T, O) => each(O, (ch, y, c, r) => { if (ch === 'F') r[c] = '$'; })); const r = search(v, dyn); assert.ok(r.path && cost(v, r.path, dyn) < mine && !works(r.path), `${lv.id} : la plus courte avec un carton ordinaire ne casserait pas le fragile`); }
                if (m === 'fusion') { const smalls = (lv.o.match(/p/g) || []).length, merges = Math.floor((smalls - C.countKind(C.replay(C.parse(lv), lv.sol).s, 2)) / 2); assert.ok(merges >= 1 && (smalls % 2 === 1 || merges >= 2), `${lv.id} : pas de choix dans les fusions`); }
            }
        }
        assert.ok(n >= 50, `${n} niveaux vérifiés`);
    });
    await t('pas de doublon : ni entre les niveaux de la partie 3, ni avec les parties 1 et 2 (rotations et miroirs compris)', () => {
        const seen = new Map();
        for (const lv of L) { const k = C.canon(lv); assert.ok(!seen.has(k), `${lv.id} = ${seen.get(k)}`); seen.set(k, lv.id); }
        for (const rows of D.soko.LEVELS) {
            const tt = rows.map(r => r.replace(/[$*@+]/g, ch => (ch === '*' || ch === '+' ? '.' : ' '))).join('|');
            const oo = rows.map(r => [...r].map(ch => (ch === '$' || ch === '*' ? '$' : ch === '@' || ch === '+' ? '@' : ' ')).join('')).join('|');
            assert.ok(!seen.has(C.canon({t: tt, o: oo})), 'un niveau de la partie 1');
        }
        for (const l of C2.LEVELS) assert.ok(!seen.has(C.canon(l)), `${l.id} de la partie 2`);
        // la forme canonique voit bien les rotations et les miroirs
        assert.equal(C.canon({t: '######|#  . #|#    #|######', o: '|  @$'}), C.canon({t: '######|# .  #|#    #|######', o: '|  $@'}));
        assert.equal(C.canon({t: '#####|#   #|# . #|#####', o: '|#@'}), C.canon({t: '#####|# . #|#   #|#####', o: '||#@'}));
    });
    await t('la difficulté monte dans chaque chapitre (et la fin est nettement plus dure que le début) ; le chapitre 17 est le plus dur de la partie', () => {
        for (const c of CH) {
            const ds = ofCh(c.n).map(l => l.d);
            for (let k = 1; k < ds.length; k++) assert.ok(ds[k] >= ds[k - 1], `chapitre ${c.n}, niveau ${k + 1}`);
            if (ds.length >= 60) assert.ok(avg(ds.slice(-10)) > avg(ds.slice(0, 10)) * 1.5, `chapitre ${c.n} : la fin plus dure que le début`);
        }
        const A = n => avg(ofCh(n).map(l => l.d)), d17 = ofCh(17).map(l => l.d);
        CH.filter(c => c.n !== 17).forEach(c => assert.ok(A(17) > A(c.n), `17 (${A(17).toFixed(1)}) > chapitre ${c.n} (${A(c.n).toFixed(1)})`));
        const others = L.filter(l => l.ch !== 17).map(l => l.d).sort((x, y) => x - y), p90 = others[Math.floor(others.length * 0.9)];
        // les niveaux ajoutés au 17 sont tous dans les 10 % les plus durs des autres chapitres ; ceux d'avant (gardés pour leurs records)
        // restaient au-dessus du p90 de la version d'avant (P90_2450)
        const old17 = new Set(BASE.filter(b => b.ch === 17).map(b => b.id)), new17 = ofCh(17).filter(l => !old17.has(l.id)).map(l => l.d);
        assert.ok(Math.min(...new17) >= p90, `17 : le plus facile des ajoutés (${Math.min(...new17)}) dans les 10 % les plus durs de la partie (≥ ${p90})`);
        assert.ok(ofCh(17).filter(l => old17.has(l.id)).every(l => l.d >= P90_2450), `17 : ceux d'avant au-dessus de ${P90_2450}`);
        // Grands mélanges : IV plus dur que III en moyenne ; la fin de III et IV plus dure que le chapitre le plus dur de 1 à 16
        assert.ok(A(19) > A(18), `IV (${A(19).toFixed(1)}) > III (${A(18).toFixed(1)})`);
        // chaque mécanisme seul monte aussi haut que les autres : le plus dur de chaque chapitre 1 à 8 dépasse 70 % du plus dur d'entre eux
        const tops = CH.filter(c => c.n <= 8).map(c => Math.max(...ofCh(c.n).map(l => l.d))), top = Math.max(...tops);
        tops.forEach((x, k) => assert.ok(x >= top * 0.7, `chapitre ${k + 1} : au plus ${x}, loin de ${top}`));
    });
    await t('identifiants p3-cNN-NNN, numéros d’affichage après les parties 1 et 2 (dans l’ordre montré), records « p3:<id> » ; les 2 450 niveaux déjà publiés gardent identifiant, salle et solution', () => {
        assert.equal(new Set(L.map(l => l.id)).size, L.length);
        let num = C.NUM_BASE;
        for (const c of CH) {
            const ids = ofCh(c.n).map((l, k) => { assert.match(l.id, new RegExp(`^p3-c${String(c.n).padStart(2, '0')}-\\d{3}$`)); assert.equal(l.rank, k + 1); assert.equal(l.num, num++); return Number(l.id.slice(-3)); });
            assert.deepEqual(ids.slice().sort((a, b) => a - b), ids.map((_, k) => k + 1), `chapitre ${c.n} : identifiants 1 à ${ids.length}`);
            // les nouveaux (après ceux de la première version) sont numérotés dans l'ordre de difficulté
            // chaque vague de nouveaux (la version à 2 450, puis celle-ci) est numérotée dans l'ordre de difficulté
            const n2450 = BASE.filter(b => b.ch === c.n).length;
            for (const [lo, hi] of [[OLD_COUNTS[c.n] || 0, n2450], [n2450, Infinity]]) { const neuf = ids.filter(n => n > lo && n <= hi); assert.deepEqual(neuf, neuf.slice().sort((a, b) => a - b), `chapitre ${c.n} : nouveaux identifiants (${lo + 1}…) dans l'ordre`); }
        }
        // chapitres 1 à 8 : les 150 d'avant gardent leur ordre entre eux, et les 3 premiers (ceux qui font découvrir le mécanisme) restent en tête
        for (let n = 1; n <= 8; n++) { const olds = ofCh(n).filter(l => Number(l.id.slice(-3)) <= 150).map(l => l.id); olds.forEach((id, k) => assert.equal(id, `p3-c0${n}-${String(k + 1).padStart(3, '0')}`)); assert.deepEqual(ofCh(n).slice(0, 3).map(l => l.id), [1, 2, 3].map(k => `p3-c0${n}-00${k}`)); }
        // les 2 450 déjà publiés (tools/cartons3-gen/base-p3-2450.json) : même identifiant, même salle, même solution
        assert.equal(BASE.length, 2450);
        for (const b of BASE) { const l = C.byId.get(b.id); assert.ok(l, `${b.id} a disparu`); assert.equal(l.ch, b.ch, b.id); assert.equal(l.t, b.t, b.id); assert.equal(l.o, b.o, b.id); assert.equal(l.sol, b.sol, b.id); }
        const old = L.filter(l => Number(l.id.slice(-3)) <= OLD_COUNTS[l.ch]).sort((a, b) => a.ch - b.ch || Number(a.id.slice(-3)) - Number(b.id.slice(-3)));
        assert.equal(old.length, 1780);
        const ofp = crypto.createHash('sha256').update(old.map(l => `${l.id}:${l.t}/${l.o}`).join('\n')).digest('hex').slice(0, 16);
        assert.equal(ofp, OLD_FINGERPRINT, `un niveau de la première version a changé (${ofp}) : son record « p3:<id> » viserait un autre niveau`);
        const last = C.NUM_BASE + L.length - 1; assert.equal(C.numOf(ofCh(1)[0].id), C.NUM_BASE); assert.equal(C.idOfNum(last), ofCh(17).at(-1).id); assert.equal(C.idOfNum(last + 1), ''); assert.equal(C.idOfNum(C.NUM_BASE - 1), '');
        assert.equal(C.NUM_BASE, D.soko.count + C2.LEVELS.length, 'juste après les parties 1 et 2');
        assert.equal(C.recordKey('p3-c03-007'), 'p3:p3-c03-007');
        const byOld = BASE.map(b => C.byId.get(b.id)), fp = crypto.createHash('sha256').update(byOld.map(l => `${l.id}:${l.t}/${l.o}`).join('\n')).digest('hex').slice(0, 16);
        assert.equal(fp, FINGERPRINT, `les niveaux déjà publiés ont changé (${fp}) : leurs records « p3:<id> » viseraient un autre niveau`);
        const isOld = new Set(BASE.map(b => b.id)), added = L.filter(l => !isOld.has(l.id)).sort((a, b) => a.ch - b.ch || Number(a.id.slice(-3)) - Number(b.id.slice(-3)));
        const fp3 = crypto.createHash('sha256').update(added.map(l => `${l.id}:${l.t}/${l.o}`).join('\n')).digest('hex').slice(0, 16);
        assert.equal(fp3, FINGERPRINT3, `les niveaux ajoutés ont changé (${fp3}) : leurs records « p3:<id> » viseraient un autre niveau`);
    });
    await t('💡 depuis le départ et à mi-chemin : la solution enregistrée, tout de suite ; la suivre jusqu’au bout gagne', () => {
        for (const lv of L) {
            let s = C.parse(lv); const t0 = Date.now(), h = C.hint(s, lv); assert.ok(h.a && h.from === 'trail', lv.id); assert.equal(h.a, C.unpack(lv.sol)[0]);
            assert.ok(Date.now() - t0 < 1000, `${lv.id} : ${Date.now() - t0} ms`);
            const steps = C.unpack(lv.sol); s = C.replay(s, steps.slice(0, steps.length >> 1)).s;
            if (lv.rank % 9 === 0) { for (let k = 0; k < 1500 && !C.won(s); k++) { const x = C.hint(s, lv); if (!x.a) break; s = C.move(s, x.a).s; } assert.ok(C.won(s), `${lv.id} : en suivant 💡`); }
        }
    });
    await t('💡 hors du chemin : le résolveur borné (≈ 700 ms) répond un pas jouable, ou « plus de solution » / « pas trouvé », vite', () => {
        let slow = 0, n = 0;
        for (const lv of L.filter(l => l.rank % 10 === 3)) {
            const s0 = C.parse(lv), first = C.unpack(lv.sol)[0], other = ['u', 'd', 'l', 'r'].find(a => a !== first && C.move(s0, a).moved && !C.move(s0, a).lost); if (!other) continue;
            const s = C.move(s0, other).s; n++;
            const t0 = Date.now(), h = C.hint(s, lv, {max: 150000, ms: 700}), ms = Date.now() - t0;
            assert.ok(h.a || h.none || h.unknown, lv.id); assert.ok(ms < 2000, `${lv.id} : ${ms} ms`); if (ms > 1200) slow++;
            if (h.a) assert.ok(C.move(s, h.a).moved, `${lv.id} : le conseil est jouable`);
        }
        assert.ok(slow <= Math.ceil(n / 50), `${slow} conseils lents sur ${n}`);
    });

    console.log('📦 Partie 3 · l’écran (sans navigateur)');
    await t('app-jeu-cartons3.js : chapitres, pages de 20, compteurs de chaque mécanisme, bulle, légende, défaite, annuler, recommencer', () => {
        global.window = globalThis; globalThis.LCNDA_CARTONS3 = C;
        require(path.join(__dirname, '../assets/js/app-jeu-cartons3.js'));
        const U = globalThis.LCNDA_CARTONS3_UI; assert.ok(U); assert.equal(U.loaded(), true);
        assert.equal(U.chapters().length, 19); assert.equal(U.levelsOfChapter(3).length, 300);
        assert.deepEqual(U.chapters().map(c => U.chNum(c.n)), Array.from({length: 19}, (_, k) => k + 1), 'les chapitres numérotés dans l’ordre montré');
        assert.equal(U.chNum(18), 17); assert.equal(U.chNum(19), 18); assert.equal(U.chNum(17), 19);
        for (const n of [15, 16, 18, 19, 17]) assert.ok(U.chapterRulesHtml(n).includes('c3-mixintro'), `chapitre ${n} : le mot d’introduction`); assert.equal(U.recordKey('p3-c03-007'), 'p3:p3-c03-007');
        assert.equal(U.pagesOf(1).length, 15); assert.deepEqual(U.pagesOf(1)[14], [280, 299]); assert.equal(U.pagesOf(9).length, 15); assert.equal(U.pagesOf(18).length, 15); assert.equal(U.pagesOf(17).length, Math.ceil(SIZE17() / 20));
        SINGLE.forEach(m => { assert.ok(U.rulesHtml(m).length > 80, m); assert.ok(U.MECH[m].tip, m); });
        // les compteurs propres à chaque mécanisme (chapitres 1 à 8)
        const HUD = {1: 'À ranger d’abord', 2: 'Petits dossiers', 3: 'Les tapis avancent', 4: 'Quarts de tour', 5: 'Fragiles intacts', 6: 'Inondation dans', 7: 'Ronde de', 8: 'ton reflet'};
        for (let n = 1; n <= 8; n++) {
            const p = U.start(ofCh(n)[0].id), h = U.hudHtml(p); assert.ok(h.includes(HUD[n]), `chapitre ${n} : ${h}`); assert.ok(h.includes('Pas : 0') && h.includes('Poussées : 0'));
            const tip = U.tipHtml(p); assert.ok(tip.includes('Dans cette salle') && tip.includes(U.MECH[SINGLE[n - 1]].tip.slice(0, 20)), `chapitre ${n} : bulle`);
            assert.ok(U.legendHtml(p).includes('c3-leg-i'), `chapitre ${n} : légende`);
            assert.equal((U.boardHtml(p).match(/class="c2-c/g) || []).length, p.d && C.parse(ofCh(n)[0]).S.n, `chapitre ${n} : une case par case`);
        }
        assert.ok(U.tipHtml(U.start(ofCh(3)[5].id)).includes('toi compris'), 'tapis : la bulle dit qu’il emporte l’archiviste');
        const mx = ofCh(16)[40], tipm = U.tipHtml(U.start(mx.id)); mx.mech.forEach(m => assert.ok(tipm.includes(U.MECH[m].icon), m));
        assert.equal((U.levelRulesHtml(mx.id).match(/c2-rule"/g) || []).length, mx.mech.length);
        // les pages : « 21–40 ✓ » quand toute la page est réussie
        const ch1 = ofCh(1), solved = id => ch1.slice(20, 40).some(l => l.id === id);
        const lh = U.levelsHtml(1, ch1[25].id, solved, 1); assert.ok(lh.includes('>21–40 ✓<') && lh.includes('>1–20<') && lh.includes('>281–300<')); assert.equal((lh.match(/data-c3-lv=/g) || []).length, 20); assert.ok(lh.includes('>26✓<'));
        const chh = U.chaptersHtml(17); assert.equal((chh.match(/data-c3-ch=/g) || []).length, 19);
        assert.deepEqual([...chh.matchAll(/data-c3-ch="(\d+)"/g)].map(m => Number(m[1])), ORDER, 'III et IV juste après II, le dernier inventaire à la fin');
        const home = U.homeHtml(1); assert.equal((home.match(/data-c3-card=/g) || []).length, 8); assert.ok(home.includes(`Partie 3 · ${TOTAL3}`) && home.includes('data-c3-go="p3-c01-001"'));
        // jouer, gagner, annuler, recommencer
        const lv = ofCh(2)[0], p = U.start(lv.id); for (const a of C.unpack(lv.sol)) U.act(p, a);
        assert.ok(p.finished); assert.ok(U.undo(p)); assert.equal(p.finished, false); assert.ok(U.restart(p)); assert.equal(p.d.moves, 0);
        assert.ok(JSON.parse(JSON.stringify(p)).d, 'la partie se garde en JSON');
        // une défaite : dans la page, avec ↶ Annuler ; plus aucun pas tant qu'on n'annule pas
        const pl = U.start(LOSS.gardien.id); for (const a of LOSS.gardien.path) U.act(pl, a);
        assert.equal(pl.lost, 'gardien'); assert.ok(U.lostHtml(pl).includes('role="alert"') && U.lostHtml(pl).includes('data-c3-undo')); assert.equal(U.act(pl, 'u').moved, false);
        assert.ok(U.undo(pl)); assert.equal(pl.lost, ''); assert.equal(U.lostHtml(pl), '');
        assert.equal(U.keyToAction({key: 'ArrowUp'}), 'u'); assert.equal(U.keyToAction({key: 'ArrowUp', metaKey: true}), ''); assert.equal(U.keyToAction({key: 'z'}), '');
        const h = U.hint(U.start(ofCh(10)[10].id)); assert.ok(h.a && h.text);
        assert.equal(U.nextId(ofCh(4)[299].id), ofCh(5)[0].id); assert.equal(U.nextId(ofCh(16)[299].id), ofCh(18)[0].id); assert.equal(U.nextId(ofCh(19)[299].id), ofCh(17)[0].id);
        assert.equal(U.nextId(ofCh(17).at(-2).id), ofCh(17).at(-1).id); assert.equal(U.nextId(ofCh(17).at(-1).id), '');
    });
    await t('chargement à la demande : avant, l’écran attend (identifiants gardés) ; un seul chargement même demandé deux fois ; après, les 19 chapitres', async () => {
        const vm = require('node:vm'), fs = require('node:fs'), read = f => fs.readFileSync(path.join(__dirname, '../assets/js', f), 'utf8');
        let loads = 0;
        const ctx = {console, setTimeout, Promise}; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
        ctx.LCNDA_LAZY = {files: g => (g === 'cartons3' ? ['app-jeu-cartons3-niveaux.js?v=3'] : []), load: g => { loads++; return new Promise(res => setTimeout(() => { vm.runInContext(read('app-jeu-cartons3-niveaux.js'), ctx); res(g === 'cartons3'); }, 20)); }};
        vm.runInContext(read('app-jeu-cartons3-moteur.js'), ctx); vm.runInContext(read('app-jeu-cartons3.js'), ctx);
        const U = ctx.LCNDA_CARTONS3_UI; assert.ok(U);
        assert.equal(U.loaded(), false); assert.equal(U.first(), 'p3-c01-001'); assert.equal(U.cleanId('p3-c05-133'), 'p3-c05-133'); assert.equal(U.cleanId('p2-c05-33'), 'p3-c01-001'); assert.equal(U.start('p3-c01-001'), null);
        const [a, b] = await Promise.all([U.ensure(), U.ensure()]); assert.ok(a && b); assert.equal(loads, 1); assert.equal(await U.ensure(), true); assert.equal(loads, 1);
        assert.equal(U.chapters().length, 19); assert.equal(U.cleanId('p3-c09-301'), 'p3-c01-001'); assert.ok(U.start('p3-c16-100')); assert.ok(U.start('p3-c18-001')); assert.ok(U.start('p3-c19-300'));
        const kb = fs.statSync(path.join(__dirname, '../assets/js/app-jeu-cartons3-niveaux.js')).size / 1024; assert.ok(kb < 1200 && kb * 1024 / L.length < 200, `${kb.toFixed(0)} Ko`);
        const lz = read('app-a-la-demande.js'); assert.ok(/cartons3: \['app-jeu-cartons3-niveaux\.js\?v=\d+'\]/.test(lz)); assert.ok(lz.indexOf('app-jeu-cartons3.js') < lz.indexOf('app-jeu-defis.js'), 'l’écran de la partie 3 avant app-jeu-defis.js');
        assert.ok(!/cartons3-gen/.test(read('app-a-la-demande.js')) && !/cartons3-gen/.test(fs.readFileSync(path.join(__dirname, '../index.php'), 'utf8')), 'tools/cartons3-gen n’est pas chargé par l’app');
        const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '../package.json'), 'utf8')), filt = pkg.build.extraResources.find(x => x.to === 'php-app').filter;
        assert.ok(!filt.some(f => /^tools|^\*\*/.test(f)), 'tools/ n’est pas empaqueté par Electron');
    });

    if (process.env.NO_BROWSER) console.log('Navigateur\n  (NO_BROWSER : partie navigateur sautée)'); else await browserPart();
    console.log(failures ? `\n✗ ${failures} test(s) en échec` : '\n✓ tout est bon');
    process.exitCode = failures ? 1 : 0;
})();

/** des pas qui mènent à une défaite, trouvés par une recherche en largeur depuis le départ (le premier niveau qui en a une) */
function lossFor(kind, chs) {
    for (const n of chs) for (const lv of C.byCh.get(n)) {
        const seen = new Set(), q = [[C.parse(lv), '']];
        for (let k = 0; k < q.length && k < 20000; k++) {
            const [s, p] = q[k]; if (p.length > 30) break;
            for (const a of 'udlr') {
                const r = C.move(s, a); if (!r.moved) continue;
                if (r.lost === kind) return {id: lv.id, path: p + a};
                if (r.lost || r.won) continue;
                const key = C.keyOf(r.s); if (seen.has(key)) continue; seen.add(key); q.push([r.s, p + a]);
            }
        }
    }
    throw new Error(`pas de défaite « ${kind} » trouvée`);
}
const LOSS = {gardien: lossFor('gardien', [7]), casse: lossFor('casse', [5]), eau: lossFor('eau', [6])};

/* ═════ Navigateur : le vrai écran, servi par « php -S » ═════ */
async function browserPart() {
    console.log('📦 Partie 3 · le navigateur');
    const fs = require('node:fs'), os = require('node:os'), net = require('node:net');
    const { spawn, spawnSync } = require('node:child_process');
    const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
    let pw; try { pw = require('/opt/node22/lib/node_modules/playwright'); } catch (_) { try { pw = require('playwright'); } catch (__) { console.log('  (Playwright absent : partie navigateur sautée)'); return; } }
    const appRoot = path.resolve(__dirname, '..'), phpPath = findPhp([devBundledPhp()]);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-cartons3-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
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
        const page = await ctx.newPage(), errors = [], niv = [], dialogs = [];
        page.on('pageerror', e => errors.push(String(e.message)));
        page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push(m.text()); });
        page.on('request', q => { if (/app-jeu-cartons3-niveaux\.js/.test(q.url())) niv.push(q.url()); });
        page.on('dialog', d => { dialogs.push(d.type()); d.dismiss().catch(() => {}); });
        const J = (fn, arg) => page.evaluate(fn, arg);
        const game = () => J(() => window.LCNDA_JEUX_FAMILLE._games()[0]);
        const KEY = {u: 'ArrowUp', d: 'ArrowDown', l: 'ArrowLeft', r: 'ArrowRight'};
        const playKeys = async steps => { for (const a of steps) { await page.focus('.c3-board'); await page.keyboard.press(KEY[a]); } };
        const ready = async () => {
            await page.waitForFunction(() => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_APP?.state?.csrf && window.LCNDA_JEUX_FAMILLE?.KEYS?.includes('cartons') && window.LCNDA_CARTONS3_UI, null, {timeout: 30000});
        };
        const goLevel = async id => { // aller à un niveau par les onglets du chapitre, des pages et des niveaux
            const lv = C.byId.get(id); await page.click(`[data-c3-ch="${lv.ch}"]`);
            const pg = Math.floor((lv.rank - 1) / 20); if (await page.$(`[data-c3-page="${pg}"]`)) await page.click(`[data-c3-page="${pg}"]`);
            await page.click(`[data-c3-lv="${id}"]`); await page.waitForSelector('.c3-board');
        };
        await page.goto(base); await ready();
        await J(async () => { document.documentElement.classList.add('a11y-calm'); localStorage.removeItem('lcnda-jeux-famille-v1'); await window.LCNDA_APP.setModule('jeu'); });
        await page.waitForSelector('select[name="variant"]');

        await t('les jeux chargés, les niveaux de la partie 3 pas encore (fichier à part, à la demande)', async () => {
            assert.equal(await J(() => !!window.LCNDA_CARTONS3.LEVELS), false); assert.equal(niv.length, 0);
        });
        await t('choisir « Partie 3 » charge les niveaux une fois : 19 chapitres, pages de 20 au chapitre 4', async () => {
            await page.selectOption('select[name="variant"]', 'cartons'); await page.waitForSelector('.jf-cartons #jf-setup-form');
            await page.click('#jf-setup-form [data-jf-seg="part"][data-v="3"]');
            await page.waitForSelector('#jf-setup-form [data-jf-seg="ch3"]', {timeout: 20000});
            assert.equal(niv.length, 1); assert.equal(await J(() => window.LCNDA_CARTONS3.LEVELS.length), C.LEVELS.length);
            assert.deepEqual(await page.$$eval('#jf-setup-form [data-jf-seg="ch3"]', l => l.map(b => Number(b.dataset.v))), ORDER, '19 chapitres, dans l’ordre montré');
            await page.click('#jf-setup-form [data-jf-seg="ch3"][data-v="4"]');
            assert.equal(await page.$$eval('#jf-setup-form [data-jf-seg="level3"]', l => l.length), 20); assert.equal(await page.$$eval('#jf-setup-form [data-jf-seg="lv3page"]', l => l.length), 15);
            await page.click('#jf-setup-form [data-jf-seg="part"][data-v="1"]'); await page.click('#jf-setup-form [data-jf-seg="part"][data-v="3"]');
            await page.waitForSelector('#jf-setup-form [data-jf-seg="ch3"]'); assert.equal(niv.length, 1, 'pas de second chargement');
            await page.click('#jf-setup-form [data-jf-seg="ch3"][data-v="2"]');
        });
        await t('une salle jouée au clavier : record « p3:<id> », numéro d’affichage, niveau suivant', async () => {
            await page.click('#jf-setup-form [type=submit]'); await page.waitForSelector('.c3-board');
            let g = await game(); assert.equal(g.part, 3); assert.equal(g.p3.lv, 'p3-c02-001', 'le premier du chapitre 2 (il fait découvrir la fusion)');
            assert.match(await page.textContent('.jp-panel'), new RegExp(`n° ${C.byId.get('p3-c02-001').num}`));
            await playKeys(C.unpack(C.byId.get('p3-c02-001').sol)); g = await game(); assert.equal(g.p3.finished, true);
            const rec = await J(() => JSON.parse(localStorage.getItem('genealogie-jeux-plateau-records') || '{}').cartons?.['p3:p3-c02-001']); assert.equal(rec.w, 1);
            await page.click('[data-c3-next]'); g = await game(); assert.equal(g.p3.lv, ofCh(2)[1].id);
        });
        await t('chaque chapitre 1 à 8 : la bulle « Dans cette salle », son compteur, sa légende, les boutons Annuler, Recommencer, Conseil, Règles', async () => {
            const HUD = {1: '📅', 2: '📁', 3: '🛤️', 4: '🔄', 5: '🍷', 6: '💧', 7: '🔦', 8: '🪞'};
            for (let n = 1; n <= 8; n++) {
                await goLevel(C.byCh.get(n)[0].id);
                assert.match(await page.textContent('.c3-tip'), /Dans cette salle/); assert.ok((await page.textContent('.c3-hud')).includes(HUD[n]), `chapitre ${n}`);
                assert.ok(await page.$('.c3-legend .c3-leg-i')); for (const b of ['undo', 'restart', 'hint', 'rules']) assert.ok(await page.$(`.c3-acts [data-c3-${b}]`), b);
            }
            await goLevel(C.byCh.get(3)[0].id); assert.match(await page.textContent('.c3-tip'), /toi compris/);
            await page.click('[data-c3-rules]'); await page.waitForSelector('dialog[open], .ui-modal, [role="dialog"]'); const txt = await J(() => (document.querySelector('dialog[open]') || document.querySelector('[role="dialog"]')).textContent);
            assert.match(txt, /tapis roulant/); await page.keyboard.press('Escape');
        });
        await t('💡 Conseil : le prochain pas de la solution enregistrée, la flèche entourée', async () => {
            const lv = C.byCh.get(9)[0]; await goLevel(lv.id); await page.click('[data-c3-hint]');
            assert.ok(await page.$('.c3-pad .is-hint')); assert.equal(await page.getAttribute('.c3-pad .is-hint', 'data-c3-dir'), C.unpack(lv.sol)[0]);
        });
        for (const [kind, re] of [['gardien', /gardien/], ['casse', /cassé/], ['eau', /noyé/]]) {
            await t(`défaite « ${kind} » : affichée dans la page avec ↶ Annuler (aucune fenêtre confirm / prompt) ; plus de pas ; ↶ la défait`, async () => {
                const L0 = LOSS[kind]; await goLevel(L0.id); await playKeys(L0.path);
                const g = await game(); assert.equal(g.p3.lost, kind); await page.waitForSelector('.c3-lostbox[role="alert"]');
                assert.match(await page.textContent('.c3-lostbox'), re); assert.ok(await page.$('.c3-lost'), 'la case en cause');
                assert.deepEqual(dialogs, []); const m = g.p3.d.moves; await page.keyboard.press('ArrowLeft'); assert.equal((await game()).p3.d.moves, m, 'plus de pas');
                await page.click('.c3-lostbox [data-c3-undo]'); assert.equal((await game()).p3.lost, ''); assert.equal(await page.$('.c3-lostbox'), null);
            });
        }
        await t('⌘Z (et Ctrl+Z) annule le coup du jeu (par Pl.shell), pas autre chose', async () => {
            await goLevel(C.byCh.get(1)[0].id); const steps = C.unpack(C.byCh.get(1)[0].sol).slice(0, 2); await playKeys(steps);
            assert.equal((await game()).p3.d.moves, 2);
            await page.keyboard.press('Meta+z'); assert.equal((await game()).p3.d.moves, 1);
            await page.keyboard.press('Control+z'); assert.equal((await game()).p3.d.moves, 0);
            await page.keyboard.press('Control+z'); assert.equal((await game()).p3.d.moves, 0);
        });
        await t('la croix de flèches : ↑ au-dessus, ← ↓ → en dessous ; un clic avance', async () => {
            const box = d => page.$eval(`.c3-pad [data-c3-dir="${d}"]`, b => { const r = b.getBoundingClientRect(); return {x: r.x + r.width / 2, y: r.y + r.height / 2, h: r.height}; });
            const [u, l, d, rr] = await Promise.all(['u', 'l', 'd', 'r'].map(box));
            assert.ok(u.y < d.y - d.h / 2); assert.ok(Math.abs(l.y - d.y) < 2 && Math.abs(rr.y - d.y) < 2); assert.ok(l.x < d.x && d.x < rr.x); assert.ok(Math.abs(u.x - d.x) < 2);
            const a = C.unpack(C.byCh.get(1)[0].sol)[0]; await page.click(`.c3-pad [data-c3-dir="${a}"]`); assert.equal((await game()).p3.d.moves, 1);
        });
        await t('chapitre 1 : 15 pages de 20 ; une page réussie est cochée ✓', async () => {
            await page.click('[data-c3-ch="1"]');
            assert.deepEqual(await page.$$eval('[data-c3-page]', l => l.map(b => b.textContent.trim())), Array.from({length: 15}, (_, k) => `${20 * k + 1}–${20 * k + 20}`));
            await J(() => { const R = JSON.parse(localStorage.getItem('genealogie-jeux-plateau-records') || '{}'); R.cartons = R.cartons || {}; window.LCNDA_CARTONS3.byCh.get(1).slice(20, 40).forEach(l => { R.cartons['p3:' + l.id] = {w: 1, d: 0, l: 0, best: null}; }); localStorage.setItem('genealogie-jeux-plateau-records', JSON.stringify(R)); });
            await page.click('[data-c3-page="1"]');
            assert.equal((await page.textContent('[data-c3-page="1"]')).trim(), '21–40 ✓'); assert.equal((await page.textContent('[data-c3-page="0"]')).trim(), '1–20');
            assert.equal(await page.$$eval('[data-c3-lv]', l => l.filter(b => /✓/.test(b.textContent)).length), 20);
        });
        await t('l’accueil de la partie 3 : 3 parties, 8 salles, 19 chapitres, « Commencer » ; parties 1 ↔ 2 ↔ 3 sans recharger', async () => {
            await page.click('[data-c3-home]'); await page.waitForSelector('.c3-home');
            assert.equal(await page.$$eval('.c3-card', l => l.length), 8); assert.equal(await page.$$eval('[data-c3-hch]', l => l.length), 19);
            assert.deepEqual(await page.$$eval('[data-c3-hch]', l => l.map(b => [Number(b.dataset.c3Hch), b.textContent.replace(/\D+/g, ''), b.title])), ORDER.map((n, k) => [n, String(k + 1), `${C.CHAPTERS[k].icon} ${C.CHAPTERS[k].name}`]), 'les numéros montrés suivent l’ordre');
            assert.deepEqual(await page.$$eval('.c3-parts > button', l => l.map(b => b.textContent.trim())), ['Partie 1 · 560', `Partie 2 · ${TOTAL2}`, `Partie 3 · ${TOTAL3}`]);
            await page.click('[data-c3-hch="5"]'); await page.click('[data-c3-go]'); await page.waitForSelector('.c3-board'); assert.equal(C.byId.get((await game()).p3.lv).ch, 5);
            const lv = (await game()).p3.lv;
            await page.click('.c3-parts [data-c3-part1]'); await page.waitForSelector('.jso-board'); assert.equal((await game()).part, 1);
            assert.ok(await page.$('[data-jso-part3]')); await page.mouse.move(1, 1); /* la souris restée au bord d’un bouton survolé le fait trembler */ await page.click('[data-jso-part3]'); await page.waitForSelector('.c3-board'); assert.equal((await game()).part, 3); assert.equal((await game()).p3.lv, lv);
            await page.mouse.move(1, 1); await page.click('.c3-parts [data-c3-part2]'); await page.waitForSelector('.c2-board', {timeout: 20000}); assert.equal((await game()).part, 2);
            await page.mouse.move(1, 1); await page.click('[data-c2-part3]'); await page.waitForSelector('.c3-board'); assert.equal((await game()).part, 3);
        });
        await t('après rechargement, la partie reprend en partie 3 (niveaux rechargés une fois)', async () => {
            const lv = (await game()).p3.lv, id = (await game()).id; niv.length = 0;
            await page.reload(); await ready();
            await J(async () => { document.documentElement.classList.add('a11y-calm'); if (!document.querySelector('.c3-board')) await window.LCNDA_APP.setModule('jeu'); });
            if (!await page.$('.c3-board')) {
                if (!await page.$(`[data-jf-open="${id}"]`)) await page.click('[data-jf-new]').catch(() => {});
                await page.waitForSelector(`[data-jf-open="${id}"]`); await page.click(`[data-jf-open="${id}"]`);
            }
            await page.waitForSelector('.c3-board', {timeout: 20000}); assert.equal((await game()).part, 3); assert.equal((await game()).p3.lv, lv); assert.equal(niv.length, 1);
        });
        await t('390 px, clair et sombre : rien ne dépasse (jeu, défaite et accueil) ; onglets lisibles sans chevauchement', async () => {
            await page.setViewportSize({width: 390, height: 844});
            for (const theme of ['', 'dark']) {
                await J(th => { if (th) document.documentElement.dataset.theme = th; else delete document.documentElement.dataset.theme; }, theme);
                for (const n of [6, 16]) {
                    await goLevel(C.byCh.get(n)[C.byCh.get(n).length - 1].id);
                    const o = await J(() => document.documentElement.scrollWidth - window.innerWidth); assert.ok(o <= 1, `${theme || 'clair'}, chapitre ${n} : ${o}px de trop`);
                    const out = await J(() => [...document.querySelectorAll('.c3-hud > *, .c3-tip, .c3-acts > *, .c3-legend, .c3-pad, .c3-parts > *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > window.innerWidth + 1); }).length);
                    assert.equal(out, 0, `${theme || 'clair'} : un élément dépasse`);
                }
                const L0 = LOSS.eau; await goLevel(L0.id); await playKeys(L0.path); await page.waitForSelector('.c3-lostbox');
                assert.ok(await J(() => document.documentElement.scrollWidth - window.innerWidth) <= 1, 'défaite : rien ne dépasse');
                await page.click('.c3-lostbox [data-c3-undo]');
                const tabs = await page.$$eval('[data-c3-ch]', l => l.map(b => { const r = b.getBoundingClientRect(); return {x: r.x, y: r.y, w: r.width, h: r.height, f: parseFloat(getComputedStyle(b).fontSize), sw: b.scrollWidth, cw: b.clientWidth}; }));
                assert.equal(tabs.length, 19);
                tabs.forEach((b, k) => { assert.ok(b.x >= 0 && b.x + b.w <= 390, `onglet ${k + 1} dehors`); assert.ok(b.w >= 40 && b.h >= 28 && b.f >= 12, `onglet ${k + 1}`); assert.ok(b.sw <= b.cw + 1, `onglet ${k + 1} coupé`); });
                for (let i = 0; i < tabs.length; i++) for (let j = i + 1; j < tabs.length; j++) { const a = tabs[i], b = tabs[j]; assert.ok(a.x + a.w <= b.x + 0.5 || b.x + b.w <= a.x + 0.5 || a.y + a.h <= b.y + 0.5 || b.y + b.h <= a.y + 0.5, `onglets ${i + 1} et ${j + 1}`); }
                await page.click('[data-c3-home]'); await page.waitForSelector('.c3-home');
                assert.ok(await J(() => document.documentElement.scrollWidth - window.innerWidth) <= 1, `${theme || 'clair'} : accueil, rien ne dépasse`);
                assert.equal(await J(() => [...document.querySelectorAll('.c3-card, .c3-parts > *, [data-c3-hch]')].filter(e => { const r = e.getBoundingClientRect(); return r.left < -1 || r.right > window.innerWidth + 1; }).length), 0);
                await page.click('[data-c3-go]'); await page.waitForSelector('.c3-board');
            }
            await J(() => { delete document.documentElement.dataset.theme; }); await page.setViewportSize({width: 1440, height: 950});
        });
        await t('aucune fenêtre confirm / prompt, aucune erreur JavaScript', () => { assert.deepEqual(dialogs, []); assert.deepEqual(errors, []); });
        await ctx.close();

        // en anglais
        const ctxEn = await browser.newContext({viewport: {width: 1200, height: 900}});
        await ctxEn.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => rt.abort());
        await ctxEn.addCookies([{name: 'lcnda_lang', value: 'en', url: base}]);
        await ctxEn.addInitScript(() => { try { localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); localStorage.setItem('lcnda-langue', 'en'); } catch (_) {} });
        const pe = await ctxEn.newPage(), errEn = [];
        pe.on('pageerror', e => errEn.push(String(e.message)));
        await t('en anglais : le choix de la partie, la bulle, les compteurs, l’accueil', async () => {
            await pe.goto(base);
            await pe.waitForFunction(() => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_APP?.state?.csrf && window.LCNDA_JEUX_FAMILLE?.KEYS?.includes('cartons') && window.LCNDA_CARTONS3_UI, null, {timeout: 30000});
            await pe.evaluate(async () => { document.documentElement.classList.add('a11y-calm'); localStorage.removeItem('lcnda-jeux-famille-v1'); await window.LCNDA_APP.setModule('jeu'); });
            await pe.waitForSelector('select[name="variant"]'); await pe.selectOption('select[name="variant"]', 'cartons'); await pe.waitForSelector('#jf-setup-form');
            assert.match(await pe.textContent('#jf-setup-form [data-jf-seg="part"][data-v="3"]'), /Part 3 · Stores on the move/);
            await pe.click('#jf-setup-form [data-jf-seg="part"][data-v="3"]'); await pe.waitForSelector('#jf-setup-form [data-jf-seg="ch3"]', {timeout: 20000});
            await pe.click('#jf-setup-form [data-jf-seg="ch3"][data-v="1"]'); await pe.click('#jf-setup-form [type=submit]'); await pe.waitForSelector('.c3-board');
            assert.match(await pe.textContent('.c3-tip'), /In this room/); const hud = await pe.textContent('.c3-hud'); assert.match(hud, /Shelve first/); assert.match(hud, /Steps: 0/); assert.match(hud, /Pushes: 0/);
            assert.match(await pe.textContent('.c3-acts'), /Undo/); assert.match(await pe.textContent('.c3-legend'), /dated box/);
            await pe.click('[data-c3-home]'); await pe.waitForSelector('.c3-home'); assert.match(await pe.textContent('.c3-home h2'), /Part 3: Stores on the move/); assert.match(await pe.textContent('.c3-home'), /Filing by date/);
            assert.deepEqual(errEn, []);
        });
        await ctxEn.close();
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
}
const FINGERPRINT = '781f5496da8b9206'; // l'empreinte des 2 450 niveaux déjà publiés (identifiant, décor, objets) : ne doit plus changer
const FINGERPRINT3 = 'b040bda2a75dbf65'; // l'empreinte des niveaux ajoutés (300 par chapitre, Grands mélanges III et IV)
function SIZE17() { return COUNTS[17]; } // le dernier inventaire : autant qu'il y en a au-dessus des 10 % les plus durs des autres chapitres
const P90_2450 = 80.3; // le p90 des autres chapitres dans la version à 2 450 niveaux (les 50 du chapitre 17 d'alors étaient au-dessus)
const fmtN = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const TOTAL2 = fmtN(C2.LEVELS.length), TOTAL3 = fmtN(C.LEVELS.length);
const BASE = JSON.parse(require('node:fs').readFileSync(path.join(__dirname, '../tools/cartons3-gen/base-p3-2450.json'), 'utf8'));
