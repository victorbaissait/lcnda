'use strict';
/**
 * 📊 « Depuis l'app » plus riche pour ⏳ sablier, 📅 Gantt, 🧠 carte mentale, 🎯 barres en cercle, 🫧 bulles groupées, ⭕ anneaux
 * (assets/js/heritage-diagram-nouveaux.js, préréglages de heritage-diagram-graphique.js, lib/diagram_branches.php).
 *     node tests/test-diagram-branches.js        (DB_SHOTS=<dossier> pour les captures)
 * 1. Bac à sable : chaque choix de chaque panneau (branches, feuilles, parmi qui, générations 1 à 10, tri, « Autres »,
 *    décédées seulement…) donne des lignes non vides sur une petite base inventée (MAZAUD, LACOMBE, DURAND) et le dessin
 *    se fait sans erreur ; les vivants (déclarés, probables) et les fiches confidentielles écartés par « Décédées seulement » ;
 *    au moins 8 préréglages « Graphique » par type, et chacun donne des lignes ; « 🧮 Compter dans ma base » branché.
 * 2. Serveur : tresor_tree (la cause du décès), diagram_branches (sources et documents par sorte, valeurs piégées refusées,
 *    rien en mode consultation pour un vivant) ; base de 5 000 fiches : chaque demande et chaque calcul en moins de 3 s.
 * 3. Navigateur : le panneau, un préréglage appliqué, le dessin ; « Compter dans ma base » ; 390 px en mode sombre ; aucune erreur JS.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { spawn, spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const SHOTS = process.env.DB_SHOTS || '';
const BAD = /NaN|undefined|Infinity|Dessin impossible/;
const KINDS = ['hourglass', 'gantt', 'mindmap', 'radialbar', 'circlepack', 'rings'];
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const same = (a, b, m) => assert.equal(JSON.stringify(a), JSON.stringify(b), m);

/* ── la petite base inventée, au format de tresor_tree ── */
function tinyTree() {
    const places = {1: {name: 'Naves, Corrèze, France', county: 'Corrèze'}, 2: {name: 'Tulle, Corrèze, France', county: 'Corrèze'}, 3: {name: 'Chanteix, Corrèze, France', county: 'Corrèze'},
        4: {name: 'Brive-la-Gaillarde, Corrèze, France', county: 'Corrèze'}, 5: {name: 'Paris, Paris, France', county: 'Paris'}, 6: {name: 'Liège, Liège, Belgique', county: ''}};
    const P = (id, first, last, gender, by, dy, bplace, dplace, occ = '', extra = {}) => ({id, first, last, name: `${first} ${last}`, gender, living: false, by, bd: by ? `${by}-0${(id % 9) + 1}-12` : null, dy, bplace, dplace, occ, father: null, mother: null, portrait: id % 3 ? null : 'p.jpg', sh: false, priv: false, ...extra});
    const people = [P(1, 'Jean', 'MAZAUD', 'male', 1850, 1920, 1, 2, 'cultivateur', {start: true}), P(2, 'Pierre', 'MAZAUD', 'male', 1820, 1880, 1, 2, 'forgeron'), P(3, 'Marie', 'LACOMBE', 'female', 1825, 1890, 3, 1, 'ménagère'),
        P(4, 'Antoine', 'MAZAUD', 'male', 1790, 1850, 1, 1, 'laboureur'), P(5, 'Anne', 'DURAND', 'female', 1795, 1860, 4, 1), P(6, 'Louis', 'LACOMBE', 'male', 1800, 1870, 3, 3, 'meunier'),
        P(7, 'Jeanne', 'DURAND', 'female', 1802, 1875, 5, 3), P(8, 'Guillaume', 'MAZAUD', 'male', 1760, 1820, 6, 1, 'laboureur'), P(9, 'Louise', 'DURAND', 'female', 1855, 1930, 4, 2),
        P(10, 'Paul', 'MAZAUD', 'male', 1880, 1950, 1, 5, 'instituteur'), P(11, 'Rose', 'MAZAUD', 'female', 1883, 1960, 1, 2), P(12, 'Henri', 'MAZAUD', 'male', 1910, 1990, 5, 5, 'employé'),
        P(13, 'Lucie', 'MAZAUD', 'female', 1962, null, 5, null, 'SECRET-VIVANTE', {living: true, sh: true}), P(14, 'Zoé', 'MAZAUD', 'female', 1950, null, 5, null, 'SECRET-PROBABLE', {sh: true}),
        P(15, 'Jacques', 'MAZAUD', 'male', 1852, 1910, 1, 5, 'maçon'), P(16, 'Anna', 'LACOMBE', 'female', 1856, 1925, 3, 3), P(17, 'Émile', 'MAZAUD', 'male', 1880, 1944, 5, 5),
        P(18, 'Secrète', 'LACOMBE', 'female', 1700, 1760, 3, 3, 'SECRET-CONFIDENTIELLE', {priv: true, sh: true})];
    const F = (id, a, b, children, my = null, mplace = null) => ({id, a, b, children, my, md: null, mplace});
    const families = [F(1, 8, 18, [4]), F(2, 4, 5, [2]), F(3, 6, 7, [3]), F(4, 2, 3, [1, 15], 1848, 1), F(5, 1, 9, [10, 11], 1878, 1), F(6, 10, null, [12]), F(7, 12, null, [13, 14]), F(8, 15, 16, [17], 1879, 3)];
    const byId = new Map(people.map(p => [p.id, p]));
    families.forEach(f => f.children.forEach(c => { const q = byId.get(c); if (f.a) q[byId.get(f.a).gender === 'female' ? 'mother' : 'father'] ??= f.a; if (f.b) q[byId.get(f.b).gender === 'female' ? 'mother' : 'father'] ??= f.b; }));
    const events = [{p: 2, tag: 'RELI', label: 'Religion', y: 1820, what: 'Catholique'}, {p: 7, tag: 'RELI', label: 'Religion', y: 1802, what: 'Protestante'}, {p: 13, tag: 'RELI', label: 'Religion', y: 1970, what: 'SECRET-RELIGION'},
        {p: 4, tag: 'DEAT', label: 'Décès', y: 1850, place: 1, cause: 'Vieillesse'}, {p: 8, tag: 'DEAT', label: 'Décès', y: 1820, place: 1, cause: 'Fièvre'},
        {p: 1, tag: 'BIRT', label: 'Naissance', y: 1850, place: 1}, {p: 1, tag: 'OCCU', label: 'Profession', y: 1880, place: 1, what: 'cultivateur'}, {p: 1, tag: 'DEAT', label: 'Décès', y: 1920, place: 2},
        {f: 5, tag: 'MARR', label: 'Mariage', y: 1878, place: 1}];
    const kids = new Map(); families.forEach(f => [f.a, f.b].filter(Boolean).forEach(x => { if (!kids.has(x)) kids.set(x, []); kids.get(x).push(...f.children); }));
    return {people, families, places, events, byId, kids};
}

