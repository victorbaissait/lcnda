#!/usr/bin/env node
/* 📄 Un document : ce que l'app comprend d'une phrase, sans jamais deviner (assets/js/app-document-lu-core.js).
 * Sans navigateur : une plage de dates reste entière, un événement n'est proposé qu'avec SA date, et quand la phrase raconte plusieurs choses c'est à toi de choisir.
 * Noms et textes inventés.   node tests/test-document-lu-lecture.js */
'use strict';
const assert = require('assert'), path = require('path'), M = require(path.join(__dirname, '../assets/js/app-document-lu-core.js'));
let ok = 0, ko = 0; const t = (n, f) => { try { f(); ok++; console.log('✓ ' + n); } catch (e) { ko++; console.log('✗ ' + n + '\n  ' + String(e && e.message || e).split('\n').slice(0, 6).join('\n  ')); } };
const raws = s => M.dates(s).map(d => d.raw), lu = s => { const c = M.couple(s, M.dates(s)); return c && [c.T ? c.T[0] : '', c.d.raw, c.flou ? 'à choisir' : '']; };

t('une plage de dates est gardée entière, comme elle est écrite', () => {
    for (const [s, r] of [['Il serait né entre 1785 et 1788.', ['entre 1785 et 1788']], ['Le dépôt a duré de la fin de 1805 au printemps de 1806.', ['de la fin de 1805 au printemps de 1806']], ['Le dépôt de Valombre, hiver 1805-1806', ['hiver 1805-1806']],
        ['La naissance tombe entre le 9 décembre 1786 et le 11 août 1787.', ['entre le 9 décembre 1786 et le 11 août 1787']], ['Une naissance entre le 30 janvier et le 11 août 1779.', ['entre le 30 janvier et le 11 août 1779']], ['Les trois semaines du 26 décembre 1778 au 15 janvier 1779', ['du 26 décembre 1778 au 15 janvier 1779']],
        ['Les baptêmes des années 1760 à 1800', ['des années 1760 à 1800']]]) assert.deepStrictEqual(raws(s), r, s);
});
t('deux dates séparées restent deux dates', () => { assert.deepStrictEqual(raws('Les actes de 1808 et 1809'), ['1808', '1809']); assert.deepStrictEqual(raws('Né en 1779, marié en 1808.'), ['1779', '1808']); assert.deepStrictEqual(raws('le 3 et 4 mai 1808'), ['3 et 4 mai 1808']); });
t('chaque date est un morceau exact du texte', () => { for (const s of ['Entre le 1er mai 1790 et le 3 juin 1791, rien.', 'de 1782 à 1808, les listes', 'vers 1779, puis l’été 1780', 'entre le 30 janvier et le 11 août 1779']) for (const d of M.dates(s)) assert.strictEqual(s.slice(d.i, d.j), d.raw, s); });
t('l’événement va avec sa date', () => {
    for (const [s, r] of [['Étienne Mazaud se disait né à Montval, vers 1779.', ['naissance', 'vers 1779', '']], ['Le « Jacques » des actes de 1808 et 1809 et le « Jean » marié en 1816 signent pareil.', ['mariage', '1816', '']], ['Il eut cinq enfants : Rose (1810), Michel (1819), Léonard (mort à sept ans en 1832).', ['mort', '1832', '']],
        ['Naissance d’Anne Lacombe, 21 janvier 1812 (acte 7). Est comparue Marie Durand, sage-femme, âgée de quarante ans, née en 1772.', ['naissance', '21 janvier 1812', '']], ['C’est en 1822 qu’il mourut.', ['mort', '1822', '']], ['Fin 1808, naissance de son fils.', ['naissance', 'Fin 1808', '']], ['Rose garde ce nom jusqu’à sa mort en 1885.', ['mort', '1885', '']]]) assert.deepStrictEqual(lu(s), r, s);
});
t('plusieurs choses, une négation, une liste de registres : rien n’est choisi à ta place', () => {
    for (const s of ['Neuf actes de plus : trois où on le voit vivre entre 1809 et 1811, la mort de sa belle-mère, les mariages de ses deux filles.', 'L’archive conserve un index des baptêmes de Montval de 1783 à 1840.', 'Il ne s’est marié ni à Valombre entre 1802 et 1832, ni ailleurs.', 'Le contrôle de 1804 donne le lieu de naissance de chaque soldat.',
        'Il s’est marié muni « d’une autorisation du ministre, en date du 2 avril 1807 ».', 'Sa naissance, à huit mois près : Lacombe déclare 21 ans le 15 novembre 1808.', 'On lit « Mazod » au mariage d’Étienne et « Mazaut » en 1809.']) { const c = lu(s); assert.ok(c, s); assert.deepStrictEqual([c[0], c[2]], ['', 'à choisir'], s); }
});
t('les autres événements gardent la date la plus proche', () => { assert.deepStrictEqual(lu('Trois actes le montrent, entre 1809 et 1811 : témoin d’une naissance.').slice(1), ['entre 1809 et 1811', '']); assert.deepStrictEqual(lu('Soldat, il est au dépôt en novembre 1805.').slice(0, 2), ['armee', 'novembre 1805']); assert.strictEqual(lu('Rien à dire en 1805.'), null); });
/* un petit PDF inventé : une page de sommaire (les points sont des morceaux séparés), une page de texte */
const L = (n, y, morceaux, h = 10) => morceaux.map(([s, x]) => ({s, x, y, w: s.length * 5, h, f: 'f1'})), PDF = [
    {n: 1, w: 595, h: 842, items: [...L(1, 80, [['Sommaire', 60]], 18), ...[['7', 'Le dépôt de Valombre, hiver 1805-1806', '72'], ['8', 'La mort d’Étienne Mazaud, 2 juin 1822', '81'], ['9', 'Le mariage, 15 novembre 1808', '90']].flatMap(([a, b, c], k) => [...L(1, 120 + k * 16, [[a, 60], [b, 80]]), ...Array.from({length: 24}, (_, i) => ({s: '.', x: 330 + i * 7, y: 120 + k * 16, w: 2, h: 10, f: 'f1'})), ...L(1, 120 + k * 16, [[c, 520]])])]},
    {n: 2, w: 595, h: 842, items: [...L(2, 80, [['Sa vie', 60]], 18), ...L(2, 120, [['Étienne Mazaud est né à Montval vers 1779. Il épouse Rose Lacombe le 15 novembre 1808.', 60]]), ...L(2, 134, [['Il ne s’est pas remarié avant 1820. Il est mort à Valombre le 2 juin 1822.', 60]])]}];
