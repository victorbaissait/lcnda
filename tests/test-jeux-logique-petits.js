'use strict';
/**
 * Test des jeux « logique et petits » de la page Jeu : 💞 Relie les couples, 💎 Trois pareils en ligne, 🧮 sudoku tueur et irrégulier,
 * 🧸 le coin des petits.       node tests/test-jeux-logique-petits.js
 * Les moteurs sans écran (require) :
 *  - sudoku : chaque variante en 4, 6 et 9 n'a qu'une solution (solveur), zones d'un seul tenant, cages sans chiffre répété et à la bonne
 *    somme ; l'écran du sudoku existant voit les zones et les cages (voisines, doublons, somme fausse) ; une partie gagnée en suivant 💡 ;
 *  - relie les couples : le compteur de solutions est juste (comparé à une recherche complète sur de petites grilles), chaque taille de
 *    5 × 5 à 12 × 12 a une seule solution, les règles du doigt (raccourcir, couper, pas sur un autre époux), « toute la grille » ou non,
 *    une partie gagnée en suivant 💡 ; les couples de l'arbre : jamais un vivant, une fiche confidentielle ni une fiche « respect » ;
 *  - trois pareils : pas d'alignement tout fait, toujours un échange possible, échange refusé s'il n'aligne rien, ✦ et 🌟, des parties
 *    complètes en 30 coups (au hasard et avec le meilleur coup) et une longue partie zen ;
 *  - le coin des petits : jamais un vivant ni une fiche confidentielle, les photos d'abord, des animaux s'il en manque, paires sans échec,
 *    ombres sans doublon ;
 *  - chaque texte des écrans a sa traduction (en, es, de, it, pt, pl, nl).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

global.window = global; global.document = global.document || {getElementById: () => null, querySelector: () => null, addEventListener: () => {}};
const L = require('../assets/js/app-jeu-famille-logique.js');
require('../assets/js/heritage-tresors-lot21quater-b.js');
const C = require('../assets/js/app-jeu-casse-tete-moteur.js');
const V = require('../assets/js/app-jeu-sudoku-variantes-moteur.js');
const NL = require('../assets/js/app-jeu-couples-moteur.js');
const AL = require('../assets/js/app-jeu-alignes-moteur.js');
const PT = require('../assets/js/app-jeu-petits-moteur.js');

let failures = 0;
const ok = msg => console.log('  ✓ ' + msg);
const test = (name, fn) => { try { fn(); ok(name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e)); } };

console.log('🧮 Sudoku tueur et irrégulier');
for (const variant of ['tueur', 'irregulier']) for (const n of [4, 6, 9]) {
    test(`${variant} ${n} × ${n} : une seule solution, règles de la grille`, () => {
        const s = V.create(variant, n, n === 9 ? 'moyen' : 'difficile', L.rng(`t-${variant}-${n}`));
        assert.equal(s.variant, variant); assert.equal(s.n, n); assert.equal(s.sol.length, n * n);
        const zone = s.zone || V.boxes(n);
        const r = V.solve(n, s.v, zone, s.cages || null, {limit: 2, maxNodes: 3e6});
        assert.equal(r.cut, false); assert.equal(r.count, 1, 'une seule solution'); assert.deepEqual(r.sol, s.sol);
        // la solution respecte lignes, colonnes, zones
        for (let k = 0; k < n; k++) {
            assert.equal(new Set(s.sol.slice(k * n, k * n + n)).size, n);
            assert.equal(new Set(s.sol.filter((_, i) => i % n === k)).size, n);
            assert.equal(new Set(s.sol.filter((_, i) => zone[i] === k)).size, n, 'zone ' + k);
        }
        if (variant === 'irregulier') {
            for (let z = 0; z < n; z++) { assert.equal(zone.filter(x => x === z).length, n); assert.ok(V.connected(n, zone, z), 'zone d’un seul tenant'); }
            assert.notDeepEqual(zone, V.boxes(n), 'des formes libres');
        } else {
            s.cages.forEach(cg => { const vals = cg.cells.map(i => s.sol[i]); assert.equal(new Set(vals).size, vals.length, 'pas deux fois le même chiffre dans une cage'); assert.equal(vals.reduce((a, v) => a + v + 1, 0), cg.t); });
            assert.equal(s.cages.reduce((a, cg) => a + cg.cells.length, 0), n * n, 'chaque case dans une cage');
        }
    });
}
test('l’écran du sudoku existant voit les zones et les cages ; 💡 mène au bout', () => {
    const s = V.create('tueur', 6, 'moyen', L.rng('ecran'));
    const i = s.v.findIndex(v => v < 0), cg = s.cages[s.cage[i]], j = cg.cells.find(x => x !== i);
    assert.ok(C.sudo.peers(s, i).includes(j), 'les cases d’une cage sont voisines');
    // une cage remplie avec une mauvaise somme est en rouge
    const t = JSON.parse(JSON.stringify(s)); cg.cells.forEach(x => { if (!t.given[x]) t.v[x] = -1; });
    const free = cg.cells.filter(x => !t.given[x]);
    if (free.length) { cg.cells.forEach(x => { t.v[x] = s.sol[x]; }); t.v[free[0]] = (s.sol[free[0]] + 1) % 6; if (!C.sudo.peers(t, free[0]).some(y => t.v[y] === t.v[free[0]])) assert.ok(C.sudo.conflicts(t).includes(free[0])); }
    const irr = V.create('irregulier', 9, 'moyen', L.rng('ecran2')), k = irr.v.findIndex(v => v < 0);
    const same = [...Array(81).keys()].filter(x => x !== k && irr.zone[x] === irr.zone[k]);
    same.forEach(x => assert.ok(C.sudo.peers(irr, k).includes(x)));
    for (const g of [s, irr]) { let guard = 0; while (!C.sudo.won(g) && guard++ < 200) { const h = C.sudo.hint(g); C.sudo.set(g, h.i, h.v); } assert.ok(C.sudo.won(g)); assert.equal(C.sudo.conflicts(g).length, 0); }
});
test('le sudoku classique ne bouge pas (mêmes grilles qu’avant)', () => {
    const a = C.sudo.create(9, 'moyen', L.rng('x')), b = C.sudo.create(9, 'moyen', L.rng('x'));
    assert.deepEqual(a, b); assert.equal(a.zone, undefined); assert.equal(C.sudo.conflicts(a).length, 0);
});

console.log('💞 Relie les couples');
/** recherche complète : tous les chemins, couple après couple, toute la grille remplie */
function brute(w, h, ends, k) {
    const occ = ends.slice(); let cnt = 0;
    const pairs = []; for (let q = 0; q < k; q++) pairs.push(ends.map((e, i) => (e === q ? i : -1)).filter(i => i >= 0));
    function go(q) {
        if (q === k) { if (occ.every(x => x >= 0)) cnt++; return; }
        const [a, b] = pairs[q];
        (function ext(cur) { for (const nb of NL.neighbors(w, h, cur)) { if (nb === b) { go(q + 1); continue; } if (occ[nb] >= 0) continue; occ[nb] = q; ext(nb); occ[nb] = -1; } })(a);
    }
    go(0); return cnt;
}
test('le compteur de solutions = la recherche complète (200 petites grilles)', () => {
    let tested = 0, multi = 0;
    for (let t = 0; t < 260 && tested < 200; t++) {
        const R = L.rng('b' + t), w = 3 + Math.floor(R() * 3), h = 3 + Math.floor(R() * 2), paths = NL.fill(w, h, R, 2 + Math.floor(R() * 3)); if (!paths) continue;
        const ends = Array(w * h).fill(-1); paths.forEach((p, k) => { ends[p[0]] = k; ends[p[p.length - 1]] = k; });
        const b = brute(w, h, ends, paths.length), d = NL.count(w, h, ends, paths.length, {limit: 1000}).count;
        assert.equal(d, Math.min(b, 1000), `grille ${w}×${h} ${JSON.stringify(ends)}`); tested++; if (b > 1) multi++;
    }
    assert.ok(tested >= 150 && multi > 10, 'des grilles à une et à plusieurs solutions');
});
for (const n of NL.SIZES) {
    test(`${n} × ${n} : une seule solution, gagnée en suivant 💡`, () => {
        const s = NL.create(n, n, n >= 10 ? 'difficile' : 'moyen', L.rng('nl' + n));
        assert.equal(s.w, n); assert.ok(s.k >= 3);
        assert.equal(NL.count(n, n, s.ends, s.k, {maxStates: 1e6}).count, 1);
        s.solPaths.forEach((p, k) => { assert.equal(s.ends[p[0]], k); assert.equal(s.ends[p[p.length - 1]], k); assert.ok(p.length >= 2); for (let j = 1; j < p.length; j++) assert.ok(NL.adj(n, p[j - 1], p[j])); });
        assert.equal(new Set(s.solPaths.flat()).size, n * n, 'la solution remplit la grille');
        assert.equal(NL.won(s), false);
        let guard = 0; while (!NL.won(s) && guard++ < 200) assert.ok(NL.hint(s));
        assert.ok(NL.won(s)); assert.equal(NL.hint(s), null);
    });
}
test('le doigt : tracer, raccourcir, couper un autre chemin, jamais sur un autre époux', () => {
    const s = NL.create(6, 6, 'moyen', L.rng('doigt'));
    const p0 = s.solPaths[0], a = p0[0];
    assert.equal(NL.drag.start(s, a), 0);
    for (let j = 1; j < p0.length; j++) assert.ok(NL.drag.step(s, 0, p0[j]), 'pas ' + j);
    assert.ok(NL.linked(s, 0)); assert.equal(NL.progress(s).done, 1);
    // relié : on ne dépasse pas l'époux
    const extra = NL.neighbors(6, 6, p0[p0.length - 1]).find(x => s.ends[x] < 0 && !s.paths[0].includes(x)); if (extra != null) assert.equal(NL.drag.step(s, 0, extra), false);
    // revenir en arrière raccourcit
    assert.equal(NL.drag.start(s, p0[1]), 0); assert.equal(s.paths[0].length, 2); assert.equal(NL.linked(s, 0), false);
    // le bout d'un autre couple est interdit
    const other = s.ends.findIndex((e, i) => e === 1), o2 = NL.neighbors(6, 6, other).find(x => s.ends[x] !== 1);
    if (o2 != null) { NL.clear(s, 0); const k = s.ends[o2] >= 0 ? s.ends[o2] : (NL.owner(s, o2)?.k ?? -1); if (s.ends[o2] >= 0 && k !== 1) { assert.equal(NL.drag.start(s, o2), k); assert.equal(NL.drag.step(s, k, other), false); } }
    // passer sur un autre chemin le coupe
    const t = NL.create(6, 6, 'moyen', L.rng('coupe'));
    t.solPaths.forEach((p, k) => { t.paths[k] = p.slice(); });
    const victim = t.solPaths.find(p => p.length >= 4), vk = t.solPaths.indexOf(victim), mid = victim[2];
    const via = NL.neighbors(6, 6, mid).find(x => { const o = NL.owner(t, x); return o && o.k !== vk && t.ends[x] < 0; });
    if (via != null) { const ok2 = NL.owner(t, via).k; NL.drag.start(t, via); assert.ok(NL.drag.step(t, ok2, mid)); assert.equal(t.paths[vk].length, 2, 'le chemin traversé est coupé'); assert.equal(NL.won(t), false); }
});
test('« toute la grille » ou « les couples reliés suffisent »', () => {
    const s = NL.create(5, 5, 'facile', L.rng('fill'));
    // un chemin plus court pour un couple voisin s'il existe : on fabrique un état relié mais pas plein
    s.solPaths.forEach((p, k) => { s.paths[k] = p.slice(); }); assert.ok(NL.won(s));
    const long = s.solPaths.findIndex(p => p.length >= 4 && NL.adj(5, p[0], p[p.length - 1]));
    if (long >= 0) { const p = s.solPaths[long]; s.paths[long] = [p[0], p[p.length - 1]]; assert.equal(NL.won(s), false); s.fill = false; assert.ok(NL.won(s)); }
});
test('les couples de l’arbre : jamais un vivant, une fiche confidentielle ni une fiche « respect »', () => {
    const people = [{id: 1, first: 'Jean', last: 'MAZAUD'}, {id: 2, first: 'Marie', last: 'LACOMBE'}, {id: 3, first: 'Paul', last: 'DURAND', living: true}, {id: 4, first: 'Rose', last: 'VALOMBRE'},
        {id: 5, first: 'Louis', last: 'DURAND', priv: true}, {id: 6, first: 'Anne', last: 'MAZAUD'}, {id: 7, first: 'Émile', last: 'LACOMBE', mem: true}, {id: 8, first: 'Léonie', last: 'DURAND'}];
    const fams = [{a: 1, b: 2}, {a: 3, b: 4}, {a: 5, b: 6}, {a: 7, b: 8}, {a: 2, b: 1}, {a: 1, b: 99}];
    assert.deepEqual(NL.couplesOf(people, fams).map(c => c.map(p => p.id)), [[1, 2]]);
    // avec le vrai filtre des jeux (pool) : les vivants ne sont déjà plus là
    const data = {persons: people.map(p => ({...p})), families: fams};
    const pool = L.pool(data, {scope: 'all'});
    assert.ok(!pool.some(p => [3, 5, 7].includes(p.id)));
    assert.deepEqual(NL.couplesOf(pool, fams).map(c => c.map(p => p.id)), [[1, 2]]);
});

