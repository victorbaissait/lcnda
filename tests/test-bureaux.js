#!/usr/bin/env node
/* 🏛 « Quel bureau pour quelle commune ? » (assets/js/app-bureaux-core.js ; serveur : lib/bureaux.php). Lieux inventés.
 *     node tests/test-bureaux.js */
'use strict';
const assert = require('assert');
const B = require('../assets/js/app-bureaux-core.js');
let fails = 0;
const t = (name, fn) => { try { fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + ' : ' + e.message); } };
const D = {offices: [{id: 1, kind: 'enr', name: 'Bourgneuf', y1: 0, y2: 0}, {id: 2, kind: 'enr', name: 'Villeneuve'}],
    communes: [{id: 1, kind: 'enr', bureau_id: 1, commune: 'La Vergne', y2: 1811}, {id: 2, kind: 'enr', bureau_id: 2, commune: 'La Vergne', y1: 1812}, {id: 3, kind: 'enr', bureau_id: 2, commune: 'Le Mas'}]};
const ix = B.index(D);
t('le bureau d’une commune change avec les années ; jamais choisi au hasard', () => {
    assert.strictEqual(B.find(ix, 'enr', {name: 'La Vergne'}, 1809).list[0].office.name, 'Bourgneuf');
    assert.strictEqual(B.find(ix, 'enr', {name: 'La Vergne'}, 1831).list[0].office.name, 'Villeneuve');
    assert.strictEqual(B.find(ix, 'enr', {name: 'La Vergne'}, 0).state, 'many');
    assert.strictEqual(B.find(ix, 'enr', {name: 'Montval'}, 1831).state, 'none');
    assert.strictEqual(B.find(ix, 'jp', {name: 'Le Mas'}, 1831).state, 'none');
});
t('les ancêtres rangés par bureau, et ceux dont le bureau manque', () => {
    const g = B.group(ix, 'enr', [{id: 1, name: 'Pierre MAZAUD', y: 1824, place: 1}, {id: 2, name: 'Léonard DURAND', y: 1824, place: 2}, {id: 3, name: 'Jeanne LACOMBE', y: 1809, place: 1}], {1: {name: 'La Vergne'}, 2: {name: 'Montval'}});
    assert.deepStrictEqual(g.offices.map(o => o.office.name).sort(), ['Bourgneuf', 'Villeneuve']); assert.strictEqual(g.missing[0].place.name, 'Montval');
});
t('la liste officielle : seulement les noms écrits dans un titre', () => {
    const town = B.towner([{ins: '19001', name: 'Villeneuve'}, {ins: '19002', name: 'Bourgneuf'}]);
    assert.deepStrictEqual(B.officesIn('enr', 'Bureau de l’enregistrement de Villeneuve', town).map(o => o.ins), ['19001']);
    assert.deepStrictEqual(B.officesIn('jp', 'Justice de paix du canton de Bourgneuf', town).map(o => o.name), ['Bourgneuf']);
    assert.strictEqual(B.officesIn('enr', 'Enregistrement. Registres divers du département', town).length, 0);
});
t('le tableur : envoyé puis relu, les mêmes bureaux et communes', () => {
    const m = B.toRows(D), r = B.fromRows(m);
    assert.strictEqual(r.items.length, 3); assert.strictEqual(r.bad.length, 0); assert.deepStrictEqual(r.items.map(i => i.commune.name).sort(), ['La Vergne', 'La Vergne', 'Le Mas']);
    assert.strictEqual(B.fromRows([['Commune', 'Bureau'], ['Le Mas', '']]).bad[0].why, 'name');
});
process.exit(fails ? 1 : 0);
