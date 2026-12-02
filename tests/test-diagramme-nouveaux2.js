'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📊 Huit diagrammes de plus (assets/js/heritage-diagram-nouveaux2.js, lib/diagram_nouveaux2.php) :
 *     node tests/test-diagramme-nouveaux2.js        (N2_SHOTS=dossier pour garder des captures)
 * 1. Bac à sable : 🧱 impasses, 🗂️ sources par génération, 📈 progression, 🕸️ grappes ADN, 📊 cM partagés, 🌊 flux de la
 *    succession, ⚖️ arbre de dévolution, 🪪 infographie d'une vie — les chiffres calculés (impasses par génération, cases du
 *    damier, mois et cumul, grappes d'un réseau construit, tranches de cM, parts d'une succession calculée par
 *    heritage-successoral-core.js qui totalisent 1, fractions de la dévolution, chiffres clés d'une vie) et le dessin
 *    (900 et 390 px, sans NaN, textes piégés échappés) ; la galerie ne montre la succession qu'en usage « successoral ».
 * 2. Serveur (tests/fixtures/diagramme-nouveaux2-seed.php, base temporaire) : api diagram_nouveaux2 — impasses et raisons
 *    notées, sources par génération, mois d'ajout (sources par le journal), ADN (noms cachés sauf demande, jamais en mode
 *    consultation, ni pour une fiche confidentielle), infographie (confidentielle et vivante refusées) ; valeurs piégées (422).
 * 3. Navigateur (Playwright, sinon partie sautée) : les 8 dans la galerie (les 2 de succession seulement en usage
 *    « successoral »), chacun dessiné à 1440 px, 390 px et en sombre sans débordement ; « Depuis l'app » remplit chacun
 *    (la succession depuis un dossier) ; un clic sur une barre ouvre la liste des personnes ; aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { spawn, spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
let failed = 0, n = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const same = (a, b, m) => assert.equal(JSON.stringify(a), JSON.stringify(b), m);
const TRAP = '<img src=x onerror="window.__xss=1">\'"&';
const BAD = /Dessin impossible|NaN|undefined|Infinity/;
const SHOTS = process.env.N2_SHOTS || '';
const KINDS = ['n2impasses', 'n2srcgen', 'n2progres', 'n2adnres', 'n2cmhist', 'n2succflux', 'n2devol', 'n2vie'];
const GROUP = { n2impasses: 'Ma recherche', n2srcgen: 'Ma recherche', n2progres: 'Ma recherche', n2adnres: 'ADN', n2cmhist: 'ADN', n2succflux: 'Liens', n2devol: 'Liens', n2vie: 'Généalogie' };
const SUCC = ['n2succflux', 'n2devol'];

/* ── 1. Bac à sable ── */
const store = {};
const sb = { window: { localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } } }, console, Intl };
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-adn-chiffres.js', 'app-diagram-plus-core.js', 'heritage-successoral-core.js', 'heritage-diagram-nouveaux2.js'])
    vm.runInContext(fs.readFileSync(path.join(root, 'assets/js', f), 'utf8'), sb, { filename: f });
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, N = ext.diagramNouveaux2, S = sb.window.LCNDA_SUCC_CORE;
const draw = (spec, W = 900) => R.svg(spec, W);

