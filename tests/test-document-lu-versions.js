#!/usr/bin/env node
/* 📄 Un document : deux versions du même document (assets/js/app-document-lu-version.js, heritage-document-lu-i.js, lib/document_lu.php).
 *   moteur      sans navigateur : ce qui se suit d'une version à l'autre, ce qui est nouveau, changé, parti ; jamais deux lignes sans rapport ;
 *   ecran       dans l'app : les cases « nouveau », « ce qui change », « ce qui n'y est plus », la mise à jour de ce qui était déjà pris, le retour à la version d'avant (la base exactement comme avant) ;
 *   telephone   390 px, et 1 000 px avec un texte agrandi ;          invite   la consultation ne reçoit rien de tout ça.
 * Familles, lieux et cotes inventés.
 *   node tests/test-document-lu-versions.js          SEUL=moteur,ecran,telephone,invite          PHOTOS=<dossier>          SOMBRE=1 */
'use strict';
const assert = require('assert'), fs = require('fs'), M = require('../assets/js/app-document-lu-core.js');
const SEUL = (process.env.SEUL || '').split(',').filter(Boolean), veut = k => !SEUL.length || SEUL.includes(k);
let ok = 0, bad = 0; const T = async (n, f) => { try { await f(); ok++; console.log('✓ ' + n); } catch (e) { bad++; console.log('✗ ' + n + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 14).join('\n  ').slice(0, 1600)); } };

/* ═════════ un petit rapport inventé, écrit en morceaux ═════════ */
const h = (text, lvl = 2) => ({t: 'h', lvl, text}), p = text => ({t: 'p', text}), li = text => ({t: 'li', text}), tab = (...rows) => ({t: 'table', rows});
const lis = (N, qui = 'Rose Grandval') => { const m = M.fromNodes([h('Rose Grandval, couturière de Montval', 1), ...N]); return {m, x: M.extract(m, {qui, phrases: true, grand: 80})}; };
const compare = (N1, N2) => { const a = lis(N1), b = lis(N2), c = M.compare(a.x, b.x, {A: a.m, B: b.m}); assert.deepStrictEqual([a.x.soucis, b.x.soucis], [[], []]); return {...c, dit: {plus: c.neuves.map(x => x.titre), moins: c.retirees.map(x => x.titre), change: c.changees.map(z => [z.b.titre, ...z.d.map(([F, G]) => `${F.nom || F.k} : ${G?.v || '—'} → ${F.v || '—'}`), ...(z.deg ? [`${z.a.deg} → ${z.b.deg}`] : []), ...(z.plus || z.moins ? [`+${z.plus} −${z.moins}`] : [])])}}; };
const FAITS = (...r) => tab(['Question', 'Ce qu’on peut dire', 'Degré', 'Preuve'], ...r), CHRONO = (...r) => tab(['Date', 'Ce qui se passe', 'Preuve'], ...r), PLAN = (...r) => tab(['Quoi', 'Où', 'Cote'], ...r);