console.log('💎 Trois pareils en ligne');
test('pas d’alignement tout fait, toujours un échange, échange refusé s’il n’aligne rien', () => {
    for (let g = 0; g < 30; g++) {
        const s = AL.create(8, 8, 6, g + 1, 30); assert.equal(AL.matches(s).length, 0); assert.ok(AL.moves(s).length > 0);
        // un échange qui n'aligne rien
        let bad = null; for (let i = 0; i < 64 && !bad; i++) for (const j of [i + 1, i + 8]) if (j < 64 && (j === i + 8 || Math.floor(j / 8) === Math.floor(i / 8)) && !AL.canSwap(s, i, j)) { bad = [i, j]; break; }
        if (bad) { const before = JSON.stringify(s.b); assert.equal(AL.swap(s, ...bad), null); assert.equal(JSON.stringify(s.b), before); assert.equal(s.left, 30); }
        assert.equal(AL.swap(s, 0, 63), null, 'pas voisins');
    }
});
test('des parties complètes en 30 coups (au hasard et avec le meilleur coup)', () => {
    for (let g = 0; g < 20; g++) {
        const s = AL.create(8, 8, g % 2 ? 7 : 5, 100 + g, 30); let n = 0;
        while (s.left > 0) {
            const m = AL.moves(s); assert.ok(m.length, 'jamais bloqué');
            const mv = g % 2 ? AL.best(s) : m[Math.floor(AL.rand(s) * m.length)], sc = s.score;
            const r = AL.swap(s, ...mv); assert.ok(r); assert.ok(r.gained >= 30 && s.score === sc + r.gained);
            assert.equal(AL.matches(s).length, 0, 'tout est tombé'); assert.ok(s.b.every(p => p && p.k >= 0 && p.k < s.kinds));
            n++;
        }
        assert.equal(n, 30); assert.equal(AL.swap(s, ...([AL.moves(s)[0] || [0, 1]])), null, 'plus de coup après la fin');
    }
});
test('une longue partie zen ne bloque jamais (remélange)', () => {
    const s = AL.create(6, 6, 7, 9, -1);
    for (let i = 0; i < 400; i++) { const m = AL.moves(s); assert.ok(m.length); assert.ok(AL.swap(s, ...m[i % m.length])); }
    assert.equal(s.left, -1); assert.equal(s.moves, 400);
});
test('✦ brillant à 4, 🌟 étoile à 5, et ce qu’ils emportent', () => {
    // une ligne 0 1 0 0 sur une grille sans autre alignement : échanger (0,1) et (1,1) aligne quatre « 0 »
    const s = AL.create(5, 5, 6, 3, 30);
    const pat = [[2, 3, 4, 5, 2], [3, 0, 2, 3, 4], [4, 5, 3, 4, 5], [5, 2, 4, 5, 2], [2, 3, 5, 2, 3]];
    s.b = pat.flat().map(k => ({k, x: 0}));
    s.b[0] = {k: 0, x: 0}; s.b[2] = {k: 0, x: 0}; s.b[3] = {k: 0, x: 0}; s.b[1] = {k: 1, x: 0}; s.b[6] = {k: 0, x: 0};
    assert.equal(AL.matches(s).length, 0);
    const r = AL.swap(s, 1, 6); assert.ok(r);
    assert.ok(s.b.some(p => p.x === AL.COL || p.x === AL.LINE) || r.steps.length > 1, 'un brillant est né (ou parti dans la cascade)');
    // l'étoile emporte toute une sorte
    const t = AL.create(5, 5, 4, 4, 30); t.b[0] = {k: 0, x: AL.STAR}; const kind = t.b[1].k, before = t.b.filter(p => p.k === kind && p.x !== AL.STAR).length;
    const r2 = AL.swap(t, 0, 1); assert.ok(r2); assert.ok(r2.steps[0].gone.length >= before + 1);
    // un brillant qui part emporte sa ligne : la colonne 0 (0, ✦0, puis le 0 qu'on y glisse) part, et toute la ligne 1 avec
    const u = AL.create(5, 5, 6, 5, 30); u.b = pat.flat().map(k => ({k, x: 0}));
    u.b[0] = {k: 0, x: 0}; u.b[5] = {k: 0, x: AL.LINE}; u.b[10] = {k: 1, x: 0}; u.b[11] = {k: 0, x: 0};
    if (!AL.matches(u).length && AL.canSwap(u, 10, 11)) { const r3 = AL.swap(u, 10, 11); [5, 6, 7, 8, 9].forEach(i => assert.ok(r3.steps[0].gone.includes(i), 'la ligne du brillant part')); }
});