/* ── 1. Bac à sable ── */
const store = {};
const calls = [];
const sandbox = { window: {}, console, setTimeout, clearTimeout, performance, Intl, MutationObserver: class { observe() {} }, CSS: { escape: s => s },
    document: { documentElement: {}, querySelectorAll: () => [], querySelector: () => null, addEventListener() {}, createElement: () => ({}) },
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } } };
let TREE = tinyTree();
sandbox.window.LCNDA_APP = { state: { bootstrap: { startPersonId: 1 } }, toast() {},
    api: async (action, q = {}) => { calls.push([action, q]);
        if (action === 'tresor_tree') return TREE;
        if (action === 'diagram_branches') return { rows: [{ t: 'source', k: 'archive', leaf: 'État civil de Naves' }, { t: 'source', k: 'internet', leaf: 'Fiche matricule' }, { t: 'media', k: 'image', leaf: 'Portrait de Jean' }] };
        if (action === 'diagram_app_count') return q.meta ? { types: [], surnames: [], firstnames: [], trades: [], sectors: [] } : { rows: [{ label: 'MAZAUD', value: 12 }, { label: 'LACOMBE', value: 5 }, { label: 'DURAND', value: 3 }], what: q.what, unit: 'count' };
        throw new Error('api inconnue ' + action); } };
vm.createContext(sandbox);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-options.js', 'heritage-diagram-graphique.js', 'heritage-diagram-nouveaux.js'])
    vm.runInContext(fs.readFileSync(path.join(root, 'assets/js', f), 'utf8'), sandbox, { filename: f });
const ext = sandbox.window.LCNDA_EXT, R = ext.diagramRender, G = ext.diagramGraphique, N = ext.diagramNouveauxApp;

/** un panneau sans navigateur : les <select data-n6> du HTML, leur valeur choisie (ou la première) */
function fakePane(kind, set = {}) {
    const html = R.KINDS[kind].fromApp.html({ kind, o: {}, rows: [] }), vals = {}, opts = {};
    for (const m of html.matchAll(/<select data-n6="(\w+)">([\s\S]*?)<\/select>/g)) {
        const list = [...m[2].matchAll(/<option value="([^"]*)" (selected)?/g)]; opts[m[1]] = list.map(x => x[1]);
        vals[m[1]] = (list.find(x => x[2]) || list[0])[1];
    }
    for (const [k, v] of Object.entries(set)) { const key = (k.match(/data-n6="(\w+)"/) || [, k])[1]; assert.ok(key in vals, `${kind} : pas de champ ${key}`); assert.ok(opts[key].includes(String(v)), `${kind} : ${key} = ${v} n'est pas un choix`); vals[key] = String(v); }
    return { html, vals, opts, querySelector: sel => { const m = sel.match(/data-n6="(\w+)"/); return m && m[1] in vals ? { value: vals[m[1]] } : null; } };
}
const run = async (kind, set = {}) => { const pane = fakePane(kind, set), tr = TREE;
    const r = kind === 'mindmap' ? await N.mindRun(pane, tr) : kind === 'gantt' ? N.ganttRun(pane, tr) : kind === 'hourglass' ? N.hourRun(pane, tr) : kind === 'rings' ? N.ringsRun(pane, tr) : N.rankRun(pane, tr, kind);
    return r; };
