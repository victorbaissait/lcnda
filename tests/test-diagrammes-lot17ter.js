'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📊 Lot 17 ter des diagrammes (assets/js/heritage-diagram-lot17c.js et heritage-diagram-lot17d.js, lib/diagram_lot17ter.php) :
 *    le nom va-t-il s'éteindre, jour de la semaine × mois, durée d'une génération, strates, tournée de visites, « à ton âge »,
 *    part d'ADN théorique, famille recomposée, carrière en escalier, maisonnée au recensement, terres de la famille, dots comparées,
 *    constellation des ancêtres, météo des naissances, cernes d'une vie, vies alignées par âge.
 *     node tests/test-diagrammes-lot17ter.js     (captures : SHOTS=dossier ; sans navigateur : NO_BROWSER=1 ; port : PORT_LOT17TER=21010)
 *  1. Bac à sable : chaque sorte (icône, groupe, aide, tableaux, réglages, exemple aux noms inventés, « Partir des données » avec l'exemple) ;
 *     chaque exemple se dessine à 900 et 390 px avec tous ses réglages, sans NaN ; un tableau changé change le dessin ; vide et textes piégés ;
 *     les calculs (jour de la semaine, durée d'une génération, part d'ADN, tournée 2-opt, surfaces anciennes, dots en euros, liens des
 *     familles recomposées, branches du nom) ; « Je veux représenter… » ; textes traduits (7 langues) ; index.php, api.php.
 *  2. Navigateur (PHP + Playwright ; sinon sauté) avec une petite base (4 générations, remariage, recensements, actes, contrat de mariage,
 *     un vivant, une fiche confidentielle), à 1440 px, 390 px et 390 px en sombre : tuiles dans la galerie, chaque sorte dans l'éditeur,
 *     une case changée se voit, « Partir des données » sans jamais nommer un vivant ni montrer une fiche confidentielle, l'API elle-même,
 *     export SVG et PNG, ✏ Dessin vectoriel, pas de défilement de côté, aucune erreur JavaScript.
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

const sb = { window: {}, console, setTimeout, clearTimeout, Intl, MutationObserver: class { observe() {} }, fetch: () => Promise.reject(new Error('hors ligne')),
    document: { addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => ({}), createElement: () => ({}), head: { appendChild() {} }, documentElement: {} } };
sb.window.document = sb.document; sb.window.fetch = sb.fetch;
vm.createContext(sb);
// le salaire du journalier de l'app (app.js) : pour les journées de travail des dots
{ const app = src('assets/js/app.js'), i0 = app.indexOf('const journalierWages='), i1 = app.indexOf('// Reconnaissance OCR/HTR par lot');
    assert.ok(i0 > 0 && i1 > i0, 'le barème des salaires dans app.js'); vm.runInContext(app.slice(i0, i1) + ';window.LCNDA_APP={journalierWageSols};', sb); }
for (const f of ['app-tableur-engine.js', 'heritage-calendar-more.js', 'app-autrefois-engine.js', 'app-montants-core.js', // 🪙 mesures et monnaies de l'app
    'heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-genea.js', 'heritage-diagram-vie.js', 'heritage-diagram-manquants.js', 'heritage-diagram-assistant.js', 'heritage-diagram-logigramme.js',
    'heritage-diagram-lot17.js', 'heritage-diagram-lot17b.js', 'heritage-diagram-lot17c.js', 'heritage-diagram-lot17d.js'])
    vm.runInContext(src('assets/js/' + f), sb, { filename: f });
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, LC = ext.diagramLot17c, LD = ext.diagramLot17d, AS = ext.diagramAssistant, AF = sb.window.LCNDA_AUTREFOIS;
const KINDS = [...LC.KINDS, ...LD.KINDS];
const BAD = /Dessin impossible|NaN|undefined|Infinity/;
const TRAP = '<img src=x onerror="window.__xss=1">\'"&';
const FICTIF = /^(MAZAUD|LACOMBE|DURAND|VALOMBRE)$/;
const J = x => JSON.parse(JSON.stringify(x));
const sampleOf = k => { const s = R.KINDS[k].sample(); return { kind: k, ...J(s) }; };
const rowsFor = (k, f) => { const out = {}; R.KINDS[k].grids.forEach(g => { out[g.key] = [0, 1, 2].map(i => Object.fromEntries(g.cols.map(c => [c.k, f(c, i)]))); }); return out; };

async function sandbox() {
    await t(`les ${KINDS.length} nouvelles sortes : icône, groupe, aide, tableaux, réglages, exemple, « Partir des données », ✏ vectoriel`, () => {
        assert.equal(KINDS.length, 16);
        assert.deepEqual(J(KINDS), ['nameend', 'weekmonth', 'genlength', 'strata', 'tour', 'atage', 'dnashare', 'blended', 'career', 'household', 'lands', 'dowries', 'constellation', 'birthweather', 'treerings', 'agealign']);
        for (const k of KINDS) {
            const K = R.KINDS[k]; assert.ok(K, k);
            assert.ok(K.icon && K.label && K.help && K.group, k + ' : icône, nom, aide, groupe');
            assert.ok(['Frises', 'Généalogie', 'Chiffres', 'Ma recherche', 'Lieux', 'ADN', 'Couples et familles'].includes(K.group), k + ' groupe ' + K.group);
            assert.equal(typeof K.render, 'function'); assert.equal(typeof K.sample, 'function');
            assert.ok(Array.isArray(K.grids) && K.grids.length >= 1 && K.grids.every(g => g.key && g.cols.length), k + ' : tableaux');
            assert.ok(Array.isArray(K.options) && K.options.length >= 2, k + ' : réglages');
            assert.ok(K.app && typeof K.app.fill === 'function' && K.app.sources.length >= 2 && K.app.sources.at(-1)[0] === 'ex', k + ' : « Partir des données » avec l’exemple');
            assert.ok(K.vector, k + ' : ✏ Dessin vectoriel');
        }
        // rien n'existait déjà sous ces noms (le lot 17 a la matrice jour × mois des naissances : ici le jour de la SEMAINE)
        const before = src('assets/js/heritage-diagram-lot17.js') + src('assets/js/heritage-diagram-lot17b.js');
        for (const k of KINDS) assert.doesNotMatch(before, new RegExp(`\\b${k}: \\{icon`), k);
    });
    await t('exemples : seulement des noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE), sans marque', () => {
        for (const k of KINDS) { const txt = JSON.stringify(R.KINDS[k].sample());
            const caps = [...new Set([...txt.matchAll(/\b[A-ZÀ-Ý]{4,}\b/gu)].map(m => m[0]))].filter(w => !FICTIF.test(w));
            assert.deepEqual(caps, [], k + ' : noms de famille en capitales'); }
    });
    await t('chaque exemple se dessine à 900 et 390 px, avec chacun de ses réglages, sans NaN', () => {
        for (const k of KINDS) for (const W of [900, 390]) {
            const s = sampleOf(k), svg = R.svg(s, W); assert.doesNotMatch(svg, BAD, `${k} ${W}`); assert.match(svg, /<svg/);
            const vb = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/); assert.ok(vb && +vb[1] > 0 && +vb[2] > 0 && +vb[2] < 20000, `${k} ${W} : viewBox ${vb && vb[0]}`);
            for (const o of R.KINDS[k].options) {
                const vals = o.choices ? o.choices.map(c => c[0]) : o.type === 'check' ? [true, false] : o.type === 'number' || o.type === 'range' ? [o.min ?? 0, o.max ?? 100] : o.type === 'color' ? ['#123456'] : ['Texte'];
                for (const v of vals) { const sp = J(s); sp.o = { ...(sp.o || {}), [o.k]: v }; assert.doesNotMatch(R.svg(sp, W), BAD, `${k} ${W} ${o.k}=${v}`); }
            }
        }
    });
    await t('un tableau changé change le dessin (chaque sorte, chaque tableau)', () => {
        for (const k of KINDS) for (const g of R.KINDS[k].grids) {
            const s = sampleOf(k), before = R.svg(s, 800), rows = s[g.key]; assert.ok(rows?.length, `${k}/${g.key} : exemple rempli`);
            const num = g.cols.find(c => c.type === 'number' && rows.some(r => Number.isFinite(Number(r[c.k])) && r[c.k] !== '')), txt = g.cols.find(c => /^(name|label|who|job|what|a|category|date|area|amount)$/.test(c.k));
            const s2 = J(s), s3 = J(s); if (txt) s2[g.key][0][txt.k] = txt.k === 'date' ? '3 mai 1871' : txt.k === 'area' ? '9 arpents' : txt.k === 'amount' ? '9 000 livres' : 'ZORGLUB'; if (num) s3[g.key][0][num.k] = Number(rows[0][num.k] || 1) * 3 + 7;
            assert.ok((txt && R.svg(s2, 800) !== before) || (num && R.svg(s3, 800) !== before), `${k}/${g.key}`);
        }
    });
    await t('vide, lignes abîmées, réglages absurdes : un message, jamais d’erreur', () => {
        for (const k of KINDS) for (const W of [390, 900]) {
            for (const spec of [{ kind: k }, { kind: k, ...rowsFor(k, () => '') }, { kind: k, rows: [null, 'x', 4, [], {}], o: null },
                { kind: k, ...rowsFor(k, (c, i) => (c.type === 'number' ? ['x', -1e12, 1e12][i] : ['', '31/02/1850', 'zzz'][i])) },
                { kind: k, ...sampleOf(k), o: Object.fromEntries(R.KINDS[k].options.map(o => [o.k, ['x', -1e9, 1e9, null][o.k.length % 4]])) }]) {
                const s = R.svg(spec, W); assert.doesNotMatch(s, /Dessin impossible|NaN/, `${k} ${W} ${JSON.stringify(spec).slice(0, 90)}`);
            }
        }
        // beaucoup de lignes : pas de lenteur
        const many = Array.from({ length: 400 }, (_, i) => ({ name: 'N' + i, father: i ? 'N' + Math.floor((i - 1) / 2) : '', sex: 'm', born: String(1600 + i), date: `${1 + i % 28} mai ${1700 + i % 200}`, gen: String(1 + i % 9), category: 'C' + (i % 13), count: '1',
            lat: String(44 + (i % 50) / 25), lon: String(1 + (i % 37) / 15), sosa: String(1 + i), who: 'W' + (i % 7), from: String(1800 + i), job: 'J' + i, year: String(1800 + i % 100), label: 'L' + i, family: 'F' + (i % 9), tmin: '1', tmax: '20' }));
        for (const k of KINDS) { const t0 = Date.now(); assert.doesNotMatch(R.svg({ kind: k, rows: many, people: many.slice(0, 40), lives: many.slice(0, 9) }, 900), /NaN|Dessin impossible/, k); assert.ok(Date.now() - t0 < 6000, k + ' lent'); }
    });
    await t('textes et couleurs piégés : échappés', () => {
        for (const k of KINDS) {
            const spec = { kind: k, ...rowsFor(k, (c, i) => (c.type === 'number' ? i + 1 : c.type === 'color' ? '"><script>' : /^(year|date|born|from|parentBorn|childBorn)$/.test(c.k) ? String(1800 + i * 10) : TRAP + i)),
                o: Object.fromEntries(R.KINDS[k].options.filter(o => !o.choices).map(o => [o.k, o.type === 'color' ? 'url(javascript:x)' : TRAP])) };
            const s = R.svg(spec, 700); assert.doesNotMatch(s, /<img|<script|onerror="|javascript:|url\(javascript|expression\(/, k);
        }
    });
    await t('calculs : jour de la semaine, durée d’une génération, part d’ADN, tournée 2-opt, surfaces, dots, familles recomposées, branches du nom', () => {
        // le jour de la semaine (0 = lundi)
        assert.deepEqual(J(LC.weekdayOf('14 juillet 1789')), [1, 6], 'un mardi de juillet'); assert.deepEqual(J(LC.weekdayOf('2000-01-01')), [5, 0], 'un samedi');
        assert.deepEqual(J(LC.weekdayOf('25/12/1900')), [1, 11]); assert.equal(LC.weekdayOf('1500-01-01'), null, 'calendrier julien'); assert.equal(LC.weekdayOf('vers 1850'), null); assert.equal(LC.weekdayOf('31/02/1850'), null);
        // la durée d'une génération
        const G = LC.genLength([{ side: 'p', parentBorn: 1800, childBorn: 1830 }, { side: 'm', parentBorn: 1806, childBorn: 1830 }, { side: 'p', parentBorn: 1870, childBorn: 1905 }, { side: 'm', parentBorn: 1880, childBorn: 1905 }, { side: 'p', parentBorn: 1900, childBorn: 1905 }]);
        assert.equal(G.n, 4, 'l’âge de 5 ans est écarté'); assert.equal(G.father, 32.5); assert.equal(G.mother, 24.5); assert.equal(G.all, 28.5);
        assert.deepEqual(J(G.byCentury.map(b => [b.c, b.f, b.m])), [[19, 30, 24], [20, 35, 25]]);
        // la part d'ADN théorique
        assert.equal(LC.dnaShare(1), 1); assert.equal(LC.dnaShare(2), .5); assert.equal(LC.dnaShare(3), .5); assert.equal(LC.dnaShare(7), .25); assert.equal(LC.dnaShare(8), .125); assert.equal(LC.dnaShare(31), 1 / 16); assert.ok(Number.isNaN(LC.dnaShare(0)));
        let sum = 0; for (let s = 16; s < 32; s++) sum += LC.dnaShare(s); assert.equal(sum, 1, 'une génération fait 100 %');
        // la tournée : un carré parcouru en zigzag par le tableau, rangé par le 2-opt
        const sq = [[45, 2], [45.1, 2.1], [45, 2.1], [45.1, 2]], naive = LC.tourLen([0, 1, 2, 3], sq, true), T = LC.tour(sq, { start: 0, round: true });
        assert.equal(T.order[0], 0, 'le départ reste en tête'); assert.deepEqual([...T.order].sort(), [0, 1, 2, 3]);
        const perim = LC.tourLen([0, 3, 1, 2], sq, true);
        assert.ok(Math.abs(T.km - perim) < 1e-6, `le tour du carré (${T.km} ≈ ${perim})`); assert.ok(naive > T.km + 1, 'plus court que l’ordre du tableau');
        const r = (() => { let s = 7; return () => (s = s * 16807 % 2147483647) / 2147483647; })(), P = Array.from({ length: 30 }, () => [44 + r(), 2 + r() * 1.4]);
        const T2 = LC.tour(P, { round: true }); for (let i = 1; i < 29; i++) for (let j = i + 1; j < 30; j++) { const o = T2.order, a = P[o[i - 1]], b = P[o[i]], c = P[o[j]], d = P[o[(j + 1) % 30]];
            assert.ok(LC.tourLen([0, 1], [a, c], false) + LC.tourLen([0, 1], [b, d], false) >= LC.tourLen([0, 1], [a, b], false) + LC.tourLen([0, 1], [c, d], false) - 1e-6, '2-opt : plus aucun croisement à défaire'); }
        assert.ok(Math.abs(LC.tour(P, { round: false }).km - LC.tourLen(LC.tour(P, { round: false }).order, P, false)) < 1e-9);
        // les surfaces anciennes (mesures de l'app) et les dots en euros (convertisseur de l'app)
        const arp = AF.readMeasure('1 arpent', 'paris').base; assert.ok(arp > 3400 && arp < 5200, 'arpent de Paris en m² : ' + arp);
        assert.ok(Math.abs(LD.areaM2('2 arpents', 'paris') - 2 * arp) < 1e-6); assert.equal(LD.areaM2('1,5 ha'), 15000); assert.equal(LD.areaM2('30 ares'), 3000);
        assert.ok(Math.abs(LD.areaM2('un pré de deux arpents et demi', 'paris') - 2.5 * arp) < 1e-6, 'des mots, comme dans un acte'); assert.ok(Number.isNaN(LD.areaM2('trois chevaux')));
        assert.notEqual(LD.areaM2('1 journal', 'bretagne'), LD.areaM2('1 journal', 'bourgogne'), 'le journal change d’une région à l’autre');
        const d1 = LD.dowryValue('1 200 livres', 1780), w1 = AF.worth(AF.readSum('1 200 livres'), 1780); assert.ok(d1 && Math.abs(d1.euros - w1.euros) < 1e-6, 'livres → euros'); assert.match(d1.nativeText, /livres/);
        const d2 = LD.dowryValue('dot de trois mille francs', 1950); assert.ok(d2 && Math.abs(d2.euros - AF.worth(AF.readSum('3000 francs'), 1950).euros) < 1e-6, 'francs de 1950 (indice INSEE)');
        assert.ok(Number.isFinite(LD.dowryValue('500 francs', 1880).days) && LD.dowryValue('500 francs', 1880).days > 100, 'en journées de travail'); assert.equal(LD.dowryValue('rien', 1880), null); assert.equal(LD.dowryValue('500 francs', ''), null);
        // la famille recomposée
        const RL = LC.relations([{ a: 'Jean', b: 'Anne' }, { a: 'Jean', b: 'Marie' }, { a: 'Marie', b: 'Louis' }], [{ name: 'A1', a: 'Jean', b: 'Anne' }, { name: 'A2', a: 'Anne', b: 'Jean' }, { name: 'M1', a: 'Jean', b: 'Marie' }, { name: 'L1', a: 'Marie', b: 'Louis' }]);
        assert.deepEqual(J(RL.full), [['A1', 'A2']]); assert.deepEqual(J(RL.half), [['A1', 'M1', 'Jean'], ['A2', 'M1', 'Jean'], ['M1', 'L1', 'Marie']]);
        assert.ok(RL.step.some(([a, k]) => a === 'Marie' && k === 'A1') && RL.step.some(([a, k]) => a === 'Louis' && k === 'M1') && RL.step.some(([a, k]) => a === 'Jean' && k === 'L1'), 'beaux-parents');
        assert.deepEqual(J(RL.remarried.sort()), ['Jean', 'Marie']);
        // les branches du nom
        const E = LC.nameEnd(R.KINDS.nameend.sample().rows, R.KINDS.nameend.sample().o); assert.equal(E.alive, 1); assert.equal(E.branches.length, 4); assert.equal(E.ended, 3); assert.equal(E.lastBirth, Math.max(...R.KINDS.nameend.sample().rows.map(r => Number(String(r.born).slice(-4)) || 0)));
        assert.equal(LC.nameEnd([{ name: 'A', born: 1900 }, { name: 'B', father: 'A', born: 1930, died: 1990 }], { recent: 1960 }).alive, 0, 'éteint');
        assert.equal(LC.nameEnd([{ name: 'A', father: 'B' }, { name: 'B', father: 'A' }], {}).nodes.length, 2, 'une boucle ne bloque pas');
        assert.equal(LC.nameEnd([{ name: 'A', born: 1900 }, { name: 'F', father: 'A', sex: 'f', living: '1' }], {}).alive, 0, 'une fille ne transmet pas');
        assert.equal(LC.nameEnd([{ name: 'A', born: 1900 }, { name: 'F', father: 'A', sex: 'f', living: '1' }], { womenPass: true }).alive, 1, '… sauf si on le choisit');
        // la constellation : un arbre couvrant (n − 1 traits)
        assert.equal(LD.mstEdges([[0, 0], [1, 0], [5, 0], [5, 1]]).length, 3);
    });
    await t('« Je veux représenter… » : les nouvelles sortes sont proposées, sans voler les phrases des autres', () => {
        const D = { people: [], places: {}, byId: new Map() };
        for (const [q, kind] of [['le nom va-t-il s’éteindre', 'nameend'], ['les branches qui portent encore le nom', 'nameend'], ['le jour de la semaine des mariages', 'weekmonth'], ['quel jour se mariait-on', 'weekmonth'],
            ['la durée d’une génération', 'genlength'], ['l’âge du père à la naissance', 'genlength'], ['les générations en strates', 'strata'], ['une tournée des mairies et des cimetières', 'tour'], ['le plus court chemin pour mes visites aux archives', 'tour'],
            ['à mon âge, que vivaient-ils', 'atage'], ['la part d’ADN de chaque ancêtre', 'dnashare'], ['une famille recomposée', 'blended'], ['les demi-frères et les beaux-parents', 'blended'], ['la carrière de mon grand-père', 'career'],
            ['qui vivait sous le même toit', 'household'], ['la maisonnée au recensement', 'household'], ['les terres de la famille', 'lands'], ['combien d’arpents', 'lands'], ['comparer les dots', 'dowries'], ['les contrats de mariage', 'dowries'],
            ['une constellation des ancêtres', 'constellation'], ['la météo de leur naissance', 'birthweather'], ['le temps qu’il faisait', 'birthweather'], ['les cernes d’une vie', 'treerings'], ['des vies alignées par âge', 'agealign'], ['âge contre âge', 'agealign']]) {
            const r = AS.suggest(q, D); assert.equal(r.items[0]?.kind, kind, q); assert.doesNotMatch(R.svg(r.items[0].spec, 600), /Dessin impossible|NaN/, q);
        }
        // les phrases des autres sortes restent à leur place
        for (const [q, kind] of [['le jour et le mois des naissances', 'daymonth'], ['une carte en araignée', 'flowmap'], ['la famille et le climat', 'twotier'], ['les inégalités d’héritage', 'lorenz'], ['de père en père', 'directline'],
            ['ma vie en semaines', 'lifeweeks'], ['un tableau 2 x 2', 'matrix2x2'], ['une matrice de nuages de points', 'splom'], ['le pouvoir d’achat en jours de travail', 'purchase'], ['un cube espace-temps', 'stcube']])
            assert.equal(AS.suggest(q, D).items[0]?.kind, kind, q);
        for (const q of ['bonjour la météo', 'combien de temps', 'qui suis-je']) { const r = AS.suggest(q, D); assert.ok(!r.items.length || !KINDS.includes(r.items[0].kind), q); }
        assert.match(AS.suggest('bonjour la météo', D).message, /pas compris/, 'une phrase incomprise le reste');
    });
    await t('textes traduits (en, es, de, it, pt, pl, nl) : libellés, aides, tableaux, réglages, exemples, messages', () => {
        const seen = new Set(); const old = sb.window.LCNDA_I18N;
        sb.window.LCNDA_I18N = { t: (s, v) => { seen.add(v?.ctx ? v.ctx + '|' + s : String(s)); return String(s).replace(/\{(\w+)\}/g, (m, x) => (v && x in v ? String(v[x]) : m)); } };
        try {
            for (const k of KINDS) { const K = R.KINDS[k]; [K.label, K.help, K.app.title, K.app.hint, K.app.done].forEach(x => seen.add(x)); K.grids.forEach(g => { seen.add(g.label); g.cols.forEach(c => { seen.add(c.label); (c.choices || []).forEach(x => seen.add(x[1])); }); });
                K.options.forEach(o => { seen.add(o.label); (o.choices || []).forEach(c => seen.add(c[1])); }); K.app.sources.forEach(s => seen.add(s[1]));
                for (const W of [900, 390]) { R.svg(sampleOf(k), W); R.svg({ kind: k }, W); const s = sampleOf(k); for (const o of K.options) if (o.choices) for (const c of o.choices) R.svg({ ...J(s), o: { ...s.o, [o.k]: c[0] } }, W); } }
            for (const w of ext.diagramAssistantWords) if (KINDS.includes(w.kind)) seen.add(w.reason);
        } finally { sb.window.LCNDA_I18N = old; }
        const NAMES = /^(?:[A-ZÉ][a-zéèëçï]+(?:-[A-Z][a-z]+)? )?(?:MAZAUD|LACOMBE|DURAND|VALOMBRE)$|^(Aurillac|Murat|Dienne|Allanche|Saint-Flour|Clermont-Ferrand|Neussargues|Vic-sur-Cère|Paris|Lyon|Cantal|°C|°F)$/;
        const keys = [...seen].filter(s => s && /\p{L}{2}/u.test(s) && !NAMES.test(s));
        assert.ok(keys.length > 250, String(keys.length));
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) { const d = JSON.parse(src(`assets/i18n/${l}.json`)); const miss = keys.filter(x => !d[x] && !d[x.replace(/^\w+\|/, '')]); if (process.env.DUMP_MISSING && l === 'en') fs.writeFileSync(process.env.DUMP_MISSING, miss.join('\n')); assert.deepEqual(miss, [], l); }
        assert.ok(fs.existsSync(path.join(appRoot, 'assets/i18n/src/diagrammes-lot17ter.tsv')));
    });
    await t('index.php charge les deux fichiers ; api.php a la route ; la règle des exports (share=1) ; rien en ligne', () => {
        const idx = src('index.php');
        for (const f of ['lot17c', 'lot17d']) assert.match(idx, new RegExp(`<script src="assets/js/heritage-diagram-${f}\\.js\\?v=\\d+" defer></script>`));
        assert.ok(idx.indexOf('heritage-diagram-lot17c.js') > idx.indexOf('heritage-diagram-lot17b.js') && idx.indexOf('heritage-diagram-lot17d.js') > idx.indexOf('heritage-diagram-lot17c.js'), 'dans l’ordre');
        assert.match(src('api.php'), /'diagram_lot17'/); assert.match(src('lib/diagram_lot17.php'), /diagram_lot17ter\.php/);
        const php = src('lib/diagram_lot17ter.php'); assert.match(php, /Personne vivante/); assert.match(php, /'private'/); assert.doesNotMatch(php, /https?:\/\//, 'rien en ligne');
        for (const f of ['assets/js/heritage-diagram-lot17c.js', 'assets/js/heritage-diagram-lot17d.js']) { const s = src(f); assert.doesNotMatch(s, /https?:\/\/(?!www\.w3\.org)/, f + ' : rien en ligne'); assert.doesNotMatch(s, /fetch\(/, f + ' : pas de fetch'); }
        assert.match(src('assets/js/heritage-diagram-lot17c.js'), /share: '1'/, 'share=1');
    });
}

/* ═════ 2. Navigateur ═════ */
async function serverPart() {
    let php = null; try { const P = require('../electron/php-server'); php = P.findPhp([P.devBundledPhp()]); var phpArgs = P.phpRuntimeArgs(php); } catch (_) {}
    if (process.env.NO_BROWSER) { console.log('— NO_BROWSER : navigateur sauté'); return; }
    if (!php) { console.log('— PHP absent : navigateur sauté'); return; }
    let chromium = null; try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({ chromium } = require('playwright')); } catch (_) {} }
    if (!chromium) { console.log('— Playwright absent : navigateur sauté'); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-lot17ter-')), dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
    // une petite base : la personne de départ (1) et ses ancêtres (Sosa 2 à 15), un frère, un oncle, le père remarié (un demi-frère), la personne de départ
    // mariée deux fois (dont une fiche confidentielle), un enfant vivant ; des recensements, des actes avec des surfaces, un contrat de mariage, des métiers
    const seed = spawnSync(php, [...phpArgs, '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pl = []; foreach ([['Aurillac', 44.93, 2.44], ['Murat', 45.11, 2.87], ['Lyon', 45.76, 4.84], ['Paris', 48.85, 2.35], ['Rennes', 48.11, -1.68], ['Clermont-Ferrand', 45.78, 3.08], ['Saint-Flour', 45.03, 3.09]] as $x) { $pdo->prepare('INSERT INTO places(name,latitude,longitude) VALUES(?,?,?)')->execute($x); $pl[$x[0]] = (int) $pdo->lastInsertId(); }
$P = array_keys($pl); $M = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_private,is_start) VALUES(?,?,?,?,?,?,?)');
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id,title,description) VALUES(?,?,?,?,?,?,?,?)');
$SUR = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'];
$person = function ($id, $f, $l, $g, $by, $dy, $st = 'deceased', $priv = 0, $start = 0) use ($ins, $ev, $t, $pl, $P, $M) {
  $ins->execute([$id, $f, $l, $g, $st, $priv, $start]);
  $ev->execute(['person', $id, $t('BIRT'), (($id * 7) % 28 + 1) . ' ' . $M[$id % 12] . " $by", $by, $pl[$P[$id % 7]], null, null]);
  $ev->execute(['person', $id, $t('CHR'), (($id * 7) % 28 + 2) . ' ' . $M[$id % 12] . " $by", $by, $pl[$P[$id % 7]], null, null]);
  if ($dy) $ev->execute(['person', $id, $t('DEAT'), (($id * 5) % 27 + 1) . ' ' . $M[($id + 4) % 12] . " $dy", $dy, $pl[$P[($id + 2) % 7]], null, null]);
  if ($g === 'male') { $ev->execute(['person', $id, $t('OCCU'), (string) ($by + 18), $by + 18, null, ['berger', 'valet', 'apprenti', 'domestique'][$id % 4], null]); $ev->execute(['person', $id, $t('OCCU'), (string) ($by + 30), $by + 30, null, ['cultivateur', 'forgeron', 'tisserand', 'meunier'][$id % 4], null]); } };
$fam = function ($a, $b, $y, $kids) use ($pdo, $t, $pl, $P, $M) { $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $pdo->lastInsertId();
  $pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,year,date_text,place_id) VALUES('family',?,?,?,?,?)")->execute([$f, $t('MARR'), $y, (($a * 3) % 27 + 1) . ' ' . $M[($a + $b) % 12] . " $y", $pl[$P[$a % 7]]]);
  foreach ($kids as $k) $pdo->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$f, $k]); return $f; };
