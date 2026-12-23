'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🂡 Jeux de cartes, septième série : 🌍 les cartes des pays de la famille — 😉 Mus, 🇮🇹 Briscola, 🇩🇪 Skat, 🪵 Cribbage, 🇪🇸 Tute.
 *     node tests/test-jeux-cartes7.js
 * 1. Les règles une par une, écrites à la main (app-jeu-cartes-regles7.js et 7b.js).
 * 2. Des parties entières, à chaque nombre de joueurs, à chaque niveau et avec chaque variante : toujours un coup permis, toutes les cartes
 *    comptées à chaque coup, la partie finit ; même graine et mêmes coups : même partie ; le niveau difficile bat le facile.
 * 3. L'ordinateur ne triche pas : on échange entre elles les cartes qu'il ne voit pas, il joue exactement le même coup.
 * 4. La table sans écran (app-jeu-cartes7.js) : chaque réglage arrive dans la partie, une phrase et des boutons pour chaque coup possible,
 *    chaque carte, chaque signe et la planche du cribbage. Le passage dans le navigateur est fait à part.
 */
const assert = require('node:assert/strict');
global.window = globalThis;
for (const f of ['app-jeu-patience-regles.js', 'app-jeu-cartes-regles.js', 'app-jeu-cartes-regles6c.js', 'app-jeu-cartes-regles7.js', 'app-jeu-cartes-regles7b.js', 'app-jeu-cartes7.js']) require('../assets/js/' + f);
const C = globalThis.LCNDA_CARTES, X = globalThis.LCNDA_CARTES7, S7 = C.serie7, KEYS = ['mus', 'briscola', 'skat', 'cribbage', 'tute'], LEVELS = ['facile', 'moyen', 'difficile'], TOTAL = {mus: 40, briscola: 40, skat: 32, cribbage: 52, tute: 40};
const E = k => C.get(k).E, copie = x => JSON.parse(JSON.stringify(x)), sum = l => l.reduce((a, b) => a + b, 0);

