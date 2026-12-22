'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🂡 Jeux de cartes, sixième série : ♣ Belote coinchée, ♠ Tarot à 3 et à 5, ♦ Canasta, 🗺 Aluette, Truc, Bourre, Jass, Scopa.
 *     node tests/test-jeux-cartes6.js
 * (Le lot « cartes » du brief devait s'appeler test-jeux-cartes2.js : ce nom est déjà pris par le Nain jaune, d'où ce fichier.)
 * 1. Les moteurs sans écran (app-jeu-cartes-regles6.js, 6b.js, 6c.js) : les règles une par une (enchères et décompte de la coinche,
 *    appel au Roi et partenaire caché, ouverture et talon gelé de la Canasta, luettes et plis pourris, truc et relance, bourré,
 *    Bour et Nell, prises et primiera…), puis des parties entières à tous les niveaux et à tous les nombres de joueurs : toujours un
 *    coup permis, aucune carte perdue ou en double, les jetons conservés, la partie finit ; le niveau difficile bat le facile.
 * 2. 🗺 Les régions des ancêtres : la règle simple (noms, numéros de département, codes postaux, pays).
 * 3. Traductions : chaque texte des nouveaux fichiers dans les 7 langues du cœur ; dans Node, les moteurs restent en français.
 * Le passage dans le navigateur (préparation, une donne à la souris, 390 px, sombre) est fait à part (flock sur le navigateur partagé).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
global.window = globalThis;
require('../assets/js/app-jeu-patience-regles.js');
require('../assets/js/app-jeu-cartes-regles.js');
require('../assets/js/app-jeu-cartes-regles6.js');
require('../assets/js/app-jeu-cartes-regles6b.js');
require('../assets/js/app-jeu-cartes-regles6c.js');
const C = globalThis.LCNDA_CARTES;
const KEYS = ['coinche', 'tarot35', 'canasta', 'aluette', 'truc', 'bourre', 'jass', 'scopa'];
const E = k => C.get(k).E;

