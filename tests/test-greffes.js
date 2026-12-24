#!/usr/bin/env node
/* Les greffes des archives (assets/js/heritage-greffes.js, lib/greffes.php, lib/atelier_plus3.php). Noms inventés.
 *     node tests/test-greffes.js */
'use strict';
const assert = require('assert');
const C = require('../assets/js/heritage-greffes.js');
let fails = 0;
const t = (name, fn) => { try { fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + ' : ' + e.message); } };
const who = {id: 5, first: 'Pierre', given: 'Pierre', last: 'MAZAUD', n: 'Pierre MAZAUD', gender: 'male', vars: []};
t('la faute d’une naissance : registre, greffe, table, index ; la première faute', () => {
    const ev = {tag: 'BIRT', date_text: '1824'};
    assert.deepStrictEqual(C.chain(ev, {}, who).map(s => s.k), ['acte', 'greffe', 'table', 'index']);
    const F = C.faultOf(ev, {acte: 'Mazaud', greffe: 'Mazand', index: 'Mazand'}, who);
    assert.strictEqual(F.f, 1); assert.match(F.dit, /^La faute « Mazand » est dans le double du greffe \(début 1825\)\./); assert.match(F.dit, /n’a rien inventé/);
    assert.match(C.faultOf(ev, {greffe: 'Mazand'}, who).dit, /le registre de la commune n’a pas été vu/);
    assert.match(C.faultOf({tag: 'CHR', date_text: '1760'}, {acte: 'Mazau'}, who).dit, /dans le registre de la paroisse/);
    assert.match(C.faultOf(ev, {acte: 'Mazaud'}, who).dit, /Aucune faute/);
});
t('mention marginale : mariage, divorce, décès, reconnaissance, légitimation ; rien pour le reste', () => {
    for (const s of ['mariage', 'divorce', 'décès', 'reconnaissance', 'légitimation']) assert.ok(C.mention({sorte: s}, 'Pierre MAZAUD'), s);
    for (const s of ['rectification', 'autre', '']) assert.strictEqual(C.mention({sorte: s}, 'X'), null, s);
    const m = C.mention({sorte: 'mariage', date: '3 mai 1902', lieu: 'Villeneuve'}, 'Pierre MAZAUD');
    assert.strictEqual(m.a, 'Mairie de Villeneuve'); assert.match(m.titre, /l’acte de mariage de Pierre MAZAUD/); assert.match(m.lettre, /3 mai 1902/);
    assert.match(C.mention({sorte: 'divorce'}, 'X').texte, /commune à trouver, date à trouver/);
});
t('de 1793 à 1803, le double part au district puis au département ; il est au greffe à partir du Code civil', () => {
    const deux = y => C.chain({tag: 'BIRT', date_text: y}, {}, who)[1].t;
    for (const y of ['1793', '1795', '1803']) assert.strictEqual(deux(y), 'Le double du registre', y);
    for (const y of ['1804', '1824', '1900']) assert.strictEqual(deux(y), 'Le double du greffe', y);
    const dit = y => C.faultOf({tag: 'BIRT', date_text: y}, {acte: 'Mazaud', greffe: 'Mazand', index: 'Mazand'}, who).dit;
    assert.match(dit('1795'), /dans le double du registre/); assert.doesNotMatch(dit('1795'), /greffe|tribunal/); assert.match(dit('1824'), /dans le double du greffe/);
});
t('écran en anglais : la piste est traduite, la lettre reste en français (elle part dans une mairie de France)', () => {
    const I = require('../assets/js/app-i18n.js'); I.provide('en', JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '../assets/i18n/en.json'), 'utf8'))); I.setLang('en', {persist: false, silent: true});
    try {
        const m = C.mention({sorte: 'mariage', date: '1902-05-03', lieu: 'Villeneuve'}, 'Anne MAZAUD');
        assert.match(m.titre, /marriage/); assert.doesNotMatch(m.titre + m.texte, /mariage|l’acte/); assert.strictEqual(m.a, 'Mairie de Villeneuve');
        assert.match(m.lettre, /^Madame, Monsieur,\n\nPouvez-vous m’envoyer une copie intégrale de l’acte de mariage d’Anne MAZAUD \(3 mai 1902\)/); assert.strictEqual(I.lang, 'en', 'la langue de l’écran revient');
        assert.ok(C.mention({sorte: 'marriage'}, 'X'), 'le mot de l’écran est reconnu aussi');
    } finally { I.setLang('fr', {persist: false, silent: true}); }
});
process.exit(fails ? 1 : 0);