(async () => {
    await t('les 8 types sont au catalogue : icône, groupe, tableau, réglages, exemple, « Depuis l’app »', () => {
        same([...N.KINDS], KINDS);
        for (const k of KINDS) { const K = R.KINDS[k]; assert.ok(K.icon && K.label && K.help && K.group === GROUP[k] && K.grids.length && K.options.length >= 5 && typeof K.sample === 'function' && K.fromApp?.html && K.fromApp?.bind, k); }
        assert.equal(R.KINDS.n2vie.print?.orientation, 'portrait', 'l’infographie s’imprime en A4 en hauteur');
    });
    await t('chaque exemple et des réglages variés se dessinent (900 et 390 px), sans NaN ni débordement', () => {
        const OPTS = { n2impasses: [{}, { scale: 'possible' }, { values: false, summary: false, barH: 30 }], n2srcgen: [{}, { show: 'count' }, { cellH: 16 }], n2progres: [{}, { cumul: false }, { s_persons: false, s_events: false, base: 500 }],
            n2adnres: [{}, { method: 'leeds' }, { edges: false, labels: 0, min: 100 }], n2cmhist: [{}, { scale: 'lin', step: 50 }, { overlay: 'all' }, { overlay: 'none' }],
            n2succflux: [{}, { total: 120000, unit: '€' }, { warn: false }], n2devol: [{}, { layout: 'tree' }, { layout: 'list' }], n2vie: [{}, { a4: false }, { accent: '#7b3f00' }] };
        for (const k of KINDS) for (const o of OPTS[k]) for (const W of [900, 390]) {
            const sp = R.KINDS[k].sample(), s = draw({ kind: k, ...sp, o: { ...sp.o, ...o } }, W);
            assert.match(s, /^<svg [^>]*role="img"/, k); assert.doesNotMatch(s, BAD, `${k} ${JSON.stringify(o)} ${W}`); assert.ok(s.length > 800, `${k} ${JSON.stringify(o)}`);
            assert.match(s, new RegExp(`viewBox="0 0 ${W} \\d+"`), 'largeur tenue');
            for (const m of s.matchAll(/<(?:rect|circle|text)[^>]* x="(-?[\d.]+)"/g)) assert.ok(Number(m[1]) >= -1 && Number(m[1]) <= W + 1, `${k} ${W} : x=${m[1]} hors du cadre`);
        }
    });
    await t('🧱 impasses : par génération, les raisons (non notée en dernier), le total, la liste des personnes au clic', () => {
        const spec = { kind: 'n2impasses', o: {}, rows: [{ gen: 3, reason: 'Raison non notée', n: 1, ids: '3' }, { gen: 3, reason: 'Enfant trouvé, parents inconnus', n: 2, ids: '4' }, { gen: 4, reason: 'Mur : je bloque ici', n: 2, ids: '5' }, { gen: 4, reason: 'Raison non notée', n: 1, ids: '' }, { gen: 'x', n: 4 }, { gen: 5, n: 0 }],
            gens: [{ gen: 3, possible: 4, found: 1 }, { gen: 4, possible: 2, found: 0 }] };
        const D = N.impassesData(spec);
        same(D.gens.map(g => [g.gen, g.total, g.possible]), [[3, 3, 4], [4, 3, 2]]);
        same(D.reasons, ['Enfant trouvé, parents inconnus', 'Mur : je bloque ici', 'Raison non notée']);
        same(D.gens[0].parts.map(p => [p.reason, p.n, p.ids]), [['Enfant trouvé, parents inconnus', 2, [4]], ['Raison non notée', 1, [3]]]);
        assert.equal(D.total, 6); assert.equal(D.noted, 4);
        const s = draw(spec); assert.match(s, /6 parents manquants ; 4 avec une raison notée\./); assert.match(s, /data-dfa-pids="4" data-dfa-t="Enfant trouvé, parents inconnus : 2 parents manquants en génération 3"/);
        assert.match(s, />3 sur 4</); assert.match(s, /Génération 3 · grands-parents/);
        const out = R.KINDS.n2impasses.render(spec, 900, 12); same(out.legend.map(l => l.label), D.reasons); assert.equal(out.legend[2].color, '#b8bec7', 'non notée en gris');
    });
    await t('🗂️ sources par génération : les cases (nombre, part des ancêtres trouvés), clic vers les personnes', () => {
        const spec = { kind: 'n2srcgen', o: {}, rows: [{ gen: 2, found: 2, ec: 0, par: 1, i_par: '3', not: 1, i_not: '4', cens: 0, mil: 0, aut: 0 }, { gen: 1, found: 1, ec: 1, i_ec: '1', cens: 1, i_cens: '1' }, { gen: 3, found: 4, aut: 3, mil: 9 }] };
        const C = N.srcCells(spec); same(C.map(g => g.gen), [1, 2, 3]);
        const cell = (g, k) => C.find(x => x.gen === g).cells.find(c => c.k === k);
        same([cell(1, 'ec').n, cell(1, 'ec').p, cell(2, 'par').p, cell(2, 'not').ids, cell(3, 'aut').p, cell(3, 'mil').p], [1, 1, .5, [4], .75, 1]);
        same(C[0].cells.map(c => c.k), ['ec', 'par', 'not', 'cens', 'mil', 'aut']);
        const s = draw(spec); assert.match(s, /Génération 2 · Registres paroissiaux : 1 sur 2 ancêtres \(50 %\)/); assert.match(s, />75 %</); assert.match(s, /data-dfa-pids="3"/);
        assert.match(draw({ ...spec, o: { show: 'count' } }), />3<\/text>/);
    });
    await t('📈 progression : mois rangés et fusionnés, séries choisies, cumul (avec ce qui était déjà là)', () => {
        same(['2025-3', '03/2025', '2025-03-17', '2025-13', 'mars', ''].map(N.monthKey), ['2025-03', '2025-03', '2025-03', '', '', '']);
        const spec = { kind: 'n2progres', o: { base: 10 }, rows: [{ month: '2025-03', persons: 2, media: 1 }, { month: '2025-01', persons: 5 }, { month: '2025-02', sources: 2, events: 18 }, { month: '03/2025', events: 4 }, { month: 'zzz', persons: 99 }] };
        const D = N.progressData(spec);
        same(D.list.map(r => [r.month, r.v, r.tot]), [['2025-01', [5, 0, 0, 0], 5], ['2025-02', [0, 2, 18, 0], 20], ['2025-03', [2, 0, 4, 1], 7]]);
        same(D.cum, [15, 35, 42]); assert.equal(D.total, 42);
        const E = N.progressData({ ...spec, o: { s_events: false } }); same(E.on.map(x => x[0]), ['persons', 'sources', 'media']); same(E.cum, [5, 7, 10]);
        const s = draw(spec); assert.equal((s.match(/<polyline/g) || []).length, 1, 'la courbe du cumul'); assert.match(s, /Total cumulé : 42/); assert.match(s, /2025-02 · Actes : 18/);
        assert.equal((draw({ ...spec, o: { cumul: false } }).match(/<polyline/g) || []).length, 0);
    });
    await t('🕸️ grappes ADN : un réseau construit donne deux grappes (et une seule correspondance seule), Leeds aussi', () => {
        const rows = [['A1', 900, 'A2; A3'], ['A2', 400, 'A1'], ['A3', 210, 'A1; A2'], ['B1', 300, 'B2; B3'], ['B2', 180, 'B3'], ['B3', 95, ''], ['C1', 40, ''], ['D1', 30, 'zz inconnu']].map(([name, cm, shared]) => ({ name, cm, shared }));
        const D = N.clusters({ o: {}, rows });
        same(D.clusters.map(g => g.map(i => D.nodes[i].name).sort()), [['A1', 'A2', 'A3'], ['B1', 'B2', 'B3']]);
        same(D.nodes.filter(x => x.group < 0).map(x => x.name), ['C1', 'D1']); assert.equal(D.links.length, 6, '3 liens A, 3 liens B (dans les deux sens, comptés une fois)');
        const L = N.clusters({ o: { method: 'leeds', lo: 90, hi: 400 }, rows }); same(L.clusters.map(g => g.map(i => L.nodes[i].name).sort()), [['A2', 'A3'], ['B1', 'B2', 'B3']], 'Leeds : A1 (900 cM) hors fourchette');
        same(N.clusters({ o: { min: 100 }, rows }).nodes.map(x => x.name), ['A1', 'A2', 'B1', 'A3', 'B2'], 'au moins 100 cM, des plus fortes aux plus faibles');
        const s = draw({ kind: 'n2adnres', o: {}, rows }); assert.equal((s.match(/<circle /g) || []).length, 8); assert.match(s, /A1 : 900 cM — Groupe 1 — 2 correspondances en commun/);
        const out = R.KINDS.n2adnres.render({ o: {}, rows }, 900, 12); same(out.legend.map(l => l.label), ['Groupe 1 (3)', 'Groupe 2 (3)', 'Sans groupe (2)']);
        const cs = [...s.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)].map(m => m.slice(1).map(Number));
        for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) assert.ok(Math.hypot(cs[i][0] - cs[j][0], cs[i][1] - cs[j][1]) >= cs[i][2] + cs[j][2] - .5, 'les ronds ne se chevauchent pas');
    });
    await t('📊 cM partagés : tranches (log et linéaire), parentés de la règle des cM dessous', () => {
        const vals = [3, 8, 12, 25, 25, 40, 90, 150, 860, 3500].map((cm, i) => ({ name: 'M' + i, cm }));
        const B = N.cmBins(vals); same(B.map(b => [b.a, b.b, b.n]), [[0, 10, 2], [10, 20, 1], [20, 35, 2], [35, 60, 1], [60, 100, 1], [100, 170, 1], [170, 300, 0], [300, 500, 0], [500, 850, 0], [850, 1400, 1], [1400, 2400, 0], [2400, 4000, 1]]);
        assert.equal(B.reduce((a, b) => a + b.n, 0), vals.length); same(B[2].names, ['M3', 'M4']);
        const L = N.cmBins(vals, { scale: 'lin', step: 1000 }); same(L.map(b => b.n), [9, 0, 0, 1]);
        const s = draw({ kind: 'n2cmhist', o: {}, rows: vals }); assert.match(s, /De 20 à 35 cM : 2 correspondances — M3, M4/); assert.match(s, /Cousin germain \(1C\)/); assert.match(s, /Parent \/ enfant : en moyenne 3\s485 cM/);
        assert.doesNotMatch(draw({ kind: 'n2cmhist', o: { overlay: 'none' }, rows: vals }), /Cousin germain/);
    });
    await t('⚖️ succession : parts calculées par l’app (conjoint ¼, enfants ⅜, souche représentée 3/16 + 3/16) qui totalisent 1', () => {
        same(['1/4', '⅜', '0,375', '37,5 %', '', 'x', 0.5].map(N.frac), [.25, .375, .375, .375, 0, 0, .5]);
        same([.25, .375, 3 / 16, 1, 1 / 3, .123456789].map(N.fracText), ['¼', '⅜', '3/16', '1', '⅓', '12,35 %']);
        const p = (first, last, gender, birth, extra = {}) => ({ first, last, gender, birth: { year: birth }, ...extra });
        const graph = { persons: { 1: p('Jean', 'MAZAUD', 'male', 1930, { death: { date: '2020-05-01' }, status: 'deceased' }), 2: p('Marie', 'LACOMBE', 'female', 1932, { status: 'living' }),
            3: p('Pierre', 'MAZAUD', 'male', 1955, { status: 'living' }), 4: p('Louise', 'MAZAUD', 'female', 1957, { death: { date: '2010-01-01' }, status: 'deceased' }),
            5: p('Paul', 'DURAND', 'male', 1980, { status: 'living' }), 6: p('Anne', 'DURAND', 'female', 1983, { status: 'living' }), 7: p('Henri', 'DURAND', 'male', 1955, { status: 'living' }) },
            parents: [[3, 1], [3, 2], [4, 1], [4, 2], [5, 4], [5, 7], [6, 4], [6, 7]].map(([child, parent]) => ({ child, parent, rel: 'biological' })), unions: [{ a: 1, b: 2, married: true, marriage: { date: '1954-06-01' } }, { a: 4, b: 7, married: true }] };
        const Rz = S.compute(graph, { deceasedId: 1 }); assert.ok(!Rz.error, Rz.error); assert.equal(Rz.total, '1');
        const rows = N.fromCompute(Rz); const by = Object.fromEntries(rows.map(r => [r.name, r]));
        same(['Marie LACOMBE', 'Pierre MAZAUD', 'Louise MAZAUD', 'Paul DURAND', 'Anne DURAND'].map(nm => [by[nm].role, by[nm].share]), [['spouse', '1/4'], ['heir', '3/8'], ['souche', '3/8'], ['heir', '3/16'], ['heir', '3/16']]);
        assert.equal(by['Paul DURAND'].parent, '4', 'Paul vient de la souche de Louise'); assert.ok(!by['Henri DURAND'], 'le gendre n’hérite pas');
        const spec = { kind: 'n2succflux', o: { deceased: 'Jean MAZAUD' }, rows };
        const F = N.succFlows(spec); assert.ok(Math.abs(F.total - 1) < 1e-9, String(F.total));
        same(F.heirs.map(h => [h.name, N.fracText(h.v)]), [['Marie LACOMBE', '¼'], ['Pierre MAZAUD', '⅜'], ['Paul DURAND', '3/16'], ['Anne DURAND', '3/16']]);
        same(F.flows.filter(f => f.from === 'Louise MAZAUD').map(f => f.to), ['Paul DURAND', 'Anne DURAND']);
        const s = draw(spec); assert.match(s, /Total des parts : 1 ✓/); assert.match(s, /Pierre MAZAUD — ⅜ \(37,5 %\)/); assert.match(s, /Paul DURAND — 3\/16 \(18,75 %\)/); assert.match(s, /à vérifier par un notaire/);
        assert.match(draw({ ...spec, o: { ...spec.o, total: 160000, unit: '€' } }), /Pierre MAZAUD — ⅜ \(37,5 %\) · 60\s000 €/);
        // l'arbre de dévolution : fractions sur les branches, souche en pointillé
        const d = draw({ ...spec, kind: 'n2devol', o: { ...spec.o, layout: 'tree' } });
        for (const f of ['¼', '⅜', '3/16']) assert.match(d, new RegExp(`>${f}</text>`)); assert.match(d, /souche : représenté\(e\)/); assert.match(d, /stroke-dasharray="4 3"/);
        assert.match(draw({ ...spec, kind: 'n2devol', o: { ...spec.o, layout: 'list' } }, 390), />3\/16<\/text>/);
        // une part oubliée : le total le dit
        const miss = draw({ kind: 'n2succflux', o: {}, rows: [{ name: 'A', share: '1/2' }, { name: 'B', share: '1/4' }] }); assert.match(miss, /Total des parts : ¾ — il manque ¼/);
        // un héritier qui renonce : écarté, ne reçoit rien
        const ren = S.compute(graph, { deceasedId: 1, overrides: { 3: { status: 'renonce' } } }); const rr = N.fromCompute(ren);
        assert.ok(rr.some(r => r.name === 'Pierre MAZAUD' && r.role === 'out' && r.note === 'renonce'), JSON.stringify(rr.map(r => [r.name, r.role, r.note])));
        assert.ok(Math.abs(N.succFlows({ o: {}, rows: rr }).total - 1) < 1e-9);
    });
    await t('🪪 infographie : chiffres clés (âge, enfants, lieux, sources), carte, famille, page A4 en hauteur', () => {
        const sp = R.KINDS.n2vie.sample(); const F = N.lifeFigures(sp);
        same([F.age, F.kids, F.places, F.sources, F.media, F.jobs], [66, 2, 4, 9, 3, ['bûcheron', 'tisserand']]);
        same(N.lifeFigures({ o: { age: '40', children: '7', places: '1' } }), { age: 40, kids: 7, places: 1, sources: 0, media: 0, jobs: [], b: null, d: null });
        const s = draw({ kind: 'n2vie', ...sp }); assert.match(s, />Jean MAZAUD</); assert.match(s, />66</); assert.match(s, /ans de vie/); assert.match(s, /° 12 mars 1818 · Naves/);
        assert.match(s, />Antoine MAZAUD \(1790–1850\)</); assert.match(s, /Naves : 5 événements/); assert.match(s, /Sa vie en dates/);
        const W = 900, h = Number(s.match(/viewBox="0 0 900 (\d+)"/)[1]); assert.ok(h >= (W - 32) * Math.SQRT2 * .95 && h <= (W - 32) * Math.SQRT2 + 120, `A4 : ${h}`);
        const no = draw({ kind: 'n2vie', ...sp, o: { ...sp.o, a4: false } }); assert.ok(Number(no.match(/viewBox="0 0 900 (\d+)"/)[1]) < h);
        assert.match(draw({ kind: 'n2vie', o: {}, rows: [] }), /Choisis une personne/);
    });
    await t('textes et couleurs piégés : échappés ; données abîmées et beaucoup de lignes sans figer', () => {
        const specs = { n2impasses: { rows: [{ gen: 3, reason: TRAP, n: 2, ids: '1,2' }] }, n2srcgen: { rows: [{ gen: 2, found: 'x', ec: TRAP }] }, n2progres: { o: { note: TRAP, c_persons: 'red;}' }, rows: [{ month: '2025-01', persons: TRAP }] },
            n2adnres: { rows: [{ name: TRAP, cm: 100, shared: TRAP }, { name: 'B', cm: 90, shared: TRAP }] }, n2cmhist: { rows: [{ name: TRAP, cm: 50 }] },
            n2succflux: { o: { deceased: TRAP }, rows: [{ name: TRAP, share: '1/2', parent: TRAP }, { name: 'X', parent: 'X', share: '1/2' }] }, n2devol: { o: { deceased: TRAP }, rows: [{ id: 'a', name: TRAP, parent: 'b', share: '1' }, { id: 'b', name: 'B', parent: 'a' }] },
            n2vie: { o: { name: TRAP, jobs: TRAP, accent: 'url(x)' }, rows: [{ date: TRAP, label: TRAP, place: TRAP, lat: 'a', lon: 2 }], rels: [{ role: 'Enfant', name: TRAP }] } };
        for (const [k, sp] of Object.entries(specs)) { const s = draw({ kind: k, o: {}, ...sp }); assert.doesNotMatch(s, /<img|onerror="/, k); assert.doesNotMatch(s, BAD, k); assert.doesNotMatch(s, /url\(x\)|red;\}/, k); }
        const big = Array.from({ length: 2500 }, (_, i) => ({ name: 'M' + i, cm: 5 + (i * 37) % 3000, shared: `M${(i + 1) % 2500}; M${(i + 7) % 2500}` }));
        const t0 = Date.now(); assert.doesNotMatch(draw({ kind: 'n2adnres', o: { max: 400 }, rows: big }), BAD); assert.doesNotMatch(draw({ kind: 'n2cmhist', o: {}, rows: big }), BAD); assert.ok(Date.now() - t0 < 8000, 'trop lent : ' + (Date.now() - t0));
        assert.doesNotMatch(draw({ kind: 'n2progres', o: {}, rows: Array.from({ length: 600 }, (_, i) => ({ month: `${1980 + Math.floor(i / 12)}-${(i % 12) + 1}`, persons: i % 7 })) }, 390), BAD);
    });
    await t('galerie : la succession seulement en usage « Généalogiste successoral »', () => {
        const all = Object.entries(R.KINDS).map(([kind, k]) => ({ kind, label: k.label, group: k.group }));
        const shown = () => ext.diagramCatalog(all).flatMap(([, l]) => l.map(x => x.kind));
        store['genealogie-usage'] = JSON.stringify({ usages: ['genealogie'] });
        let k = shown(); for (const x of KINDS) assert.equal(k.includes(x), !SUCC.includes(x), x + ' (sans usage successoral)');
        store['genealogie-usage'] = JSON.stringify({ usages: ['genealogie', 'successoral'] });
        k = shown(); for (const x of KINDS) assert.ok(k.includes(x), x + ' (usage successoral)');
        assert.equal(ext.diagramCatalog(all).find(([g]) => g === 'Liens')[1].filter(x => SUCC.includes(x.kind)).length, 2);
    });

    /* ── 2. Serveur ── */
    const php = spawnSync('php', ['-v'], { encoding: 'utf8' }).status === 0 ? 'php' : null;
    if (!php) { console.log('— serveur et navigateur : PHP absent, partie sautée'); return end(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-n2-')), dir = path.join(tmp, 'a'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
    const sd = spawnSync(php, [path.join(root, 'tests/fixtures/diagramme-nouveaux2-seed.php')], { cwd: root, encoding: 'utf8', env }); const m = /^ok n2 (.+)$/m.exec(sd.stdout || '');
    if (sd.status !== 0 || !m) { console.error(sd.stderr || sd.stdout); failed++; return end(); }
    const P = JSON.parse(m[1]);
    const port = await new Promise(res => { const s = require('node:net').createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
    const base = `http://127.0.0.1:${port}/`, proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], { cwd: root, env, stdio: 'ignore' });
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    const qs = o => Object.entries(o).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
    const get = async q => { const r = await fetch(`${base}api.php?action=diagram_nouveaux2&${qs(q)}`); return { status: r.status, ...(await r.json()) }; };
    const kioskFile = path.join(dir, 'consultation.json');
    try {
        await t('serveur : 🧱 impasses — parents manquants par génération, raison notée (branche fermée, mur) ou « non notée »', async () => {
            const r = await get({ what: 'impasses', gens: 4 });
            same(r.rows.map(x => [x.gen, x.reason, x.n, x.ids]), [[3, 'Enfant trouvé, parents inconnus', 2, String(P.anne)], [3, 'Raison non notée', 1, String(P.antoine)], [4, 'Mur : je bloque ici', 2, String(P.guillaume)]]);
            same(r.gens, [{ gen: 2, possible: 2, found: 2 }, { gen: 3, possible: 4, found: 1 }, { gen: 4, possible: 2, found: 0 }]); assert.equal(r.root_name, 'Jean MAZAUD');
            const pa = await get({ what: 'impasses', gens: 4, side: 'p' }); same(pa.rows.map(x => [x.gen, x.reason, x.n]), [[3, 'Raison non notée', 1], [4, 'Mur : je bloque ici', 2]], 'côté père : Antoine et Guillaume');
            same(pa.gens.map(x => [x.gen, x.possible, x.found]), [[2, 1, 1], [3, 2, 1], [4, 2, 0]]);
            const ma = await get({ what: 'impasses', gens: 4, side: 'm' }); same(ma.rows.map(x => [x.gen, x.reason, x.n]), [[3, 'Enfant trouvé, parents inconnus', 2]], 'côté mère : Anne');
            assert.equal((await get({ what: 'impasses', side: 'x' })).status, 422);
            const sm = await get({ what: 'srcgen', gens: 3, side: 'm' }); same(sm.rows.map(x => [x.gen, x.found, x.not, x.par]), [[1, 1, 0, 0], [2, 1, 1, 0]]);
            const r3 = await get({ what: 'impasses', gens: 3 }); same(r3.rows.map(x => [x.gen, x.n]), [[3, 2], [3, 1]], 'génération 4 hors champ');
            assert.ok(draw({ kind: 'n2impasses', o: {}, rows: r.rows, gens: r.gens }).includes('5 parents manquants ; 4 avec une raison notée.'));
        });
        await t('serveur : 🗂️ sources par génération — état civil, paroisse (acte avant 1793), notaire, recensement, autres', async () => {
            const r = await get({ what: 'srcgen', gens: 3 }); const g = Object.fromEntries(r.rows.map(x => [x.gen, x]));
            same([g[1].found, g[1].ec, g[1].cens, g[1].par], [1, 1, 1, 0]); same([g[2].found, g[2].par, g[2].i_par, g[2].not, g[2].i_not, g[2].ec], [2, 1, String(P.antoine), 1, String(P.anne), 0]);
            same([g[3].found, g[3].aut, g[3].i_aut], [1, 1, String(P.guillaume)]);
        });
        await t('serveur : 📈 progression — mois d’ajout, sources d’après le journal, ce qui n’a pas de date compté à part', async () => {
            const r = await get({ what: 'progress' });
            same(r.rows.map(x => [x.month, x.persons, x.sources, x.events, x.media]), [['2025-01', 5, 0, 0, 0], ['2025-02', 0, 2, 18, 0], ['2025-03', 2, 0, 0, 1]]);
            same([r.undated.sources, r.undated.persons], [2, 2]);
            const s = N.progressData({ o: {}, rows: r.rows }); same(s.cum, [5, 25, 28]);
        });
        await t('serveur : 🧬 ADN — noms cachés par défaut, montrés sur demande, jamais pour une fiche confidentielle ni en mode consultation', async () => {
            const a = await get({ what: 'dna' }); assert.equal(a.names, false); assert.ok(a.rows.every(x => /^Correspondance n° \d+$/.test(x.name) && !x.pid));
            const b = await get({ what: 'dna', names: 1 }); assert.equal(b.names, true);
            same(b.rows.map(x => [x.name, x.cm]), [['Paul MAZAUD', 1700], ['Jeanne MAZAUD', 850], ['Marc MAZAUD', 400], ['Anne LACOMBE', 300], ['Louis LACOMBE', 150], [b.rows[5].name, 60], ['Yves PETIT', 25]]);
            assert.match(b.rows[5].name, /^Correspondance n° \d+$/, 'reliée à une fiche confidentielle : pas de nom'); assert.equal(b.rows[3].shared, `Louis LACOMBE; ${b.rows[5].name}`);
            const D = N.clusters({ o: {}, rows: b.rows }); same(D.clusters.map(g => g.map(i => D.nodes[i].name).sort()), [['Jeanne MAZAUD', 'Marc MAZAUD', 'Paul MAZAUD'], ['Anne LACOMBE', 'Louis LACOMBE', b.rows[5].name].sort()]);
            fs.writeFileSync(kioskFile, JSON.stringify({ hash: 'x', since: '2026-01-01' }));
            try { const k = await get({ what: 'dna', names: 1 }); assert.equal(k.names, false); assert.ok(k.rows.every(x => /^Correspondance n° /.test(x.name)), 'mode consultation'); }
            finally { fs.unlinkSync(kioskFile); }
        });
        await t('serveur : 🪪 infographie — chiffres clés, lieux, famille (confidentielle masquée) ; confidentielle et vivante refusées', async () => {
            const r = await get({ what: 'life', id: P.jean }); assert.equal(r.refused, '');
            same([r.person.name, r.person.age, r.person.children, r.person.sources, r.person.media, r.person.places, r.person.jobs], ['Jean MAZAUD', 66, 3, 1, 1, 3, 'bûcheron, scieur de long']);
            same(r.rels.map(x => [x.role, x.name, x.pid]), [['Père', 'Antoine MAZAUD', P.antoine], ['Mère', 'Anne BESSE', P.anne], ['Conjoint', 'Marie LACOMBE', P.marie], ['Enfant', 'Pierre MAZAUD', P.pierre], ['Enfant', 'Louise MAZAUD', P.louise], ['Enfant', 'Fiche confidentielle', 0]]);
            same(r.rows.map(x => [x.label, x.place]), [['Naissance', 'Naves'], ['Mariage', 'Chanteix'], ['Profession', 'Tulle'], ['Décès', 'Naves']]); assert.equal(r.rows[0].lat, '45.31');
            assert.equal((await get({ what: 'life', id: P.secret })).refused, 'private');
            assert.equal((await get({ what: 'life', id: P.zoe, share: 1 })).refused, 'living'); assert.equal((await get({ what: 'life', id: P.zoe })).refused, '', 'sans partage ni consultation : montrée');
            fs.writeFileSync(kioskFile, JSON.stringify({ hash: 'x' })); try { assert.equal((await get({ what: 'life', id: P.zoe })).refused, 'living', 'mode consultation'); } finally { fs.unlinkSync(kioskFile); }
        });
        await t('serveur : valeurs piégées refusées (422)', async () => {
            for (const q of [{ what: 'zzz' }, { what: 'impasses', root: '1 OR 1=1' }, { what: 'srcgen', gens: '-3' }, { what: 'dna', kit: 'x' }, { what: 'life', id: '1;DROP' }])
                assert.equal((await get(q)).status, 422, JSON.stringify(q));
        });

        /* ── 3. Navigateur ── */
        let chromium = null;
        for (const p of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { ({ chromium } = require(p)); break; } catch (_) { chromium = null; } }
        if (!chromium) { console.log('— navigateur : Playwright absent, partie sautée'); return; }
        const browser = await chromium.launch();
        try {
            for (const [label, vp, dark] of [['clair, 1440 px', { width: 1440, height: 900 }, false], ['clair, 390 px', { width: 390, height: 844 }, false], ['sombre, 390 px', { width: 390, height: 844 }, true]]) {
                const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, colorScheme: dark ? 'dark' : 'light' }), p = await ctx.newPage(), errors = [];
                p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|tile\.openstreetmap|ERR_/.test(m.text())) errors.push(m.text()); });
                p.on('dialog', d => d.dismiss());
                await p.addInitScript(() => { try { localStorage.setItem('genealogie-usage', JSON.stringify({ usages: ['genealogie'] })); } catch (_) {} });
                await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramNouveaux2 && window.LCNDA_EXT?.diagramsInternals, null, { timeout: 30000 }); await p.waitForTimeout(400);
                if (dark) await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; document.documentElement.classList.add('dark'); });
                const close = () => p.evaluate(() => document.querySelectorAll('.h-dg-dlg, dialog').forEach(d => { if (d.open) d.close(); d.remove(); }));
                const open = async k => { await close(); await p.evaluate(k => window.LCNDA_EXT.openDiagramEditor(null, { kind: k }), k); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg'); };
                const preview = () => p.$eval('.h-dg-dlg [data-dg-preview] svg', s => s.outerHTML);
                const shot = async name => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, `${name}-${vp.width}${dark ? '-sombre' : ''}.png`) }); };
                const overflow = () => p.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth);
                const gallery = async () => { const pr = p.evaluate(() => window.LCNDA_EXT.diagramsInternals.chooseType()); await p.waitForSelector('.h-dg-gallery [data-tpl]', { state: 'attached' }); await p.waitForTimeout(200);
                    const g = await p.$$eval('.h-dg-gallery h4', hs => Object.fromEntries(hs.map(h => [h.textContent, [...h.nextElementSibling.querySelectorAll('.h-dg-tile')].map(x => x.textContent.trim())])));
                    const ov = await overflow(); await p.click('.h-dg-gallery [data-close]'); await pr; return { g, ov }; };
                const labelOf = k => p.evaluate(k => window.LCNDA_EXT.diagramRender.KINDS[k].label, k);
                await t(`navigateur : les 8 dans la galerie, la succession seulement en usage successoral (${label})`, async () => {
                    await p.evaluate(() => localStorage.setItem('genealogie-usage', JSON.stringify({ usages: ['genealogie'] })));
                    let { g, ov } = await gallery(); assert.ok(ov <= 1, 'galerie : débordement ' + ov);
                    for (const k of KINDS) { const l = await labelOf(k), here = !!g[GROUP[k]]?.some(x => x.includes(l)); assert.equal(here, !SUCC.includes(k), `${k} sans usage successoral`); }
                    await p.evaluate(() => localStorage.setItem('genealogie-usage', JSON.stringify({ usages: ['genealogie', 'successoral'] })));
                    ({ g } = await gallery());
                    for (const k of KINDS) { const l = await labelOf(k); assert.ok(g[GROUP[k]]?.some(x => x.includes(l)), `${k} dans « ${GROUP[k]} »`); }
                });
                await t(`navigateur : « Graphique » propose au moins deux points de départ pour chacun des 8 (${label})`, async () => {
                    for (const k of KINDS) { await open(k); await p.click('.h-dg-dlg [data-dg-tab="app"]'); await p.waitForSelector('.h-dg-dlg [data-dgg]');
                        const opts = await p.$$eval('.h-dg-dlg [data-dgg] option', l => l.filter(o => o.value && !o.disabled).map(o => o.textContent)); assert.ok(opts.length >= 2, `${k} : ${opts.length} choix`);
                        const lab = await p.evaluate(() => [...document.querySelectorAll('.h-dg-dlg label')].find(l => l.querySelector('[data-dgg]'))?.textContent.trim() || ''); assert.match(lab, /^Graphique/, k); }
                    // un point de départ règle le panneau : côté mère pour les impasses, puis le dessin le suit
                    await open('n2impasses'); await p.click('.h-dg-dlg [data-dg-tab="app"]'); await p.waitForSelector('.h-dg-dlg [data-dgg]');
                    const v = await p.$eval('.h-dg-dlg [data-dgg]', s => [...s.options].find(o => o.textContent === 'Côté mère (8 générations)')?.value); assert.ok(v); await p.selectOption('.h-dg-dlg [data-dgg]', v); await p.waitForTimeout(300);
                    same(await p.evaluate(() => [document.querySelector('.h-dg-dlg [data-dn2="gens"]').value, document.querySelector('.h-dg-dlg [data-dn2="side"]').value]), ['8', 'm']);
                    await p.click('.h-dg-dlg [data-dn2-go]'); await p.waitForFunction(() => { const t = document.querySelector('.h-dg-dlg [data-dg-preview] svg')?.outerHTML || ''; return /Enfant trouvé/.test(t) && !/Plus d’actes plus anciens/.test(t); }, null, { timeout: 15000 });
                    const s = await preview(); assert.match(s, /Enfant trouvé/); assert.doesNotMatch(s, /Mur : je bloque ici/, 'côté père laissé de côté');
                    await open('n2vie'); await p.click('.h-dg-dlg [data-dg-tab="app"]'); await p.waitForSelector('.h-dg-dlg [data-dgg]');
                    const vm2 = await p.$eval('.h-dg-dlg [data-dgg]', s => [...s.options].find(o => o.textContent === 'Son père')?.value); await p.selectOption('.h-dg-dlg [data-dgg]', vm2); await p.waitForTimeout(800);
                    await p.click('.h-dg-dlg [data-dn2-go]'); await p.waitForFunction(() => />Antoine MAZAUD</.test(document.querySelector('.h-dg-dlg [data-dg-preview] svg')?.outerHTML || ''), null, { timeout: 15000 });
                });
                await t(`navigateur : chaque type se dessine dans l’éditeur, sans débordement (${label})`, async () => {
                    for (const k of KINDS) { await open(k); const s = await preview(); assert.doesNotMatch(s, BAD, k); const ov = await overflow(); assert.ok(ov <= 1, `${k} : débordement ${ov}`); }
                });
                const app = async (k, before = null) => { await open(k); await p.click('.h-dg-dlg [data-dg-tab="app"]'); await p.waitForSelector('.h-dg-dlg [data-dn2-go]'); if (before) await before(); const was = await preview(); await p.click('.h-dg-dlg [data-dn2-go]');
                    await p.waitForFunction(was => (document.querySelector('.h-dg-dlg [data-dg-tab="data"]')?.classList.contains('is-active') && document.querySelector('.h-dg-dlg [data-dg-preview] svg')?.outerHTML !== was) || /⚠️/.test(document.querySelector('.h-dg-dlg [data-dn2-msg]')?.textContent || ''), was, { timeout: 15000 });
                    const msg = await p.$eval('.h-dg-dlg [data-dn2-msg]', e => e.textContent).catch(() => ''); assert.ok(!/⚠️/.test(msg), `${k} : ${msg}`); await p.waitForTimeout(250); return preview(); };
                await t(`navigateur : « Depuis l’app » remplit les impasses, les sources, la progression, l’ADN et l’infographie (${label})`, async () => {
                    let s = await app('n2impasses', () => p.selectOption('.h-dg-dlg [data-dn2="gens"]', '4')); assert.match(s, /Enfant trouvé, parents inconnus/); assert.match(s, /Mur : je bloque ici/); assert.match(s, /Raison non notée/);
                    await p.$eval('.h-dg-dlg [data-dg-preview] [data-dfa-pids]', e => e.dispatchEvent(new MouseEvent('click', { bubbles: true })));
                    await p.waitForSelector('dialog.dfa-people .choose-list-item'); assert.match(await p.$eval('dialog.dfa-people', d => d.textContent), /BESSE|MAZAUD/); await p.click('dialog.dfa-people [data-x]').catch(() => {}); await shot('impasses');
                    s = await app('n2srcgen', () => p.selectOption('.h-dg-dlg [data-dn2="gens"]', '3')); assert.match(s, /Génération 2 · Registres paroissiaux : 1 sur 2 ancêtres \(50 %\)/); await shot('sources');
                    s = await app('n2progres'); assert.match(s, /2025-02 · Actes : 18/); assert.match(await p.$eval('.h-dg-dlg', d => d.textContent), /Sources : date du journal des changements/); await shot('progression');
                    s = await app('n2adnres', () => p.waitForFunction(() => document.querySelector('.h-dg-dlg [data-dn2="kit"] option[value]:not([value=""])'))); assert.match(s, /Correspondance n° \d+ : 1\s700 cM/); assert.doesNotMatch(s, /Paul MAZAUD/, 'noms cachés par défaut'); await shot('adn');
                    s = await app('n2cmhist', async () => { await p.waitForFunction(() => document.querySelector('.h-dg-dlg [data-dn2="kit"] option[value]:not([value=""])')); await p.check('.h-dg-dlg [data-dn2="names"]'); }); assert.match(s, /Paul MAZAUD/, 'noms demandés'); await shot('cm');
                    s = await app('n2vie'); assert.match(s, />Jean MAZAUD</); assert.match(s, /Fiche confidentielle/); assert.doesNotMatch(s, /Secret/); await shot('vie');
                });
                await t(`navigateur : ⚖️ « Depuis l’app » prend un dossier de succession et son calcul (${label})`, async () => {
                    const id = await p.evaluate(async did => { const l = await window.LCNDA_APP.api('successoral', { op: 'list' }); const had = (l.items || []).find(c => c.deceased_id === did); if (had) return had.id; const r = await window.LCNDA_APP.api('successoral_write', {}, { method: 'POST', body: { op: 'save', id: 0, deceased_id: did } }); return Number(r?.result?.id || r?.id || 0); }, P.jean);
                    assert.ok(id > 0, 'dossier créé');
                    for (const k of SUCC) { const s = await app(k, async () => { await p.waitForFunction(() => document.querySelector('.h-dg-dlg [data-dn2="case"] option[value]:not([value=""])')); });
                        assert.match(s, /Total des parts : 1 ✓/, k); assert.match(s, /Marie LACOMBE/, k); assert.match(s, /à vérifier par un notaire/); await shot(k); }
                    const rows = await p.$$eval('.h-dg-dlg [data-grid="0"] tbody tr', l => l.length); assert.ok(rows >= 3, String(rows));
                    assert.ok(await overflow() <= 1);
                });
                await t(`navigateur : aucune erreur JavaScript (${label})`, () => { assert.deepEqual(errors, []); });
                await ctx.close();
            }
        } finally { await browser.close(); }
    } finally { proc.kill(); }
    end();
})();
function end() { console.log(`${failed ? '✗' : '✓'} diagrammes nouveaux 2 : ${n} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
