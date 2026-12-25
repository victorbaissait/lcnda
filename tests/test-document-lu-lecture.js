#!/usr/bin/env node
/* 📄 Un document : ce que l'app comprend d'une phrase, sans jamais deviner (assets/js/app-document-lu-core.js).
 * Sans navigateur : une plage de dates reste entière, un événement n'est proposé qu'avec SA date, et quand la phrase raconte plusieurs choses c'est à toi de choisir.
 * Noms et textes inventés.   node tests/test-document-lu-lecture.js */
'use strict';
const assert = require('assert'), path = require('path'), M = require(path.join(__dirname, '../assets/js/app-document-lu-core.js'));
let ok = 0, ko = 0; const t = (n, f) => { try { f(); ok++; console.log('✓ ' + n); } catch (e) { ko++; console.log('✗ ' + n + '\n  ' + String(e && e.message || e).split('\n').slice(0, 6).join('\n  ')); } };
const raws = s => M.dates(s).map(d => d.raw), lu = s => { const c = M.couple(s, M.dates(s)); return c && [c.T ? c.T[0] : '', c.d.raw, c.flou ? 'à choisir' : '']; };

t('une plage de dates est gardée entière, comme elle est écrite', () => {
    for (const [s, r] of [['Elle serait née entre 1842 et 1847.', ['entre 1842 et 1847']], ['Le chantier a duré de la fin de 1847 au printemps de 1848.', ['de la fin de 1847 au printemps de 1848']], ['Le chantier de Valombre, hiver 1847-1848', ['hiver 1847-1848']],
        ['La vente tombe entre le 3 mars 1848 et le 21 juin 1849.', ['entre le 3 mars 1848 et le 21 juin 1849']], ['Un baptême entre le 4 février et le 19 juin 1771.', ['entre le 4 février et le 19 juin 1771']], ['Les deux mois du 17 novembre 1771 au 23 janvier 1772', ['du 17 novembre 1771 au 23 janvier 1772']],
        ['Les baptêmes des années 1741 à 1767', ['des années 1741 à 1767']]]) assert.deepStrictEqual(raws(s), r, s);
});
t('deux dates séparées restent deux dates', () => { assert.deepStrictEqual(raws('Les actes de 1847 et 1848'), ['1847', '1848']); assert.deepStrictEqual(raws('Née en 1824, mariée en 1847.'), ['1824', '1847']); assert.deepStrictEqual(raws('le 3 et 4 mai 1847'), ['3 et 4 mai 1847']); });
t('chaque date est un morceau exact du texte', () => { for (const s of ['Entre le 1er mai 1790 et le 3 juin 1791, rien.', 'de 1842 à 1848, les listes', 'vers 1847, puis l’été 1848', 'entre le 4 février et le 19 juin 1771']) for (const d of M.dates(s)) assert.strictEqual(s.slice(d.i, d.j), d.raw, s); });
t('l’événement va avec sa date', () => {
    for (const [s, r] of [['Étienne Mazaud se disait né à Montval, vers 1824.', ['naissance', 'vers 1824', '']], ['Le « Blaise » des listes de 1847 et 1848 et le « Martial » marié en 1856 tiennent la même auberge.', ['mariage', '1856', '']], ['Elle eut quatre enfants : Rose (1842), Paul (1847), Léonard (mort à onze mois en 1852).', ['mort', '1852', '']],
        ['Naissance d’Anne Lacombe, 5 mars 1847 (acte 7). Est venue Marie Durand, sage-femme, âgée de trente ans, née en 1817.', ['naissance', '5 mars 1847', '']], ['C’est en 1871 qu’il mourut.', ['mort', '1871', '']], ['Fin 1847, naissance de son fils.', ['naissance', 'Fin 1847', '']], ['Rose tient la boutique jusqu’à sa mort en 1897.', ['mort', '1897', '']]]) assert.deepStrictEqual(lu(s), r, s);
});
t('plusieurs choses, une négation, une liste de registres : rien n’est choisi à ta place', () => {
    for (const s of ['Six feuilles de plus : deux qui le montrent au travail entre 1847 et 1849, la mort de son associé, les mariages de ses trois neveux.', 'La mairie garde un index des baptêmes de Montval de 1741 à 1771.', 'Elle ne s’est mariée ni à Valombre entre 1842 et 1849, ni ailleurs.', 'Le rôle de 1847 indique le lieu de naissance des conscrits.',
        'Elle s’est mariée avec « la permission du tuteur, en date du 6 juin 1847 ».', 'Sa naissance, à deux ans près : Durand se donne 34 ans le 6 juin 1847.', 'On lit « Lacombe » au mariage de Rose et « La Combe » en 1848.']) { const c = lu(s); assert.ok(c, s); assert.deepStrictEqual([c[0], c[2]], ['', 'à choisir'], s); }
});
t('les autres événements gardent la date la plus proche', () => { assert.deepStrictEqual(lu('Deux lettres le montrent, entre 1847 et 1849 : témoin d’une naissance.').slice(1), ['entre 1847 et 1849', '']); assert.deepStrictEqual(lu('Soldat, il est à la caserne en mars 1848.').slice(0, 2), ['armee', 'mars 1848']); assert.strictEqual(lu('Rien à dire en 1847.'), null); });
/* un petit PDF inventé : une page de sommaire (les points sont des morceaux séparés), une page de texte */
const L = (n, y, morceaux, h = 10) => morceaux.map(([s, x]) => ({s, x, y, w: s.length * 5, h, f: 'f1'})), PDF = [
    {n: 1, w: 595, h: 842, items: [...L(1, 80, [['Sommaire', 60]], 18), ...[['7', 'Le chantier de Valombre, hiver 1847-1848', '72'], ['8', 'La mort d’Étienne Mazaud, 9 mai 1871', '81'], ['9', 'Le mariage, 6 juin 1847', '90']].flatMap(([a, b, c], k) => [...L(1, 120 + k * 16, [[a, 60], [b, 80]]), ...Array.from({length: 24}, (_, i) => ({s: '.', x: 330 + i * 7, y: 120 + k * 16, w: 2, h: 10, f: 'f1'})), ...L(1, 120 + k * 16, [[c, 520]])])]},
    {n: 2, w: 595, h: 842, items: [...L(2, 80, [['Sa vie', 60]], 18), ...L(2, 120, [['Étienne Mazaud est né à Montval vers 1824. Il épouse Rose Lacombe le 6 juin 1847.', 60]]), ...L(2, 134, [['Il ne s’est pas remarié avant 1859. Il est mort à Valombre le 9 mai 1871.', 60]])]}];