async function moteur() {
    await T('le même document : rien n’est nouveau, rien ne part', () => {
        const N = [h('1. Les faits'), FAITS(['Métier', 'Couturière à Montval', 'Établi', 'P1'], ['Naissance', '4 février 1843, à Montval', 'Établi', 'P2']), h('2. La chronologie'), CHRONO(['1866', 'Mariage de Rose et de Paul Delvaux', 'P3'])], c = compare(N, N); assert.deepStrictEqual([c.neuves.length, c.changees.length, c.retirees.length, c.petites], [0, 0, 0, 0]); assert.ok(c.pareilles > 3);
    });
    await T('un renvoi qui change de numéro, ou un rang, ne compte pas', () => {
        const N = (ch, o) => [h('1. À faire'), li(`Relire le registre de 1861 à la mairie (chapitre ${ch}, annexe ${o}).`), li('Photographier la façade de l’atelier.'), h('2. Les étoffes'), h('Ce qu’il en reste', 3), tab(['Ordre', 'Étoffe', 'Mesure'], [o, 'Laine', '3 aunes'], ['4', 'Lin', '5 aunes'], ['5', 'Velours', '1 aune'])], c = compare(N(14, '2'), N(16, '1')); assert.deepStrictEqual([c.dit.plus, c.dit.moins, c.dit.change], [[], [], []]); assert.ok(c.petites >= 1, 'petites : ' + c.petites);
    });
    await T('une date corrigée est un changement, pas une ligne partie et une autre venue', () => {
        const c = compare([h('1. La chronologie'), CHRONO(['1843', 'Naissance de Rose à Montval', ''], ['1866', 'Rose épouse Paul Delvaux à Montval', ''])], [h('1. La chronologie'), CHRONO(['4 février 1843', 'Naissance de Rose à Montval', ''], ['1866', 'Rose épouse Paul Delvaux à Montval', ''])]);
        assert.deepStrictEqual([c.dit.plus, c.dit.moins], [[], []]); assert.strictEqual(c.dit.change.length, 1); assert.ok(c.dit.change[0].includes('Date : 1843 → 4 février 1843'), JSON.stringify(c.dit.change));
    });
    await T('des lignes au même titre suivent leur date, jamais leur rang', () => {
        const L = [['12 mars 1861', '18 ans', 'elle-même'], ['3 mai 1862', '19 ans', 'son père'], ['9 mai 1866', '22 ans', 'elle-même']], N = l => [h('1. Son âge'), tab(['Date', 'Âge dit', 'Qui parle'], ...l)], c = compare(N(L), N([L[0], ['2 août 1861', '18 ans', 'le maire'], L[1], L[2]]));
        assert.deepStrictEqual([c.dit.moins, c.dit.change], [[], []]); assert.strictEqual(c.neuves.length, 1, JSON.stringify(c.dit)); assert.ok(c.neuves[0].F.some(F => F.v === '2 août 1861'), JSON.stringify(c.neuves[0].F.map(F => F.v)));
    });
    await T('deux cotes différentes ne sont jamais la même recherche', () => {
        const N = c => [h('1. Où chercher'), PLAN(['Le recensement de la rue Basse', 'Archives de Montval', c])], c = compare(N('3 F 12'), N('3 F 13')); assert.deepStrictEqual([c.neuves.length, c.retirees.length, c.changees.length], [1, 1, 0], JSON.stringify(c.dit));
    });
    await T('une phrase reprise avec d’autres mots se suit ; une autre phrase, non', () => {
        const N = (...l) => [h('1. Où chercher'), ...l.map(li)], c = compare(N('Les descendants de Paul Delvaux, qui ont peut-être des papiers.', 'Le plan de la rue Basse avant l’incendie.'), N('Les descendants de Paul Delvaux et d’Anne Lacombe, qui ont peut-être des papiers. Leur village est connu.', 'La patente de la boutique voisine, en 1851.'));
        assert.strictEqual(c.dit.change.length, 1, JSON.stringify(c.dit)); assert.ok(/descendants/.test(c.dit.change[0][0])); assert.ok(c.dit.moins.some(t => /plan de la rue Basse/.test(t)) && c.dit.plus.some(t => /patente/.test(t)), JSON.stringify(c.dit));
    });
    await T('des actes renumérotés gardent leur cote et leur date', () => {
        const acte = (n, t, r) => [h(`P${n}. ${t}`, 3), p(r)], A1 = 'Le mariage de Rose et de Paul Delvaux, 9 mai 1866', r1 = 'Archives de Montval, 3 E 512, image 14. Rose Grandval, couturière, épouse Paul Delvaux, relieur, le 9 mai 1866.', A2 = 'Le baptême de Jeanne, 12 mars 1851', r2 = 'Archives de Montval, 3 E 498, image 7. Jeanne Delvaux est baptisée le 12 mars 1851.', autres = [['Le décès de Paul Delvaux, 3 mai 1871', 'Archives de Montval, 3 E 530, image 21. Paul Delvaux, relieur, meurt le 3 mai 1871.'], ['La vente de la boutique, 6 juin 1872', 'Archives de Montval, 3 E 533, image 2. Rose vend la boutique le 6 juin 1872.']], suite = n => autres.flatMap(([t, r], i) => acte(n + i, t, r)), c = compare([h('1. Les actes'), ...acte(1, A2, r2), ...acte(2, A1, r1), ...suite(3)], [h('1. Les actes'), ...acte(1, 'Le bail de l’atelier, 2 août 1849', 'Archives de Montval, 3 E 470, image 3. Bail de l’atelier de la Halle, le 2 août 1849.'), ...acte(2, A2, r2), ...acte(3, A1, r1), ...suite(4)]);
        const n = c.neuves.filter(x => x.s === 'acte'); assert.strictEqual(n.length, 1, JSON.stringify(c.dit)); assert.ok(/bail/.test(n[0].titre)); assert.ok(!c.retirees.some(x => x.s === 'acte'), JSON.stringify(c.dit.moins)); assert.ok(!c.changees.some(z => z.b.s === 'acte'), JSON.stringify(c.dit.change));
    });
    await T('une personne : le même nom, d’autres faits ; une autre écriture n’est jamais réunie par l’app', () => {
        const N = r => [h('1. Les gens de l’atelier'), tab(['Nom', 'Né', 'Métier'], ...r)], c = compare(N([['Victor Estivaux', 'vers 1840', 'relieur'], ['Marthe Boisredon', '1838', 'couturière']]), N([['Victor Estivaux', '3 avril 1841', 'relieur'], ['Marthe Boisredhon', '1838', 'couturière']]));
        const g = c.dit.change.find(l => l[0] === 'Victor Estivaux'); assert.ok(g && g.some(t => /vers 1840 → 3 avril 1841/.test(t)), JSON.stringify(c.dit)); assert.ok(c.dit.plus.includes('Marthe Boisredhon') && c.dit.moins.includes('Marthe Boisredon'), JSON.stringify(c.dit));
    });
    await T('« Mère : inconnue », puis son nom : sa carte dit ce que disait l’ancienne version', () => {
        const N = r => [h('1. Les faits'), FAITS(['Métier', 'Couturière', 'Établi', 'P1'], r)], c = compare(N(['Mère', 'Inconnue', 'Inconnu', '']), N(['Mère', 'Anne Lacombe', 'Établi', 'P6'])), z = c.changees.find(z => z.b.s === 'gens');
        assert.ok(z, JSON.stringify(c.dit)); assert.deepStrictEqual([z.b.titre, z.a.titre, z.par.titre, z.deg], ['Anne Lacombe', 'Mère', 'Mère', true]); assert.ok(z.d.some(([F, G]) => F.v === 'Anne Lacombe' && G?.v === 'Inconnue')); assert.ok(!c.neuves.some(x => x.titre === 'Anne Lacombe')); assert.ok(c.paires.some(([a, b]) => a === z.a && b === z.par), 'ce que tu avais décidé pour « Mère » suit le fait');
    });
    await T('un tableau qui grandit : combien de lignes en plus, en moins', () => {
        const L = [['Laine', '3 aunes', 'gris'], ['Lin', '5 aunes', 'écru'], ['Velours', '1 aune', 'brun']], N = l => [h('1. L’inventaire'), h('Les étoffes', 3), tab(['Étoffe', 'Mesure', 'Teinte'], ...l)], c = compare(N(L), N([L[0], L[2], ['Drap', '2 aunes', 'noir'], ['Toile', '4 aunes', 'bleu']])), z = c.changees.find(z => z.b.s === 'tableau'); assert.ok(z, JSON.stringify(c.dit)); assert.deepStrictEqual([z.plus, z.moins], [2, 1]);
    });
    await T('une liste corrigée : les lignes changées ne sont ni parties ni venues, avec l’avant et l’après', () => {
        const gens = Array.from({length: 120}, (_, i) => [`${['Rose', 'Paul', 'Berthe', 'Léon'][i % 4]} ${['Estivaux', 'Aubazat', 'Malemort', 'Nespouls', 'Varetz'][i % 5]} ${String.fromCharCode(97 + i % 26)}${i}`, `rue ${i % 7 + 1}`, String(300 + i)]), N = l => [h('1. Les faits'), FAITS(['Métier', 'Couturière', 'Établi', 'P1']), h('Annexe A. Les clients de la boutique'), tab(['Nom', 'Adresse', 'Page'], ...l)], L2 = gens.map((r, i) => (i % 3 ? r : [r[0], r[1], r[2] + ' bis'])).filter((_, i) => i !== 5).concat([['Henri Kessel', 'rue 9', '431']]);
        const c = compare(N(gens), N(L2)), z = c.changees.find(z => z.b.s === 'releve'); assert.ok(z, JSON.stringify(c.dit)); assert.deepStrictEqual([z.autres, z.plus, z.moins], [40, 1, 1]); assert.ok(z.ex.length && z.ex.length <= 8 && z.ex[0][0].endsWith('300') && z.ex[0][1].endsWith('300 bis'), JSON.stringify(z.ex)); assert.ok(!c.neuves.some(x => x.s === 'releve') && !c.retirees.some(x => x.s === 'releve'));
    });
    await T('un nom de famille seul n’est pas quelqu’un de nouveau quand un Estivaux était déjà cité', () => {
        const N = (...r) => [h('1. Les gens de l’atelier'), tab(['Nom', 'Né', 'Métier'], ...r)], c = compare(N(['Victor Estivaux', '1840', 'relieur']), N(['Victor Estivaux', '1840', 'relieur'], ['Estivaux', '1840', 'relieur'], ['Malemort', '1851', 'brodeuse'], ['Belcastel', '1845', 'modiste'], ['Lucie Belcastel', '1845', 'modiste']));
        const g = c.neuves.filter(x => x.s === 'gens').map(x => x.titre).sort(); assert.ok(!g.includes('Estivaux') && !g.includes('Belcastel'), g.join(', ')); assert.ok(g.includes('Lucie Belcastel') && g.includes('Malemort'), g.join(', '));
    });
    await T('« nouveau V3 » à côté d’un titre : reconnu dans une page web ou un texte, et ce n’est pas le titre', () => {
        const {x, m} = lis([h('1. Les faits'), FAITS(['Métier', 'Couturière', 'Établi', 'P1']), h('2. La boutique nouveau V3'), CHRONO(['1871', 'Rose ouvre sa boutique', 'P4']), h('3. Le jardin complété V2 nouveau V3'), CHRONO(['1874', 'Rose plante un tilleul', 'P5']), h('4. L’eau nouvelle de 1880'), CHRONO(['1880', 'Rose fait venir l’eau', 'P6'])]);
        assert.deepStrictEqual(x.chap.map(c => [c.nom, c.tags.map(t => t.m + ' ' + t.v).join(', ')]), [['1. Les faits', ''], ['2. La boutique', 'nouveau 3'], ['3. Le jardin', 'complété 2, nouveau 3'], ['4. L’eau nouvelle de 1880', '']]); const d = Object.fromEntries(x.filter(x => x.s === 'date').map(x => [x.titre, x.et && x.et.m + ' ' + x.et.v])); assert.deepStrictEqual(d, {'Rose ouvre sa boutique': 'nouveau 3', 'Rose plante un tilleul': 'nouveau 3', 'Rose fait venir l’eau': undefined}); assert.ok(m.blocks.find(b => b.text === '2. La boutique nouveau V3'), 'le texte du document reste entier');
    });
    await T('l’endroit qui diffère, avec quelques mots autour', () => {
        const long = 'Rose travaille à l’atelier de la Halle avec sa mère et deux apprenties, puis seule, et elle y reste jusqu’en ', [a, b] = M.ecart(long + '1868, quand Paul ferme la boutique.', long + '1871, quand Paul ferme la boutique.', 60); assert.ok(/^…/.test(a) && /1868/.test(a) && /1871/.test(b) && a.length < 75, a + ' | ' + b); assert.deepStrictEqual(M.ecart('1843', '4 février 1843'), ['1843', '4 février 1843']); assert.deepStrictEqual(M.ecart('', 'Montval'), ['', 'Montval']);
    });
    await T('une marque courte par proposition, jamais deux fois la même dans un document', () => {
        const S = new Set(), K = []; for (let i = 0; i < 20000; i++) K.push(`date|naissance de rose ${i}|${i % 300}`); for (const k of K) S.add(M.empreinte(k)); assert.ok(S.size >= K.length - 1, String(S.size)); assert.ok([...S].every(s => /^[0-9a-z]{1,7}$/.test(s))); assert.strictEqual(M.empreinte('fait|metier|1'), M.empreinte('fait|metier|1'));
    });
    await T('deux gros documents se comparent sans attendre', () => {
        const mots = 'atelier rue laine velours boutique registre voisin bail inventaire apprentie fenêtre façade cour jardin puits étoffe ruban aiguille fil bobine'.split(' '), un = (i, k) => mots[(i * 7 + k * 13) % mots.length], N = d => Array.from({length: 40}, (_, k) => [h(`${k + 1}. L’année ${1840 + k}`), ...Array.from({length: 50}, (_, j) => { const i = k * 50 + j + d; return p(`Le ${1 + j % 28} mai ${1840 + k}, Rose achète ${i} aunes de ${un(i, 1)} et de ${un(i, 2)}, rue du ${un(i, 3)}.`); })]).flat();
        const a = lis(N(0)), b = lis(N(7)), t = Date.now(), c = M.compare(a.x, b.x, {A: a.m, B: b.m}), ms = Date.now() - t; assert.ok(a.x.length > 1200, String(a.x.length)); assert.strictEqual(c.pareilles + c.changees.length + c.neuves.length, b.x.filter(x => x.dans === undefined && !x.lie).length); assert.ok(ms < 4000, ms + ' ms');
    });
}

