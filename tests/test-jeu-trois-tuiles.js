#!/usr/bin/env node
/* Test du moteur du 🀄 jeu des trois tuiles (assets/js/app-jeu-trois-tuiles-moteur.js), sans navigateur :
 * tuile libre, rangement dans la barre, trois pareilles effacées, défaite (barre pleine), victoire (tas vidé),
 * partie TOUJOURS faisable (rejouée, et vérifiée par le solveur) pour de nombreuses graines et toutes les tailles,
 * 💡 coup sûr, 🔀 mélange qui garde la partie faisable, partie du jour toujours la même, 60 niveaux, aucun vivant dans les portraits.
 *   node tests/test-jeu-trois-tuiles.js */
'use strict';
const assert = require('assert');
const E = require('../assets/js/app-jeu-trois-tuiles-moteur.js');
let ok = 0, ko = 0;
const t = (name, fn) => { try { fn(); ok++; console.log('  ✓ ' + name); } catch (e) { ko++; console.log('  ✗ ' + name + '\n    ' + (e.stack || e).toString().split('\n').slice(0, 3).join('\n    ')); } };
const mk = (tiles, N = 7) => ({N, tiles: tiles.map(x => ({...x})), alive: tiles.map(() => true), bar: [], over: null, plan: []});

console.log('🀄 Jeu des trois tuiles — moteur');
t('une tuile recouverte par un étage plus haut n’est pas libre ; elle le devient quand on prend celle du dessus', () => {
    const s = mk([{x: 0, y: 0, z: 0, f: 0}, {x: 2, y: 0, z: 0, f: 1}, {x: 1, y: 1, z: 1, f: 2}, {x: 4, y: 0, z: 0, f: 0}, {x: 6, y: 0, z: 0, f: 0}, {x: 8, y: 0, z: 0, f: 1}]);
    assert.strictEqual(E.isFree(s, 0), false); assert.strictEqual(E.isFree(s, 1), false); assert.strictEqual(E.isFree(s, 2), true); assert.strictEqual(E.isFree(s, 3), true);
    assert.deepStrictEqual(E.freeList(s), [2, 3, 4, 5]);
    assert.strictEqual(E.take(s, 0).ok, false, 'une tuile cachée ne se prend pas');
    assert.ok(E.take(s, 2).ok); assert.strictEqual(E.isFree(s, 0), true); assert.strictEqual(E.isFree(s, 1), true);
});
t('dans la barre, une tuile se range à côté de ses pareilles', () => {
    const s = mk([{x: 0, y: 0, z: 0, f: 0}, {x: 2, y: 0, z: 0, f: 1}, {x: 4, y: 0, z: 0, f: 2}, {x: 6, y: 0, z: 0, f: 0}, {x: 8, y: 0, z: 0, f: 5}, {x: 10, y: 0, z: 0, f: 6}]);
    E.take(s, 0); E.take(s, 1); E.take(s, 2); E.take(s, 3);
    assert.deepStrictEqual(s.bar.map(i => s.tiles[i].f), [0, 0, 1, 2]);
});
t('trois pareilles dans la barre s’effacent (et ↶ les remet)', () => {
    const s = mk([{x: 0, y: 0, z: 0, f: 3}, {x: 2, y: 0, z: 0, f: 1}, {x: 4, y: 0, z: 0, f: 3}, {x: 6, y: 0, z: 0, f: 3}, {x: 8, y: 0, z: 0, f: 1}, {x: 10, y: 0, z: 0, f: 1}]);
    E.take(s, 0); E.take(s, 1); E.take(s, 2); const r = E.take(s, 3);
    assert.strictEqual(r.cleared, 3); assert.deepStrictEqual(s.bar.map(i => s.tiles[i].f), [1]);
    E.undo(s, r.h); assert.deepStrictEqual(s.bar.map(i => s.tiles[i].f), [3, 3, 1]); assert.strictEqual(s.alive[3], true);
});
t('barre pleine = perdu', () => {
    const s = mk([{x: 0, y: 0, z: 0, f: 0}, {x: 2, y: 0, z: 0, f: 1}, {x: 4, y: 0, z: 0, f: 2}, {x: 6, y: 0, z: 0, f: 0}, {x: 8, y: 0, z: 0, f: 1}, {x: 10, y: 0, z: 0, f: 2}], 3);
    E.take(s, 0); E.take(s, 1); assert.strictEqual(s.over, null); const r = E.take(s, 2);
    assert.strictEqual(r.over, 'lose'); assert.strictEqual(E.take(s, 3).ok, false, 'plus rien ne se prend après la défaite');
});
t('tas vidé = gagné', () => {
    const s = mk([{x: 0, y: 0, z: 0, f: 0}, {x: 2, y: 0, z: 0, f: 0}, {x: 4, y: 0, z: 0, f: 0}], 3);
    E.take(s, 0); E.take(s, 1); assert.strictEqual(E.take(s, 2).over, 'win'); assert.strictEqual(s.bar.length, 0);
});
t('le tas a toujours un multiple de 3 tuiles, toutes les formes, toutes les tailles', () => {
    for (const shape of E.SHAPES) for (let W = 3; W <= 12; W++) for (let H = 2; H <= 10; H += 2) for (const Z of [1, 3, 6, 10]) {
        const p = E.positions({W, H, Z, shape, rows: [1, 2, 4, 8, 16]}); assert.ok(p.length >= 3 && p.length % 3 === 0, `${shape} ${W}×${H}×${Z} : ${p.length}`);
    }
});
t('🛡 la partie est toujours faisable : le plan de la construction gagne, pour de nombreuses graines et toutes les tailles de barre', () => {
    let n = 0;
    for (let N = 3; N <= 20; N++) for (const Z of [1, 2, 4, 6, 10]) for (const diff of ['facile', 'moyen', 'difficile']) for (const shape of E.SHAPES) {
        const W = 3 + ((N + Z) % 10), H = 2 + ((N * 3 + Z) % 9), seed = `g${N}-${Z}-${diff}-${shape}`;
        const s = E.create({N, Z, K: 3 + ((N * 5 + Z) % 30), W, H, shape, diff, seed, rows: [2, 4, 8]});
        assert.strictEqual(s.plan.length, s.tiles.length); assert.ok(E.replay(s, s.plan), `pas faisable : ${seed}`);
        // la barre ne dépasse jamais « cases − 1 » en suivant le plan
        const c = {...s, alive: s.alive.slice(), bar: [], over: null}; let mx = 0;
        s.plan.forEach(i => { E.take(c, i); mx = Math.max(mx, c.bar.length); }); assert.ok(mx <= N - 1);
        n++;
    }
    assert.ok(n > 1500);
});
t('🧠 le solveur (indépendant du plan) trouve une suite gagnante sur de nombreuses graines, la vérifie, et dit « non » quand c’est perdu', () => {
    for (let k = 0; k < 120; k++) {
        const N = 3 + (k % 10), s = E.create({N, Z: 1 + (k % 4), K: 3 + (k % 9), W: 3 + (k % 5), H: 2 + (k % 4), shape: E.SHAPES[k % 5], diff: ['facile', 'moyen', 'difficile'][k % 3], seed: 'solv' + k});
        const sol = E.solve(s, 200000); assert.ok(Array.isArray(sol), `solveur : pas de suite pour la graine ${k}`); assert.ok(E.replay(s, sol));
    }
    // trois piles de trois, chaque dessin à un étage différent dans chaque pile : avec une barre de 3, toujours perdu
    const lost = mk([[0, 2, 0], [0, 1, 1], [0, 0, 2], [2, 2, 1], [2, 1, 2], [2, 0, 0], [4, 2, 2], [4, 1, 0], [4, 0, 1]].map(([x, z, f]) => ({x, y: 0, z, f})), 3);
    assert.strictEqual(E.solve(lost), null, 'impossible : le solveur doit dire non');
});
t('🧠 grands tas (12 × 10, 6 étages) : faisables, solveur rapide', () => {
    for (let k = 0; k < 6; k++) { const s = E.create({N: 7, Z: 6, K: 12, W: 12, H: 10, diff: 'difficile', seed: 'grand' + k}); assert.ok(s.tiles.length > 400); assert.ok(E.replay(s, s.plan)); assert.ok(Array.isArray(E.solve(s, 60000))); }
});
t('💡 l’indice donne un coup sûr : en ne suivant que les indices après des coups au hasard, on gagne', () => {
    for (let k = 0; k < 40; k++) {
        const s = E.create({N: 5 + (k % 4), Z: 3, K: 8, W: 5, H: 4, diff: 'difficile', seed: 'h' + k}), rand = E.rng('r' + k);
        for (let m = 0; m < 3 && !s.over; m++) { const fr = E.freeList(s); const cnt = new Map(); s.bar.forEach(j => cnt.set(s.tiles[j].f, (cnt.get(s.tiles[j].f) || 0) + 1)); const safe = fr.filter(i => (cnt.get(s.tiles[i].f) || 0) === 2 || s.bar.length < s.N - 2); if (!safe.length) break; E.take(s, safe[Math.floor(rand() * safe.length)]); }
        if (s.over || !Array.isArray(E.solve(s, 200000))) continue; // seulement depuis une position encore gagnable
        let guard = 0;
        while (!s.over && guard++ < 1000) { const h = E.hint(s, 200000); assert.ok(h.i != null && h.sure, 'un coup sûr'); assert.ok(E.take(s, h.i).ok); }
        assert.strictEqual(s.over, 'win', 'graine ' + k);
    }
});
t('🔀 mélanger garde le même nombre de chaque dessin et garde la partie faisable', () => {
    let sure = 0;
    for (let k = 0; k < 60; k++) {
        const s = E.create({N: 7, Z: 3, K: 9, W: 6, H: 5, diff: 'moyen', seed: 'm' + k});
        for (let m = 0; m < 5; m++) E.take(s, s.plan.find(i => s.alive[i]));
        const count = () => { const c = {}; s.tiles.forEach((t, i) => { if (s.alive[i]) c[t.f] = (c[t.f] || 0) + 1; }); return JSON.stringify(c); };
        const before = count(), r = E.reshuffle(s, E.rng('x' + k));
        assert.ok(r); assert.strictEqual(count(), before);
        if (r.sure) { sure++; assert.ok(E.planOK(s), 'le plan du mélange gagne'); }
    }
    assert.ok(sure >= 55, `mélanges garantis : ${sure}/60`);
});
t('📅 la partie du jour est la même pour tous ce jour-là, et change le lendemain', () => {
    const a = E.create(E.dailyOpts('2026-12-21')), b = E.create(E.dailyOpts('2026-12-21')), c = E.create(E.dailyOpts('2026-12-22'));
    assert.strictEqual(JSON.stringify(a.tiles), JSON.stringify(b.tiles)); assert.notStrictEqual(JSON.stringify(a.tiles), JSON.stringify(c.tiles));
    assert.strictEqual(E.daySeed(new Date(2026, 11, 21)), 'jour-2026-12-21');
});
t('🏅 60 niveaux fabriqués toujours pareil, tous faisables, de plus en plus grands ; étoiles', () => {
    let prev = 0;
    for (let n = 1; n <= E.LEVELS; n++) {
        const o = E.level(n), a = E.create(o), b = E.create(E.level(n));
        assert.strictEqual(JSON.stringify(a.tiles), JSON.stringify(b.tiles)); assert.ok(E.replay(a, a.plan));
        if (n % 10 === 0) { assert.ok(a.tiles.length >= prev, `niveau ${n}`); prev = a.tiles.length; }
    }
    assert.deepStrictEqual([E.stars(0), E.stars(2), E.stars(5)], [3, 2, 1]);
});
t('🛡 jamais un vivant, une fiche confidentielle ni une fiche à respecter dans les tuiles de la famille', () => {
    const people = [{id: 1, first: 'Jean', last: 'MAZAUD', name: 'Jean MAZAUD', photo: 'media/a.jpg', job: 'Meunier', btown: 'Treignac'},
        {id: 2, first: 'Vivant', last: 'DURAND', living: true, photo: 'media/b.jpg', job: 'Boulanger', btown: 'Tulle'},
        {id: 3, first: 'Cachée', last: 'VALOMBRE', priv: true, photo: 'media/c.jpg', job: 'Notaire', btown: 'Auch'},
        {id: 4, first: 'Marie', last: 'LACOMBE', name: 'Marie LACOMBE', job: 'Tisserande', btown: 'Chamberet'},
        {id: 5, first: 'Pierre', last: 'DURANDAL', mem: true, job: 'Soldat'}];
    for (const kind of ['portraits', 'initiales', 'metiers']) {
        const {faces, family} = E.faces(kind, people, 12, E.rng('f'));
        assert.strictEqual(faces.length, 12);
        const txt = JSON.stringify(faces);
        ['Vivant', 'VALOMBRE', 'Cachée', 'Boulanger', 'Notaire', 'Tulle', 'Auch', 'Soldat', 'DURAND"', '"VA'].forEach(w => assert.ok(!txt.includes(w), `${kind} : « ${w} » ne doit pas paraître`));
        assert.ok(family >= 2, kind);
    }
    const p = E.faces('portraits', people, 12, E.rng('g')).faces.filter(f => f.k === 'p').map(f => f.id).sort();
    assert.deepStrictEqual(p, [1, 4]);
    assert.ok(E.faces('objets', people, 12).faces.every(f => f.k === 'o'));
});
console.log(`\n${ok} ✓ · ${ko} ✗`);
process.exit(ko ? 1 : 0);