let failures = 0;
const T0 = Date.now(), t = (name, fn) => { const d = Date.now(); try { const x = fn(); console.log(`  ✓ ${name}${x ? ` (${x})` : ''}${Date.now() - d > 1500 ? ` · ${((Date.now() - d) / 1000).toFixed(1)} s` : ''}`); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n    ')); } };
/** une carte des jeux latins, de skat ou de cribbage, d'après son rang et sa couleur */
const L40 = (r, s) => ({...S7.DECK40.find(c => c.r === r && c.s === s)}), C32 = (r, s) => ({...C.deck32().find(c => c.r === r && c.s === s)}), C52 = (r, s) => ({...C.deck52().find(c => c.r === r && c.s === s)});
const main = (f, txt) => txt.split(' ').map(x => { const [r, s] = x.split('.').map(Number); return f(r, s); });
const joue = (st, ...l) => l.forEach(a => { const r = C.play(st, a); assert.ok(r.ok, `${JSON.stringify(a)} refusé : ${r.msg || ''}`); });
/** toutes les cartes d'une partie, où qu'elles soient */
const cartes = st => [...st.hands.flat(), ...(st.trick || []).map(x => x.c), ...(st.rangee || []).map(x => x.c), ...(st.stock || []), ...(st.pris || []).flat(), ...(st.hors || []), ...(st.retourne ? [st.retourne] : []), ...(st.talon || []), ...(st.crib || [])];
const compte = st => { const l = cartes(st); assert.equal(l.length, TOTAL[st.k], `${st.k} : ${l.length} cartes`); assert.equal(new Set(l.map(c => c.i)).size, TOTAL[st.k], `${st.k} : une carte en double`); };
function partie(st, chaque = () => {}, garde = 6000) {
    let n = 0; compte(st);
    while (!st.over) { assert.ok(n++ < garde, `${st.k} : la partie ne finit pas`); if (st.phase === 'end') { assert.ok(C.next(st)); compte(st); continue; } const a = C.ai(st); assert.ok(a && C.isLegal(st, a), `${st.k} : ${JSON.stringify(a)} pas permis`); chaque(st, a); const r = C.play(st, a); assert.ok(r.ok, r.msg); compte(st); }
    return n;
}

console.log('La liste');
t('les cinq jeux sont dans la liste, avec leurs joueurs, leurs cartes et leurs règles', () => {
    const J = {mus: [4], briscola: [2, 3, 4], skat: [3], cribbage: [2], tute: [2, 3, 4]};
    for (const k of KEYS) { const g = C.get(k); assert.ok(g, k); assert.deepEqual(g.players, J[k]); assert.equal(g.deck, TOTAL[k]); assert.ok(g.rules.length >= 7 && g.desc.length > 60); }
    assert.equal(new Set(C.GAMES.map(g => g.k)).size, C.GAMES.length, 'pas de clé en double');
});
t('🗺 les régions : Bayonne, Naples, Leipzig en Saxe, Trois-Rivières, Buenos Aires', () => {
    const R = (...l) => C.regionsFor(l.map(x => ({places: [x]}))).map(x => x.k);
    assert.ok(R('Bayonne (64)').includes('mus')); assert.deepEqual(R('Naples (Italie)').filter(k => KEYS.includes(k)), ['briscola']); assert.ok(R('Leipzig, Saxe').includes('skat')); assert.ok(R('Trois-Rivières (Québec)').includes('cribbage'));
    assert.deepEqual(R('Buenos Aires').filter(k => KEYS.includes(k)).sort(), ['mus', 'tute']); assert.deepEqual(R('Uzerche (19)').filter(k => KEYS.includes(k)), []);
    assert.ok(R('Auch (32)').includes('truc') || !C.get('truc'), 'les régions du lot précédent marchent toujours');
});

console.log('😉 Mus');
/** une donne de mus avec des mains choisies ; Toi (0) est la main */
function donneMus(mains, opts = {}) {
    const st = C.create('mus', {seed: 'main', level: 'moyen', opts}); st.hands = mains.map(x => main(L40, x)); const pris = new Set(st.hands.flat().map(c => c.i)); assert.equal(pris.size, 16);
    st.stock = S7.DECK40.filter(c => !pris.has(c.i)).map(c => ({...c})); E('mus').montre(st); compte(st); assert.equal(st.turn, 0); return st;
}
const MAINS = ['12.0 12.1 7.0 4.0', '1.0 1.1 2.0 3.0', '10.0 11.0 6.0 5.0', '12.2 11.1 10.1 1.2']; // paires de rois (31) · paire d'as · rien (31) · 31 avec l'as
t('les quatre comparaisons : grande, petite, paires, jeu', () => {
    const G = E('mus'), h = x => G.lit(main(L40, x), true);
    assert.ok(h('12.0 12.1 7.0 4.0').g > h('12.2 11.1 10.1 1.2').g, 'grande : deux rois battent un roi'); assert.ok(h('1.0 1.1 2.0 3.0').p > h('12.2 11.1 10.1 1.2').p, 'petite : les plus petites');
    assert.equal(h('12.0 12.1 7.0 4.0').type, 1); assert.equal(h('5.0 5.1 5.2 1.0').type, 2); assert.equal(h('12.0 12.1 1.0 1.1').type, 3); assert.equal(h('5.0 5.1 5.2 5.3').type, 3, 'quatre pareilles : une double paire');
    assert.ok(h('4.0 4.1 5.0 5.1').pr > h('12.0 12.1 12.2 1.0').pr, 'la double paire bat trois rois'); assert.ok(h('4.0 4.1 4.2 1.0').pr > h('12.0 12.1 1.0 2.0').pr);
    const tot = {31: '10.0 11.0 6.0 5.0', 32: '10.0 11.0 7.0 5.0', 40: '10.0 11.0 12.0 10.1', 37: '10.0 11.0 12.0 7.0', 36: '10.0 11.0 12.0 6.0', 35: '10.0 11.0 12.0 5.0', 34: '10.0 11.0 12.0 4.0', 33: '10.0 11.0 12.0 3.0'}, ordre = [31, 32, 40, 37, 36, 35, 34, 33];
    for (const n of ordre) assert.equal(h(tot[n]).tot, n); ordre.slice(1).forEach((n, i) => assert.ok(h(tot[ordre[i]]).j > h(tot[n]).j, `${ordre[i]} bat ${n}`)); assert.equal(h('10.0 11.0 7.0 3.0').j, 0, '30 : pas de jeu');
});
t('quatre rois : un trois reste un trois ; huit rois : il vaut un roi, et un deux vaut un as', () => {
    const G = E('mus'), x = main(L40, '3.0 12.1 2.0 1.0'); assert.equal(G.lit(x, true).type, 0); assert.equal(G.lit(x, false).type, 3); assert.equal(G.lit(x, true).tot, 16); assert.equal(G.lit(x, false).tot, 22);
});
t('tout le monde passe : la grande et la petite valent 1, les paires et le jeu se comptent', () => {
    const st = donneMus(MAINS); joue(st, {t: 'cut'}); assert.equal(st.lance, 0);
    joue(st, ...Array(4).fill({t: 'pass'}), ...Array(4).fill({t: 'pass'})); assert.equal(st.lance, 2, 'les paires'); assert.deepEqual(st.paires, [true, true, false, false]);
    joue(st, {t: 'pass'}, {t: 'pass'}); assert.equal(st.lance, 3); assert.deepEqual(st.jeux, [true, false, true, true]); joue(st, {t: 'pass'}, {t: 'pass'}, {t: 'pass'});
    // grande : Toi (1) ; petite : Ouest (1) ; paires : Toi (1) ; jeu : 31 pour Toi, Nord et Est, à égalité la main gagne : Toi et Nord ont deux fois 31 (3 + 3)
    assert.deepEqual(st.marque, [8, 1]); assert.equal(st.phase, 'end'); assert.deepEqual(st.detail.lignes.map(x => [x.k, x.t, x.v]), [[0, 0, 1], [1, 1, 1], [2, 0, 1], [3, 0, 6]]);
});
t('miser, tenir, relancer, refuser : les points tout de suite, ou à la fin', () => {
    let st = donneMus(MAINS); joue(st, {t: 'cut'}, {t: 'bet', v: 2}, {t: 'no'}); assert.equal(st.turn, 3, 'le partenaire peut encore tenir'); joue(st, {t: 'no'}); assert.deepEqual(st.marque, [1, 0], 'refusé : 1 point tout de suite'); assert.equal(st.lance, 1);
    st = donneMus(MAINS); joue(st, {t: 'cut'}, {t: 'bet', v: 2}, {t: 'bet', v: 5}, {t: 'no'}, {t: 'no'}); assert.deepEqual(st.marque, [0, 2], 'une relance refusée donne la mise d’avant');
    st = donneMus(MAINS); joue(st, {t: 'cut'}, {t: 'bet', v: 4}, {t: 'yes'}); assert.deepEqual(st.marque, [0, 0], 'une mise tenue se compte à la fin'); joue(st, ...Array(4).fill({t: 'pass'}), {t: 'pass'}, {t: 'pass'}, {t: 'pass'}, {t: 'pass'}, {t: 'pass'}); assert.deepEqual(st.marque, [11, 1]);
});
t('hordago : tenu, toute la partie ; refusé, 1 point', () => {
    let st = donneMus(MAINS); joue(st, {t: 'cut'}, {t: 'ordago'}, {t: 'yes'}); assert.ok(st.over && st.winner === 0 && st.winTeam === 0 && st.marque[0] === 40);
    st = donneMus(MAINS); joue(st, {t: 'cut'}, {t: 'pass'}, {t: 'ordago'}, {t: 'no'}, {t: 'no'}); assert.ok(!st.over); assert.deepEqual(st.marque, [0, 1]);
});
t('« mus » : il faut les quatre ; chacun change de une à quatre cartes ; à égalité, le plus près de la main gagne ; personne n’a 31 : le point', () => {
    const st = donneMus(MAINS); joue(st, {t: 'mus'}, {t: 'mus'}, {t: 'mus'}, {t: 'mus'}); assert.equal(st.phase, 'jeter'); assert.equal(C.play(st, {t: 'discard', cards: []}).ok, false); assert.equal(C.play(st, {t: 'discard', cards: [st.hands[1][0].i]}).ok, false, 'pas les cartes d’un autre');
    const garde = st.hands[0].slice(0, 2).map(c => c.i); joue(st, {t: 'discard', cards: st.hands[0].slice(2).map(c => c.i)}); assert.ok(garde.every(i => st.hands[0].some(c => c.i === i))); assert.equal(st.hands[0].length, 4); compte(st);
    for (const p of [1, 2, 3]) joue(st, {t: 'discard', cards: st.hands[p].map(c => c.i)}); compte(st); assert.equal(st.phase, 'mus');
    const u = donneMus(['12.0 7.0 6.0 4.0', '12.1 7.1 6.1 4.1', '12.2 7.2 6.2 4.2', '12.3 7.3 6.3 4.3']); joue(u, {t: 'cut'}, ...Array(8).fill({t: 'pass'})); assert.equal(u.lance, 4, 'ni paire, ni 31 : le point'); joue(u, ...Array(4).fill({t: 'pass'})); assert.deepEqual(u.marque, [3, 0], 'tout est égal : la main gagne tout');
});
t('les signes sont toujours vrais, ceux de l’ordinateur comme ceux de la personne', () => {
    const st = donneMus(MAINS); assert.deepEqual(st.signes[0], []); assert.deepEqual(st.signes[1], [1], 'Ouest a deux as'); assert.deepEqual(st.signes[2], [4], 'Nord a 31');
    assert.equal(C.play(st, {t: 'sign', k: 1}).ok, false, 'pas deux as : signe refusé'); joue(st, {t: 'sign', k: 0}); assert.deepEqual(st.signes[0], [0]); assert.equal(st.turn, 0, 'un signe ne passe pas le tour');
});

console.log('🇮🇹 Briscola et 🇪🇸 tute');
/** une donne à la main : mains, atout, pioche vide ou non */
function donneL(k, n, mains, at, {retourne = null, stock = [], opts = {}, pris} = {}) {
    const st = C.create(k, {n, seed: 'main', opts}); st.hands = mains.map(x => main(L40, x)); st.at = at; st.retourne = retourne; st.montre = retourne; st.stock = stock; st.sus = mains.map(() => []); st.turn = st.leader = 0; st.trick = []; st.neuf = [];
    const vus = new Set([...st.hands.flat(), ...stock, ...(retourne ? [retourne] : [])].map(c => c.i)); st.hors = []; const reste = S7.DECK40.filter(c => !vus.has(c.i)).map(c => ({...c})); st.pris = pris ? pris(reste) : [reste, ...Array(n - 1).fill(0).map(() => [])]; compte(st); return st;
}
t('briscola : l’ordre As, 3, Roi, Cavalier, Valet, 7… ; on joue ce qu’on veut ; l’atout ramasse', () => {
    const st = donneL('briscola', 2, ['3.0 7.0 2.3', '12.0 1.1 4.3'], 3, {retourne: L40(5, 3), stock: main(L40, '6.0 6.1 6.2')}); joue(st, {t: 'play', c: L40(3, 0).i}); assert.equal(C.legal(st).filter(a => a.t === 'play').length, 3, 'aucune obligation');
    joue(st, {t: 'play', c: L40(12, 0).i}); assert.equal(st.lastTrick.winner, 0); assert.equal(st.lastTrick.pts, 14); assert.equal(st.hands[0].length, 3, 'chacun a pioché'); assert.equal(st.hands[1].length, 3);
    joue(st, {t: 'play', c: L40(7, 0).i}, {t: 'play', c: L40(4, 3).i}); assert.equal(st.lastTrick.winner, 1, 'un petit atout prend');
});
t('briscola : 61 points gagnent la donne, 60 à 60 ne marque rien ; à 3, sans le 2 de coupes', () => {
    const fin = a => { const st = donneL('briscola', 2, ['1.0', '2.0'], 3, {opts: {target: 3}, pris: r => { const v = c => S7.pts(c), l = r.slice().sort((x, y) => v(y) - v(x)), x = [], y = []; let s = 11; for (const c of l) if (s + v(c) <= a && v(c)) { x.push(c); s += v(c); } else y.push(c); assert.equal(s, a); return [x, y]; }}); joue(st, {t: 'play', c: L40(1, 0).i}, {t: 'play', c: L40(2, 0).i}); return st; };
    let st = fin(61); assert.deepEqual(st.detail.pts, [61, 59]); assert.deepEqual(st.marque, [1, 0]); st = fin(60); assert.deepEqual(st.marque, [0, 0]); assert.equal(st.phase, 'end');
    const trois = C.create('briscola', {n: 3, seed: 'z'}); assert.deepEqual(trois.hors.map(c => [c.r, c.s]), [[2, 1]]); compte(trois); assert.equal(C.create('briscola', {n: 4, seed: 'z'}).marque.length, 2, 'à quatre, deux équipes');
});
t('l’échange de la carte retournée : seulement avec la variante, après un pli gagné, avec le 7 d’atout', () => {
    for (const [k, opts, attendu] of [['briscola', {variante: 0}, false], ['briscola', {variante: 7}, true], ['tute', {}, true]]) {
        const st = donneL(k, 2, ['1.0 7.3 2.1', '4.0 5.1 6.1'], 3, {retourne: L40(12, 3), stock: main(L40, '6.0 5.0 4.1'), opts, pris: r => [[], r]}); assert.equal(C.legal(st).some(a => a.t === 'echange'), false, 'pas avant un pli gagné');
        joue(st, {t: 'play', c: L40(1, 0).i}, {t: 'play', c: L40(4, 0).i}); assert.equal(C.legal(st).some(a => a.t === 'echange'), attendu, `${k} ${JSON.stringify(opts)}`);
        if (attendu) { joue(st, {t: 'echange'}); assert.equal(st.retourne.r, 7); assert.ok(st.hands[0].some(c => c.r === 12 && c.s === 3)); compte(st); }
    }
});
t('tute : fournir, monter, couper, surcouper ; sinon ce qu’on veut', () => {
    const O = (h, pli, at) => S7.obligees(main(L40, h), pli.map((x, p) => ({p, c: L40(...x)})), at).map(c => `${c.r}.${c.s}`).sort();
    assert.deepEqual(O('1.0 4.0 2.3', [[12, 0]], 3), ['1.0'], 'on a plus fort : on monte'); assert.deepEqual(O('5.0 4.0 2.3', [[12, 0]], 3), ['4.0', '5.0'], 'on fournit seulement'); assert.deepEqual(O('5.1 4.1 2.3', [[12, 0]], 3), ['2.3'], 'on coupe');
    assert.deepEqual(O('5.1 2.3 1.3', [[12, 0], [7, 3]], 3), ['1.3'], 'on surcoupe'); assert.deepEqual(O('5.1 2.3 4.1', [[12, 0], [7, 3]], 3), ['2.3', '4.1', '5.1'], 'trop petit atout : on joue ce qu’on veut'); assert.deepEqual(O('1.0 4.0 2.3', [[12, 0], [7, 3]], 3), ['1.0', '4.0'], 'déjà coupé : pas besoin de monter');
});
t('tute : les annonces (40 avant 20, une par pli gagné) et dix pour le dernier pli', () => {
    const st = donneL('tute', 2, ['1.0 12.3 11.3 12.1 11.1', '2.0 4.1 5.1 6.1 7.1'], 3, {pris: r => [[], r]}); assert.ok(!C.legal(st).some(a => a.t === 'chante'), 'pas avant un pli gagné'); joue(st, {t: 'play', c: L40(1, 0).i}, {t: 'play', c: L40(2, 0).i});
    assert.deepEqual(C.legal(st).filter(a => a.t === 'chante').map(a => a.s), [3], 'les quarante d’abord'); joue(st, {t: 'chante', s: 3}); assert.ok(!C.legal(st).some(a => a.t === 'chante'), 'une seule par pli'); joue(st, {t: 'play', c: L40(12, 3).i}, {t: 'play', c: C.legal({...st, turn: 1}).find(a => a.t === 'play').c});
    joue(st, {t: 'chante', s: 1}); assert.deepEqual(st.annonces.map(x => x.v), [40, 20]); while (st.phase === 'play') joue(st, C.legal(st).find(a => a.t === 'play')); assert.equal(st.detail.dix, st.lastTrick.winner); assert.equal(sum(st.detail.pts), 120 + 10 + 60, 'cent vingt, dix du dernier pli et soixante d’annonces');
});
t('« Tute ! » : quatre rois ou quatre cavaliers gagnent la partie ; pas avec le réglage sans', () => {
    for (const [variante, ok] of [[1, true], [0, false]]) { const st = donneL('tute', 2, ['1.0 12.0 12.1 12.2 12.3', '2.0 4.1 5.1 6.1 7.1'], 3, {opts: {variante}, pris: r => [[], r]}); joue(st, {t: 'play', c: L40(1, 0).i}, {t: 'play', c: L40(2, 0).i}); assert.equal(C.legal(st).some(a => a.t === 'tute'), ok); if (ok) { joue(st, {t: 'tute', r: 12}); assert.ok(st.over && st.winner === 0); } }
});

console.log('🇩🇪 Skat');
/** une donne de skat à la main : le premier (Toi) prend à n et choisit son jeu */
function donneSkat(mains, talon, {val = 18, jeu, garde = false, opts = {}} = {}) {
    const st = C.create('skat', {seed: 'main', opts}); st.hands = mains.map(x => main(C32, x)); st.talon = main(C32, talon); compte(st); st.ench = {val, tient: 0, demande: 2, tour: 3, attend: false}; st.decl = 0; st.turn = 0; st.phase = 'skat';
    if (garde) joue(st, {t: 'main'}); else { const t2 = st.talon.map(c => c.i); joue(st, {t: 'prendre'}, {t: 'discard', cards: t2}); } if (jeu) joue(st, jeu); return st;
}
t('les valeurs : avec, sans, à la main, annoncé ; les cent vingt points du jeu', () => {
    const G = E('skat'), h = x => main(C32, x), V = (x, g, o) => G.valeurJeu(h(x), g, o).val; assert.equal(sum(C.deck32().map(G.sp)), 120);
    assert.equal(V('11.3 11.2 1.0 7.1', 0), 30, 'avec 2, plus 1 : 3 fois 10'); assert.equal(V('11.1 1.0 7.1', 0), 40, 'sans 3, plus 1 : 4 fois 10'); assert.equal(V('11.3 1.3', 3), 24, 'avec 1 : 2 fois 12'); assert.equal(V('11.3 11.2 11.0 11.1', 4), 120, 'grand avec 4 : 5 fois 24'); assert.equal(V('11.3 1.1', 1, {main: true}), 27, 'à la main : 3 fois 9');
    assert.deepEqual([[false, 0], [true, 0], [false, 3], [true, 3]].map(([m, an]) => V('7.0', 5, {main: m, an})), [23, 35, 46, 59], 'le null'); assert.deepEqual(G.matadors(h('11.3 11.2 11.0 11.1 1.0 10.0 12.0'), 0), {avec: true, n: 6}, 'les valets, puis l’As et le 10');
});
t('les enchères : celui qui écoute l’emporte à égalité ; tout le monde passe : on redonne, ou Ramsch', () => {
    let st = C.create('skat', {seed: 'e1'}); const v = st.ench.tient, d = st.ench.demande; assert.equal(st.turn, d); joue(st, {t: 'bid', v: 18}); assert.equal(st.turn, v); joue(st, {t: 'oui'}, {t: 'pass'}); assert.equal(st.turn, st.dealer); joue(st, {t: 'pass'}); assert.equal(st.decl, v, 'celui qui écoute joue'); assert.equal(st.phase, 'skat'); assert.equal(C.play(copie(st), {t: 'pass'}).ok, false);
    st = C.create('skat', {seed: 'e2'}); assert.equal(C.play(st, {t: 'bid', v: 19}).ok, false, '19 n’existe pas'); joue(st, {t: 'pass'}, {t: 'pass'}); assert.equal(st.ench.tour, 2); joue(st, {t: 'pass'}); assert.equal(st.phase, 'bid', 'on redonne'); assert.equal(st.manche, 1); compte(st);
    st = C.create('skat', {seed: 'e2', opts: {variante: 1}}); joue(st, {t: 'pass'}, {t: 'pass'}, {t: 'pass'}); assert.equal(st.jeu.g, E('skat').RAMSCH); assert.equal(st.decl, -1); assert.equal(st.phase, 'play');
});
t('fournir : les valets sont de la couleur d’atout, sauf au null', () => {
    const M = ['11.3 1.0 10.0 13.0 12.0 9.0 8.0 7.0 1.3 10.3', '11.0 1.2 10.2 13.2 12.2 9.2 8.2 7.2 1.1 10.1', '11.2 11.1 13.1 12.1 9.1 8.1 7.1 13.3 12.3 9.3'], T = '8.3 7.3';
    let st = donneSkat(M, T, {jeu: {t: 'jeu', g: 0, an: 0}}); joue(st, {t: 'play', c: C32(1, 0).i}); assert.deepEqual(C.legal(st).map(a => a.c), [C32(11, 0).i], 'à cœur, le valet de cœur est un atout : obligé'); joue(st, C.legal(st)[0]); assert.deepEqual(C.legal(st).map(a => a.c).sort(), [C32(11, 1).i, C32(11, 2).i].sort()); joue(st, {t: 'play', c: C32(11, 1).i}); assert.equal(st.lastTrick.winner, 1, 'le valet de cœurs bat celui de grelots, et l’As');
    st = donneSkat(M, T, {jeu: {t: 'jeu', g: 5, an: 0}}); joue(st, {t: 'play', c: C32(1, 0).i}); assert.deepEqual(C.legal(st).map(a => a.c), [C32(11, 0).i], 'au null, il est un cœur comme les autres'); joue(st, C.legal(st)[0]); assert.equal(C.legal(st).length, 10, 'pas de cœur : ce qu’on veut'); joue(st, C.legal(st)[0]); assert.equal(st.phase, 'end', 'le preneur a pris un pli : le null est perdu'); assert.deepEqual(st.marque, [-46, 0, 0]);
});
t('gagné : la valeur ; perdu ou enchère trop haute : le double ; les deux cartes de côté comptent', () => {
    const M = ['11.3 11.2 11.0 11.1 1.0 10.0 13.0 12.0 9.0 8.0', '1.1 10.1 13.1 12.1 9.1 8.1 7.1 1.2 10.2 13.2', '12.2 9.2 8.2 7.2 13.3 12.3 9.3 8.3 7.3 7.0'], T = '1.3 10.3', finis = st => { while (st.phase === 'play') joue(st, C.legal(st)[0]); return st; };
    let st = finis(donneSkat(M, T, {jeu: {t: 'jeu', g: 4, an: 0}})); assert.equal(st.detail.pts >= 90, true); assert.equal(st.detail.plis, 10); assert.equal(st.detail.val, 24 * (4 + 1 + 1 + 1), 'grand avec 4, 90 points et tous les plis : 7 fois 24'); assert.equal(st.marque[0], 168);
    st = finis(donneSkat(M, T, {jeu: {t: 'jeu', g: 4, an: 0}, val: 216})); assert.ok(st.detail.trop); assert.equal(st.marque[0], -432, 'enchère 216 : perdu, le double de 9 fois 24');
    assert.equal(donneSkat(M, T, {jeu: {t: 'jeu', g: 4, an: 0}}).talon.map(E('skat').sp).reduce((a, b) => a + b), 21, 'les deux cartes de côté : un As et un 10');
    st = finis(donneSkat(M, T, {garde: true, jeu: {t: 'jeu', g: 4, an: 3}})); assert.equal(st.detail.main, true); assert.equal(st.detail.val, 24 * 11, 'à la main, cartes sur table : 11 fois 24');
});

console.log('🪵 Cribbage');
t('compter une main : 29, 20, une couleur, le valet, le crib', () => {
    const G = E('cribbage'), h = x => main(C52, x), V = (x, r, crib = false) => { const a = h(x), b = h(r)[0], d = G.detaille(a, b, crib); assert.equal(sum(d.map(y => y.v)), G.vaut(a, b, crib)); return G.vaut(a, b, crib); };
    assert.equal(V('5.0 5.1 5.2 11.3', '5.3'), 29, 'la plus belle main'); assert.equal(V('5.0 5.1 4.0 3.0', '3.1'), 20, 'double suite double'); assert.equal(V('2.0 4.0 6.0 8.0', '10.1'), 4, 'quatre cœurs'); assert.equal(V('2.0 4.0 6.0 8.0', '10.0'), 5, 'cinq cœurs'); assert.equal(V('2.0 4.0 6.0 8.0', '10.1', true), 0, 'au crib il en faut cinq'); assert.equal(V('11.0 2.1 4.2 6.3', '8.0'), 1, 'le valet de la couleur retournée'); assert.equal(V('7.0 8.1 8.2 9.3', '1.0'), 12, 'sept, huit, huit, neuf et un as'); assert.equal(V('12.0 13.1 9.2 8.3', '6.0'), 2, 'neuf et six');
});
t('la pose : 15, 31, paires, suites dans le désordre', () => {
    const p = (...r) => { const l = r.map((x, i) => C52(x, i % 4)); return E('cribbage').pique(l, sum(l.map(E('cribbage').v10))).v; };
    assert.equal(p(7, 8), 2); assert.equal(p(10, 11, 1, 13), 2, 'trente et un'); assert.equal(p(6, 6), 2); assert.equal(p(4, 4, 4), 6); assert.equal(p(3, 3, 3, 3), 12); assert.equal(p(3, 5, 4), 3, 'suite dans le désordre'); assert.equal(p(2, 4, 3, 5), 4); assert.equal(p(3, 4, 4, 5), 0, 'une paire casse la suite'); assert.equal(p(4, 5, 6), 5, 'quinze et une suite'); assert.equal(p(5, 11), 2);
});
t('le crib, le valet retourné, « go », les fiches, et le compte dans l’ordre', () => {
    for (let k = 0, vu = 0; k < 400 && !vu; k++) { const st = C.create('cribbage', {seed: 'v' + k}); joue(st, C.ai(st)); joue(st, C.ai(st)); if (st.retourne.r === 11) { vu = 1; assert.equal(st.marque[st.dealer], 2, 'un valet retourné : 2 pour le donneur'); } else assert.deepEqual(st.marque, [0, 0]); assert.equal(st.crib.length, 4); assert.deepEqual(st.hands.map(h => h.length), [4, 4]); if (k === 399) assert.ok(vu); }
    const st = C.create('cribbage', {seed: 'go'}); st.hands = [main(C52, '10.0 13.1'), main(C52, '12.2 9.3')]; st.garde = copie(st.hands); st.crib = main(C52, '2.0 4.1 6.2 8.3'); st.retourne = C52(9, 0); st.phase = 'play'; st.turn = 0; st.dealer = 1; const vus = new Set(cartes({...st, stock: []}).map(c => c.i)); st.stock = C.deck52().filter(c => !vus.has(c.i)); compte(st);
    joue(st, {t: 'play', c: C52(10, 0).i}, {t: 'play', c: C52(12, 2).i}, {t: 'play', c: C52(13, 1).i}); assert.equal(st.marque[0], 1, '30 : personne ne peut suivre, 1 point'); assert.equal(st.compte, 0); joue(st, {t: 'play', c: C52(9, 3).i}); assert.equal(st.phase, 'end'); assert.deepEqual(st.detail.mains.map(m => [m.p, m.crib]), [[0, false], [1, false], [1, true]], 'd’abord celui qui n’a pas donné, puis le donneur, puis son crib');
    for (const p of [0, 1]) assert.equal(st.fiches[p][1], st.marque[p]);
});
t('on gagne aussitôt, même au milieu du compte ; l’ancienne règle à cinq cartes', () => {
    const st = C.create('cribbage', {seed: 'fin', opts: {target: 61}}); st.marque = [60, 60]; st.total = [60, 60]; while (!st.over && st.phase !== 'end') joue(st, C.ai(st)); assert.ok(st.over); assert.ok(st.marque[st.winner] >= 61 && st.marque[1 - st.winner] === 60);
    const c = C.create('cribbage', {seed: 'cinq', opts: {variante: 5}}); assert.deepEqual(c.hands.map(h => h.length), [5, 5]); assert.equal(c.marque[1 - c.dealer], 3, 'trois points de départ'); joue(c, C.ai(c)); joue(c, C.ai(c)); assert.deepEqual(c.hands.map(h => h.length), [3, 3]);
});

console.log('Des parties entières');
const VARIANTES = {mus: [{}, {variante: 8, target: 30}], briscola: [{}, {variante: 7, target: 1}, {target: 3, fr: true}], skat: [{target: 3}, {variante: 1, target: 9, pays: true}], cribbage: [{}, {variante: 5, target: 61}], tute: [{}, {variante: 0, target: 202, pays: true, fr: true}]};
for (const k of KEYS) t(`${C.get(k).name} : à chaque nombre de joueurs, à chaque niveau, avec chaque variante, toutes les cartes comptées à chaque coup`, () => {
    let parties = 0, coups = 0;
    for (const n of C.get(k).players) for (const level of LEVELS) for (const [i, opts] of VARIANTES[k].entries()) {
        const st = C.create(k, {n, level, seed: `p${n}${i}`, opts}); coups += partie(st); parties++; assert.ok(st.winner >= 0 && (n === 4) === (st.winTeam != null)); if (k === 'skat') assert.ok(st.manche >= opts.target); else assert.ok(Math.max(...st.marque) >= E(k).target(st) || st.detail?.tute != null || st.manche >= 40, JSON.stringify(st.marque));
    }
    return `${parties} parties, ${coups} coups`;
});
t('même graine et mêmes coups : la même partie, à la carte près', () => { for (const k of KEYS) { const n = C.get(k).def, f = () => { const st = C.create(k, {n, seed: 'pareil', opts: VARIANTES[k][0]}); partie(st); return JSON.stringify(st); }; assert.equal(f(), f(), k); } });
t('la partie se garde et se reprend (texte JSON) sans rien changer', () => { for (const k of KEYS) { let st = C.create(k, {seed: 'json', opts: VARIANTES[k][0]}); const u = copie(st); for (let i = 0; i < 40 && !st.over; i++) { for (const x of [st, u]) if (x.phase === 'end') C.next(x); else C.play(x, C.ai(x)); st = copie(st); assert.deepEqual(st, copie(u)); } } });

console.log('L’ordinateur');
/** les cartes que p ne voit pas, mélangées entre leurs cachettes (sans toucher à ce que tout le monde sait) ; rs : le même tirage au sort que lui */
function brouille(st, p, Rr) {
    const u = copie(st), su = new Set((u.sus || []).flat()), ouvert = u.k === 'skat' && u.jeu?.an === 3 ? u.decl : -1, miennes = new Set((u.jete?.[p] || []).concat(u.jetees?.[p] || [])), lieux = [];
    const cache = (l, ok = () => true) => l?.forEach((c, i) => { if (ok(c)) lieux.push([l, i]); });
    u.hands.forEach((h, q) => { if (q !== p && q !== ouvert) cache(h, c => !su.has(c.i)); }); cache(u.stock); if (u.k === 'mus') cache(u.pris[0], c => !miennes.has(c.i)); if (u.k === 'skat' && u.vuTalon !== p) cache(u.talon); if (u.k === 'cribbage') cache(u.crib, c => !miennes.has(c.i));
    const l = S7.shuffle(lieux.map(([a, i]) => a[i]), Rr); lieux.forEach(([a, i], j) => { a[i] = l[j]; });
    if (u.k === 'mus') { u.signes = u.signes.map((x, q) => (q % 2 === p % 2 ? x : [])); u.jete = u.jete.map((x, q) => (q === p ? x : [])); } // les signes de l'autre équipe, et ce que les autres ont jeté : effacés
    if (u.k === 'cribbage') { u.garde = null; u.jetees[1 - p] = []; } return u;
}
t('il ne triche jamais : les cartes qu’il ne voit pas changent de place, il joue le même coup', () => {
    let n = 0, bouge = 0; const Rr = globalThis.LCNDA_PATIENCES.rng('brouille');
    for (const k of KEYS) for (const joueurs of C.get(k).players) for (const level of LEVELS) { const st = C.create(k, {n: joueurs, level, seed: 'triche' + level, opts: VARIANTES[k][1]}); let c = 0; partie(st, (s, a) => { if (c++ % 3 || c > 210) return; const u = brouille(s, s.turn, Rr); u.rs = s.rs - 1; compte(u); if (JSON.stringify(u.hands) !== JSON.stringify(s.hands)) bouge++; assert.deepEqual(C.ai(u), a, `${k} ${level} ${s.phase}`); n++; }); }
    assert.ok(bouge > n * .7); return `${n} coups vérifiés`;
});
/** des parties entre deux niveaux, chacun commençant à son tour ; à trois, un seul fort contre deux */
function duel(k, n, fort, faible, parties, opts) { let g = 0, r = 0; for (let i = 0; i < parties; i++) { const place = i % n, levels = Array.from({length: n}, (_, p) => ((n === 4 ? p % 2 === place % 2 : p === place) ? fort : faible)), st = C.create(k, {n, levels, seed: `d${i}`, opts}); partie(st); r += 1 / (n === 4 ? 2 : n); if (st.winner === (n === 4 ? place % 2 : place)) g++; } return [g, r, parties]; }
for (const [k, n, parties, opts] of [['mus', 4, 30, {}], ['briscola', 2, 30, {}], ['briscola', 4, 24, {}], ['skat', 3, 24, {target: 3}], ['cribbage', 2, 60, {}], ['tute', 2, 20, {}], ['tute', 4, 30, {}]])
    t(`${C.get(k).name} à ${n} : « difficile » bat « facile »`, () => { const [g, juste, total] = duel(k, n, 'difficile', 'facile', parties, opts); assert.ok(g > juste * 1.2, `${g} sur ${total}, au hasard ${juste.toFixed(0)}`); return `${g} parties sur ${total}, au hasard ${juste.toFixed(0)}`; });
t('il répond vite : jamais plus de 1,2 seconde', () => { let m = 0, ou = ''; for (const k of KEYS) for (const n of C.get(k).players) { const st = C.create(k, {n, level: 'difficile', seed: 'vite', opts: VARIANTES[k][1]}); let c = 0; while (!st.over && c++ < 90) { if (st.phase === 'end') { C.next(st); continue; } const d = process.hrtime.bigint(), a = C.ai(st), x = Number(process.hrtime.bigint() - d) / 1e6; if (x > m) { m = x; ou = k; } C.play(st, a); } } assert.ok(m < 1200, `${ou} : ${m.toFixed(0)} ms`); return `au plus ${m.toFixed(0)} ms, ${ou}`; });

console.log('La table, sans écran');
t('les réglages : une valeur sûre au départ, et chaque choix arrive dans la partie', () => {
    for (const k of KEYS) {
        const d = X.propre(k)({}); assert.deepEqual([d.c7Mat, d.c7MatC, d.c7Motif, d.c7Big, d.c7Form, d.c7Corner, d.c7Four, d.c7FourF, d.c7Names, d.c7Suits, d.c7Move], ['page', '#198754', 'uni', false, 'hautes', 'ronds', true, false, false, 'pays', 'glissent']);
        assert.deepEqual(X.propre(k)({c7Mat: 'bois', c7MatC: 'red;}', c7Motif: 'velours', c7Form: 3, c7Move: null, [X.REGLES[k][0].f]: 'x', [X.REGLES[k][1].f]: 999}), d, 'une valeur abîmée revient au départ'); assert.deepEqual(X.propre(k)(d), d);
        for (const r of X.REGLES[k]) { assert.ok(r.liste.some(x => x[0] === r.d)); for (const [v] of r.liste) { const c = X.propre(k)({...d, [r.f]: v}), st = C.create(k, {seed: 'r', opts: X.options(k)(c)}); assert.equal(c[r.f], v); assert.equal(st.opts[r.o], v); if (r.o === 'target') assert.equal(E(k).target(st), v, `${k} : ${v}`); } }
        const o = X.options(k)({...d, c7Names: true, c7Suits: 'fr'}); assert.ok(o.pays && o.fr);
    }
});
t('le tapis, son motif, la forme, les coins, les teintes et le mouvement : chaque réglage change l’allure', () => {
    for (const k of KEYS) {
        const fr = k === 'cribbage' ? {} : {c7Suits: 'fr'}, d = JSON.stringify(X.LOOK({}, k)), f = JSON.stringify(X.LOOK(fr, k));
        for (const c of [{c7Mat: 'mien'}, {c7MatC: '#1f4fa0'}, ...X.MOTIFS.slice(1).map(([m]) => ({c7Motif: m})), {c7Big: true}, {c7Form: 'larges'}, {c7Corner: 'droits'}, {c7Names: true}, {c7Move: 'rien'}, ...(k === 'cribbage' ? [] : [{c7Four: false}, {c7Suits: 'fr'}])]) assert.notEqual(JSON.stringify(X.LOOK(c, k)), d, `${k} : ${JSON.stringify(c)}`);
        assert.notEqual(JSON.stringify(X.LOOK({...fr, c7FourF: true}, k)), f, `${k} : quatre teintes, cartes françaises`); assert.equal(JSON.stringify(X.LOOK({...fr, c7Four: false}, k)), f, 'chaque sorte de cartes garde son choix');
    }
    assert.equal(X.RATIO.hautes, 1.4, 'la forme de toutes les cartes de l’app'); assert.ok(X.RATIO.larges < X.RATIO.hautes);
});
t('le nom des cartes : enseignes du pays ou cartes françaises, figures en français ou dans la langue du pays', () => {
    const N = (k, opts, c) => E(k).cardName(C.create(k, {seed: 'n', opts}), c);
    assert.equal(N('mus', {}, L40(11, 1)), 'Cavalier de coupes'); assert.equal(N('mus', {pays: true}, L40(10, 0)), 'Sota de deniers'); assert.equal(N('briscola', {pays: true}, L40(12, 2)), 'Re de épées'); assert.equal(N('tute', {fr: true}, L40(11, 0)), 'Dame de carreau'); assert.equal(N('skat', {}, C32(12, 3)), 'Dame de glands'); assert.equal(N('skat', {pays: true}, C32(11, 1)), 'Unter de grelots'); assert.equal(N('skat', {fr: true}, C32(1, 2)), 'As de pique'); assert.equal(N('cribbage', {}, C52(13, 0)), 'Roi de cœur');
});
t('à chaque tour de la personne : une phrase, et un bouton ou une carte pour chaque coup permis', () => {
    let n = 0; const P = new Set(), beau = x => { assert.ok(typeof x === 'string' && x.length, 'texte vide'); assert.ok(!/undefined|NaN|\[object|\{\w+\}/.test(x), x); P.add(x.replace(/\d+/g, '#')); };
    for (const k of KEYS) for (const joueurs of C.get(k).players) for (const opts of VARIANTES[k]) for (const seed of ['a', 'b', 'c']) {
        const st = C.create(k, {n: joueurs, level: 'facile', seed, opts}); partie(st, s => {
            if (s.turn !== 0) { assert.deepEqual(X.rangees(s), []); return; } n++; beau(X.aide(s)); if (k === 'mus') X.comparaisons(s).forEach(x => { beau(x.nom); beau(x.texte); });
            const choix = X.aChoisir(s), sel = choix ? s.hands[0].slice(0, choix.min).map(c => c.i) : [], main = s.phase === 'jeu' && s.vuTalon < 0, vus = new Set();
            for (const an of main ? [0, 1, 2, 3] : [0]) for (const r of X.rangees(s, {sel, an})) { if (r.titre) beau(r.titre); for (const x of r.liste) { beau(x.texte); if (x.note) beau(x.note); if (x.an == null) { assert.ok(x.a && C.isLegal(s, x.a), JSON.stringify(x)); vus.add(JSON.stringify(x.a)); } } }
            if (choix) { assert.equal(vus.size >= 1, true); assert.equal(X.rangees(s, {sel: []})[0].liste[0].a, null, 'rien de choisi : le bouton attend'); return; }
            for (const a of C.legal(s)) if (a.t !== 'play') assert.ok(vus.has(JSON.stringify(a)), `${k} : pas de bouton pour ${JSON.stringify(a)}`);
        }); beau(E(k).goal(st)); E(k).endLines(st).forEach(beau); st.log.forEach(beau);
    }
    return `${n} tours, ${P.size} phrases`;
});
t('chaque carte de chaque jeu : la carte de l’app, ses signes, sa teinte ; jamais deux pareilles', () => {
    let n = 0; const faces = {'14-0': {id: 1, first: 'Jean <b>', last: 'MAZAUD', g: 'm'}, '13-0': {id: 1, first: 'Jean <b>', last: 'MAZAUD', g: 'm'}}, portrait = p => `<span class="lc-av" data-id="${p.id}"></span>`;
    for (const k of KEYS) for (const cfg of [{}, {c7Four: false, c7Names: true}, {c7Suits: 'fr'}, {c7Suits: 'fr', c7FourF: true, c7Names: true}]) {
        const st = C.create(k, {seed: 'd', opts: X.options(k)(cfg)}), L = X.LOOK(cfg, k), vues = new Set(), teintes = new Map();
        for (const c of k === 'skat' ? C.deck32() : k === 'cribbage' ? C.deck52() : S7.DECK40) {
            const o = X.carteDe(st, c, L, null), h = X.face(o, portrait), fig = ['V', 'C', 'D', 'O', 'R'].includes(S7.role(st, c)); n++;
            assert.ok(!/undefined|NaN|null|<canvas|style=|on\w+=/.test(h), h); assert.equal((h.match(/class="pc-c/g) || []).length, 2, 'la marque aux deux coins'); assert.ok(h.includes('class="pc-mid"')); assert.ok(h.startsWith(`<span class="pc-c">${o.mk}<i>`)); assert.equal(/cx7-role/.test(h), fig, 'une figure porte son nom'); if (fig) assert.ok(h.includes(`>${S7.valeur(st, c)}</em>`));
            assert.ok(!vues.has(h + o.teinte), 'deux cartes ne se ressemblent jamais'); vues.add(h + o.teinte); teintes.set(o.e.k, o.teinte); assert.equal(/<svg/.test(h), o.e.jeu !== 'fr', 'les signes du pays sont dessinés, les autres écrits');
        }
        assert.equal(vues.size, TOTAL[k]); assert.equal(new Set(teintes.values()).size, L.quatre ? 4 : 2, `${k} : ${L.quatre ? 'quatre teintes' : 'rouge et noir'}`);
        const roi = (k === 'skat' ? C.deck32() : k === 'cribbage' ? C.deck52() : S7.DECK40).find(c => S7.role(st, c) === 'R' && c.s === 0), h = X.face(X.carteDe(st, roi, L, faces), portrait); assert.ok(h.includes('class="lc-av" data-id="1"') && h.includes('<small>Jean &lt;b&gt;</small>') && h.includes(`>${S7.valeur(st, roi)}</em>`), 'l’ancêtre : son portrait, son prénom, son rôle'); assert.ok(!h.includes('<b>'), 'un prénom ne devient jamais du code');
    } return `${n} cartes`;
});
t('les huit signes des pays : à plat, une couleur et le noir, une à trois formes', () => {
    const l = [...X.SIGNES.es, ...X.SIGNES.de]; assert.equal(new Set(l).size, 8); for (const s of l) { const f = s.match(/<(path|circle)\b/g).length; assert.ok(f >= 1 && f <= 3, s); assert.ok(s.includes('fill="currentColor"')); for (const [, v] of s.matchAll(/(?:fill|stroke)="([^"]*)"/g)) assert.ok(['currentColor', '#111', 'none'].includes(v), v); assert.ok(!/gradient|filter|opacity|url\(/i.test(s)); }
});
t('ta main tient dans l’écran : jamais plus large que la table, et huit cartes côte à côte sur un téléphone de 390 px', () => {
    for (const W of [292, 322, 350, 520, 636, 900]) for (let n = 1; n <= 12; n++) {
        const {w, ov, cls} = X.serre(n, W, 98); assert.ok(n * w + (n - 1) * ov <= W, `${n} cartes sur ${W} : ${n * w + (n - 1) * ov} de large`);
        assert.ok(w >= 40 && w + Math.min(0, ov) >= 20, `${n} cartes sur ${W} : on ne voit plus que ${w + ov} px d’une carte, la marque « 10 » serait coupée`); assert.equal(/is-serre/.test(cls), ov < 0, 'une main serrée le dit, pour cacher les noms coupés');
    }
    for (let n = 1; n <= 8; n++) for (const W of [322, 350]) assert.ok(X.serre(n, W, 82).ov >= 0, `${n} cartes se recouvrent sur ${W}`);
});
t('la planche du cribbage : les deux pistes ne se touchent jamais, et les pions restent dedans', () => {
    for (const w of [260, 340, 640]) for (const but of [61, 121]) {
        const H = X.planche(w, {but, fiches: [[0, 0], [0, 0]], couleurs: ['#d93636', '#2878c8']}), [, W, h] = H.match(/viewBox="0 0 (\d+) (\d+)"/).map(Number), lieux = [[], []]; assert.equal(W, w); assert.ok(!/NaN|undefined/.test(H)); assert.ok(H.includes(`>${but}</text>`)); for (let n = 10; n < but - 1; n += 10) assert.ok(H.includes(`>${n}</text>`), `le repère ${n}`);
        for (let n = 0; n <= but; n++) {
            const S = X.planche(w, {but, fiches: [[Math.max(0, n - 5), n], [Math.max(0, n - 5), n]], couleurs: ['#d93636', '#2878c8']}), P = [...S.matchAll(/class="cx7-pion" cx="([\d.-]+)" cy="([\d.-]+)" r="([\d.]+)" fill="(#\w+)"/g)].map(m => [Number(m[1]), Number(m[2]), Number(m[3]), m[4]]); assert.equal(P.length, n ? 4 : 2, 'où il était, où il est');
            for (const [x, y, r] of P) assert.ok(x - r >= 1.5 && x + r <= w - 1.5 && y - r >= 1.5 && y + r * 1.3 <= h - 1.5, `${but}, ${n} : le pion sort de la planche (${x}, ${y})`);
            for (const [k, c] of [[0, '#d93636'], [1, '#2878c8']]) { const [x, y, r] = P.filter(q => q[3] === c).pop(); lieux[k][n] = [x, y, r]; } if (n < but) { const [a, b] = [lieux[0][n], lieux[1][n]]; assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) >= 2 * a[2] + 2, `${but}, ${n} : les deux pions se touchent`); }
        }
        const tous = [...lieux[0].slice(0, but), ...lieux[1]].map(([x, y]) => `${x},${y}`); assert.equal(new Set(tous).size, tous.length, 'un trou ne sert qu’une fois');
    }
});

console.log(`${failures ? `\n${failures} échec(s)` : '\nTout est bon.'} · ${((Date.now() - T0) / 1000).toFixed(0)} s`);
process.exit(failures ? 1 : 0);