t('un sommaire n’est pas lu comme des événements', () => {
    const m = M.fromPdf(PDF), x = M.extract(m, {qui: 'Étienne Mazaud'}), D = x.filter(a => a.s === 'date'); assert.strictEqual(m.blocks.filter(b => b.t === 'som').length, 3, JSON.stringify(m.blocks.map(b => b.t))); assert.ok(D.length >= 3, D.length + ' dates'); assert.ok(D.every(a => a.page === 2), 'une ligne du sommaire est proposée');
    assert.deepStrictEqual(D.filter(a => a.ty).map(a => [a.ty, a.F.find(F => F.k === 'date').v]), [['naissance', 'vers 1824'], ['mariage', '6 juin 1847'], ['mort', '9 mai 1871']]); const n = D.find(a => a.flou); assert.ok(n && /remarié/.test(n.titre) && !n.ty, 'la phrase à la négation'); for (const a of x) for (const F of a.F) if (!/^(type|col|n)$/.test(F.k)) assert.ok(M.mot(m, F), F.k + ' : ' + F.v);
});
t('« qui » : la personne écrite le plus près de l’événement', () => { const m = M.fromNodes ? M.fromNodes(M.nodesOfText('# Ses enfants\n\nElle eut quatre enfants : Rose Mazaud (1842), Paul Mazaud (1847), Léonard Mazaud (mort à onze mois en 1852).')) : null; const x = M.extract(m, {}).find(a => a.s === 'date'); assert.strictEqual(x.F.find(F => F.k === 'qui').v, 'Léonard Mazaud'); });
t('dates en chiffres et dates révolutionnaires : gardées comme elles sont écrites ; un jour impossible ne donne que l’année', () => {
    for (const [s, r] of [['Né le 08/02/1919 à Montval', [['08/02/1919', '1919-02-08']]], ['né le 8.2.1919', [['8.2.1919', '1919-02-08']]], ['1919-02-08 : naissance', [['1919-02-08', '1919-02-08']]], ['le 8 fév. 1919', [['8 fév. 1919', '1919-02-08']]], ['le 3 juill. 1820', [['3 juill. 1820', '1820-07-03']]],
        ['Né le 12 frimaire an XII', [['12 frimaire an XII', '1803-12-04']]], ['le 12 frimaire an XII (4 décembre 1803)', [['12 frimaire an XII', '1803-12-04']]], ['avant le 5 nivôse an 13', [['avant le 5 nivôse an 13', '1804-12-26']]], ['1er vendémiaire an II', [['1er vendémiaire an II', '1793-09-22']]],
        ['02/25/1919', [['1919', '1919']]], ['31/02/1900', [['1900', '1900']]], ['12 frimaire an XV', []], ['Jan Lacombe, Jan 1816', [['1816', '1816']]], ['du 01/02/1820 au 03/04/1821', [['du 01/02/1820 au 03/04/1821', '1820-02-01/1821-04-03']]]]) assert.deepStrictEqual(M.dates(s).map(d => [d.raw, d.iso]), r, s);
    assert.deepStrictEqual(lu('Marie Lacombe est née à Montredon le 08/02/1819.').slice(0, 2), ['naissance', '08/02/1819']); assert.strictEqual(lu('08/02/1919 mariage avec Louise')[0], 'mariage'); assert.strictEqual(lu('Les 3 décès de 1847 sont recopiés.')[0], '');
});
console.log(`\n${ok} ✓ · ${ko} ✗`); process.exit(ko ? 1 : 0);