/* ═════════ le même rapport dans l'app, version après version ═════════ */
const ech = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;'), page = N => `<!doctype html><html lang="fr"><meta charset="utf-8"><title>${ech(N[0].text)}</title>${N.map(n => (n.t === 'h' ? `<h${n.lvl}>${ech(n.text)}</h${n.lvl}>` : n.t === 'table' ? `<table>${n.rows.map((r, i) => `<tr>${r.map(c => (i ? `<td>${ech(c)}</td>` : `<th>${ech(c)}</th>`)).join('')}</tr>`).join('')}</table>` : `<${n.t}>${ech(n.text)}</${n.t}>`)).join('\n')}</html>`;
const CLIENTS = v => Array.from({length: 90}, (_, i) => [`${['Rose', 'Paul', 'Berthe', 'Léon'][i % 4]} ${['Estivaux', 'Aubazat', 'Malemort', 'Nespouls', 'Varetz'][i % 5]}`, `${i + 1}, rue Basse`, v > 1 && i % 30 === 4 ? `${12 + i} et ${13 + i}` : String(12 + i)]).filter((_, i) => v < 2 || i !== 50).concat(v > 1 ? [['Henri Kessel', '7, rue du Four', '131']] : []);
const DOC = v => page([h('Rose Grandval et l’atelier de la Halle', 1), p(`Version ${v}. Rédigé par Louise Montredon.`), h('1. Les faits, un par un'),
    tab(['Fait', 'Ce qu’on sait', 'Degré', 'Preuve'], ['Naissance', '4 février 1843', 'Établi', 'Acte n° 11'], ['Métier', v > 1 ? 'dentellière, puis marchande de fil' : 'dentellière', 'Établi', 'Acte n° 8'], ...(v === 2 ? [] : [['Signature', 'signe d’une croix', 'Établi', 'Acte n° 8']]), ['Domicile', 'rue de la Halle, à Mérillon', 'Établi', 'Acte n° 14']),
    h('2. Date par date'), tab(['Date', 'Ce qui se passe', 'Preuve'], ['1871', 'Rose Grandval ouvre sa boutique de fil', 'Acte n° 20'], ['14 juillet 1890', 'Rose Grandval vend sa boutique', 'Acte n° 31'], ...(v > 1 ? [['3 mars 1868', 'Rose Grandval achète un métier à tisser', 'Acte n° 14']] : [])),
    h('3. Les amies de l’atelier'), p('Odette Fontbonne arrive à l’atelier en 1868. Trois ans plus tard, on y lit le nom d’Odette Fontbone.'), tab(['Nom', 'Née', 'Métier'], ['Marthe Boisredon', 'vers 1842', 'dentellière'], ['Anne Kessel', '1845', 'brodeuse'], ...(v > 1 ? [['Lucie Belcastel', '1847', 'modiste'], ['Boisredon', '1842', 'dentellière']] : [])),
    ...(v > 1 ? [h('4. La boutique nouveau V2'), tab(['Date', 'Ce qui se passe', 'Preuve'], ['2 août 1869', 'Rose Grandval loue une boutique rue Basse', 'Acte n° 17'], ['6 juin 1872', 'Rose Grandval prend deux apprenties', 'Acte n° 22'])] : []),
    h('Annexe A. Les clients de la boutique'), tab(['Nom', 'Adresse', 'Page'], ...CLIENTS(v)), ...(v > 1 ? [h('Annexe B. Les étoffes'), tab(['Étoffe', 'Mesure', 'Teinte'], ['Laine', '3 aunes', 'gris'], ['Lin', '5 aunes', 'écru'], ['Velours', '1 aune', 'brun'])] : [])]);