t('un sommaire n’est pas lu comme des événements', () => {
    const m = M.fromPdf(PDF), x = M.extract(m, {qui: 'Étienne Mazaud'}), D = x.filter(a => a.s === 'date'); assert.strictEqual(m.blocks.filter(b => b.t === 'som').length, 3, JSON.stringify(m.blocks.map(b => b.t))); assert.ok(D.length >= 3, D.length + ' dates'); assert.ok(D.every(a => a.page === 2), 'une ligne du sommaire est proposée');
    assert.deepStrictEqual(D.filter(a => a.ty).map(a => [a.ty, a.F.find(F => F.k === 'date').v]), [['naissance', 'vers 1779'], ['mariage', '15 novembre 1808'], ['mort', '2 juin 1822']]); const n = D.find(a => a.flou); assert.ok(n && /remarié/.test(n.titre) && !n.ty, 'la phrase à la négation'); for (const a of x) for (const F of a.F) if (!/^(type|col|n)$/.test(F.k)) assert.ok(M.mot(m, F), F.k + ' : ' + F.v);
});
t('« qui » : la personne écrite le plus près de l’événement', () => { const m = M.fromNodes ? M.fromNodes(M.nodesOfText('# Ses enfants\n\nIl eut cinq enfants : Rose Mazaud (1810), Michel Mazaud (1819), Léonard Mazaud (mort à sept ans en 1832).')) : null; const x = M.extract(m, {}).find(a => a.s === 'date'); assert.strictEqual(x.F.find(F => F.k === 'qui').v, 'Léonard Mazaud'); });
console.log(`\n${ok} ✓ · ${ko} ✗`); process.exit(ko ? 1 : 0);
