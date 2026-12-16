'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📊 Les 7 diagrammes manquants (assets/js/heritage-diagram-plus7.js, maquette docs/design/diagrammes-manquants.html) :
 *    éventail du chromosome X (un choix de l'Éventail d'ascendance et un modèle du catalogue), nuage cM × segments, tableau des testeurs
 *    de la famille, naissances selon l'âge de la mère, rang de naissance des ancêtres directs, garçons et filles trouvés, entonnoir.
 *     node tests/test-diagrammes-plus7.js     (captures : SHOTS=dossier ; sans navigateur : NO_BROWSER=1 ; port : PORT_P7=21027)
 *  1. Bac à sable : chaque sorte (icône, groupe, aide, tableaux, réglages, couleurs, exemple aux noms inventés, « Partir des données ») ;
 *     chaque exemple se dessine à 900 et 390 px avec tous ses réglages, sans NaN ni « #id » ; vide → un message qui dit quoi ajouter ;
 *     chiffres de référence sur une petite base : règle du X (Fibonacci), parentés (codes du Shared cM Project), paires à revérifier,
 *     petits morceaux, naissances pour 1 000 femmes et âge au dernier enfant, rangs de naissance, garçons pour 100 filles, limites de
 *     l'entonnoir ; « Partir des données » sans vivant nommé ni fiche confidentielle (testeurs en lettres, correspondances en initiales) ;
 *     textes traduits ; index.php ; rien en ligne.
 *  2. Navigateur (PHP + Playwright ; sinon sauté), petite base avec des vivants, une fiche confidentielle et des tests ADN, à 1440 px,
 *     390 px et 390 px en sombre : catalogue (TEMPLATES, bon groupe), tuiles, chaque sorte dans l'éditeur, couleurs (UI.colorField),
 *     « Partir des données », 📐 vers l'atelier de mise en page, export SVG, PNG et CSV, musée (ext.diagramShareSvg), aucun vivant ni
 *     fiche confidentielle dans ce qui sort, pas de défilement de côté, aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const { spawn, spawnSync } = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS || '';
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg} : ${a} ≠ ${b} (± ${eps})`);

/* ═════ la petite base du bac à sable (format anim_people) ═════ */
const P = (id, f, l, g, by, dy, fa = null, mo = null) => ({ id, f, l, g, by, dy, bp: null, dp: null, fa, mo, bt: '', dt: '', occ: '' });
const PEOPLE = [
    P(1, 'Paul', 'MAZAUD', 'm', 1960, null, 2, 3), P(2, 'Jean', 'MAZAUD', 'm', 1930, 2000, 5, 6), P(3, 'Marie', 'LACOMBE', 'f', 1932, 2010, 7, 8),
    P(5, 'Pierre', 'MAZAUD', 'm', 1900, 1970, 20, 21), P(6, 'Anne', 'DURAND', 'f', 1902, 1980), P(7, 'Louis', 'LACOMBE', 'm', 1898, 1975), P(8, 'Jeanne', 'VALOMBRE', 'f', 1903, 1990),
    P(10, 'Antoine', 'MAZAUD', 'm', 1925, 1990, 5, 6), P(11, 'Rose', 'MAZAUD', 'f', 1933, 2001, 5, 6), P(12, 'Louise', 'LACOMBE', 'f', null, 2000, 7, 8),
    P(13, 'Claire', 'VIVANTSOEUR', 'f', 1962, null, 2, 3), P(14, 'Luc', 'VIVANTCOUSIN', 'm', 1958, null, 10, null),
    P(20, 'Joseph', 'MAZAUD', 'm', 1870, 1940), P(21, 'Zoé', 'VIVANTAIEULE', 'f', 1872, null),
    P(22, 'Jacques', 'MAZAUD', 'm', 1880, 1950, 20, 21), P(23, 'Agathe', 'MAZAUD', 'f', 1885, 1960, 20, 21), P(24, 'Henri', 'MAZAUD', 'm', 1890, 1955, 20, 21),
    P(99, 'Ursule', 'SECRETNOM', 'f', 1928, 1999, 5, 6),
    // familles suivies jusqu'au bout (enfants sans sexe connu : ils ne comptent pas dans les garçons et les filles)
    P(101, 'Étienne', 'DURAND', 'm', 1700, 1770), P(102, 'Louise', 'VALOMBRE', 'f', 1705, 1760),
    ...[1726, 1728, 1731, 1735, 1740, 1746].map((y, i) => P(110 + i, 'Enfant', 'DURAND', 'u', y, y + 60, 101, 102)),
    P(201, 'Michel', 'LACOMBE', 'm', 1820, 1890), P(202, 'Rose', 'DURAND', 'f', 1825, 1880),
    ...[1851, 1853, 1856].map((y, i) => P(210 + i, 'Enfant', 'LACOMBE', 'u', y, y + 60, 201, 202)),
    P(301, 'Victor', 'VALOMBRE', 'm', 1825, 1870), P(302, 'Anne', 'MAZAUD', 'f', 1830, 1900), P(310, 'Enfant', 'VALOMBRE', 'u', 1855, 1920, 301, 302),
    P(401, 'Marc', 'DURAND', 'm', 1940, 2010), P(402, 'Eva', 'VIVANTEPOUSE', 'f', 1945, null), P(410, 'Enfant', 'DURAND', 'u', 1970, 2020, 401, 402),
];
const COUPLES = [[5, 6, 1924, null], [2, 3, 1955, null], [101, 102, 1725, null], [201, 202, 1850, null], [301, 302, 1852, null], [401, 402, 1968, null]];
const LIVING = [1, 13, 14, 21, 402], PRIVATE = [99];
const DNA = {
    kits: [{ id: 1, person_id: 1, person_name: 'Paul MAZAUD', label: '', company: 'X' }, { id: 2, person_id: 13, person_name: 'Claire VIVANTSOEUR', label: '', company: 'X' }, { id: 3, person_id: 14, person_name: 'Luc VIVANTCOUSIN', label: '', company: 'X' }, { id: 4, person_id: 99, person_name: 'Ursule SECRETNOM', label: '', company: 'X' }],
    matches: [{ id: 1, kit_id: 1, person_id: 13, person_name: 'Claire VIVANTSOEUR', name: 'Claire V.', shared_cm: 2600, segments: 60 }, { id: 2, kit_id: 1, person_id: 14, person_name: 'Luc VIVANTCOUSIN', name: 'Luc', shared_cm: 300, segments: 14 },
        { id: 3, kit_id: 1, person_id: null, person_name: '', name: 'Bernard VIVANTMATCH', shared_cm: 80, segments: 12 }, { id: 4, kit_id: 2, person_id: 14, person_name: 'Luc VIVANTCOUSIN', name: 'Luc', shared_cm: 850, segments: 30 },
        { id: 5, kit_id: 4, person_id: 1, person_name: 'Paul MAZAUD', name: 'Paul', shared_cm: 700, segments: 20 }],
};
const FUNNEL_ROWS = [{ name: 'Saint-Lacombe', n: 1000, k: 200 }, { name: 'Le Mas', n: 100, k: 5 }, { name: 'Puy-Haut', n: 100, k: 30 }, { name: 'Hameau', n: 10, k: 3 }];
const LEAK = /VIVANT|SECRETNOM|Ursule|Zoé|Claire|Luc\b|Paul\b|Bernard/;

const readF = url => fs.readFileSync(path.join(appRoot, decodeURIComponent(String(url).split('?')[0])));
const store = {};
const apiCalls = [];
const sb = { window: {}, console, setTimeout, clearTimeout, Intl, performance, TextDecoder, TextEncoder, Response, Blob, MutationObserver: class { observe() {} }, btoa: s => Buffer.from(s, 'binary').toString('base64'), unescape, encodeURIComponent,
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    fetch: async url => { try { const b = readF(url); return { ok: true, json: async () => JSON.parse(b.toString('utf8')), text: async () => b.toString('utf8') }; } catch (_) { return { ok: false }; } },
    document: { addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => ({}), createElement: () => ({}), head: { appendChild() {} }, documentElement: {} } };
sb.window.document = sb.document; sb.window.fetch = sb.fetch; sb.window.localStorage = sb.localStorage;
sb.window.LCNDA_APP = { state: { bootstrap: { startPersonId: 1 } }, toast() {},
    api: async (action, q = {}) => { apiCalls.push([action, q]);
        if (action === 'anim_people') return JSON.parse(JSON.stringify({ people: PEOPLE, places: {}, events: [], couples: COUPLES, root: 1 }));
        if (action === 'diagram_lot17' && q.what === 'hidden') return { living: LIVING, private: PRIVATE, mask: true };
        if (action === 'diagram_lot17' && q.what === 'p7funnel') return { rows: FUNNEL_ROWS, rate: q.rate };
        if (action === 'dna') return JSON.parse(JSON.stringify(DNA));
        throw new Error('api ' + action); } };
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-genea.js', 'heritage-diagram-adn-chiffres.js', 'heritage-diagram-manquants.js', 'heritage-diagram-lot17.js', 'heritage-diagram-lot17b.js', 'heritage-diagram-plus7.js'])
    vm.runInContext(src('assets/js/' + f), sb, { filename: f });
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, P7 = ext.diagramPlus7;
const KINDS = ['p7cmseg', 'p7testers', 'p7fertility', 'p7birthrank', 'p7sexratio', 'p7funnel'];
const GROUP = { p7cmseg: 'ADN', p7testers: 'ADN', p7fertility: 'Couples et familles', p7birthrank: 'Généalogie', p7sexratio: 'Ma recherche', p7funnel: 'Statistiques' };
const BAD = /Dessin impossible|NaN|undefined|Infinity|#\d+\b(?![0-9a-f])|fiche n°|Personne #/;
const FICTIF = /^(MAZAUD|LACOMBE|DURAND|VALOMBRE)$/;
const J = x => JSON.parse(JSON.stringify(x));
const xPreset = () => R.KINDS.fan.presets.find(p => p.id === 'xchr');
const sampleOf = k => (k === 'fanx' ? { kind: 'fan', ...J(xPreset().sample()) } : { kind: k, ...J(R.KINDS[k].sample()) });
const svgOf = (spec, W = 800) => R.svg(spec, W);
const clean = s => s.replace(/(fill|stroke|color)="#[0-9a-f]{3,6}"/gi, '').replace(/url\(#[\w-]+\)|id="[\w-]+"/g, '');
const attrs = (svg, re) => [...svg.matchAll(re)].map(m => m.slice(1));
const fill = async (k, key) => { const s = await R.KINDS[k].app.fill({ kind: k, o: {} }, key); return s; };

async function sandbox() {
    await t('les 6 sortes et le modèle 🧬 : icône, groupe de la maquette, aide, tableaux, réglages, couleurs, exemple, « Partir des données »', () => {
        assert.deepEqual(J(P7.KINDS), KINDS);
        for (const k of KINDS) { const K = R.KINDS[k]; assert.ok(K && K.icon && K.label && String(K.help).length > 60, k);
            assert.equal(K.group, GROUP[k], k + ' : groupe'); assert.equal(typeof K.render, 'function'); assert.equal(typeof K.afterDraw, 'function', k + ' : 📐');
            assert.ok(K.grids.length >= 1 && K.grids.every(g => g.key && g.cols.length), k + ' : tableaux'); assert.ok(K.options.length >= 1, k + ' : réglages');
            assert.ok(K.app && K.app.sources.at(-1)[0] === 'ex' && K.app.sources.length >= 2, k + ' : « Partir des données »');
            assert.ok(K.options.some(o => o.type === 'color') || K.grids.some(g => g.series === true), k + ' : des couleurs (UI.colorField, ou une couleur par série)'); }
        const x = xPreset(); assert.ok(x, 'le modèle de l’éventail'); assert.equal(x.group, 'ADN'); assert.equal(x.label, 'Éventail du chromosome X'); assert.equal(typeof R.KINDS.fan.afterDraw, 'function', 'fan : 📐');
        assert.ok(R.KINDS.fan.presets.some(p => p.id === 'metiers'), 'l’éventail par métier reste là');
        const others = fs.readdirSync(path.join(appRoot, 'assets/js')).filter(f => /^heritage-diagram/.test(f) && f !== 'heritage-diagram-plus7.js').map(f => src('assets/js/' + f)).join('');
        for (const k of KINDS) assert.doesNotMatch(others, new RegExp(`\\b${k}: \\{icon`), k + ' : nom libre');
        assert.doesNotMatch(src('assets/js/heritage-diagram-plus7.js').replace(/\/\*[\s\S]*?\*\//g, ''), /ethni|r[ée]gions? d.origine|regions?Pct/i, 'jamais d’« origine ethnique » ni de pourcentages par région');
    });
    await t('exemples : seulement des noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE) et marqués « exemple »', () => {
        for (const k of [...KINDS, 'fanx']) { const txt = JSON.stringify(sampleOf(k));
            const caps = [...new Set([...txt.matchAll(/\b[A-ZÀ-Ý]{4,}\b/gu)].map(m => m[0]))].filter(w => !FICTIF.test(w)); assert.deepEqual(caps, [], k);
            assert.match(txt, /exemple/i, k + ' : marqué exemple'); }
    });
    await t('chaque exemple se dessine à 900 et 390 px, avec chacun de ses réglages, sans NaN ni « #id »', () => {
        for (const k of [...KINDS, 'fanx']) for (const W of [900, 390]) {
            const s = sampleOf(k), svg = svgOf(s, W); assert.doesNotMatch(clean(svg), BAD, `${k} ${W}`);
            const vb = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/); assert.ok(vb && +vb[2] > 80 && +vb[2] < 20000, `${k} ${W} : ${vb && vb[0]}`);
            if (k === 'fanx') continue;
            for (const o of R.KINDS[k].options) {
                const vals = o.choices ? o.choices.map(c => c[0]) : o.type === 'check' ? [true, false] : o.type === 'number' || o.type === 'range' ? [o.min ?? 0, o.max ?? 100, ''] : o.type === 'color' ? ['#123456'] : ['Murat'];
                for (const v of vals) { const sp = J(s); sp.o = { ...(sp.o || {}), [o.k]: v }; assert.doesNotMatch(clean(svgOf(sp, W)), /NaN|Dessin impossible|undefined|Infinity/, `${k} ${W} ${o.k}=${v}`); } }
        }
    });
    await t('vide : un message clair qui dit quoi ajouter (jamais un dessin blanc), et rien ne casse', () => {
        for (const k of KINDS) for (const W of [390, 900]) {
            const s = svgOf({ kind: k }, W); assert.match(s, /<text[^>]*>[^<]*(Ajoute|ajoute)[^<]*</, `${k} ${W} : message`);
            for (const spec of [{ kind: k, rows: [null, 'x', 4, [], {}], o: null }, { kind: k, rows: [{ name: '<b>x</b>', a: '<b>x</b>', b: 'y', cm: 'zz', segs: -1, n: 'a', k: 5, label: '<b>x</b>', s0: 'x', boys: 'x', girls: 0 }] }])
                assert.doesNotMatch(svgOf(spec, W), /NaN|Dessin impossible|<b>x/, k);
        }
    });
    await t('🧬 règle du X : un homme ne le tient que de sa mère ; les places possibles suivent Fibonacci ; l’exemple grise les autres', () => {
        assert.deepEqual([2, 3, 4, 5, 6, 7].map(s => P7.xCan(s, true)), [false, true, false, false, true, true]);
        assert.deepEqual([2, 3, 4, 5, 6, 7, 10, 11, 12, 13].map(s => P7.xCan(s, false)), [true, true, false, true, true, true, true, true, false, true]);
        assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(g => P7.xCount(g, true)), [1, 1, 2, 3, 5, 8, 13]);
        assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(g => P7.xCount(g, false)), [1, 2, 3, 5, 8, 13, 21]);
        const s = sampleOf('fanx'), last = s.rows.filter(r => +r.sosa >= 16);
        assert.equal(last.filter(r => r.value === P7.XCAT.no).length, 11, '11 places grises sur 16'); assert.equal(s.rows.length, 31);
        assert.match(s.o.subtitle, /5 places sur 16/);
        assert.equal(s.rows.filter(r => r.value === P7.XCAT.no).length, 1 + 2 + 5 + 11, 'les places grises : le père, ses 2 parents, 5 en génération 4, 11 en génération 5');
        assert.equal((svgOf(s, 900).match(/fill="#d5d9df"/g) || []).length, 1 + 2 + 5 + 11 + 1, 'grises dans le dessin (+ la pastille de la légende)');
    });
    await t('🫧 petits morceaux : au moins 4 segments et moins de 10 cM par segment ; le compte est dans le dessin', () => {
        assert.equal(P7.cmFlag({ cm: 80, segs: 12 }, 10), true); assert.equal(P7.cmFlag({ cm: 300, segs: 14 }, 10), false); assert.equal(P7.cmFlag({ cm: 20, segs: 3 }, 10), false, '3 segments : trop peu pour juger');
        const rows = [[80, 12], [300, 14], [2600, 60], [60, 11], [39, 4]].map(([cm, segs], i) => ({ name: 'N' + i, cm: String(cm), segs: String(segs) }));
        assert.match(svgOf({ kind: 'p7cmseg', rows }, 800), /data-p7-flagged="3"/); assert.match(svgOf({ kind: 'p7cmseg', rows, o: { avg: 5 } }, 800), /data-p7-flagged="0"/);
        assert.equal(P7.initials('Claire DURAND'), 'C. D.'); assert.equal(P7.initials('Jean-Pierre VALOMBRE'), 'J. P. V.'); assert.equal(P7.initials(''), '?');
    });
    await t('▦ parentés (Shared cM Project) et paires à revérifier', () => {
        const cases = [[0, 1, true, 'P'], [1, 0, true, 'P'], [0, 2, true, 'GP'], [1, 1, true, 'FS'], [1, 1, false, 'HS'], [1, 2, true, 'AU'], [2, 1, false, 'HAU'], [2, 2, true, '1C'], [2, 2, false, 'H1C'], [2, 3, true, '1C1R'], [3, 3, true, '2C'], [3, 4, true, '2C1R'], [4, 4, true, '3C'], [5, 5, true, '4C'], [6, 6, true, '5C'], [8, 8, true, '6C'], [2, 6, true, '']];
        for (const [a, b, f, c] of cases) assert.equal(P7.relCode(a, b, f), c, `${a},${b},${f}`);
        assert.equal(P7.testerCheck(300, '1C').warn, true); assert.equal(P7.testerCheck(866, '1C').warn, false); assert.equal(P7.testerCheck(3800, 'P').warn, true); assert.equal(P7.testerCheck(500, '').warn, false);
        const svg = svgOf({ kind: 'p7testers', rows: [{ a: 'A', b: 'B', cm: '2600', rel: 'FS' }, { a: 'A', b: 'C', cm: '300', rel: '1C' }, { a: 'B', b: 'C', cm: '850', rel: '1C' }] }, 800);
        assert.match(svg, /data-p7-warns="1"/); assert.match(svg, /data-p7-cell="0-2" data-warn="1"/); assert.match(svg, /data-p7-cell="0-1" data-warn="0"/); assert.match(svg, /attendu : 396 à 1\s397 cM/);
    });
    await t('🤰 naissances pour 1 000 années de mariage, par âge de la mère, et âge moyen au dernier enfant (familles suivies jusqu’au bout)', async () => {
        const s = await fill('p7fertility', '1800');
        assert.deepEqual(J(s.series.map(x => x.name)), ['Mariées avant 1800', 'Mariées à partir de 1800']);
        assert.deepEqual(J(s.rows.map(r => r.label)), ['15-19', '20-24', '25-29', '30-34', '35-39', '40-44', '45-49']);
        assert.deepEqual(J(s.rows.map(r => r.s0)), ['', '400', '200', '200', '200', '200', '0'], 'avant 1800 : 6 enfants de 21 à 41 ans, mariée à 20 ans');
        // après 1800 : 201 × 202 (mariée à 25 ans, 3 enfants), 5 × 6 (mariée à 22 ans : 10, 2, 11 ; Ursule, fiche confidentielle, absente), 2 × 3 (mariée à 23 ans : Paul et Claire, vivants, comptés sans être nommés)
        // 25-29 : 201×202 (26, 28) + 5×6 (Jean à 28) + 2×3 (28) = 4 naissances pour 15 ans ; 30-34 : 31 + 31 + 30 = 3 pour 15 ans ; 20-24 : 5×6 (23) pour 3 + 2 = 5 ans
        assert.deepEqual(J(s.rows.map(r => r.s1)), ['', '200', '267', '200', '0', '0', '0']);
        assert.deepEqual(J(s.last), [{ era: 'Mariées avant 1800', age: '41' }, { era: 'Mariées à partir de 1800', age: String(Math.round((31 + 31 + 30) / 3 * 10) / 10) }]);
        assert.match(s.o.subtitle, /^4 familles/, '301 × 302 (veuve à 40 ans) et 401 × 402 (épouse vivante) ne comptent pas');
        const svg = svgOf(s, 800); assert.match(svg, /data-p7-rate="0-1" data-v="400"/); assert.match(svg, /data-p7-last="0" data-v="41"/);
        await assert.rejects(fill('p7fertility', '1500'), /Choix inconnu/, 'seulement les choix proposés');
    });
    await t('🪜 rangs de naissance : 2e, aîné… ; sans date d’un frère : inconnu ; un vivant n’est jamais compté', async () => {
        const s = await fill('p7birthrank', '6');
        assert.deepEqual(J(s.rows.map(r => r.label)), ['Génération 2', 'Génération 3', 'Génération 4']);
        assert.deepEqual(J(s.rows.map(r => [0, 1, 2, 3, 4].map(j => +r['s' + j]))), [[0, 1, 0, 0, 1], [0, 0, 0, 1, 3], [0, 0, 0, 0, 1]]);
        assert.match(s.o.note, /Pierre MAZAUD \(G3\) : 4e de 4 enfants/);
        const svg = svgOf(s, 800); assert.match(svg, /data-p7-seg="1-3" data-v="1"/);
    });
    await t('⚖ garçons pour 100 filles : les enfants trouvés (un parent dans l’arbre), sans les vivants ni la fiche confidentielle', async () => {
        const s = await fill('p7sexratio', 'all:50');
        assert.deepEqual(J(s.rows), [{ label: '1850', boys: '2', girls: '1' }, { label: '1900', boys: '3', girls: '2' }]);
        const p = await fill('p7sexratio', 'pat:50'); assert.deepEqual(J(p.rows), [{ label: '1850', boys: '2', girls: '1' }, { label: '1900', boys: '3', girls: '1' }], 'la branche du père : sans Marie');
        const m = await fill('p7sexratio', 'mat:50'); assert.deepEqual(J(m.rows), [{ label: '1900', boys: '0', girls: '1' }], 'côté mère : Marie seule (Louise sans année)');
        const svg = svgOf(s, 800); assert.match(svg, /data-p7-ratio="0" data-v="200"/); assert.match(svg, /data-p7-ratio="1" data-v="150"/); assert.match(svg, /data-p7-ref="105"/);
    });
    await t('🔻 entonnoir : taux moyen, écarts en écarts types, limites à 95 % et 99,8 %', async () => {
        const st = P7.funnelStats(FUNNEL_ROWS); near(st.p0, 238 / 1210, 1e-12, 'taux moyen');
        const z = r => (r.k / r.n - st.p0) / Math.sqrt(st.p0 * (1 - st.p0) / r.n);
        st.list.forEach((r, i) => near(r.z, z(FUNNEL_ROWS[i]), 1e-9, r.name));
        assert.deepEqual(J(st.list.map(r => r.zone)), ['in', 'out', 'warn', 'in'], 'Le Mas (5 %) est vraiment à part ; Puy-Haut (30 %) à surveiller ; le hameau (3 sur 10) non');
        const t2 = P7.funnelStats([{ n: 100, k: 10 }, { n: 100, k: 30 }]); assert.equal(t2.p0, .2); near(t2.list[0].z, -2.5, 1e-9, 'z'); assert.deepEqual(J(t2.list.map(r => r.zone)), ['warn', 'warn']);
        assert.equal(P7.funnelStats([{ n: 100, k: 10 }], 20).p0, .2, 'taux de référence choisi');
        const s = await fill('p7funnel', 'child5'); assert.equal(s.rows.length, 4); assert.match(s.o.title, /5 ans/);
        assert.deepEqual(apiCalls.filter(c => c[1]?.what === 'p7funnel').map(c => c[1].rate), ['child5']);
        const svg = svgOf(s, 800); assert.match(svg, /data-p7-pt="1" data-zone="out" data-rate="5"/); assert.equal((svg.match(/data-p7-lim="/g) || []).length, 4);
    });
    await t('🧬 l’éventail du X depuis l’arbre : toutes les places, « Moi » au centre, aucun vivant ni fiche confidentielle', async () => {
        const s = { kind: 'fan', o: {} }; await P7.fanX(s, 1, 4); assert.equal(s.rows.length, 15);
        const by = new Map(s.rows.map(r => [+r.sosa, r]));
        assert.equal(by.get(1).name, 'Moi'); assert.equal(by.get(2).value, P7.XCAT.no); assert.equal(by.get(3).value, P7.XCAT.f); assert.equal(by.get(6).value, P7.XCAT.m); assert.equal(by.get(4).name, 'Pierre MAZAUD');
        assert.equal(by.get(9).name, '', 'l’aïeule vivante n’est pas nommée'); assert.doesNotMatch(JSON.stringify(s) + svgOf(s, 800), LEAK);
        assert.match(s.o.subtitle, /3 places sur 8/);
    });
    await t('🧬 ADN depuis l’onglet ADN : correspondances en initiales, testeurs en lettres, la fiche confidentielle écartée', async () => {
        const c = await fill('p7cmseg', 'dna'); assert.deepEqual(J(c.rows.map(r => r.name)), ['C. V.', 'L. V.', 'B. V.']); assert.match(svgOf(c, 800), /data-p7-flagged="1"/);
        const s = await fill('p7testers', 'dna');
        assert.deepEqual(J(s.rows), [{ a: 'A (moi)', b: 'B sœur', cm: '2600', rel: 'FS' }, { a: 'A (moi)', b: 'C cousin', cm: '300', rel: '1C' }, { a: 'B sœur', b: 'C cousin', cm: '850', rel: '1C' }]);
        assert.match(svgOf(s, 800), /data-p7-warns="1"/);
        assert.doesNotMatch(JSON.stringify([c, s]) + svgOf(c, 800) + svgOf(s, 800), LEAK);
    });
    await t('« Partir des données » de chaque sorte : jamais un vivant, une fiche confidentielle, « #id » ni « fiche n° »', async () => {
        for (const k of KINDS) for (const [key] of R.KINDS[k].app.sources) { let s; try { s = await R.KINDS[k].app.fill({ kind: k, o: {} }, key); } catch (e) { if (/Aucun|suivie/.test(e.message)) continue; throw e; }
            const txt = JSON.stringify(s) + svgOf(s, 700); assert.doesNotMatch(txt, LEAK, k + ':' + key); assert.doesNotMatch(clean(txt), BAD, k + ':' + key); }
    });
    await t('textes traduits (en, es, de, it, pt, pl, nl) : libellés, aides, groupes, tableaux, réglages, exemples, messages', async () => {
        const seen = new Set(); const old = sb.window.LCNDA_I18N;
        sb.window.LCNDA_I18N = { t: (s, v) => { seen.add(String(s)); return String(s).replace(/\{(\w+)\}/g, (m, x) => (v && x in v ? String(v[x]) : m)); } };
        try {
            for (const k of KINDS) { const K = R.KINDS[k]; [K.label, K.help, K.group, K.app.title, K.app.hint, K.app.done].forEach(x => seen.add(x)); K.grids.forEach(g => { seen.add(g.label); g.cols.forEach(c => { seen.add(c.label); (c.choices || []).forEach(x => seen.add(x[1])); }); });
                K.options.forEach(o => { if (o.label) seen.add(o.label); (o.choices || []).forEach(c => seen.add(c[1])); }); K.app.sources.forEach(s => seen.add(s[1]));
                for (const W of [900, 390]) { R.svg(sampleOf(k), W); R.svg({ kind: k }, W); const s = sampleOf(k); for (const o of K.options) if (o.choices) for (const c of o.choices) R.svg({ ...J(s), o: { ...s.o, [o.k]: c[0] } }, W); }
                for (const [key] of K.app.sources) { try { R.svg(await K.app.fill({ kind: k, o: {} }, key), 700); } catch (e) { seen.add(e.message); } } }
            seen.add(xPreset().label); R.svg(sampleOf('fanx'), 700); await P7.fanX({ kind: 'fan', o: {} }, 1, 5);
            R.svg({ kind: 'p7sexratio', rows: [{ label: 'a', boys: 40, girls: 80 }] }, 700); ['m', 'f'].forEach(g => [[1, 0], [0, 1], [2, 0], [0, 2], [3, 0], [0, 3], [1, 1], [2, 1], [1, 2], [3, 1], [1, 3], [3, 3]].forEach(([da, db]) => [true, false].forEach(full => P7.relWord({ da, db, full }, g))));
            ['L’atelier de mise en page n’est pas disponible ici.', 'Améliorer dans l’atelier de mise en page', 'Le dessin dans une page, avec un titre et une légende à écrire', 'Titre', 'Dessin', 'Légende', 'Peut transmettre le chromosome X', 'Le sexe de la personne au centre n’est pas connu : il décide d’où vient son X.',
                'Le père de la personne de départ n’est pas dans la base.', 'La mère de la personne de départ n’est pas dans la base.', 'Il faut au moins deux testeurs de la famille dans l’onglet ADN (un test rattaché à chaque fiche).', 'Aucune paire de testeurs reliée : rattache les correspondances à leur fiche dans l’onglet ADN.',
                'Aucun test ADN avec des correspondances : ajoute-les dans l’onglet ADN, ou remplis le tableau à la main.', 'Les correspondances de ce test n’ont pas de nombre de segments : complète-les dans l’onglet ADN.', 'Aucune commune avec assez de dates pour ce taux.', 'Aucun ancêtre direct décédé dans la base pour la personne de départ.',
                'Aucun enfant trouvé avec son sexe et son année de naissance.', 'Aucune correspondance n’a beaucoup de petits morceaux pour peu de cM.', 'Aucune famille suivie jusqu’au bout : il faut la date du mariage, la naissance de la mère et les décès des deux époux (après les 45 ans de la mère).', 'nombre suivi dans la commune', '{a} et {b} : pas de chiffre', R.KINDS.p7funnel.multiWhy].forEach(x => seen.add(x));
        } finally { sb.window.LCNDA_I18N = old; }
        const NAMES = /^(?:[A-ZÉ][a-zéèëçï]+ )?(?:MAZAUD|LACOMBE|DURAND|VALOMBRE)$|^(Murat|Sosa|cM|Moi|A|B|C|D|X|P|M)$|^[A-Z]\. [A-Z]\.$|^[A-Z][\w-]*(-le-Bas)?$|^La DURAND$|^Saint-Lacombe$|^Petit hameau$/;
        const keys = [...seen].filter(s => s && /\p{L}{2}/u.test(s) && !NAMES.test(s) && !/^(Pierre|Joseph|Louise|Jean|Anne|Marie|Antoine|Agathe|Henri|Jacques|Rose|Étienne|Michel|Victor|Marc) /.test(s));
        assert.ok(keys.length > 150, String(keys.length));
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) { const d = JSON.parse(src(`assets/i18n/${l}.json`)); const miss = keys.filter(x => !d[x]); if (process.env.DUMP_MISSING && l === 'en') fs.writeFileSync(process.env.DUMP_MISSING, miss.join('\n')); assert.deepEqual(miss, [], l); }
        assert.ok(fs.existsSync(path.join(appRoot, 'assets/i18n/src/diagrammes-plus7.tsv')));
        assert.match(src('assets/i18n/src/diagrammes-plus7.tsv').split('\n')[0], /^fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl$/);
    });
    await t('index.php charge le fichier (?v=) après l’éventail, l’ADN et le lot 17 ; rien en ligne ; aucune fenêtre confirm() ni prompt()', () => {
        const idx = src('index.php'); assert.match(idx, /<script src="assets\/js\/heritage-diagram-plus7\.js\?v=\d+" defer><\/script>/);
        for (const f of ['genea', 'adn-chiffres', 'lot17', 'lot17b']) assert.ok(idx.indexOf('heritage-diagram-plus7.js') > idx.indexOf(`heritage-diagram-${f}.js`), f);
        const js = src('assets/js/heritage-diagram-plus7.js'); assert.doesNotMatch(js, /fetch\(|XMLHttpRequest|https?:\/\//, 'pas de requête'); assert.doesNotMatch(js, /\bconfirm\(|\bprompt\(|localStorage/);
        assert.doesNotMatch(js, /Personne #|fiche n°/);
        assert.match(src('lib/diagram_lot17.php'), /diagram_plus7_data/);
    });
}

/* ═════ 2. Navigateur ═════ */
async function serverPart() {
    let php = null; try { const Px = require('../electron/php-server'); php = Px.findPhp([Px.devBundledPhp()]); var phpArgs = Px.phpRuntimeArgs(php); } catch (_) {}
    if (process.env.NO_BROWSER) { console.log('— NO_BROWSER : navigateur sauté'); return; }
    if (!php) { console.log('— PHP absent : navigateur sauté'); return; }
    let chromium = null; try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({ chromium } = require('playwright')); } catch (_) {} }
    if (!chromium) { console.log('— Playwright absent : navigateur sauté'); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-p7-')), dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
    const seed = spawnSync(php, [...phpArgs, '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; require_once 'lib/dna.php'; $pdo = db(); dna_ensure($pdo);
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pl = []; foreach ([['Aurillac', 44.93, 2.44], ['Murat', 45.11, 2.87], ['Salers', 45.14, 2.5]] as $x) { $pdo->prepare('INSERT INTO places(name,latitude,longitude) VALUES(?,?,?)')->execute($x); $pl[$x[0]] = (int) $pdo->lastInsertId(); }
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_private,is_start) VALUES(?,?,?,?,?,?,?)');
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,sort_date,year,place_id) VALUES(?,?,?,?,?,?,?)');
$person = function ($id, $f, $l, $g, $by, $dy, $st = 'deceased', $priv = 0, $start = 0, $place = 'Aurillac', $dd = null) use ($ins, $ev, $t, $pl) {
  $ins->execute([$id, $f, $l, $g, $st, $priv, $start]);
  if ($by) $ev->execute(['person', $id, $t('BIRT'), "3 mai $by", "$by-05-03", $by, $pl[$place]]);
  if ($dy) $ev->execute(['person', $id, $t('DEAT'), "9 juin $dy", $dd ?? "$dy-06-09", $dy, $pl[$place]]); };
$fam = function ($a, $b, $y, $kids, $place = 'Aurillac') use ($pdo, $t, $pl) { $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $pdo->lastInsertId();
  if ($y) $pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,year,date_text,place_id) VALUES('family',?,?,?,?,?)")->execute([$f, $t('MARR'), $y, "$y", $pl[$place]]);
  foreach ($kids as $k) $pdo->prepare('INSERT INTO family_children(family_id,child_id,relation_to_partner1,relation_to_partner2) VALUES(?,?,?,?)')->execute([$f, $k, 'biological', 'biological']); };
$person(1, 'Paul', 'VIVANTMOI', 'male', 1960, null, 'living', 0, 1); $person(13, 'Claire', 'VIVANTSOEUR', 'female', 1962, null, 'living'); $person(14, 'Luc', 'VIVANTCOUSIN', 'male', 1958, null, 'living', 0, 0, 'Murat');
$person(2, 'Jean', 'MAZAUD', 'male', 1930, 2000); $person(3, 'Marie', 'LACOMBE', 'female', 1932, 2010, 'deceased', 0, 0, 'Murat');
$person(5, 'Pierre', 'MAZAUD', 'male', 1900, 1970); $person(6, 'Anne', 'DURAND', 'female', 1902, 1980); $person(7, 'Louis', 'LACOMBE', 'male', 1898, 1975, 'deceased', 0, 0, 'Murat'); $person(8, 'Jeanne', 'VALOMBRE', 'female', 1903, 1990, 'deceased', 0, 0, 'Murat');
$person(10, 'Antoine', 'MAZAUD', 'male', 1925, 1990); $person(11, 'Rose', 'MAZAUD', 'female', 1933, 2001); $person(12, 'Louise', 'LACOMBE', 'female', 1934, 2000, 'deceased', 0, 0, 'Murat');
$person(15, 'Petit', 'LACOMBE', 'male', 1936, 1936, 'deceased', 0, 0, 'Murat', '1936-08-01');
$person(99, 'Ursule', 'SECRETNOM', 'female', 1928, 1999, 'deceased', 1, 0, 'Salers');
$fam(5, 6, 1924, [10, 2, 11, 99]); $fam(7, 8, 1928, [3, 12, 15], 'Murat'); $fam(2, 3, 1955, [1, 13]); $fam(10, null, null, [14]);
$k = $pdo->prepare("INSERT INTO dna_kits(id, person_id, label, company) VALUES(?,?,?,?)"); foreach ([[1, 1], [2, 13], [3, 14], [4, 99]] as [$i, $pp]) $k->execute([$i, $pp, '', 'Test']);
$m = $pdo->prepare("INSERT INTO dna_matches(kit_id, name, person_id, shared_cm, segments) VALUES(?,?,?,?,?)");
foreach ([[1, 'Claire VIVANTSOEUR', 13, 2600, 60], [1, 'Luc VIVANTCOUSIN', 14, 300, 14], [1, 'Bernard VIVANTMATCH', null, 80, 12], [2, 'Luc VIVANTCOUSIN', 14, 850, 30], [4, 'Paul VIVANTMOI', 1, 700, 20]] as $r) $m->execute($r);
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
    const port = Number(process.env.PORT_P7) || 21027, base = `http://127.0.0.1:${port}/`;
    await new Promise((res, rej) => { const s = net.createServer(); s.once('error', rej); s.listen(port, '127.0.0.1', () => s.close(res)); }).catch(() => { throw new Error(`le port ${port} est pris (PORT_P7=… pour en choisir un autre)`); });
    const proc = spawn(php, [...phpArgs, '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const browser = await chromium.launch();
    const LEAKB = /VIVANT|SECRETNOM|Ursule|Claire|Luc\b|Paul\b|Bernard/;
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        await t('serveur : l’entonnoir commune par commune (décès avant 1 an, avant 5 ans, conjoints nés ailleurs), sans la fiche confidentielle', async () => {
            const get = async rate => (await (await fetch(`${base}api.php?action=diagram_lot17&what=p7funnel&rate=${rate}`)).json());
            const inf = await get('infant'), byName = Object.fromEntries(inf.rows.map(r => [r.name, r]));
            // Murat : Marie, Louis, Jeanne, Louise, le petit (mort à 2 mois), Luc (vivant) = 6, 1 décès avant 1 an ; Aurillac : sans Ursule (Salers, confidentielle)
            assert.deepEqual(J(byName.Murat), { name: 'Murat', n: 6, k: 1 }); assert.equal(byName.Aurillac.k, 0); assert.equal(byName.Salers, undefined, 'la fiche confidentielle n’est pas comptée');
            const out = await get('outside'); assert.ok(Array.isArray(out.rows)); const bad = await (await fetch(`${base}api.php?action=diagram_lot17&what=p7funnel&rate=x`)).json(); assert.ok(bad.error || bad.ok === false || !bad.rows, 'taux inconnu refusé');
        });
        for (const [label, opts] of [['1440 px', { viewport: { width: 1440, height: 900 }, acceptDownloads: true }], ['390 px', { viewport: { width: 390, height: 844 }, hasTouch: true, acceptDownloads: true }], ['390 px sombre', { viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: 'dark', acceptDownloads: true }]]) {
            const ctx = await browser.newContext(opts), p = await ctx.newPage(), errors = [], tag = label.replace(/\W+/g, ''), full = label === '1440 px';
            p.on('pageerror', e => errors.push(e.message));
            p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
            await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
            await p.goto(base, { timeout: 60000 });
            await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramPlus7 && window.LCNDA_EXT?.diagramsInternals, null, { timeout: 30000 });
            if (/sombre/.test(label)) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const shot = async name => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, `${name}-${tag}.png`) }); } };
            const noSide = async what => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté ' + (what || ''));
            const closeAll = () => p.evaluate(() => document.querySelectorAll('dialog[open], .h-dg-gallery').forEach(d => { if (d.close) try { d.close(); } catch (_) {} d.remove(); }));
            const preview = () => p.$eval('.h-dg-dlg [data-dg-preview]', e => e.innerHTML);
            const open = async (kind, spec) => { await closeAll(); await p.evaluate(([kind, spec]) => window.LCNDA_EXT.openDiagramEditor(null, spec ? { spec: { kind, o: {}, ...spec } } : { kind }), [kind, spec || null]); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg', { timeout: 20000 }); };
            const ALL = [...KINDS, 'fanx'];
            const filled = await p.evaluate(async kinds => { const R = window.LCNDA_EXT.diagramRender, P7 = window.LCNDA_EXT.diagramPlus7, out = {};
                for (const k of kinds) { if (k === 'fanx') { const s = { kind: 'fan', o: {} }; await P7.fanX(s, 1, 5); out[k] = s; continue; } const key = R.KINDS[k].app.sources[0][0]; out[k] = { ...(await R.KINDS[k].app.fill({ kind: k, o: {} }, key)), kind: k }; }
                return out; }, ALL);
            await t(`navigateur : les 7 dans le catalogue (TEMPLATES), une seule fois, dans le groupe de la maquette, avec leur tuile (${label})`, async () => {
                const inTpl = await p.evaluate(kinds => { const all = window.LCNDA_EXT.diagramsInternals.TEMPLATES(); return kinds.map(k => all.filter(x => (k === 'fanx' ? x.kind === 'fan' && x.preset === 'xchr' : x.kind === k)).map(x => x.group)); }, ALL);
                assert.deepEqual(inTpl, [...KINDS.map(k => [GROUP[k]]), ['ADN']]);
                await closeAll(); p.evaluate(() => { window.LCNDA_EXT.diagramsInternals.chooseType({}); });
                await p.waitForSelector('dialog.h-dg-gallery .h-dg-tile', { state: 'attached', timeout: 20000 });
                await p.waitForSelector('.h-dg-gallery[data-dg-ready]', { state: 'attached', timeout: 30000 });
                const found = await p.evaluate(kinds => { const R = window.LCNDA_EXT.diagramRender, tr = s => window.LCNDA_I18N ? window.LCNDA_I18N.t(s) : s, out = {};
                    const tiles = [...document.querySelectorAll('dialog.h-dg-gallery .h-dg-tile')];
                    kinds.forEach(k => { const lab = k === 'fanx' ? 'Éventail du chromosome X' : R.KINDS[k].label, tile = tiles.find(x => x.textContent.includes(tr(lab))); out[k] = tile ? !!tile.querySelector('.h-dg-mini svg') && !/Dessin impossible|NaN/.test(tile.innerHTML) : null; });
                    return out; }, ALL);
                for (const k of ALL) assert.equal(found[k], true, k + ' : une tuile avec sa vignette');
                await noSide(); await shot('galerie');
            });
            for (const k of ALL) await t(`navigateur : ${k} — l’exemple et les données de l’arbre dans l’éditeur, couleurs, 📐, sans vivant (${label})`, async () => {
                if (k === 'fanx') await open('fan', J(xPreset().sample())); else await open(k);
                assert.doesNotMatch(await preview(), /Dessin impossible|NaN/); await noSide('exemple');
                await open(k === 'fanx' ? 'fan' : k, filled[k]); const pv = await preview();
                assert.doesNotMatch(pv, /Dessin impossible|NaN|Personne #|fiche n°/); assert.doesNotMatch(pv.replace(/<title>[^<]*<\/title>/g, m => m), LEAKB, 'aucun vivant dans le dessin'); await noSide('données'); await shot(k);
                const btn = await p.$('.h-dg-dlg [data-p7-layout]'); assert.ok(btn, '📐 Améliorer dans l’atelier de mise en page');
                assert.ok(await btn.evaluate(b => { const r = b.getBoundingClientRect(); return r.width > 0 && r.right <= window.innerWidth + 1; }), '📐 visible, sans déborder');
                await p.click('.h-dg-dlg [data-dg-tab="opts"]'); await p.waitForSelector('.h-dg-dlg [data-opt]'); await noSide('réglages');
                assert.ok(await p.waitForFunction(() => [...document.querySelectorAll('.h-dg-dlg [data-opt][type="color"]')].every(e => !e.offsetParent || e.closest('.ui-color')), null, { timeout: 8000 }).then(() => true, () => false), 'les couleurs : le sélecteur de l’app (UI.colorField)');
                if (k !== 'fanx') { await open(k, { rows: [], o: {} }); assert.match(await preview(), /Ajoute|ajoute/, 'état vide : dire quoi ajouter'); }
            });
            await t(`navigateur : 📐 le dessin part dans l’atelier de mise en page (titre, dessin, légende), sans vivant (${label})`, async () => {
                for (const k of ALL) {
                    await open(k === 'fanx' ? 'fan' : k, filled[k]);
                    await p.evaluate(() => { const K = window.LCNDA_EXT.layoutKit; window.__p7was = K.openEditor; window.__p7doc = null; K.openEditor = async x => { window.__p7doc = x; }; });
                    await p.click('.h-dg-dlg [data-p7-layout]');
                    const got = await p.waitForFunction(() => window.__p7doc, null, { timeout: 8000 }).then(h => h.jsonValue());
                    await p.evaluate(() => { window.LCNDA_EXT.layoutKit.openEditor = window.__p7was; });
                    const items = got.doc.pages[0].items, frame = items.find(i => /^data:image\/svg\+xml;base64,/.test(i.src || ''));
                    assert.ok(frame, k + ' : un cadre avec le dessin'); assert.ok(items.some(i => /ps-title/.test(i.html || '')), k + ' : le titre');
                    const svg = Buffer.from(frame.src.split(',')[1], 'base64').toString('utf8'); assert.match(svg, /<svg/); assert.doesNotMatch(svg, LEAKB, k + ' : aucun vivant dans la page');
                }
            });
            if (full) await t(`navigateur : export SVG, PNG et CSV, et le musée (ext.diagramShareSvg) — aucun vivant ni fiche confidentielle (${label})`, async () => {
                const exp = async fmt => { await p.click('.h-dg-dlg [data-dg-expdlg]'); await p.waitForSelector(`[data-fmt="${fmt}"]`); await p.click(`[data-fmt="${fmt}"]`); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-ui-go]')]); return fs.readFileSync(await dl.path()); };
                for (const k of ALL) {
                    const kind = k === 'fanx' ? 'fan' : k;
                    await open(kind, filled[k]); const svg = String(await exp('svg')); assert.match(svg, /<svg/, k); assert.doesNotMatch(svg, /NaN/, k); assert.doesNotMatch(svg, LEAKB, k + ' : export SVG');
                    await closeAll(); await open(kind, filled[k]); const png = await exp('png'); assert.equal(png.slice(1, 4).toString(), 'PNG', k); assert.ok(png.length > 3000, k);
                    await closeAll(); await open(kind, filled[k]); const csv = String(await exp('csv')); assert.ok(csv.length > 20, k + ' : CSV'); assert.doesNotMatch(csv, LEAKB, k + ' : export CSV');
                    await closeAll();
                    const museum = await p.evaluate(async ([kind, spec]) => { const r = await window.LCNDA_APP.api('save_diagram', {}, { method: 'POST', body: { name: 'Essai ' + kind, kind, spec } }); const id = Number(r.result?.id || r.id);
                        const out = await window.LCNDA_EXT.diagramShareSvg(id); return out; }, [kind, filled[k]]);
                    assert.ok(museum && /<svg/.test(museum.svg), k + ' : accrochable au musée'); assert.doesNotMatch(museum.svg, /NaN|Dessin impossible/, k); assert.doesNotMatch(museum.svg, LEAKB, k + ' : musée sans vivant');
                }
            });
            if (full) await t(`navigateur : l’Éventail d’ascendance propose « Peut transmettre le chromosome X » (onglet Depuis l’app) (${label})`, async () => {
                await open('fan'); await p.click('.h-dg-dlg [data-dg-tab="app"]').catch(() => {});
                const has = await p.waitForFunction(() => !!document.querySelector('.h-dg-dlg [data-gn="by"] option[value="xchr"]'), null, { timeout: 8000 }).then(() => true, () => false);
                assert.ok(has, 'le choix « Peut transmettre le chromosome X »');
                await p.selectOption('.h-dg-dlg [data-gn="by"]', 'xchr'); await p.click('.h-dg-dlg [data-gn-go]');
                await p.waitForFunction(() => /chromosome X/.test(document.querySelector('.h-dg-dlg [data-dg-preview]')?.innerHTML || ''), null, { timeout: 10000 });
                const pv = await preview(); assert.match(pv, /#d5d9df/); assert.doesNotMatch(pv, LEAKB);
            });
            await t(`navigateur : aucune erreur JavaScript (${label})`, () => assert.deepEqual(errors, []));
            await closeAll();
            await ctx.close();
        }
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
}
(async () => {
    await sandbox();
    try { await serverPart(); } catch (e) { failed++; console.error('✗ navigateur\n ', e && e.stack || e); }
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ 📊 Les 7 diagrammes manquants : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