const draw = (kind, r, W = 900) => R.svg({ kind, rows: r.rows, o: { ...(r.o || {}) } }, W);
const secret = /SECRET|Lucie|Zoé|Secrète/;

(async () => {
    await t('bac à sable : les 6 panneaux ont leurs nouveaux champs (générations 1 à 10, décédées seulement, tri, « Autres »)', () => {
        const mm = fakePane('mindmap');
        assert.equal(mm.opts.by.length, 19); same(mm.opts.gens, ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
        for (const k of ['leaf', 'sort', 'min', 'max', 'alive', 'among']) assert.ok(mm.opts[k]?.length >= 2, 'mindmap ' + k);
        same(mm.opts.leaf, ['name', 'dates', 'occ', 'place', 'count']); same(mm.opts.sort, ['', 'az', 'n', 'date']);
        for (const k of KINDS) { const p = fakePane(k); assert.ok(Object.keys(p.opts).length >= 4, k + ' : au moins 4 réglages'); assert.ok(p.opts.alive, k + ' : décédées seulement'); }
        assert.ok(fakePane('radialbar').opts.by.length >= 16); assert.ok(fakePane('rings').opts.by.length >= 10); assert.ok(fakePane('gantt').opts.who.length >= 9);
    });
    await t('bac à sable : 🧠 chaque sorte de branches donne des lignes et se dessine (900 et 390 px)', async () => {
        for (const by of fakePane('mindmap').opts.by) {
            const set = { by, gens: 10, ...(by === 'religion' ? { among: 'both' } : {}), ...(['occ', 'last', 'first', 'century', 'moves', 'mplace'].includes(by) ? { among: by === 'mplace' ? 'all' : 'anc' } : {}) };
            const r = await run('mindmap', set); assert.ok(r.rows.length > 0, `mindmap ${by} : aucune ligne`); assert.ok(r.rows.every(x => x.branch && x.leaf), by);
            for (const W of [900, 390]) { const s = draw('mindmap', r, W); assert.doesNotMatch(s, BAD, `${by} ${W}`); assert.match(s, /^<svg /); }
        }
        const docs = await run('mindmap', { by: 'docs' }); same([...new Set(docs.rows.map(r => r.branch))], ['Sources : archives', 'Sources : internet', 'Photos et images']);
        const cause = await run('mindmap', { by: 'cause', gens: 4 }); same(cause.rows.map(r => r.branch).sort(), ['Fièvre', 'Vieillesse']);
        const mig = await run('mindmap', { by: 'moves', among: 'anc', gens: 4 }); assert.ok(mig.rows.some(r => r.branch === 'Liège → Naves' && r.leaf === 'Guillaume MAZAUD'));
        const ctry = await run('mindmap', { by: 'country', among: 'anc', gens: 4, leaf: 'count', sort: 'n' }); same(ctry.rows, [{ branch: 'France', leaf: '7' }, { branch: 'Belgique', leaf: '1' }]);
        same((await run('mindmap', { by: 'country', among: 'anc', gens: 4, leaf: 'count', sort: 'n', alive: 'dead' })).rows, [{ branch: 'France', leaf: '6' }, { branch: 'Belgique', leaf: '1' }], 'sans la fiche confidentielle');
        const sp = await run('mindmap', { by: 'spouses' }); same(sp.rows.map(r => [r.branch, r.leaf]), [['Louise DURAND ∞ 1878', 'Paul MAZAUD'], ['Louise DURAND ∞ 1878', 'Rose MAZAUD']]);
        const sib = await run('mindmap', { by: 'siblings' }); same(sib.rows.map(r => r.leaf), ['∞ Anna LACOMBE', 'Émile MAZAUD']);
    });
    await t('bac à sable : 🧠 feuilles, générations (1 → 10), tri, « Autres », au plus N branches', async () => {
        const k1 = await run('mindmap', { by: 'kids', gens: 1 }), k3 = await run('mindmap', { by: 'kids', gens: 3 }), k4 = await run('mindmap', { by: 'kids', gens: 4 });
        same(k1.rows.map(r => r.branch), ['Paul MAZAUD', 'Rose MAZAUD']); assert.ok(k3.rows.some(r => r.leaf === 'Henri MAZAUD')); assert.ok(k4.rows.some(r => r.leaf === '· Lucie MAZAUD'), 'arrière-petits-enfants');
        assert.equal((await run('mindmap', { by: 'ancgen', gens: 1 })).rows.length, 2); assert.equal((await run('mindmap', { by: 'ancgen', gens: 10 })).rows.length, 8);
        same([...new Set((await run('mindmap', { by: 'side', gens: 3 })).rows.map(r => r.branch))], ['Côté père', 'Côté mère']);
        for (const leaf of ['name', 'dates', 'occ', 'place', 'count']) { const r = await run('mindmap', { by: 'ancgen', gens: 3, leaf }); assert.ok(r.rows.length, leaf); assert.doesNotMatch(draw('mindmap', r), BAD, leaf); }
        assert.match((await run('mindmap', { by: 'ancgen', gens: 2, leaf: 'dates' })).rows[0].leaf, /\(18\d\d–18\d\d\)/); assert.match((await run('mindmap', { by: 'ancgen', gens: 2, leaf: 'occ' })).rows[0].leaf, / — forgeron/);
        assert.match((await run('mindmap', { by: 'ancgen', gens: 2, leaf: 'place' })).rows[0].leaf, / — Naves/);
        same((await run('mindmap', { by: 'last', among: 'anc', gens: 4, sort: 'az', leaf: 'count' })).rows.map(r => r.branch), ['DURAND', 'LACOMBE', 'MAZAUD']);
        same((await run('mindmap', { by: 'last', among: 'anc', gens: 4, sort: 'n', leaf: 'count' })).rows.map(r => r.branch), ['LACOMBE', 'MAZAUD', 'DURAND']);
        same((await run('mindmap', { by: 'occ', among: 'anc', gens: 4, sort: 'date', leaf: 'count', alive: 'dead' })).rows.map(r => r.branch)[0], 'laboureur');
        const oth = await run('mindmap', { by: 'occ', among: 'anc', gens: 4, min: 2, sort: 'n' }); same([...new Set(oth.rows.map(r => r.branch))], ['laboureur', 'Autres']); assert.ok(oth.rows.some(r => r.leaf === 'forgeron : Pierre MAZAUD'));
        const max = await run('mindmap', { by: 'first', among: 'all', max: 6 }); assert.equal(new Set(max.rows.map(r => r.branch)).size, 6); assert.ok(max.rows.some(r => r.branch === 'Autres'));
        const many = N.shape6(Array.from({ length: 30 }, (_, i) => ({ b: 'A', leaf: 'L' + i }))); assert.equal(many.length, 12); assert.equal(many[11].leaf, '… et 19 de plus');
    });
    await t('bac à sable : 🛡️ « Décédées seulement » écarte vivants, vivants probables et fiches confidentielles — partout', async () => {
        const all = await run('mindmap', { by: 'kids', gens: 4 }); assert.match(JSON.stringify(all.rows), /Lucie/, 'sans le choix : comme avant (le serveur filtre en mode consultation)');
        const sets = { mindmap: [{ by: 'kids', gens: 4 }, { by: 'religion', among: 'all' }, { by: 'first', among: 'all' }, { by: 'occ', among: 'all' }, { by: 'ancgen', gens: 10 }], gantt: [{ who: 'all' }, { who: 'desc', gens: 4 }, { who: 'surname' }],
            hourglass: [{ up: 8, down: 8 }], radialbar: [{ by: 'occ', n: 40 }, { by: 'first', n: 40 }], circlepack: [{ by: 'first', n: 40 }], rings: [{ by: 'descgen', gens: 4 }, { by: 'facts', among: 'all' }] };
        for (const [k, list] of Object.entries(sets)) for (const s of list) {
            const r = await run(k, { ...s, alive: 'dead' }); assert.doesNotMatch(JSON.stringify(r.rows), secret, `${k} ${JSON.stringify(s)}`); }
        const rf = await run('rings', { by: 'facts', among: 'all', alive: 'dead' }), ra = await run('rings', { by: 'facts', among: 'all' });
        assert.equal(rf.rows[0].goal, 15); assert.equal(ra.rows[0].goal, 18);
        assert.ok(!N.hidden6(TREE.byId.get(1)) && N.hidden6(TREE.byId.get(13)) && N.hidden6(TREE.byId.get(14)) && N.hidden6(TREE.byId.get(18)));
    });
    await t('bac à sable : ⏳ 📅 🎯 🫧 ⭕ chaque choix donne des lignes et un dessin', async () => {
        const each = { hourglass: ['up', 'down', 'shape', 'value', 'color', 'note'], gantt: ['who', 'gens', 'group', 'label', 'sort'], radialbar: ['by', 'among', 'n', 'others', 'sort', 'unit'], circlepack: ['by', 'among', 'group', 'others'], rings: ['by', 'gens', 'among'] };
        for (const [k, fields] of Object.entries(each)) for (const f of fields) for (const v of fakePane(k).opts[f]) {
            const set = { [f]: v, ...(k === 'gantt' && f !== 'who' ? { who: 'both', gens: 4 } : {}), ...(k === 'circlepack' || k === 'radialbar' ? (f === 'by' ? { among: 'all' } : {}) : {}) };
            const r = await run(k, set); assert.ok(r.rows.length > 0, `${k} ${f}=${v} : aucune ligne`);
            assert.doesNotMatch(draw(k, r, 900), BAD, `${k} ${f}=${v}`); assert.doesNotMatch(draw(k, r, 390), BAD, `${k} ${f}=${v} (390)`);
        }
        const ot = (await run('radialbar', { by: 'occ', n: 5, others: '1' })).rows; assert.equal(ot.length, 6); assert.equal(ot[5].label, 'Autres'); assert.equal(ot.reduce((s, r) => s + r.value, 0), 12); same(ot[0], { label: 'laboureur', value: 2 });
        same((await run('radialbar', { by: 'last', n: 5 })).rows, [{ label: 'MAZAUD', value: 11 }, { label: 'LACOMBE', value: 4 }, { label: 'DURAND', value: 3 }]);
        assert.equal((await run('radialbar', { by: 'last', unit: 'pct' })).rows.reduce((s, r) => s + r.value, 0), 100);
        same((await run('rings', { by: 'gens', gens: 3 })).rows.map(r => [r.value, r.goal]), [[2, 2], [4, 4], [2, 8]]);
        same((await run('hourglass', { up: 1, down: 1, value: 'kids' })).rows.map(r => [r.name, r.value]), [['Pierre MAZAUD', '2'], ['Marie LACOMBE', '2'], ['Jean MAZAUD', '2'], ['Paul MAZAUD', '1'], ['Rose MAZAUD', '']]);
        assert.equal((await run('circlepack', { by: 'last', group: 'gender' })).rows.find(r => r.label === 'DURAND').group, 'Femmes');
    });
    await t('bac à sable : « Graphique » — au moins 8 préréglages par type, chacun règle des champs qui existent et donne des lignes', async () => {
        for (const k of KINDS) {
            const list = G.PANELS[k]; assert.ok(list?.length >= 8, `${k} : ${list?.length} préréglages`);
            for (const [name, set] of list) { const r = await run(k, set); assert.ok(r.rows.length > 0, `${k} « ${name} » : aucune ligne`); assert.doesNotMatch(draw(k, r), BAD, `${k} « ${name} »`); }
        }
    });
    await t('bac à sable : 🧮 « Compter dans ma base » (bloc commun DGO) dans les barres en cercle, les bulles et les anneaux', () => {
        for (const k of ['radialbar', 'circlepack', 'rings']) { const h = fakePane(k).html; assert.match(h, /data-n6-dgo/, k); assert.match(h, /data-dgo-box/, k); assert.match(h, /data-dgo-row="what"/, k); assert.match(h, /data-dgo-row="rules"/, k); assert.match(h, /data-n6-dgogo/, k); }
        for (const k of ['hourglass', 'gantt', 'mindmap']) assert.doesNotMatch(fakePane(k).html, /data-n6-dgo/, k + ' : ne compte rien');
    });
    await t('bac à sable : rapide sur 5 000 fiches inventées (chaque calcul < 3 s)', async () => {
        const big = tinyTree(); let id = 100;
        for (let i = 0; i < 5000; i++) { const p = { id: ++id, first: 'P' + i, last: ['MAZAUD', 'LACOMBE', 'DURAND'][i % 3], name: `P${i}`, gender: i % 2 ? 'female' : 'male', by: 1700 + (i % 250), dy: 1760 + (i % 250), bplace: (i % 6) + 1, dplace: ((i + 2) % 6) + 1, occ: ['laboureur', 'meunier', ''][i % 3], father: null, mother: null };
            big.people.push(p); big.byId.set(p.id, p); }
        for (let i = 0; i < 2400; i++) { const c = big.byId.get(101 + i), f = big.byId.get(101 + 2 * i + 2), m = big.byId.get(101 + 2 * i + 3); if (f && m) { c.father = f.id; c.mother = m.id; big.families.push({ id: 1000 + i, a: f.id, b: m.id, children: [c.id] }); } }
        big.byId.get(8).father = 101; TREE = big;
        try { for (const [k, set] of [['mindmap', { by: 'bplace', among: 'anc', gens: 10 }], ['mindmap', { by: 'last', among: 'all' }], ['radialbar', { by: 'bplace' }], ['circlepack', { by: 'last', group: 'century' }], ['rings', { by: 'facts', among: 'all' }], ['gantt', { who: 'all' }], ['hourglass', { up: 8, down: 8 }]]) {
            const t0 = Date.now(), r = await run(k, set); assert.ok(r.rows.length > 0, k); draw(k, r); assert.ok(Date.now() - t0 < 3000, `${k} : ${Date.now() - t0} ms`); } }
        finally { TREE = tinyTree(); }
    });
    await t('fichiers : clés de langue, ?v= dans index.php', () => {
        const tsv = fs.readFileSync(path.join(root, 'assets/i18n/src/diagram-branches.tsv'), 'utf8'); assert.match(tsv, /^fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl/);
        for (const s of ['Ses conjoints et leurs enfants', 'Les migrations (d’où → vers où)', 'Décédées seulement (sans vivants ni fiches confidentielles)']) assert.ok(tsv.includes(s + ' ¦'), s);
        const idx = fs.readFileSync(path.join(root, 'index.php'), 'utf8'); assert.match(idx, /heritage-diagram-nouveaux\.js\?v=\d+/); assert.match(idx, /heritage-diagram-graphique\.js\?v=\d+/);
    });

    /* ── 2. Serveur ── */
    const php = spawnSync('php', ['-v'], { encoding: 'utf8' }).status === 0 ? 'php' : null;
    if (!php) { console.log('— serveur et navigateur : PHP absent, partie sautée'); return end(); }
    const mk = (big) => { const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-db-')), dir = path.join(tmp, 'a'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
        const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', BIG: big ? '5000' : '' };
        const sd = spawnSync(php, [path.join(root, 'tests/fixtures/diagram-branches-seed.php')], { cwd: root, encoding: 'utf8', env }); const m = /^ok db (.+)$/m.exec(sd.stdout || '');
        if (sd.status !== 0 || !m) throw new Error(sd.stderr || sd.stdout); return { dir, env, S: JSON.parse(m[1]) }; };
    const serve = async env => { const port = await new Promise(res => { const s = require('node:net').createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
        const base = `http://127.0.0.1:${port}/`, proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], { cwd: root, env, stdio: 'ignore' });
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        return { base, proc }; };
    const qs = o => Object.entries(o).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
    let small, srv, browser = null;
    try {
        small = mk(false); srv = await serve(small.env);
        const get = async (action, q = {}) => { const r = await fetch(`${srv.base}api.php?action=${action}&${qs(q)}`); return { status: r.status, ...(await r.json()) }; };
        const S = small.S, kioskFile = path.join(small.dir, 'consultation.json');
        await t('serveur : 🧠 sources et documents de Jean, par sorte ; rien pour une personne inconnue ; valeurs piégées refusées (422)', async () => {
            const r = await get('diagram_branches', { what: 'docs', person: S.jean });
            same(r.rows.map(x => [x.t, x.k, x.leaf]), [['source', 'internet', 'Fiche matricule en ligne'], ['source', 'archive', 'État civil de Naves, naissances 1850 — Archives de la Corrèze'], ['media', 'image', 'Portrait de Jean']]);
            same((await get('diagram_branches', { what: 'docs', person: 99999 })).rows, []);
            for (const q of [{ what: 'zzz', person: S.jean }, { what: 'docs' }, { what: 'docs', person: '1 OR 1=1' }, { what: 'docs', person: -4 }]) assert.equal((await get('diagram_branches', q)).status, 422, JSON.stringify(q));
        });
        await t('serveur : en mode consultation, rien sur une vivante (Lucie, Zoé) ; l’arbre léger sans elles, avec la cause des décès', async () => {
            const tr = await get('tresor_tree'); assert.ok(tr.events.some(e => e.cause === 'Fièvre')); assert.ok(tr.people.some(p => p.id === S.lucie));
            fs.writeFileSync(kioskFile, JSON.stringify({ hash: 'x', since: '2026-01-01' }));
            try { const k = await get('tresor_tree'); assert.ok(!k.people.some(p => [S.lucie, S.zoe].includes(p.id)), 'vivantes retirées'); same((await get('diagram_branches', { what: 'docs', person: S.lucie })).rows, []); }
            finally { fs.unlinkSync(kioskFile); }
        });
        await t('serveur : base de 5 000 fiches — l’arbre léger, les documents et chaque calcul en moins de 3 s', async () => {
            const bigDb = mk(true), s2 = await serve(bigDb.env);
            try { const g2 = async (action, q = {}) => { const t0 = Date.now(), r = await fetch(`${s2.base}api.php?action=${action}&${qs(q)}`), j = await r.json(); return [Date.now() - t0, j]; };
                const [ms1, tr] = await g2('tresor_tree'); assert.ok(tr.people.length > 5000); assert.ok(ms1 < 3000, 'tresor_tree ' + ms1);
                const [ms2] = await g2('diagram_branches', { what: 'docs', person: bigDb.S.jean }); assert.ok(ms2 < 3000, 'diagram_branches ' + ms2);
                const [ms3] = await g2('tresor_tree'); assert.ok(ms3 < 3000, 'tresor_tree (gardé) ' + ms3);
                const byId = new Map(tr.people.map(p => [p.id, p])), kids = new Map(); tr.families.forEach(f => [f.a, f.b].filter(Boolean).forEach(x => { if (!kids.has(x)) kids.set(x, []); kids.get(x).push(...f.children); }));
                TREE = { ...tr, byId, kids };
                for (const [k, set] of [['mindmap', { by: 'bplace', among: 'anc', gens: 10 }], ['mindmap', { by: 'moves', among: 'all' }], ['radialbar', { by: 'county' }], ['rings', { by: 'gens', gens: 10 }], ['gantt', { who: 'anc', gens: 10 }]]) {
                    const t0 = Date.now(), r = await run(k, set); assert.ok(r.rows.length > 0, k); assert.ok(Date.now() - t0 < 3000, `${k} ${Date.now() - t0} ms`); }
            } finally { s2.proc.kill(); TREE = tinyTree(); }
        });

        /* ── 3. Navigateur ── */
        let chromium = null, exe = null;
        for (const p of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { ({ chromium } = require(p)); break; } catch (_) { chromium = null; } }
        if (!chromium) console.log('— navigateur : Playwright absent, partie sautée');
        else browser = await chromium.launch(exe ? { executablePath: exe } : {});
        if (browser) for (const [label, vp, dark] of [['1360 px', { width: 1360, height: 950 }, false], ['sombre, 390 px', { width: 390, height: 844 }, true]]) {
            const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, colorScheme: dark ? 'dark' : 'light' }), p = await ctx.newPage(), errors = [];
            p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|tile\.openstreetmap|ERR_/.test(m.text())) errors.push(m.text()); });
            p.on('dialog', d => d.dismiss());
            await p.goto(srv.base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramNouveauxApp && window.LCNDA_EXT?.diagramGraphique, null, { timeout: 30000 }); await p.waitForTimeout(400);
            if (dark) await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; document.documentElement.classList.add('dark'); });
            const shot = async name => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, `branches-${name}-${vp.width}${dark ? '-sombre' : ''}.png`) }); };
            const open = async k => { await p.evaluate(() => document.querySelectorAll('.h-dg-dlg').forEach(d => { if (d.open) d.close(); d.remove(); })); await p.evaluate(k => window.LCNDA_EXT.openDiagramEditor(null, { kind: k }), k); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg');
                await p.click('.h-dg-dlg [data-dg-tab="app"]'); await p.waitForSelector('.h-dg-dlg [data-n6-go]'); };
            const waitDone = () => p.waitForFunction(() => document.querySelector('.h-dg-dlg [data-dg-tab="data"]')?.classList.contains('is-active') || /⚠️/.test(document.querySelector('.h-dg-dlg [data-n6-msg]')?.textContent || ''), null, { timeout: 15000 });
            const done0 = waitDone; const waitDone2 = async () => { await done0(); await p.waitForTimeout(500); const m = await p.$eval('.h-dg-dlg [data-n6-msg]', e => e.textContent).catch(() => ''); assert.doesNotMatch(m, /⚠️/, m); };
            const preview = () => p.$eval('.h-dg-dlg [data-dg-preview] svg', s => s.outerHTML);
            const overflow = () => p.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth);
            await t(`navigateur (${label}) : chaque type — un préréglage « Graphique » appliqué, le dessin depuis l’arbre, sans erreur`, async () => {
                const PRE = { hourglass: 3, gantt: 3, mindmap: 4, radialbar: 4, circlepack: 3, rings: 2 };
                for (const k of KINDS) {
                    await open(k); assert.ok(await p.$('.h-dg-dlg [data-dgg]'), k + ' : menu Graphique');
                    const n = await p.$$eval('.h-dg-dlg [data-dgg] option', o => o.length); assert.ok(n >= 9, `${k} : ${n - 1} préréglages`);
                    await p.selectOption('.h-dg-dlg [data-dgg]', String(PRE[k])); await p.waitForTimeout(150);
                    const set = await p.evaluate(([k, i]) => window.LCNDA_EXT.diagramGraphique.PANELS[k][i][1], [k, PRE[k]]);
                    for (const [sel, v] of Object.entries(set)) assert.equal(await p.$eval('.h-dg-dlg ' + sel, e => e.value), String(v), `${k} ${sel}`);
                    await p.click('.h-dg-dlg [data-n6-go]'); await waitDone2();
                    assert.doesNotMatch(await p.$eval('.h-dg-dlg [data-n6-msg]', e => e.textContent).catch(() => ''), /⚠️/, k);
                    const s = await preview(); assert.doesNotMatch(s, BAD, k); assert.ok(s.length > 800, k); await shot(k);
                    assert.ok(await overflow() <= 1, `${k} : débordement ${await overflow()}`);
                }
            });
            await t(`navigateur (${label}) : 🧠 conjoints et enfants, décédées seulement, sources et documents ; aucun vivant montré`, async () => {
                await open('mindmap'); await p.selectOption('.h-dg-dlg [data-n6="by"]', 'kids'); await p.selectOption('.h-dg-dlg [data-n6="gens"]', '4'); await p.selectOption('.h-dg-dlg [data-n6="alive"]', 'dead');
                await p.click('.h-dg-dlg [data-n6-go]'); await waitDone2(); const s = await preview(); assert.match(s, /Henri MAZAUD/); assert.doesNotMatch(s, /Lucie|Zoé/);
                await open('mindmap'); await p.selectOption('.h-dg-dlg [data-n6="by"]', 'docs'); await p.click('.h-dg-dlg [data-n6-go]'); await waitDone2(); assert.match(await preview(), /Sources : archives/); await shot('docs');
            });
            await t(`navigateur (${label}) : 🧮 « Compter dans ma base » dans les barres en cercle`, async () => {
                await open('radialbar'); await p.click('.h-dg-dlg [data-n6-dgo] summary'); await p.waitForSelector('.h-dg-dlg [data-n6-dgo] [data-dgo="what"]');
                await p.click('.h-dg-dlg [data-n6-dgogo]'); await waitDone2(); const s = await preview(); assert.match(s, /MAZAUD/); assert.doesNotMatch(s, BAD); await shot('dgo');
            });
            // les autres panneaux branchés sur « Ce qu'on compte » (heritage-diagram-options.js : MAPS, wirePeople, countBlock ; cartes-plus7 : trois mesures)
            const openAny = async (k, sel) => { await p.evaluate(() => document.querySelectorAll('.h-dg-dlg').forEach(d => { if (d.open) d.close(); d.remove(); })); await p.evaluate(k => window.LCNDA_EXT.openDiagramEditor(null, { kind: k }), k);
                await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg'); await p.click('.h-dg-dlg [data-dg-tab="app"]'); await p.waitForSelector('.h-dg-dlg ' + sel); };
            const MSG = '.h-dg-dlg [data-cq-msg], .h-dg-dlg [data-dgo-countmsg], .h-dg-dlg [data-n1-msg], .h-dg-dlg [data-dn3-msg]';
            const doneAny = async () => { await p.waitForFunction(m => document.querySelector('.h-dg-dlg [data-dg-tab="data"]')?.classList.contains('is-active') || [...document.querySelectorAll(m)].some(e => /⚠️/.test(e.textContent)), MSG, { timeout: 20000 });
                await p.waitForTimeout(600); const m = await p.$$eval(MSG, l => l.map(e => e.textContent).join(' ')); assert.doesNotMatch(m, /⚠️/, m); const s = await preview(); assert.doesNotMatch(s, BAD); return s; };
            const specOf = () => p.evaluate(() => { const r = document.querySelectorAll('.h-dg-dlg [data-grid="0"] tbody tr').length; return r; });
            await t(`navigateur (${label}) : 🧮 « Compter dans ma base » sous 🎯 barres radiales, 🌞 soleil hiérarchique, 〰️ courbes compactes`, async () => {
                for (const [k, go] of [['radialstack', '[data-dn3-go]'], ['sunhier', '[data-dn3-go]'], ['n1horizon', '[data-n1-go]']]) {
                    await openAny(k, '[data-dgo-count] summary'); const n = await p.$$eval('.h-dg-dlg [data-dgg] option', o => o.length); assert.ok(n >= 7, `${k} : ${n - 1} préréglages`);
                    await p.click('.h-dg-dlg [data-dgo-count] summary');
                    await p.selectOption('.h-dg-dlg [data-dgo-count] [data-dgo="what"]', 'persons');
                    await p.selectOption('.h-dg-dlg [data-dgo-count] [data-dgo="by"]', k === 'n1horizon' ? 'century' : 'last_name');
                    await p.selectOption('.h-dg-dlg [data-dgo-count] [data-dgo="series"]', 'sex');
                    await p.click('.h-dg-dlg [data-dgo-countgo]'); const s = await doneAny(); assert.ok(await specOf() > 0, k); assert.ok(s.length > 800, k); await shot('compter-' + k); }
            });
            await t(`navigateur (${label}) : △ carte à trois chiffres avec trois mesures du catalogue`, async () => {
                await openAny('ternarymap', '[data-cq="mode"]'); await p.selectOption('.h-dg-dlg [data-cq="mode"]', 'ms');
                await p.selectOption('.h-dg-dlg [data-cq="ta"]', 'p_men'); await p.selectOption('.h-dg-dlg [data-cq="tb"]', 'p_women'); await p.selectOption('.h-dg-dlg [data-cq="tc"]', 'p_anc');
                await p.click('.h-dg-dlg [data-cq-go]'); await doneAny(); assert.ok(await specOf() > 0); await shot('ternaire');
            });
            await t(`navigateur (${label}) : 🌸 saisons, ➰ flux et 🚩 drapeaux avec « Ce qu’on compte » (personnes comptées)`, async () => {
                for (const [k, w] of [['seasonsmap', 'p_anc'], ['flowsmap', 'p_men'], ['flagmap', 'p_men']]) {
                    await openAny(k, '.h-dgo-host [data-dgo="what"]'); await p.selectOption('.h-dg-dlg .h-dgo-host [data-dgo="what"]', w);
                    await p.click('.h-dg-dlg [data-cq-go]'); await doneAny(); await shot('mesure-' + k);
                    const o = await p.evaluate(() => window.LCNDA_EXT.diagramsInternals?.current?.()?.o || null).catch(() => null); if (o) assert.ok(o.ev === w || o.mWho === w, k);
                }
            });
            await t(`navigateur (${label}) : un panneau qui avait peu de points de départ en a d’autres, tirés de ses menus`, async () => {
                await openAny('dplhills', '[data-dgg]'); const n = await p.$$eval('.h-dg-dlg [data-dgg] option', o => o.length); assert.ok(n >= 9, 'dplhills : ' + (n - 1) + ' (3 avant)');
                assert.ok(await p.$('.h-dg-dlg [data-dgg] optgroup'), 'le groupe « D’autres réglages du panneau »');
                await p.selectOption('.h-dg-dlg [data-dgg]', String(n - 2)); await p.waitForTimeout(150); assert.ok(await p.$('.h-dg-dlg [data-dgg-hint]:not([hidden])'), 'réglé');
            });
            await t(`navigateur (${label}) : aucune erreur JavaScript`, () => { assert.deepEqual(errors, []); });
            await ctx.close();
        }
    } finally { if (browser) await browser.close(); if (srv) srv.proc.kill(); }
    end();
})().catch(e => { failed++; console.error(e); end(); });
function end() { console.log(`${failed ? '✗' : '✓'} « Depuis l’app » plus riche (sablier, Gantt, carte mentale, barres en cercle, bulles, anneaux) : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
