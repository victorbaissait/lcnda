'use strict';
/**
 * 👤 Le préfixe d'un nom : une particule (de, d', du, van, von…) s'écrit devant le NOM (« Jean de LACOMBE », « Jeanne d'ARC »),
 * un titre (Dr, Abbé…) devant le prénom (« Dr Jean MAZAUD »). Côté serveur (lib/bootstrap.php full_name) et dans l'app
 * (app.js personName, app-fiche-exports.js) : la même liste de particules.
 *     node tests/test-nom-particule.js
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {findPhp} = require('../electron/php-server');
const root = path.resolve(__dirname, '..');
let failed = 0;
const t = (name, fn) => { try { fn(); console.log('✓ ' + name); } catch (e) { failed++; console.log('✗ ' + name + '\n  ' + e.message); } };
const CASES = [
    [{prefix: 'de', first_name: 'Jean', last_name: 'LACOMBE'}, 'Jean de LACOMBE'],
    [{prefix: "d'", first_name: 'Jeanne', last_name: 'VALOMBRE'}, "Jeanne d'VALOMBRE"],
    [{prefix: 'D’', first_name: 'Anne', last_name: 'DURAND'}, 'Anne D’DURAND'],
    [{prefix: 'Dr', first_name: 'Jean', last_name: 'MAZAUD'}, 'Dr Jean MAZAUD'],
    [{prefix: 'van der', first_name: 'Piet', middle_name: 'Jan', last_name: 'DURAND', suffix: 'Jr'}, 'Piet Jan van der DURAND Jr'],
    [{prefix: 'de la', first_name: 'Marie', last_name: 'VALOMBRE'}, 'Marie de la VALOMBRE'],
    [{prefix: 'Abbé', first_name: 'Louis', last_name: 'LACOMBE'}, 'Abbé Louis LACOMBE'],
    [{prefix: '', first_name: 'Paul', last_name: 'MAZAUD'}, 'Paul MAZAUD'],
];
t('serveur : full_name met la particule devant le nom, le titre devant le prénom', () => {
    const php = findPhp(); if (!php) { console.log('  (PHP absent : passé)'); return; }
    const code = `require ${JSON.stringify(path.join(root, 'lib/bootstrap.php'))}; foreach (json_decode(stream_get_contents(STDIN), true) as $p) { echo full_name($p), "\\n"; }`;
    const r = spawnSync(php, ['-r', code], {input: JSON.stringify(CASES.map(c => c[0])), encoding: 'utf8'});
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(r.stdout.trim().split('\n'), CASES.map(c => c[1]));
});
t('app : personName (app.js) et l’export de la fiche suivent la même règle', () => {
    const app = fs.readFileSync(path.join(root, 'assets/js/app.js'), 'utf8'), exp = fs.readFileSync(path.join(root, 'assets/js/app-fiche-exports.js'), 'utf8');
    const re = app.match(/const NAME_PARTICLE = (\/\^\(\?:[^\n]+?\)\$\/i);/); assert.ok(re, 'NAME_PARTICLE dans app.js');
    assert.ok(exp.includes(re[1].slice(0, -1)), 'la même liste dans app-fiche-exports.js');
    // personNamePlain (la règle) et personName (la même, sauf un autre ordre choisi dans Réglages → « Noms et dates » : window.LCNDA_NOMS_DATES)
    const from = app.indexOf('const NAME_PARTICLE'), last = app.indexOf('const personName = person =>'); assert.ok(from > 0 && last > from, 'personName dans app.js');
    const make = win => new Function('window', app.slice(from, app.indexOf('\n', last)) + '\nreturn {personName, personNamePlain};')(win);
    const sans = make({}), regle = make({LCNDA_NOMS_DATES: {formatName: p => `${p.last_name}, ${p.first_name}`}});
    CASES.forEach(([p, want]) => { assert.equal(sans.personNamePlain(p), want); assert.equal(sans.personName(p), want); assert.equal(regle.personName(p), `${p.last_name}, ${p.first_name}`, 'le réglage « Noms et dates » passe devant'); });
    assert.equal(sans.personName(null), 'Personne sans nom');
});
console.log(failed ? `\n${failed} échec(s)` : '\nTout est bon.');
process.exit(failed ? 1 : 0);