const FOURS = page([h('Les fours de Montval', 1), p('Version 1. Rédigé par Agathe Nespouls.'), h('Les dates'), tab(['Date', 'Ce qui se passe', 'Preuve'], ['1799', 'Le four du bas est bâti', ''], ['1812', 'Le four de la Halle brûle', '']), h('Les gens'), tab(['Nom', 'Né', 'Métier'], ['Denise Varetz', '1801', 'fournière'], ['Adrien Malemort', '1795', 'fournier'])]);

const {partie, ROSE} = require('./lib/document-lu-ecran.js')({T, rate: m => { bad++; console.log('✗ ' + m); }, veut, photos: process.env.PHOTOS || ''});
/** les cases du cadre : {sorte: 'nombre texte'}, et ce que dit la case ouverte */
const cases = U => U.J(`Object.fromEntries([...document.querySelectorAll('.dlu [data-nvt]')].map(b => [b.dataset.nvt, b.innerText.replace(/\\s+/g, ' ').trim()]))`);
const case1 = async (U, k) => { await U.p.click(`.dlu [data-nvt="${k}"]`); assert.strictEqual(await U.J(`document.activeElement.dataset.nvt`), k); return U.J(`document.querySelector('.dlu .dlu-nx').innerText.replace(/\\s+/g, ' ').trim()`); };
const carte = U => U.J(`document.querySelector('.dlu [data-z="carte"]').innerText.replace(/\\s+/g, ' ').trim()`), notes = U => U.B.sql('SELECT note FROM source_links ORDER BY id').map(r => r[0] || '');
/** la version 1, le dossier de Rose, trois infos prises */
const premiere = async U => { await U.donne('atelier-1', DOC(1)); await U.relie(); for (const c of ['x.s === "fait" && x.titre === "Métier"', 'x.s === "fait" && x.titre === "Signature"', 'x.s === "date" && /ouvre sa boutique/.test(x.titre)']) { await U.va(c); const m = await U.prends(); assert.ok(/^Ajouté/.test(m), c + ' : ' + m); } };

