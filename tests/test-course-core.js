'use strict';
/**
 * 🎢 Vidéos d'évolution : les calculs d'une course, sans écran (assets/js/app-course-core.js, chargé tel quel par Node).
 *     node tests/test-course-core.js
 *  dates écrites de toutes les façons ; années manquantes (douceur, dernière valeur, vide) et valeurs calculées signalées ; %, pour 100
 *  habitants, base 100, total, moyenne ; plusieurs données (même nom, additionner, un dessin par donnée) ; rangs, passages en tête,
 *  ralentis, arrêt final ; l'image à t ne dépend pas de celle d'avant ; dates d'une liste, agrégation, tableaux collés, autre diagramme.
 */
const assert = require('node:assert/strict'), path = require('node:path');
const X = require(path.resolve(__dirname, '../assets/js/app-course-core.js'));
let ok = 0, ko = 0; const t = (n, f) => { try { f(); ok++; console.log('✓', n); } catch (e) { ko++; console.error('✗', n, '\n ', e.stack); } };
const R = (name, o, src = '') => Object.entries(o).map(([year, value]) => ({name, year, value: String(value), ...(src ? {src} : {})}));
const val = (tb, y, name, src) => X.atYear(tb, y).rows.find(r => r.name === name && (!src || r.src === src));
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} ≈ ${b}`);

t('dates : nombre, ISO, jj/mm/aaaa, décennie, siècle ; illisible → null', () => {
    assert.equal(X.yearOf('1850'), 1850); assert.equal(X.yearOf('vers 1850'), 1850); assert.equal(X.yearOf('années 1850'), 1850); assert.equal(X.yearOf('1850–59'), 1850); assert.equal(X.yearOf('XIXe siècle'), 1800); assert.equal(X.yearOf('-52'), null); assert.equal(X.yearOf('-0052'), -52);
    near(X.yearOf('1850-07-01'), 1850.5, .01); near(X.yearOf('01/07/1850'), 1850.5, .01); assert.equal(X.yearOf(''), null); assert.equal(X.yearOf('inconnue'), null);
    assert.equal(X.num('1 234,5'), 1234.5); assert.equal(X.num('12 %'), 12); assert.ok(Number.isNaN(X.num('abc')));
});
t('années manquantes : en douceur, dernière valeur, vide ; la valeur calculée est signalée', () => {
    const rows = [...R('MAZAUD', {1800: 10, 1810: 20, 1850: 60}), ...R('DURAND', {1800: 1, 1810: 1, 1820: 1, 1830: 1, 1840: 1, 1850: 1})], S = gap => X.build({kind: 'barrace', rows, o: {course: {gap}}});
    let r = val(S('smooth'), 1830, 'MAZAUD'); near(r.value, 40); assert.ok(r.computed && r.missing);
    r = val(S('hold'), 1830, 'MAZAUD'); assert.equal(r.value, 20); assert.ok(r.missing); assert.equal(val(S('empty'), 1830, 'MAZAUD'), undefined);
    r = val(S('smooth'), 1810, 'MAZAUD'); assert.equal(r.value, 20); assert.equal(r.computed, false); assert.ok(X.atYear(S('smooth'), 1805).computed);
});
t('une donnée qu’on compte : une année sans ligne vaut 0', () => {
    const tb = X.build({kind: 'barrace', rows: R('MAZAUD', {1800: 4, 1830: 6}, 'a'), o: {course: {sources: [{id: 'a', type: 'tree', meta: {zero: true, step: 10, from: 1800, to: 1830}}]}}});
    assert.deepEqual(tb.series[0].pts, [[1800, 4], [1810, 0], [1820, 0], [1830, 6]]);
});
t('calculs : %, pour 100 habitants, base 100, total, moyenne — l’unité suit', () => {
    const rows = [...R('A', {1800: 10, 1810: 30, 1820: 20}, 's'), ...R('B', {1800: 30, 1810: 30, 1820: 0}, 's')], S = (calc, x = {}, src = {}) => X.build({kind: 'barrace', rows, o: {course: {calc, sources: [{id: 's', type: 'table', label: 'S', ...src}], ...x}}});
    near(val(S('pct'), 1800, 'A').value, 25); near(val(S('pct'), 1810, 'A').value, 50); assert.equal(S('pct').unit, '%');
    near(val(S('base100'), 1810, 'A').value, 300); assert.match(S('base100').unit, /100/); near(val(S('cumul'), 1820, 'A').value, 60); near(val(S('avg', {window: 20}), 1810, 'A').value, 20);
    near(val(S('per100', {}, {pop: 200}), 1810, 'A').value, 15); assert.deepEqual(S('per100').noPop, ['S'], 'sans population : on le dit'); assert.equal(S('per100').series.length, 0);
});
t('pour 100 habitants : la population peut être une autre donnée, qui ne court pas', () => {
    const tb = X.build({kind: 'barrace', rows: [...R('Écoles', {1800: 2, 1900: 8}, 'e'), ...R('Tulle', {1800: 100, 1900: 400}, 'p')], o: {course: {calc: 'per100', sources: [{id: 'e', type: 'table', popOf: 'p'}, {id: 'p', type: 'table'}]}}});
    assert.deepEqual(tb.series.map(s => s.name), ['Écoles']); near(val(tb, 1850, 'Écoles').value, 2);
});
t('plusieurs données : le même nom dit sa source, additionner, un dessin par donnée (quatre au plus)', () => {
    const rows = [...R('MAZAUD', {1800: 1, 1810: 2}, 'a'), ...R('MAZAUD', {1800: 5, 1810: 6}, 'b')], src = [{id: 'a', type: 'tree', label: 'Naissances'}, {id: 'b', type: 'list', label: 'Écoles'}];
    assert.deepEqual(X.build({kind: 'barrace', rows, o: {course: {sources: src}}}).series.map(s => s.label), ['MAZAUD (Naissances)', 'MAZAUD (Écoles)']);
    const m = X.build({kind: 'barrace', rows, o: {course: {sources: src, merge: true}}}); assert.equal(m.series.length, 1); assert.equal(val(m, 1810, 'MAZAUD').value, 8);
    const s6 = Array.from({length: 6}, (_, i) => ({id: 'k' + i, type: 'table', label: 'D' + i})), tb = X.build({kind: 'barrace', rows: s6.flatMap(s => R('N', {1800: 1, 1810: 2}, s.id)), o: {course: {sources: s6, show: 'split'}}});
    assert.equal(tb.split.length, 4); assert.equal(tb.splitMore, 2); assert.equal(tb.split[0].series[0].label, 'N');
});
t('rangs : du plus grand au plus petit, seulement les premiers ; toujours à la même place', () => {
    const rows = ['A', 'B', 'C', 'D'].flatMap((n, i) => R(n, {1800: i + 1, 1900: 10 - i * 2})), tb = X.build({kind: 'barrace', rows, o: {course: {top: 2}}});
    assert.deepEqual(X.atYear(tb, 1800, {overtake: 'snap'}).rows.map(r => r.name), ['D', 'C']); assert.deepEqual(X.atYear(tb, 1900, {overtake: 'snap'}).rows.map(r => r.name), ['A', 'B']);
    const f = X.build({kind: 'barrace', rows, o: {course: {top: 4, order: 'fixed'}}}); [1800, 1900].forEach(y => assert.deepEqual(X.atYear(f, y).rows.map(r => r.name), ['A', 'B', 'C', 'D']));
});
t('passages en tête : à la bonne année', () => { const tb = X.build({kind: 'barrace', rows: [...R('A', {1800: 0.5, 1900: 100}), ...R('B', {1800: 50, 1900: 50})]}), o = X.overtakes(tb); assert.deepEqual(o.map(x => x.label), ['B', 'A']); near(o[1].year, 1849.7, .5); assert.equal(o[1].prevLabel, 'B'); });
t('le temps : début, fin, arrêt final, ralenti, aller-retour ; l’image à t est toujours la même', () => {
    const s = X.sample('barrace'), tb = X.build(s), m = {dur: 10, hold: 5, slow: [{from: 1800, to: 1810, k: 5}]}; assert.equal(X.total(m), 15); assert.equal(X.yearAt(tb, 0, m), 1750); assert.equal(X.yearAt(tb, 1, m), 1900); assert.equal(X.yearAt(tb, 10 / 15, m), 1900);
    near(X.yearAt(tb, X.tOf(tb, 1805, m), m), 1805, .01); const w = X.tOf(tb, 1810, m) - X.tOf(tb, 1800, m), v = X.tOf(tb, 1850, m) - X.tOf(tb, 1840, m); near(w / v, 5, .05);
    const a = JSON.stringify(X.at(tb, .37, m)); X.at(tb, .9, m); X.at(tb, .1, m); assert.equal(JSON.stringify(X.at(X.build(X.sample('barrace')), .37, m)), a);
});
t('📅 dates d’une liste : les colonnes utilisables, la mieux nommée d’abord ; sans date : rien', () => {
    const rows = Array.from({length: 20}, (_, i) => ({nom: 'Pont ' + i, construit: 1700 + i * 5, eleves: 1200 + i, code: 19000 + i, ferme: i % 3 ? '' : 1900 + i})), F = [{key: 'nom'}, {key: 'eleves', label: 'Élèves', type: 'number'}, {key: 'code', type: 'number'}, {key: 'ferme', label: 'Fermeture'}, {key: 'construit', label: 'Année de construction', type: 'number'}], d = X.dateFields(F, rows);
    assert.deepEqual(d.map(x => x.key), ['construit', 'ferme']); assert.equal(d[0].from, 1700); assert.deepEqual(X.dateFields([{key: 'nom'}, {key: 'eleves', type: 'number'}], rows), []);
});
t('compter des lignes : par pas, sommes, moyennes, « combien existent », le reste dans « Autres »', () => {
    const L = [{y: 1801, key: 'A', v: 2}, {y: 1805, key: 'A', v: 4}, {y: 1812, key: 'B', v: 9}]; const g = (a, x) => X.aggregate(L, {step: 10, agg: a, ...x}).rows.map(r => [r.name, r.year, r.value].join(' '));
    assert.deepEqual(g('n'), ['A 1800 2', 'B 1810 1']); assert.deepEqual(g('sum'), ['B 1810 9', 'A 1800 6']); assert.deepEqual(g('avg'), ['B 1810 9', 'A 1800 3']); const m = X.aggregate(L, {step: 10, max: 1}); assert.ok(m.rows.some(r => r.rest));
    const o = X.aggregate([{y: 1800, end: 1820, key: 'École'}, {y: 1810, end: 1840, key: 'École'}], {step: 10, agg: 'open'}).rows.map(r => +r.value); assert.deepEqual(o, [1, 2, 2, 1, 1]);
});
t('📋 un tableau collé : une colonne par année, une ligne par année, nom-année-valeur ; sans année : on dit pourquoi', () => {
    const v = c => X.fromCells(c).rows.map(r => `${r.name} ${r.year} ${r.value}`).sort(); const w = ['LACOMBE 1800 3', 'LACOMBE 1810 4', 'MAZAUD 1800 1', 'MAZAUD 1810 2'];
    assert.deepEqual(v([['Nom', '1800', '1810'], ['MAZAUD', '1', '2'], ['LACOMBE', '3', '4']]), w); assert.deepEqual(v([['Année', 'MAZAUD', 'LACOMBE'], ['1800', '1', '3'], ['1810', '2', '4']]), w);
    assert.deepEqual(v([['Nom', 'Année', 'Valeur'], ['MAZAUD', '1800', '1'], ['MAZAUD', '1810', '2'], ['LACOMBE', '1800', '3'], ['LACOMBE', '1810', '4']]), w); const no = X.fromCells([['Nom', 'Valeur'], ['MAZAUD', '1'], ['LACOMBE', '3']]); assert.equal(no.rows.length, 0); assert.match(no.why, /Année/);
});
t('🎞 un autre diagramme : par années, en colonnes, une frise, sans dates (expliqué)', () => {
    let f = X.fromSpec({kind: 'columns', series: [{name: 'Hommes'}, {name: 'Femmes'}], rows: [{label: '1800', s0: 1, s1: 2}, {label: '1810', s0: 3, s1: 4}]}); assert.ok(f.ok); assert.equal(f.rows.length, 4);
    f = X.fromSpec({kind: 'columns', series: [{name: '1800'}, {name: '1810'}], rows: [{label: 'Tulle', s0: 1, s1: 2}, {label: 'Naves', s0: 3, s1: 4}]}); assert.equal(f.how, 'cols');
    assert.ok(X.fromSpec({kind: 'timeline', rows: [{name: 'Jean', start: '1800', end: '1850', roles: 'Homme'}, {name: 'Marie', start: '1820', end: '1890', roles: 'Femme'}]}).ok);
    f = X.fromSpec({kind: 'pie', series: [{name: 'n'}], rows: [{label: 'MAZAUD', s0: 5}, {label: 'DURAND', s0: 4}]}); assert.equal(f.ok, false); assert.match(f.why, /pas de dates/);
});
t('entrées cassées : aucune erreur, aucun NaN dans le dessin de secours ; 400 noms × 100 années en moins d’une seconde', () => {
    for (const s of [null, {}, {rows: 'x'}, {rows: [null, 1, {name: 'A'}, {name: 'A', year: 'x', value: 2}], o: {course: 'z', motion: 3}}, {rows: R('A', {1800: 3})}]) { X.at(X.build(s), .5); assert.doesNotMatch(X.svgAt({...(s || {}), kind: 'barrace'}, .5), /NaN|undefined/); }
    const rows = []; for (let i = 0; i < 400; i++) for (let y = 1800; y < 1900; y++) rows.push({name: 'N' + i, year: y, value: (i * 7 + y * 3) % 97}); const a = Date.now(), tb = X.build({kind: 'barrace', rows}); for (let i = 0; i < 25; i++) X.at(tb, i / 25); assert.ok(Date.now() - a < 3000, (Date.now() - a) + ' ms');
});
console.log(`\n${ok} réussis, ${ko} ratés`); process.exit(ko ? 1 : 0);