console.log('🧸 Le coin des petits');
test('jamais un vivant ni une fiche confidentielle ; les photos d’abord', () => {
    const people = [{id: 1, first: 'Rose', photo: ''}, {id: 2, first: 'Jean', photo: 'media/a.jpg'}, {id: 3, first: 'Léon', living: true, photo: 'media/b.jpg'}, {id: 4, first: 'Anne', priv: true}, {id: 5, first: 'Émile', mem: true}, {id: 6, first: '', last: 'DURAND'}, {id: 7, first: 'Jeanne-Marie', photo: 'media/c.jpg'}];
    const got = PT.pick(people, 'x', 12);
    assert.deepEqual(got.map(p => p.id).sort(), [1, 2, 7]);
    assert.deepEqual(new Set(got.slice(0, 2).map(p => p.id)), new Set([2, 7]), 'les photos d’abord');
    assert.equal(PT.firstName(got.find(p => p.id === 7)), 'Jeanne');
});
test('les paires : 2 à 6, des animaux s’il manque des visages, jamais d’échec', () => {
    for (const n of [1, 2, 3, 6, 9]) {
        const deck = PT.pairsDeck([{id: 1, first: 'Rose'}], n, 's' + n), want = Math.max(2, Math.min(6, n));
        assert.equal(deck.length, want * 2);
        const byPair = {}; deck.forEach(c => { byPair[c.pair] = (byPair[c.pair] || 0) + 1; }); assert.ok(Object.values(byPair).every(v => v === 2));
        assert.equal(deck.filter(c => c.person).length, 2, 'le seul visage fait une paire'); assert.ok(deck.filter(c => c.emoji).length === want * 2 - 2);
        // on joue tout : une carte sans sa paire se recache, une paire reste, on finit toujours
        let guard = 0;
        while (!PT.allFound(deck) && guard++ < 500) {
            const a = deck.findIndex(c => !c.found); assert.equal(PT.flip(deck, a), 'une'); assert.equal(PT.flip(deck, a), 'non');
            const b = deck.findIndex((c, i) => i !== a && !c.found && c.pair !== deck[a].pair);
            if (b >= 0) { assert.equal(PT.flip(deck, b), 'pas-paire'); assert.equal(PT.flip(deck, deck.findIndex(c => !c.up)), 'non', 'deux cartes ouvertes au plus'); PT.hide(deck); }
            else PT.flip(deck, a); // déjà retournée : rien
            const c2 = deck.findIndex((c, i) => i !== a && c.pair === deck[a].pair); if (!deck[a].up) PT.flip(deck, a); assert.equal(PT.flip(deck, c2), 'paire');
        }
        assert.ok(PT.allFound(deck));
    }
});
test('les ombres : la bonne réponse est dans les choix, sans doublon, jamais deux fois de suite', () => {
    let last = -1;
    for (let r = 0; r < 60; r++) { const k = 2 + (r % 2), s = PT.shadowRound('o', r, k, last); assert.equal(s.choices.length, k); assert.equal(new Set(s.choices).size, k); assert.ok(s.choices.includes(s.good)); assert.notEqual(s.good, last); s.choices.forEach(i => assert.ok(PT.OBJETS[i])); last = s.good; }
});