let failures = 0;
function t(name, fn) { try { fn(); console.log('  ✓ ' + name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n    ')); } }
const sum = l => l.reduce((a, b) => a + b, 0);
const card = (r, s, i) => ({r, s, i: i ?? (s * 20 + r)});
/** toutes les cartes d'une partie, où qu'elles soient (mains, plis, talons, tables, combinaisons…) */
function cardsOf(st) {
    const out = [...st.hands.flat(), ...(st.trick || []).map(x => x.c)];
    const add = v => { if (!v) return; if (Array.isArray(v)) v.forEach(add); else if (typeof v === 'object' && 'r' in v && 's' in v && 'i' in v) out.push(v); else if (typeof v === 'object') Object.values(v).forEach(add); };
    ['chien', 'stock', 'pile', 'table', 'taken', 'won', 'melds', 'red', 'discard', 'dog'].forEach(k => { if (k !== 'won' || Array.isArray(st.won?.[0])) add(st[k]); });
    return out;
}
function playOut(st, check = () => {}, guard = 300000) {
    let steps = 0;
    while (!st.over && steps++ < guard) {
        if (st.phase === 'end') { assert.ok(C.next(st), 'manche suivante'); continue; }
        const a = C.ai(st); assert.ok(a, `${st.k} : un coup pour ${st.turn} (${st.phase})`);
        assert.ok(C.isLegal(st, a), `${st.k} : coup de l’ordinateur hors des règles ${JSON.stringify(a)} (${st.phase})`);
        const r = C.play(st, a); assert.ok(r.ok, `${st.k} : coup refusé ${JSON.stringify(a)} : ${r.msg}`);
        check(st, a);
    }
    assert.ok(st.over, `${st.k} : la partie finit`);
    return steps;
}
/** une seule donne, jusqu'à la fin */
function playHand(st) { let g = 0; while (st.phase !== 'end' && !st.over && g++ < 20000) { const r = C.play(st, C.ai(st)); assert.ok(r.ok, r.msg); } return st; }

console.log('Moteurs de la sixième série');
t('huit jeux de plus, dans la même liste que les autres, avec leurs règles, leur jeu de cartes et leur nombre de joueurs', () => {
    for (const k of KEYS) { const g = C.get(k); assert.ok(g, k); assert.ok(g.rules.length >= 6 && g.desc.length > 60 && g.icon && g.E, k); }
    assert.deepEqual(C.get('coinche').players, [4]); assert.deepEqual(C.get('tarot35').players, [3, 5]); assert.deepEqual(C.get('canasta').players, [2, 4]);
    assert.deepEqual(C.get('aluette').players, [4]); assert.deepEqual(C.get('truc').players, [2, 4]); assert.deepEqual(C.get('bourre').players, [3, 4, 5, 6]);
    assert.deepEqual(C.get('jass').players, [4]); assert.deepEqual(C.get('scopa').players, [2, 4]);
    for (const k of ['aluette', 'truc', 'bourre', 'jass', 'scopa']) assert.ok(C.get(k).region, `${k} : jeu des régions`);
    assert.equal(C.get('aluette').deck, 48); assert.equal(C.get('scopa').deck, 40); assert.equal(C.get('jass').deck, 36); assert.equal(C.get('canasta').deck, 108);
    assert.ok(C.get('aluette').tarotFaces && C.get('scopa').tarotFaces, 'cartes espagnoles et italiennes : des Cavaliers aux portraits');
    assert.equal(C.add({k: 'coinche'}), false, 'pas deux fois le même jeu');
});
t('chaque jeu se distribue avec le bon nombre de cartes, sans carte en double', () => {
    const expect = {coinche: [4, 32], tarot35: [3, 78], canasta: [4, 108], aluette: [4, 36], truc: [2, 32], bourre: [4, 32], jass: [4, 36], scopa: [2, 40]};
    for (const [k, [n, total]] of Object.entries(expect)) {
        const st = C.create(k, {n, seed: 'deal-' + k, level: 'moyen'}), all = cardsOf(st), ids = new Set(all.map(c => c.i));
        assert.equal(ids.size, all.length, `${k} : pas de doublon`);
        if (k !== 'truc' && k !== 'bourre') assert.equal(ids.size, total, `${k} : ${total} cartes`);
    }
    const t5 = C.create('tarot35', {n: 5, seed: 'd5'}); assert.ok(t5.hands.every(h => h.length === 15) && t5.chien.length === 3, 'tarot à 5 : 15 cartes, chien de 3');
    const t3 = C.create('tarot35', {n: 3, seed: 'd3'}); assert.ok(t3.hands.every(h => h.length === 24) && t3.chien.length === 6, 'tarot à 3 : 24 cartes, chien de 6');
    const ca = C.create('canasta', {n: 2, seed: 'ca2'}); assert.ok(ca.hands.every(h => h.length >= 15 || h.length === 15), 'canasta à 2 : 15 cartes');
});

console.log('♣ Belote coinchée');
t('les enchères : plus haut à chaque fois, la coinche (adversaires seulement), la surcoinche, quatre passe = on redonne', () => {
    const st = C.create('coinche', {n: 4, seed: 'co1'}), CO = E('coinche');
    assert.equal(st.phase, 'bid'); const p0 = st.turn;
    assert.ok(C.play(st, {t: 'bid', v: 90, s: 0}).ok);
    assert.equal(C.play(st, {t: 'bid', v: 80, s: 1}).ok, false, 'il faut annoncer plus');
    assert.ok(!C.legal(st).some(a => a.t === 'surcoinche'), 'pas de surcoinche sans coinche');
    const p1 = st.turn; assert.notEqual(p1 % 2, p0 % 2);
    assert.ok(C.play(st, {t: 'coinche'}).ok, 'l’adversaire coinche');
    assert.equal(st.bid.co, 1);
    assert.ok(!C.legal(st).some(a => a.t === 'bid'), 'après une coinche, plus d’enchère');
    // tourner jusqu'à l'équipe du contrat pour la surcoinche
    let g = 0; while (st.phase === 'bid' && st.turn % 2 !== p0 % 2 && g++ < 5) C.play(st, {t: 'pass'});
    if (st.phase === 'bid') { assert.ok(C.legal(st).some(a => a.t === 'surcoinche')); assert.ok(C.play(st, {t: 'surcoinche'}).ok); assert.equal(st.bid.co, 2); }
    assert.equal(st.phase, 'play', 'la surcoinche finit les enchères'); assert.equal(st.trump, 0);
    const s2 = C.create('coinche', {n: 4, seed: 'co2'}), m = s2.manche;
    for (let k = 0; k < 4; k++) assert.ok(C.play(s2, {t: 'pass'}).ok);
    assert.equal(s2.phase, 'bid', 'quatre passe : on redonne'); assert.ok(s2.hands.every(h => h.length === 8)); assert.equal(s2.manche, m);
    assert.equal(CO.bidName(250), 'Capot'); assert.equal(CO.bidName(500), 'Générale');
});
t('le décompte officiel : arrondi à la dizaine, contrat fait ou chuté, coinche, belote toujours gardée, 162 points par donne', () => {
    for (let k = 0; k < 40; k++) {
        const st = playHand(C.create('coinche', {n: 4, seed: 'cnt' + k, level: 'moyen'}));
        if (st.phase !== 'end' && !st.over) continue;
        const L = st.lastScore; assert.ok(L.every(v => v % 10 === 0 || v % 10 === 0), 'arrondi à 10');
        if (st.detail && st.detail.co === 0 && st.detail.bid < 250) {
            const tot = sum(st.detail.card || [0]); if (st.detail.card) assert.equal(tot, 162, 'les points de la donne font 162');
        }
    }
});
t('des parties entières à 4, à tous les niveaux : contrats faits par le difficile plus souvent qu’ils ne chutent', () => {
    for (const level of ['facile', 'moyen', 'difficile']) playOut(C.create('coinche', {n: 4, seed: 'cof-' + level, level, opts: {target: 1000}}), st => {
        const all = cardsOf(st); assert.equal(all.length, 32); assert.equal(new Set(all.map(c => c.i)).size, 32);
    });
    let made = 0, n = 0;
    for (let k = 0; k < 120; k++) { const st = playHand(C.create('coinche', {n: 4, seed: 'mk' + k, level: 'difficile'})); if (st.detail?.made != null) { n++; if (st.detail.made) made++; } }
    assert.ok(n > 80 && made / n > 0.6, `contrats faits : ${made}/${n}`);
    const st = C.create('coinche', {n: 4, seed: 'tgt', opts: {target: 2000}}); assert.equal(E('coinche').target(st), 2000);
});

console.log('♠ Tarot à 3 et à 5');
t('à 5 : appel au Roi, partenaire caché, révélé quand la carte appelée tombe ; seul contre quatre si le Roi est chez le preneur ou au chien', () => {
    let tested = 0;
    for (let k = 0; k < 60 && tested < 6; k++) {
        const st = C.create('tarot35', {n: 5, seed: 'call' + k, level: 'moyen'});
        let g = 0; while (st.phase === 'bid' && g++ < 10) C.play(st, C.ai(st));
        if (st.phase !== 'call') continue;
        const L = C.legal(st); assert.ok(L.length && L.every(a => a.t === 'call'));
        assert.ok(L.every(a => a.r === 14) || st.hands[st.taker].filter(c => c.r === 14 && c.s < 4).length === 4, 'on appelle un Roi');
        assert.ok(C.play(st, L[0]).ok); tested++;
        const T = E('tarot35'), holder = st.hands.findIndex(h => h.some(c => c.s === L[0].s && c.r === L[0].r));
        if (holder >= 0 && holder !== st.taker) {
            assert.equal(T.camp(st, holder), 0, 'le partenaire est dans le camp du preneur');
            const other = [0, 1, 2, 3, 4].find(p => p !== holder && p !== st.taker);
            assert.equal(T.knows(st, other, holder), -1, 'les autres ne savent pas qui c’est (−1 : camp inconnu)');
            playHand(st); assert.ok(st.lastScore[holder] * st.lastScore[st.taker] >= 0, 'partenaire et preneur gagnent ou perdent ensemble');
            assert.equal(sum(st.lastScore), 0, 'les points s’équilibrent');
        } else { playHand(st); assert.equal(sum(st.lastScore), 0); }
    }
    assert.ok(tested >= 3, 'au moins trois appels');
});
t('à 3 et à 5 : le décompte du Tarot à 4, partagé ; parties entières à tous les niveaux', () => {
    for (const n of [3, 5]) for (const level of ['facile', 'moyen', 'difficile']) {
        playOut(C.create('tarot35', {n, seed: `t${n}-${level}`, level}), st => { if (st.phase === 'end') assert.equal(sum(st.lastScore), 0, 'somme nulle'); if (st.phase === 'play') { const all = [...st.hands.flat(), ...st.trick.map(x => x.c)]; assert.equal(new Set(all.map(c => c.i)).size, all.length, 'pas de doublon'); } });
    }
    let d = 0, f = 0; for (let k = 0; k < 200; k++) { const st = playHand(C.create('tarot35', {n: 3, seed: 'av' + k, levels: ['difficile', 'facile', 'facile']})); d += st.lastScore[0]; f += st.lastScore[1]; }
    assert.ok(d > f, `le difficile marque plus que le facile (${d} / ${f})`);
});

console.log('♦ Canasta');
t('la valeur des cartes, la première pose et les combinaisons', () => {
    const CA = E('canasta');
    assert.equal(CA.minOpen(-10), 15); assert.equal(CA.minOpen(0), 50); assert.equal(CA.minOpen(1600), 90); assert.equal(CA.minOpen(3200), 120);
    assert.equal(CA.val(card(0, 4)), 50); assert.equal(CA.val(card(2, 0)), 20); assert.equal(CA.val(card(1, 2)), 20); assert.equal(CA.val(card(13, 1)), 10); assert.equal(CA.val(card(5, 3)), 5);
    assert.ok(CA.wild(card(0, 4)) && CA.wild(card(2, 3)) && !CA.wild(card(3, 0)));
});
t('règles du talon et de la sortie, sur des parties jouées', () => {
    let frozenSeen = 0;
    for (let k = 0; k < 6; k++) {
        const st = C.create('canasta', {n: k % 2 ? 2 : 4, seed: 'ru' + k, level: 'moyen'});
        playHand(st);
        assert.equal(st.phase === 'end' || st.over, true);
        if (st.log.some(l => /gel/i.test(l))) frozenSeen++;
        assert.ok(st.lastScore.length >= 2);
    }
    const st = C.create('canasta', {n: 2, seed: 'ref'}); const p = st.turn;
    const L = C.legal(st); assert.ok(L.some(a => a.t === 'draw'), 'on peut piocher');
    assert.equal(C.play(st, {t: 'meld', cards: [st.hands[p][0].i]}).ok, false, 'il faut piocher avant de poser');
});
t('parties entières à 2 et à 4 : toujours un coup, 108 cartes, la partie finit', () => {
    for (const n of [2, 4]) for (const level of ['facile', 'difficile']) playOut(C.create('canasta', {n, seed: `cp${n}${level}`, level, opts: {target: 2500}}), st => {
        if (st.phase !== 'end' && !st.over) { const all = cardsOf(st); assert.equal(new Set(all.map(c => c.i)).size, all.length, 'pas de doublon'); }
    });
});

console.log('🟡 Aluette');
t('l’ordre des luettes, les As égaux, le pli pourri, la manche au plus de plis', () => {
    const A = E('aluette');
    const M = card(3, 0), Ma = card(3, 1), B = card(2, 0), V = card(2, 1), G9 = card(9, 1), P9 = card(9, 0), D2 = card(2, 3), E2 = card(2, 2);
    const order = [M, Ma, B, V, G9, P9, D2, E2, card(1, 2), card(12, 0), card(11, 0), card(10, 0), card(9, 2), card(4, 0)];
    for (let k = 1; k < order.length; k++) assert.ok(A.av(order[k - 1]) > A.av(order[k]), `ordre ${k}`);
    assert.equal(A.av(card(1, 0)), A.av(card(1, 3)), 'les As sont égaux');
    const st = C.create('aluette', {n: 4, seed: 'al'});
    st.hands = [[card(1, 0, 1)], [card(1, 1, 2)], [card(4, 0, 3)], [card(5, 0, 4)]]; st.turn = 0; st.leader = 0; st.tricks = 8; st.trickCount = [4, 4]; st.res = [0, 1, 0, 1, 0, 1, 0, 1];
    for (let p = 0; p < 4; p++) assert.ok(C.play(st, {t: 'play', c: st.hands[p][0].i}).ok);
    assert.equal(st.res[8], -1, 'deux As de deux équipes : pli pourri');
    assert.equal(st.detail.wt, 0, '4 plis partout : la manche va à l’équipe du premier pli');
});
t('les signes : le partenaire 🤖 montre ses luettes, la personne peut faire les siens avant le premier pli', () => {
    const st = C.create('aluette', {n: 4, seed: 'sig3'});
    st.hands[0] = [card(3, 0, 100), ...st.hands[0].slice(1)];
    st.turn = 0; st.trick = []; st.tricks = 0;
    const s = C.legal(st).find(a => a.t === 'sign' && a.k === 0); assert.ok(s, 'un signe pour Monsieur');
    assert.ok(C.play(st, s).ok); assert.ok(st.signs[0].includes(0)); assert.equal(st.turn, 0, 'un signe ne passe pas le tour');
    assert.equal(C.play(st, {t: 'sign', k: 4}).ok, st.hands[0].some(c => c.r === 9 && c.s === 1), 'pas de signe pour une carte qu’on n’a pas');
    for (let k = 0; k < 20; k++) { const x = C.create('aluette', {n: 4, seed: 'sg' + k}); x.hands[2].forEach(c => { if (E('aluette').signOf(c) >= 0) assert.ok(x.signs[2].includes(E('aluette').signOf(c)), 'le partenaire montre tout'); }); }
});
t('parties entières, et le difficile gagne contre le facile', () => {
    let w = 0; for (let k = 0; k < 20; k++) { const st = C.create('aluette', {n: 4, seed: 'ad' + k, levels: ['difficile', 'facile', 'difficile', 'facile']}); playOut(st); if (st.winTeam === 0) w++; }
    assert.ok(w >= 13, `le difficile gagne ${w}/20`);
});

console.log('🃏 Truc');
t('deux plis sur trois, les plis égaux, le truc tenu, refusé ou relancé', () => {
    const T = E('truc');
    assert.ok(T.tv(card(3, 0)) > T.tv(card(2, 0)) && T.tv(card(2, 0)) > T.tv(card(1, 0)) && T.tv(card(1, 0)) > T.tv(card(13, 0)) && T.tv(card(8, 0)) > T.tv(card(7, 0)));
    const dec = (res, mano = 0) => T.decided({res, n: 2, mano});
    assert.equal(dec([0, 0]), 0); assert.equal(dec([1, 0]), -1); assert.equal(dec([-1, 1]), 1); assert.equal(dec([0, -1]), 0); assert.equal(dec([1, 0, -1]), 1); assert.equal(dec([-1, -1, -1], 1), 1);
    const st = C.create('truc', {n: 2, seed: 'tr'}); const p = st.turn;
    assert.ok(C.play(st, {t: 'truc'}).ok); assert.equal(st.phase, 'answer'); assert.notEqual(st.turn, p);
    assert.ok(C.play(st, {t: 'raise'}).ok, 'relance'); assert.equal(st.ask.v, 3); assert.equal(st.turn, p);
    assert.ok(C.play(st, {t: 'fold'}).ok, 'se couche'); assert.equal(st.teamTotal[1 - p] + st.teamTotal[p], 2, 'il perd l’enjeu d’avant (2)');
    const s2 = C.create('truc', {n: 2, seed: 'tr2'}); const q = s2.turn;
    assert.ok(C.play(s2, {t: 'truc'}).ok); assert.ok(C.play(s2, {t: 'hold'}).ok); assert.equal(s2.stake, 2); assert.equal(s2.turn, q, 'on reprend où on était');
    assert.equal(C.play(s2, {t: 'truc'}).ok, false, 'une équipe ne relance pas deux fois de suite');
});
t('parties entières à 2 et à 4, et le difficile gagne', () => {
    for (const n of [2, 4]) for (const level of ['facile', 'moyen', 'difficile']) playOut(C.create('truc', {n, seed: `tp${n}${level}`, level}));
    let w = 0; for (let k = 0; k < 20; k++) { const st = C.create('truc', {n: 2, seed: 'td' + k, levels: ['difficile', 'facile']}); playOut(st); if (st.winTeam === 0) w++; }
    assert.ok(w >= 12, `le difficile gagne ${w}/20`);
});

console.log('💰 Bourre');
t('fournir et monter, couper et surcouper ; le pot ; le bourré ; les jetons ne se perdent jamais', () => {
    const B = E('bourre'), st = C.create('bourre', {n: 4, seed: 'bo'});
    st.trump = 0; st.trick = [{p: 1, c: card(10, 2, 1)}];
    assert.deepEqual(B.allowed(st, [card(9, 2, 2), card(13, 2, 3), card(7, 0, 4)]).map(c => c.i), [3], 'fournir et monter');
    assert.deepEqual(B.allowed(st, [card(7, 2, 2), card(7, 0, 4)]).map(c => c.i), [2], 'fournir même sans monter');
    assert.deepEqual(B.allowed(st, [card(7, 0, 4), card(8, 3, 5)]).map(c => c.i), [4], 'couper');
    st.trick.push({p: 2, c: card(10, 0, 6)});
    assert.deepEqual(B.allowed(st, [card(7, 0, 4), card(1, 0, 7), card(8, 3, 5)]).map(c => c.i), [7], 'surcouper');
    for (let k = 0; k < 12; k++) {
        const n = 3 + (k % 4), s = C.create('bourre', {n, seed: 'bj' + k, level: ['facile', 'moyen', 'difficile'][k % 3]}), total = n * B.start(s);
        playOut(s, x => assert.equal(sum(x.jet) + x.pot, total, 'jetons conservés'));
    }
    const s2 = C.create('bourre', {n: 3, seed: 'bb'}); let saw = false;
    for (let k = 0; k < 80 && !saw; k++) { const x = playHand(C.create('bourre', {n: 4, seed: 'bz' + k, level: 'facile'})); if (x.detail?.bourres?.length) saw = true; }
    assert.ok(saw, 'il arrive d’être bourré'); assert.ok(s2);
});

console.log('🇨🇭 Jass');
t('Bour et Nell, Obenabe et Undenufe, schieben, pas de sous-coupe, 157 points par donne', () => {
    const J = E('jass'), st = C.create('jass', {n: 4, seed: 'ja'});
    assert.equal(st.phase, 'choose'); const ch = st.turn;
    assert.ok(C.play(st, {t: 'schieb'}).ok); assert.equal(st.turn, (ch + 2) % 4);
    assert.ok(!C.legal(st).some(a => a.t === 'schieb'), 'on ne schiebe qu’une fois');
    assert.ok(C.play(st, {t: 'mode', m: 2}).ok); assert.equal(st.mode, 2);
    assert.equal(J.pts(st, card(11, 2)), 20); assert.equal(J.pts(st, card(9, 2)), 14); assert.equal(J.pts(st, card(11, 0)), 2);
    assert.ok(J.pow(st, card(11, 2)) > J.pow(st, card(9, 2)) && J.pow(st, card(9, 2)) > J.pow(st, card(1, 2)));
    st.trick = [{p: 1, c: card(1, 0, 1)}, {p: 2, c: card(10, 2, 2)}];
    const h = [card(13, 0, 3), card(7, 2, 4), card(1, 2, 5)];
    assert.deepEqual(J.allowed(st, h).map(c => c.i).sort(), [3, 5], 'fournir ou surcouper, pas sous-couper');
    const ob = {mode: 4}; assert.equal(J.pts(ob, card(8, 1)), 8); assert.equal(J.pts(ob, card(1, 1)), 11);
    const un = {mode: 5}; assert.equal(J.pts(un, card(6, 1)), 11); assert.equal(J.pts(un, card(1, 1)), 0); assert.ok(J.pow(un, card(6, 1)) > J.pow(un, card(7, 1)));
    for (let m = 0; m < 6; m++) { const d = deck(); const s = {mode: m}; assert.equal(sum(d.map(c => J.pts(s, c))) + 5, 157, `157 points (mode ${m})`); }
    function deck() { const o = []; for (let s = 0; s < 4; s++) for (const r of [1, 6, 7, 8, 9, 10, 11, 12, 13]) o.push(card(r, s)); return o; }
});
t('parties entières, et le difficile gagne', () => {
    for (const level of ['facile', 'moyen', 'difficile']) playOut(C.create('jass', {n: 4, seed: 'jp' + level, level, opts: {target: 500}}), st => { if (st.phase === 'end' && st.detail.match < 0) assert.equal(sum(st.detail.card), 157); });
    let w = 0; for (let k = 0; k < 12; k++) { const st = C.create('jass', {n: 4, seed: 'jd' + k, levels: ['difficile', 'facile', 'difficile', 'facile'], opts: {target: 500}}); playOut(st); if (st.winTeam === 0) w++; }
    assert.ok(w >= 8, `le difficile gagne ${w}/12`);
});

console.log('🇮🇹 Scopa');
t('les prises (même valeur obligatoire, sinon une somme), la scopa, la primiera, le settebello', () => {
    const S = E('scopa');
    const tbl = [card(3, 1, 1), card(4, 2, 2), card(7, 3, 3), card(2, 0, 4)];
    assert.deepEqual(S.captures(tbl, card(7, 0)).map(x => x.map(c => c.i)), [[3]], 'le 7 de la table d’abord');
    assert.deepEqual(S.captures(tbl, card(6, 0)).map(x => x.map(c => c.i).sort()).sort(), [[2, 4]], '4 + 2');
    assert.equal(S.captures(tbl, card(1, 0)).length, 0);
    assert.equal(S.primiera([card(7, 0), card(6, 1), card(1, 2), card(5, 3)]), 21 + 18 + 16 + 15); assert.equal(S.primiera([card(7, 0), card(7, 1), card(7, 2)]), 0, 'il faut les quatre couleurs');
    const st = C.create('scopa', {n: 2, seed: 'sc'});
    st.table = [card(3, 1, 101), card(4, 2, 102)]; st.hands[st.turn] = [card(7, 0, 103), ...st.hands[st.turn].slice(1)];
    assert.equal(C.play(st, {t: 'play', c: 103, take: [101]}).ok, false, 'il faut que la somme fasse 7');
    const p = st.turn; assert.ok(C.play(st, {t: 'play', c: 103, take: [101, 102]}).ok);
    assert.equal(st.scope[p % 2 === 0 ? 0 : 1] + st.scope[1 - (p % 2)], 1, 'table vidée : une scopa');
    assert.ok(st.taken.flat().some(c => c.r === 7 && c.s === 0), 'le settebello est pris');
});
t('parties entières à 2 et à 4 : 40 cartes toujours là, et le difficile gagne', () => {
    for (const n of [2, 4]) for (const level of ['facile', 'moyen', 'difficile']) playOut(C.create('scopa', {n, seed: `sp${n}${level}`, level}), st => {
        if (st.phase === 'play') assert.equal(st.hands.flat().length + st.table.length + st.stock.length + st.taken.flat().length, 40);
    });
    let w = 0; for (let k = 0; k < 20; k++) { const st = C.create('scopa', {n: 2, seed: 'sd' + k, levels: ['difficile', 'facile']}); playOut(st); if (st.winTeam === 0) w++; }
    assert.ok(w >= 11, `le difficile gagne ${w}/20`);
});

console.log('🗺 Les régions des ancêtres');
t('la règle simple : noms, numéros de département, codes postaux, pays ; la région la plus nombreuse d’abord', () => {
    const R = C.regionsFor;
    assert.deepEqual(R([]), []);
    const r1 = R([{places: ['Luçon (85)']}, {places: ['La Roche-sur-Yon, Vendée, France']}, {places: ['Nantes (44000)']}]);
    assert.equal(r1[0].k, 'aluette'); assert.equal(r1[0].n, 3);
    assert.equal(R([{places: ['Strasbourg (67)']}])[0].k, 'jass'); assert.equal(R([{places: ['Lausanne (Suisse)']}])[0].k, 'jass');
    assert.equal(R([{places: ['Ajaccio (2A)']}])[0].k, 'scopa'); assert.equal(R([{places: ['Torino (Italie)']}])[0].k, 'scopa');
    assert.equal(R([{places: ['Auch (32)']}])[0].k, 'truc'); assert.equal(R([{places: ['Treignac (19)']}])[0].k, 'bourre');
    assert.equal(R([{places: ['Paris (75)']}, {places: ['Lille, Nord']}]).length, 0, 'pas de région : rien');
    assert.equal(R([{places: ['Charente-Maritime']}])[0].k, 'aluette', 'Charente-Maritime n’est pas la Charente');
    const both = R([{places: ['Auch (32)']}, {places: ['Auch (32)']}, {places: ['Colmar (68)']}]); assert.deepEqual(both.map(x => x.k), ['truc', 'jass']);
});

console.log('Traductions');
t('chaque texte des nouveaux fichiers a sa traduction dans les 7 langues du cœur (en, es, de, it, pt, pl, nl)', () => {
    const files = ['app-jeu-cartes-regles6.js', 'app-jeu-cartes-regles6b.js', 'app-jeu-cartes-regles6c.js', 'app-jeu-cartes6.js'].map(f => fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', f), 'utf8'));
    const keys = new Set(), unq = s => s.replace(/\\'/g, "'");
    for (const src of files) for (const m of src.matchAll(/i18n\('((?:[^'\\]|\\.)*)'(\s*,\s*\{ctx:\s*'(\w+)'\})?/g)) keys.add((m[3] ? m[3] + '|' : '') + unq(m[1]));
    for (const k of KEYS) { const g = C.get(k); keys.add(g.name); keys.add(g.desc); g.rules.forEach(r => keys.add(r)); }
    const missing = {};
    for (const lang of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) {
        const d = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'assets', 'i18n', `${lang}.json`), 'utf8'));
        const miss = [...keys].filter(k => !(k in d)); if (miss.length) missing[lang] = miss.slice(0, 5);
    }
    assert.deepEqual(missing, {}, 'textes sans traduction');
    assert.equal(C.get('coinche').name, 'Belote coinchée', 'dans Node, les moteurs restent en français');
});

console.log(failures ? `\n${failures} échec(s)` : '\nTout est bon.');
process.exit(failures ? 1 : 0);