for ($s = 1; $s <= 15; $s++) { $g = (int) floor(log($s, 2)); $by = 1880 - 30 * $g + ($s % 3); $male = $s === 1 || $s % 2 === 0; $pat = in_array($s, [1, 2, 4, 8], true);
  $person($s, $male ? ['Jean', 'Pierre', 'Antoine', 'Louis'][$s % 4] : ['Marie', 'Anne', 'Louise', 'Jeanne'][$s % 4], $pat ? 'MAZAUD' : $SUR[($s * 3) % 4], $male ? 'male' : 'female', $by, $by + 55 + $s % 20, 'deceased', 0, $s === 1 ? 1 : 0); }
$person(16, 'François', 'MAZAUD', 'male', 1883, 1950);            // le frère
$person(17, 'Joseph', 'MAZAUD', 'male', 1852, 1920);              // l'oncle (fils de 4 et 5)
$person(20, 'Zéphirin', 'VIVANTNOM', 'male', 1995, null, 'living');      // un vivant
$person(21, 'Ursule', 'SECRETNOM', 'female', 1856, 1930, 'deceased', 1); // une fiche confidentielle
$person(22, 'Marguerite', 'DURAND', 'female', 1862, 1940);        // la seconde épouse du père
$person(23, 'Paul', 'MAZAUD', 'male', 1895, 1970);                // le demi-frère
$person(24, 'Louise', 'VALOMBRE', 'female', 1885, 1950);          // l'épouse de la personne de départ
$person(25, 'Antoine', 'MAZAUD', 'male', 1910, 1980);             // leur fils
$fams = []; for ($s = 1; $s <= 7; $s++) $fams[$s] = $fam(2 * $s, 2 * $s + 1, 1860 - 30 * (int) floor(log($s, 2)), [$s]);
$pdo->exec('INSERT INTO family_children(family_id,child_id) SELECT id, 16 FROM families WHERE partner1_id=2 AND partner2_id=3');
$pdo->exec('INSERT INTO family_children(family_id,child_id) SELECT id, 17 FROM families WHERE partner1_id=4');
$fam(2, 22, 1893, [23]); $fam(1, 24, 1908, [25, 20]); $fam(1, 21, 1903, []);
// des recensements : la maison de la personne de départ, et un recensement récent (des non-reliés peut-être vivants)
$cr = $pdo->prepare('INSERT INTO census_records(year,address,place_id) VALUES(?,?,?)'); $cm = $pdo->prepare('INSERT INTO census_members(census_id,person_id,display_name,age_text,occupation,household_position,is_primary) VALUES(?,?,?,?,?,?,?)');
foreach ([1906, 1911] as $y) { $cr->execute([$y, 'rue du Bourg', $pl['Aurillac']]); $c = (int) $pdo->lastInsertId();
  $cm->execute([$c, 2, '', (string) ($y - 1850), 'cultivateur', 'chef', 1]); $cm->execute([$c, 22, '', (string) ($y - 1862), '', 'épouse', 0]); $cm->execute([$c, 1, '', (string) ($y - 1880), 'cultivateur', 'fils', 0]);
  if ($y === 1911) { $cm->execute([$c, 23, '', '16', '', 'fils', 0]); $cm->execute([$c, 21, '', '55', '', 'servante', 0]); $cm->execute([$c, null, 'Jacques ANCIENNOM', '70', 'journalier', 'pensionnaire', 0]); } }