(async () => {
    if (veut('moteur')) await moteur();
    await partie('ecran', {}, async U => {
        const {p, J, B} = U; await premiere(U); await J('X.aller(5)'); await U.repos(); await p.locator('.dlu .dlu-qn.peut').first().click(); await U.repos(); assert.ok(await U.une('Odette Fontbonne', 'Odette Fontbone')); await J('X.flush()'); await U.att(300); const base = U.compte(), tri = l => [...l].sort(), n1 = tri(notes(U)), f1 = tri(U.faits(ROSE)), pris1 = await J(`D.all.filter(x => X.sx(x).s === 'pris').map(x => x.titre)`); let v2 = null;
        await T('la version 2 comparée : une case par sorte de nouveauté, avec ses pages ; rien n’est écrit avant ton accord', async () => {
            await U.nouvelle('atelier-2', DOC(2)); assert.deepStrictEqual(await cases(U), {n1: '2 dans des passages étiquetés', n2: '1 dans le reste des chapitres', n3: '1 dans les annexes', n4: '1 Personnes nouvelles', chg: '2 Ce qui change', parti: '1 Ce qui n’y est plus'});
            assert.ok(/version 2/.test(await case1(U, 'n1')) && /loue une boutique/.test(await case1(U, 'n1'))); assert.ok(/métier à tisser/.test(await case1(U, 'n2'))); assert.ok(/étoffes/.test(await case1(U, 'n3'))); assert.ok(/Lucie Belcastel/.test(await case1(U, 'n4'))); const c = await case1(U, 'chg'); assert.ok(/déjà pris : tu décideras/.test(c) && /marchande de fil/.test(c) && /3 lignes changées ; 1 ligne ajoutée ; 1 ligne retirée/.test(c), c); assert.ok(/Signature.*gardé dans l’app/.test(await case1(U, 'parti')));
            await U.large('la comparaison'); await U.photo('compare'); assert.deepStrictEqual(U.plus(base, U.compte()), {}); assert.deepStrictEqual(tri(notes(U)), n1);
        });
        await T('la suivre : ce que tu avais pris et qui change d’abord, l’avant et l’après sur la carte ; le reste de la base ne bouge pas', async () => {
            await U.bouton('.dlu [data-f="vprend"]'); await p.waitForFunction(() => window.LCNDA_EXT.documentLu.D.doc.version === '2'); await U.repos(); v2 = await J(`({pas: D.step, q: D.q, n: D.list.length})`); assert.deepStrictEqual(v2, {pas: 2, q: 'maj', n: 1}); const c = await carte(U); assert.ok(/Dans la version 1 :.*Métier : dentellière/.test(c) && /changé/.test(c) && /Mettre à jour/.test(await J(`document.querySelector('.dlu-go').innerText`)), c); await U.large('la carte à revoir'); await U.photo('a-revoir');
            assert.deepStrictEqual(tri(U.faits(ROSE)), f1); const n = tri(notes(U)), z = n.filter((t, i) => t !== n1[i]); assert.strictEqual(n.length, n1.length); assert.strictEqual(z.length, 1, JSON.stringify(n)); assert.ok(/N’est plus dans la version 2 du document\.$/.test(z[0]), z[0]); assert.deepStrictEqual((await J(`D.all.filter(x => X.sx(x).s === 'pris' && !x.fant).map(x => x.titre)`)).sort(), pris1.filter(t => t !== 'Signature').sort()); assert.ok(await U.une('Odette Fontbonne', 'Odette Fontbone'), 'tes réponses de « Qui est qui » suivent');
        });
        await T('« Mettre à jour » écrit la suite sur la fiche ; ↶ remet la fiche et la question', async () => {
            const a = U.compte(), m = await U.prends(); assert.ok(m, 'un message'); assert.deepStrictEqual(U.faits(ROSE).filter(f => /Profession/.test(f)), ['Profession · dentellière', 'Profession · marchande de fil'], m); assert.strictEqual(await J(`D.all.filter(x => X.sx(x).maj).length`), 0); await U.retour(); assert.deepStrictEqual(U.plus(a, U.compte()), {}); assert.deepStrictEqual(tri(U.faits(ROSE)), f1); assert.strictEqual(await J(`D.all.filter(x => X.sx(x).maj).length`), 1, 'la question est revenue');
        });
        await T('« Garder comme c’était » : la fiche ne bouge pas, la question s’en va ; ↶ la remet', async () => {
            await J(`X.versOuvre('maj')`); await U.pret(); const m = await U.bouton('.dlu [data-f="majnon"]'); assert.ok(/Gardé comme c’était/.test(m), m); assert.strictEqual(await J(`D.all.filter(x => X.sx(x).maj).length`), 0); assert.deepStrictEqual(tri(U.faits(ROSE)), f1); await U.retour(); assert.strictEqual(await J(`D.all.filter(x => X.sx(x).maj).length`), 1);
        });
        await T('liste après liste : les passages étiquetés, le reste, les annexes, les personnes, ce qui change', async () => {
            await J(`X.versOuvre('n1')`); await U.pret(); assert.deepStrictEqual(await J(`D.list.map(x => x.titre)`), ['Rose Grandval loue une boutique rue Basse', 'Rose Grandval prend deux apprenties']); assert.ok(/nouveau, version 2/.test(await carte(U)), await carte(U));
            const vus = [], la = '.dlu [data-z="carte"] '; for (const k of ['n1', 'n2', 'n3', 'n4', 'chg']) {
                assert.strictEqual(await J('D.q'), k); let n = 0; for (let i = 0; i < 12; i++) { if (await p.locator(la + '[data-f="passe"]').count()) { n++; await U.bouton(la + '[data-f="passe"]'); } else if (await p.locator(la + '.button[data-ch]').count()) await U.bouton(la + '.button[data-ch]'); else break; }
                vus.push(n); if (k === 'chg') break; const t = await p.textContent(la + '.button[data-vq]'); assert.ok(/^Ensuite/.test(t), k + ' : ' + t); if (k === 'n1') await U.photo('ensuite'); await U.bouton(la + '.button[data-vq]');
            } assert.deepStrictEqual(vus, [2, 1, 1, 1, 1]);
            await J(`X.versOuvre('chg')`); await U.pret(); const c = await carte(U); assert.ok(/Depuis la version 1 :.*3 lignes changées.*1 ligne ajoutée.*1 ligne retirée/.test(c), c); await U.photo('liste-corrigee'); await J(`X.versOuvre('n4')`); await U.pret(); assert.ok(/nouveau/.test(await carte(U))); await J('X.aller(5)'); await U.repos(); await p.click('.dlu [data-z="quia"] summary'); await U.repos(); const g = await J(`Object.fromEntries([...document.querySelectorAll('.dlu [data-z="quia"] .dlu-qr')].map(r => [r.querySelector('.n b').innerText.trim(), !!r.querySelector('.dlu-tag.v')]))`); assert.deepStrictEqual([g['Lucie Belcastel'], g['Anne Kessel']], [true, false], JSON.stringify(g));
        });
        await T('fermée puis rouverte : les nouveautés sont encore là ; « Le document » dit où les trouver', async () => {
            await U.rouvre(); await J('X.aller(1)'); await U.pret(); const t = await J(`document.querySelector('.dlu .dlu-up.nv').innerText.replace(/\\s+/g, ' ')`); assert.ok(/Version 1 → version 2/.test(t) && /3 à voir en premier/.test(t), t); await U.photo('entree'); await J('X.aller(3)'); await U.pret(); assert.deepStrictEqual(await cases(U), {maj: '1 À revoir : le document a changé', n1: '2 dans des passages étiquetés', n2: '1 dans le reste des chapitres', n3: '1 dans les annexes', n4: '1 Personnes nouvelles', chg: '1 Ce qui change', parti: '1 Ce qui n’y est plus'}); await U.large('après'); await U.photo('apres'); assert.ok(/(^|\n)Signature : signe d’une croix\n/.test(await J(`document.querySelector('.dlu [data-z="suivi"]').innerText`)), 'son titre, une seule fois');
            assert.ok(/Signature.*gardé dans l’app/.test(await case1(U, 'parti'))); await case1(U, 'n2'); await p.click('.dlu [data-vq="n2"]'); await U.pret(); assert.deepStrictEqual(await J('[D.step, D.q, D.list.length]'), [2, 'n2', 1]);
        });
        await T('un fichier plus ancien, ou un tout autre document : c’est dit avant de le suivre', async () => {
            await U.nouvelle('atelier-1b', DOC(1).replace('Montredon.', 'Montredon. ')); assert.ok(/version 1, plus ancienne que la version 2/.test(await p.textContent('.dlu .dlu-nv')), await p.textContent('.dlu .dlu-nv')); await U.bouton('.dlu [data-f="vnon"]'); assert.ok(!await p.locator('.dlu [data-f="vprend"]').count()); assert.ok(/Version 1 → version 2/.test(await p.textContent('.dlu .dlu-nv')));
            await U.nouvelle('fours', FOURS); assert.ok(/ne ressemble pas à «\s*Rose Grandval/.test(await p.textContent('.dlu .dlu-nv')), await p.textContent('.dlu .dlu-nv')); await U.photo('autre-document'); await U.bouton('.dlu [data-f="vnon"]'); assert.strictEqual(await J('D.doc.version'), '2');
        });
        await T('revenir à la version d’avant : la fiche, les notes des sources et tes décisions, exactement comme avant', async () => {
            await U.bouton('.dlu [data-f="vback"]'); await p.waitForFunction(() => window.LCNDA_EXT.documentLu.D.doc?.version === '1' && document.querySelector('.dlu-et')); await U.noms(); await U.repos(); assert.deepStrictEqual(tri(notes(U)), n1); assert.deepStrictEqual(tri(U.faits(ROSE)), f1); assert.deepStrictEqual(await J(`D.all.filter(x => X.sx(x).s === 'pris').map(x => x.titre)`), pris1); assert.ok(!await J(`!!D.doc.choix?.neuf`)); assert.ok(await U.une('Odette Fontbonne', 'Odette Fontbone')); assert.ok(!await p.locator('.dlu .dlu-nv').count()); const d = U.plus(base, U.compte()); for (const k of ['persons', 'events', 'source_links', 'families', 'investigations']) assert.ok(!d[k], k + ' : ' + JSON.stringify(d));
        });
    });
    await partie('telephone', {w: 390, h: 844}, async U => {
        const {p, J} = U; await premiere(U);
        await T('au téléphone, puis à 1 000 px avec un texte agrandi : rien ne sort du cadre, rien n’est coupé', async () => {
            await U.nouvelle('atelier-2', DOC(2)); for (const k of ['n1', 'chg', 'parti']) { await case1(U, k); await U.large('comparaison ' + k); } await J(`document.querySelector('.dlu .dlu-nv').scrollIntoView()`); await U.photo('tel-compare'); await U.bouton('.dlu [data-f="vprend"]'); await U.repos(); await U.large('à revoir'); await U.photo('tel-a-revoir'); await J('X.aller(3)'); await U.pret(); await J(`document.querySelector('.dlu .dlu-nv').scrollIntoView()`); await U.large('suivi'); await U.photo('tel-suivi'); await J('X.aller(1)'); await U.pret(); await U.large('entrée'); await U.photo('tel-entree');
            await p.setViewportSize({width: 1000, height: 800}); await J(`document.documentElement.style.fontSize = '125%'`); await U.att(300); await J('X.aller(3)'); await U.pret(); await J(`document.querySelector('.dlu .dlu-nv').scrollIntoView()`); await U.large('1 000 px, 125 %'); await U.photo('grand-texte'); const coupe = await J(`[...document.querySelectorAll('.dlu .dlu-nt button, .dlu .dlu-nv .button')].filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.innerText)`); assert.deepStrictEqual(coupe, []);
        });
    });
    await partie('invite', {}, async U => {
        const {p, J, B} = U; await premiere(U); await U.nouvelle('atelier-2', DOC(2)); await U.bouton('.dlu [data-f="vprend"]'); await U.repos(); await J('X.flush()'); await U.att(400);
        const f = String(B.php("require 'lib/paths.php'; require 'lib/bootstrap.php'; echo kiosk_path();")).trim(); fs.writeFileSync(f, JSON.stringify({hash: 'essai', since: '2026-12-05'}));
        try {
            await p.reload(); await U.att(800); await U.outil(); await p.waitForSelector('.dlu [data-doc-go]', {timeout: 30000}); await p.click('.dlu [data-doc-go]'); await p.waitForSelector('.dlu-et', {timeout: 30000}); await U.pret(); await U.noms();
            await T('consultation : ni les nouveautés, ni ce que tu avais décidé, ni les gestes de version', async () => { assert.ok(!await J(`!!D.doc.choix?.neuf`)); for (const n of [2, 3]) { await J(`X.aller(${n})`); await U.pret(); assert.ok(!await p.locator('.dlu .dlu-nv, .dlu [data-vq], .dlu .dlu-up.av, .dlu [data-f="vf"], .dlu [data-f="vback"], .dlu [data-f="majnon"]').count(), 'étape ' + n); assert.deepStrictEqual(await J(`[...document.querySelectorAll('.dlu [data-z="q"] option')].map(o => o.value).filter(v => /^(maj|n[1-4]|chg)$/.test(v))`), []); } });
        } finally { fs.rmSync(f, {force: true}); }
    });
    console.log(`${ok} ✓ · ${bad} ✗`); process.exit(bad ? 1 : 0);
})();