console.log('🌐 Les textes');
test('chaque texte des écrans a sa traduction (en, es, de, it, pt, pl, nl)', () => {
    const files = ['app-jeu-couples.js', 'app-jeu-alignes.js', 'app-jeu-petits.js'].map(f => fs.readFileSync(path.join(__dirname, '../assets/js', f), 'utf8'));
    const keys = new Set();
    files.forEach(s => { for (const m of s.matchAll(/i18n\('((?:[^'\\]|\\.)*)'/g)) keys.add(m[1]); for (const m of s.matchAll(/(?:label|title|eyebrow|short|desc|rulesHint|namePh|fieldsTitle|name|hint): '((?:[^'\\]|\\.)*)'/g)) keys.add(m[1]); });
    ['Tueur (cages à somme)', 'Irrégulier (formes libres)', 'La sorte de sudoku', 'cage de somme {t}', 'Bobine de fil', 'Coucou caché', 'la pendule', 'la grenouille'].forEach(k => keys.add(k));
    const plurals = ['couple de l’arbre'];
    for (const lang of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) {
        const dict = JSON.parse(fs.readFileSync(path.join(__dirname, `../assets/i18n/${lang}.json`), 'utf8'));
        const miss = [...keys].filter(k => !(k in dict) && !(('=' + k) in dict) && !dict[k]);
        assert.deepEqual(miss, [], `${lang} : textes sans traduction`);
        plurals.forEach(p => assert.ok(p in dict || ('=' + p) in dict, `${lang} : pluriel ${p}`));
    }
});

console.log(failures ? `\n✗ ${failures} test(s) en échec` : '\n✓ tout est bon');
process.exit(failures ? 1 : 0);