$cr->execute([1975, 'rue Neuve', $pl['Murat']]); $c = (int) $pdo->lastInsertId(); $cm->execute([$c, null, 'Gaston RECENTNOM', '30', 'facteur', 'chef', 1]); $cm->execute([$c, 20, '', '0', '', 'fils', 0]); $cm->execute([$c, 25, '', '65', 'retraité', 'père', 0]);
// des actes avec des surfaces, des contrats de mariage
$ev->execute(['person', 2, $t('LATR'), '1880', 1880, $pl['Murat'], 'Achat', 'Achat d’un pré de deux arpents et demi et d’une vigne de 30 ares']);
$ev->execute(['person', 4, $t('LATR'), '1850', 1850, $pl['Murat'], 'Partage', 'La grande terre : 1,5 ha']);
$ev->execute(['person', 21, $t('LATR'), '1890', 1890, $pl['Murat'], 'Achat', 'Achat de 9 arpents (SECRETNOM)']);
$ev->execute(['person', 20, $t('LATR'), '2020', 2020, $pl['Murat'], 'Achat', 'Un terrain de 5 ares (VIVANTNOM)']);
$mc = $pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,year,date_text,description) VALUES('family',?,?,?,?,?)");
$mc->execute([$fams[1], $t('MARC'), 1878, '1878', 'Contrat de mariage : dot de 1 200 francs']); $mc->execute([$fams[2], $t('MARC'), 1849, '1849', 'Dot de trois cents francs et un trousseau']);
$f21 = (int) $pdo->query('SELECT id FROM families WHERE partner2_id=21')->fetchColumn(); $mc->execute([$f21, $t('MARC'), 1903, '1903', 'Dot de 50 000 francs (SECRETNOM)']);
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
    const port = Number(process.env.PORT_LOT17TER) || 21010, base = `http://127.0.0.1:${port}/`;
    await new Promise((res, rej) => { const s = net.createServer(); s.once('error', rej); s.listen(port, '127.0.0.1', () => s.close(res)); }).catch(() => { throw new Error(`le port ${port} est pris (PORT_LOT17TER=… pour en choisir un autre)`); });
    const proc = spawn(php, [...phpArgs, '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const browser = await chromium.launch();
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        const closeAll = p => p.evaluate(() => document.querySelectorAll('dialog[open], .h-dg-gallery').forEach(d => { if (d.close) try { d.close(); } catch (_) {} d.remove(); }));
        for (const [label, opts] of [['1440 px', { viewport: { width: 1440, height: 900 }, acceptDownloads: true }], ['390 px', { viewport: { width: 390, height: 844 }, hasTouch: true, acceptDownloads: true }], ['390 px sombre', { viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: 'dark', acceptDownloads: true }]]) {
            const ctx = await browser.newContext(opts), p = await ctx.newPage(), errors = [], tag = label.replace(/\W+/g, ''), full = label === '1440 px';
            p.on('pageerror', e => errors.push(e.message));
            p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
            await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
            await p.goto(base);
            await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramLot17c && window.LCNDA_EXT?.diagramLot17d && window.LCNDA_EXT?.diagramsInternals, null, { timeout: 30000 });
            if (/sombre/.test(label)) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const shot = async name => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, `${name}-${tag}.png`) }); } };
            const noSide = async what => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté ' + (what || ''));
            const preview = () => p.$eval('.h-dg-dlg [data-dg-preview]', e => e.innerHTML);
            const open = async (kind, spec) => { await closeAll(p); await p.evaluate(([kind, spec]) => window.LCNDA_EXT.openDiagramEditor(null, spec ? { kind, ...spec } : { kind }), [kind, spec || null]); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg', { timeout: 20000 }); };

            await t(`navigateur : les tuiles des ${KINDS.length} sortes dans la galerie (${label})`, async () => {
                await closeAll(p); p.evaluate(() => { window.LCNDA_EXT.diagramsInternals.chooseType({}); });
                await p.waitForSelector('dialog.h-dg-gallery .h-dg-tile', { state: 'attached', timeout: 20000 });
                await p.waitForSelector('.h-dg-gallery[data-dg-ready]', { state: 'attached', timeout: 30000 }); // ⚡ toutes les vignettes dessinées (elles arrivent après l’ouverture : heritage-diagrams.js)
                const found = await p.evaluate(kinds => { const R = window.LCNDA_EXT.diagramRender, tr = s => window.LCNDA_I18N ? window.LCNDA_I18N.t(s) : s, out = {};
                    const tiles = [...document.querySelectorAll('dialog.h-dg-gallery .h-dg-tile')];
                    kinds.forEach(k => { const tile = tiles.find(x => x.textContent.includes(tr(R.KINDS[k].label))); out[k] = tile ? !!tile.querySelector('.h-dg-mini svg') && !/Dessin impossible|NaN/.test(tile.innerHTML) : null; });
                    return out; }, KINDS);
                for (const k of KINDS) assert.equal(found[k], true, k + ' : une tuile avec sa vignette');
                await noSide(); await shot('galerie');
            });
            for (const k of KINDS) await t(`navigateur : ${k} — dessiné dans l’éditeur, réglages, « Partir des données », tableau ; une case changée se voit (${label})`, async () => {
                await open(k);
                const html = await preview(); assert.doesNotMatch(html, /Dessin impossible|NaN/);
                assert.equal(await p.$eval('.h-dg-dlg [data-dg-vector]', b => b.hidden), !(await p.evaluate(() => !!(window.LCNDA_EXT.openVectorEditor && window.LCNDA_EXT.diagramCalques?.toVector))), '✏ Dessin vectoriel proposé');
                await noSide('dessin'); await shot(k);
                await p.click('.h-dg-dlg [data-dg-tab="opts"]'); await p.waitForSelector('.h-dg-dlg [data-opt]'); await noSide('réglages');
                await p.click('dialog[open].h-dg-dlg [data-dg-tab="app"]'); await p.waitForSelector('dialog[open] .h-dg-side [data-dg-kapp]');
                assert.ok(await p.$$eval('dialog[open] .h-dg-side [data-dg-kapp] option', l => l.length) >= 2, 'au moins deux départs'); await noSide('départ');
                await p.click('dialog[open].h-dg-dlg [data-dg-tab="data"]'); await p.waitForSelector('.h-dg-dlg [data-grid="0"] tbody tr'); await noSide('tableau');
                if (label === '390 px') return; // (la case changée : à 1440 px et en sombre)
                const cell = await p.evaluate(() => { const ins = [...document.querySelectorAll('.h-dg-dlg [data-grid="0"] input[data-r="0"]')].filter(i => i.type !== 'color' && i.type !== 'hidden');
                    const pick = ins.find(i => /^(name|label|who|a|date)$/.test(i.dataset.k) && i.value) || ins.find(i => i.type === 'number' && i.value) || ins.find(i => i.value);
                    return pick ? { k: pick.dataset.k, v: pick.value, type: pick.type } : null; });
                assert.ok(cell, 'une case à changer');
                const sel = `.h-dg-dlg [data-grid="0"] input[data-r="0"][data-k="${cell.k}"]`, nv = cell.k === 'date' ? '3 mai 1871' : cell.type === 'number' ? String(Number(cell.v) * 3 + 7) : 'ZORGLUB';
                const before = await preview();
                await p.fill(sel, nv); await p.$eval(sel, e => e.dispatchEvent(new Event('change', { bubbles: true })));
                assert.ok(await p.waitForFunction(b => document.querySelector('.h-dg-dlg [data-dg-preview]').innerHTML !== b, before, { timeout: 5000 }).then(() => true, () => false), 'le dessin a changé');
                assert.doesNotMatch(await preview(), /Dessin impossible|NaN/);
            });
            if (full) await t(`navigateur : « Partir des données » depuis la petite base — chaque départ remplit ou explique, sans vivant nommé ni fiche confidentielle (${label})`, async () => {
                const res = await p.evaluate(async kinds => { const R = window.LCNDA_EXT.diagramRender, out = {};
                    for (const k of kinds) { const K = R.KINDS[k];
                        for (const [key] of K.app.sources) { if (key === 'ex') continue;
                            try { const s = await K.app.fill({ kind: k, o: {} }, key); const svg = R.svg(s, 600);
                                out[k + ':' + key] = { ok: true, n: Object.values(s).filter(Array.isArray).reduce((a, r) => a + r.length, 0), txt: JSON.stringify(s) + svg, nan: /NaN|Dessin impossible/.test(svg) }; }
                            catch (e) { out[k + ':' + key] = { ok: false, msg: String(e && e.message || e) }; } } }
                    return out; }, KINDS);
                for (const [key, r] of Object.entries(res)) {
                    if (r.ok) { assert.ok(r.n > 0, key + ' : des lignes'); assert.ok(!r.nan, key + ' : sans NaN'); assert.doesNotMatch(r.txt, /SECRETNOM|Ursule/, key + ' : fiche confidentielle'); assert.doesNotMatch(r.txt, /VIVANTNOM|Zéphirin|RECENTNOM|Gaston|\b1995\b/, key + ' : vivant nommé ou daté'); }
                    else assert.doesNotMatch(r.msg, /undefined|TypeError|is not|Cannot|NaN/, key + ' : ' + r.msg);
                }
                for (const key of ['nameend:tree', 'weekmonth:marr', 'weekmonth:bapt', 'weekmonth:birt', 'genlength:tree', 'strata:place', 'strata:occ', 'tour:tree', 'tour:all', 'atage:tree', 'dnashare:tree', 'blended:tree',
                    'career:root', 'career:tree', 'household:tree', 'household:all', 'lands:deeds', 'dowries:marc', 'constellation:tree', 'treerings:root', 'treerings:fa', 'treerings:mo', 'agealign:line', 'agealign:mothers', 'agealign:grand'])
                    assert.ok(res[key]?.ok, key + ' : ' + (res[key]?.msg || 'absent'));
                // la météo : remplie si un pack est installé, sinon un message clair
                assert.ok(res['birthweather:tree'].ok || /Météo d’autrefois|météo/i.test(res['birthweather:tree'].msg), 'météo : ' + res['birthweather:tree'].msg);
                assert.match(res['blended:tree'].txt, /Paul MAZAUD/, 'le demi-frère'); assert.match(res['blended:tree'].txt, /demi-frères/); assert.match(res['blended:tree'].txt, /Personne vivante/, 'l’enfant vivant compte, sans nom');
                assert.match(res['household:all'].txt, /Personne vivante/); assert.match(res['household:all'].txt, /ANCIENNOM/, 'un non-relié d’un vieux recensement reste nommé');
                assert.match(res['household:tree'].txt, /Marguerite DURAND/);
                assert.match(res['lands:deeds'].txt, /deux arpents et demi/); assert.match(res['lands:deeds'].txt, /1,5 ha/);
                assert.match(res['dowries:marc'].txt, /1 200 francs/); assert.match(res['dowries:marc'].txt, /trois cents francs/);
                assert.match(res['nameend:tree'].txt, /Paul MAZAUD/); assert.match(res['career:root'].txt, /cultivateur|forgeron|tisserand|meunier/);
                assert.match(res['dnashare:tree'].txt, /"sosa":"15"/);
                // l'API elle-même : share=1 masque, la fiche confidentielle n'est jamais donnée
                const api = await p.evaluate(async () => { const A = window.LCNDA_APP.api, out = [];
                    for (const [what, x] of [['dates', { which: 'marr' }], ['dates', { which: 'bapt' }], ['households', {}], ['deeds', {}], ['dowries', {}], ['careers', { root: '1', gens: '4' }], ['blended', { root: '1' }], ['weather', { root: '1' }]]) out.push(await A('diagram_lot17', { what, share: '1', ...x }));
                    let bad = ''; try { await A('diagram_lot17', { what: 'dates', which: 'zzz' }); } catch (e) { bad = String(e.message || e); }
                    return { out, bad }; });
                assert.doesNotMatch(JSON.stringify(api.out), /SECRETNOM|VIVANTNOM|RECENTNOM|Ursule|Zéphirin/);
                assert.ok(api.out[0].rows.length >= 8 && api.out[0].skipped >= 1, 'les mariages sans la fiche confidentielle'); assert.ok(api.out[1].skipped >= 2, 'les baptêmes sans le vivant ni la fiche confidentielle');
                assert.ok(!JSON.stringify(api.out[3]).includes('Personne vivante') && !JSON.stringify(api.out[4]).includes('Personne vivante'), 'le texte libre des actes d’un vivant n’est pas pris');
                assert.ok(api.out[6].unions.length >= 3, 'le remariage du père et les couples de la personne de départ'); assert.ok(api.bad, 'un « which » inconnu est refusé');
                // sans share=1 (l'app elle-même), le vivant est nommé par l'API — mais jamais la fiche confidentielle
                const raw = await p.evaluate(() => window.LCNDA_APP.api('diagram_lot17', { what: 'households' })); assert.doesNotMatch(JSON.stringify(raw), /SECRETNOM/);
            });
            if (full) await t(`navigateur : « Prendre ces données » dans l’éditeur (famille recomposée, maisonnée) remplit le tableau (${label})`, async () => {
                for (const [k, key] of [['blended', 'tree'], ['household', 'tree']]) {
                    await open(k); await p.click('dialog[open].h-dg-dlg [data-dg-tab="app"]'); await p.waitForSelector('dialog[open] .h-dg-side [data-dg-kapp]');
                    await p.selectOption('dialog[open] .h-dg-side [data-dg-kapp]', key); const before = await preview();
                    await p.click('dialog[open] .h-dg-side [data-dg-kappgo]');
                    await p.waitForSelector('.h-dg-dlg [data-grid="0"] tbody tr', { timeout: 10000 });
                    await p.waitForFunction(b => document.querySelector('.h-dg-dlg [data-dg-preview]').innerHTML !== b, before, { timeout: 8000 });
                    const h = await preview(); assert.doesNotMatch(h, /NaN|Dessin impossible|VIVANTNOM|SECRETNOM/, k); assert.match(h, /MAZAUD/);
                }
            });
            if (full) await t(`navigateur : export SVG et PNG, ✏ Dessin vectoriel (tournée, ADN, constellation, cernes, maisonnée) (${label})`, async () => {
                const exp = async fmt => { await p.click('.h-dg-dlg [data-dg-expdlg]'); await p.waitForSelector(`[data-fmt="${fmt}"]`); await p.click(`[data-fmt="${fmt}"]`); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-ui-go]')]); return fs.readFileSync(await dl.path()); };
                for (const k of ['tour', 'dnashare', 'constellation', 'treerings', 'household']) {
                    await open(k);
                    const svg = String(await exp('svg')); assert.match(svg, /<svg/, k); assert.doesNotMatch(svg, /NaN/, k);
                    await closeAll(p); await open(k);
                    const png = await exp('png'); assert.equal(png.slice(1, 4).toString(), 'PNG', k); assert.ok(png.length > 3000, k);
                    await closeAll(p);
                }
                await open('strata'); await p.click('.h-dg-dlg [data-dg-expdlg]'); assert.ok(await p.$('[data-fmt="pdf"]'), 'le PDF est proposé'); await closeAll(p);
                if (await p.evaluate(() => !!(window.LCNDA_EXT.openVectorEditor && window.LCNDA_EXT.diagramCalques?.toVector))) {
                    await open('constellation'); await p.click('.h-dg-dlg [data-dg-vector]');
                    await p.waitForFunction(() => [...document.querySelectorAll('dialog[open], .vec-root, [data-vec-root], .vx-dlg')].some(d => !d.classList.contains('h-dg-dlg')), null, { timeout: 15000 });
                }
            });
            await t(`navigateur : aucune erreur JavaScript (${label})`, () => assert.deepEqual(errors, []));
            await closeAll(p);
            await ctx.close();
        }
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
}

(async () => {
    await sandbox();
    try { await serverPart(); } catch (e) { failed++; console.error('✗ navigateur\n ', e && e.stack || e); }
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ 📊 Diagrammes du lot 17 ter : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
