'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🎨 Quelqu'un qui fait n'importe quoi dans les diagrammes, les carnets et les outils créatifs :
 *     node tests/test-audit-8.js             (tout)
 *     node tests/test-audit-8.js --node      (sans navigateur)
 * Noms fictifs seulement (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..'), JS = path.join(root, 'assets/js'), steps = [];
const step = (name, fn) => steps.push([name, fn]);

/* ───────── les diagrammes, sans navigateur ───────── */
const sandbox = { window: {}, console, setTimeout, clearTimeout, Intl }; vm.createContext(sandbox);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-chiffres.js', 'heritage-diagram-vie.js', 'heritage-diagram-manquants.js', 'heritage-diagram-nouveaux4.js', 'heritage-diagram-logigramme.js', 'heritage-diagram-lot17.js', 'heritage-diagram-plus25.js', 'heritage-diagram-plus40b.js', 'heritage-diagram-pousses.js', 'heritage-diagram-cartes.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), sandbox, { filename: f });
const R = sandbox.window.LCNDA_EXT.diagramRender, draw = (kind, spec, W = 900) => R.svg({ kind, ...spec }, W);
const sane = (svg, what) => { assert.doesNotMatch(svg, /Dessin impossible|NaN|undefined|="-?Infinity/, what); assert.equal(svg.match(/<(?:rect|circle|ellipse)[^>]* (?:width|height|r|rx|ry)="-[\d.]+"/)?.[0], undefined, `${what} : une taille négative`);
    assert.doesNotMatch(svg, /font-size="-/, what); const [, , w, h] = svg.match(/viewBox="([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+)"/).slice(1).map(Number); assert.ok(w > 0 && h > 20, `${what} : cadre ${w} × ${h}`); };
const LONG = 'Très long nom de la famille MAZAUD-LACOMBE de VALOMBRE '.repeat(45);

step('un texte de 2 400 signes collé dans chaque case : le dessin reste immédiat', () => {
    for (const k of ['columns', 'treemap', 'orgchart', 'heatmap', 'bump', 'histogram']) {
        const s = R.KINDS[k].sample(); for (const g of R.KINDS[k].grids) (s[g.key] || []).forEach((r, i) => { for (const c of ['label', 'name', 'role', 'x', 'y']) if (typeof r[c] === 'string' && !(g.cols || []).some(q => q.k === c && q.type === 'number')) r[c] = `${LONG}${i}`; });
        const c0 = process.cpuUsage(); draw(k, s); const c = process.cpuUsage(c0), ms = (c.user + c.system) / 1000;
        assert.ok(ms < 900, `${k} : ${Math.round(ms)} ms de calcul`);
    }
});
step('film d’un classement (les rangs au fil des années) : un nom de 5 000 signes ne le ralentit pas', () => {
    const box = { window: { matchMedia: () => ({ matches: false, addEventListener() {} }) }, document: { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] }, console, setTimeout, clearTimeout, Intl }; vm.createContext(box);
    for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-chiffres.js', 'heritage-diagram-vie.js', 'heritage-diagram-manquants.js', 'heritage-diagram-anime-temps.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), box, { filename: f });
    const Q = box.window.LCNDA_EXT.diagramRender, at = (o, label) => { const s = Q.KINDS.bump.sample(); if (label) s.rows[0].label = label; const c0 = process.cpuUsage(), svg = Q.svg({ kind: 'bump', ...s, o: { ...s.o, ...o } }, 900), c = process.cpuUsage(c0); return [svg, (c.user + c.system) / 1000]; };
    assert.notEqual(at({ __anime: 1850 })[0], at({})[0], 'une image du film'); const [svg, ms] = at({ __anime: 1850 }, LONG.repeat(3).slice(0, 5000)); sane(svg, 'film'); assert.ok(ms < 700, `${Math.round(ms)} ms de calcul`);
});
step('toile d’araignée et pyramide : des noms trop longs sont coupés, le dessin garde sa place', () => {
    for (const k of ['radar', 'pyramid']) { const s = R.KINDS[k].sample(); s.rows.forEach(r => { r.label = `${r.label} ${LONG.slice(0, 200)}`; }); sane(draw(k, s), k); sane(draw(k, s, 360), `${k} 360`); }
});
step('pyramide : des nombres négatifs (la façon de faire d’un tableur) donnent les mêmes barres que les positifs', () => {
    const rows = [1, 2, 3].map(i => ({ label: `${i * 10} ans`, s0: 10 * i, s1: 8 * i })), series = [{ name: 'Hommes' }, { name: 'Femmes' }];
    const bars = s => [...s.matchAll(/<rect x="([-\d.]+)" y="([-\d.]+)" width="([-\d.]+)"/g)].map(m => m[3]);
    const neg = draw('pyramid', { series, rows: rows.map(r => ({ ...r, s0: -r.s0 })) }); sane(neg, 'pyramide');
    assert.deepEqual(bars(neg), bars(draw('pyramid', { series, rows })));
});
step('des nombres énormes et tous pareils : une échelle quand même', () => {
    for (const v of ['1e300', '99999999999999999999', '9007199254740993']) { const t = R.ticks(Number(v), Number(v)); assert.ok(t.hi > t.lo, v); assert.doesNotMatch(draw('scatter', { rows: [{ label: 'a', x: v, y: v }, { label: 'b', x: v, y: v }] }), /NaN/, v); }
    assert.deepEqual([...R.ticks(5, 5).ticks], [5, 5.2, 5.4, 5.6, 5.8, 6]); // les petits nombres : comme avant
});
step('point et figure : des prix de 17 chiffres ne bloquent pas la page', () => {
    const s = R.KINDS.pnf.sample(), normal = draw('pnf', s); assert.match(normal, /class="n4-x"/);
    for (const v of [1e17, 1e300]) { const c0 = process.cpuUsage(); sane(draw('pnf', { ...s, rows: s.rows.map(r => ({ ...r, open: v, close: v, low: v, high: v })) }), `prix ${v}`); const c = process.cpuUsage(c0); assert.ok((c.user + c.system) / 1000 < 900); }
});
step('logigrammes : 150 étapes, ou 300 lignes collées en double, se dessinent sans bloquer la page', () => {
    const time = f => { const c0 = process.cpuUsage(), svg = f(), c = process.cpuUsage(c0); sane(svg, 'logigramme'); return [(c.user + c.system) / 1000, svg]; }, s = R.KINDS.dichokey.sample();
    const chain = n => ({ ...s, rows: Array.from({ length: n }, (_, i) => ({ num: String(i + 1), question: `Question ${i + 1}`, choice1: 'Oui', to1: i + 1 < n ? String(i + 2) : 'Fin', choice2: 'Non', to2: `Réponse ${i + 1}` })) });
    draw('dichokey', s); const [ms, svg] = time(() => draw('dichokey', chain(150))); assert.ok(ms < 4000, `150 étapes : ${Math.round(ms)} ms de calcul`); assert.equal(svg.match(/data-lg-edge="/g).length, 300, 'toutes les flèches y sont');
    const [ms2, svg2] = time(() => draw('dichokey', { ...s, rows: Array.from({ length: 300 }, (_, i) => ({ ...s.rows[i % s.rows.length] })) })); assert.ok(ms2 < 9000, `300 lignes en double : ${Math.round(ms2)} ms de calcul`); assert.doesNotMatch(svg2, /d="M?"/);
});
step('des tranches d’années : une année tapée de travers (« 18500512 ») ne fait pas des millions de tranches', () => {
    for (const k of ['wordtime', 'p25synchro']) for (const year of ['18500512', '1000000000']) { const s = R.KINDS[k].sample(), c0 = process.cpuUsage(), svg = draw(k, { ...s, rows: s.rows.map((r, i) => (i ? r : { ...r, year })) }), c = process.cpuUsage(c0);
        sane(svg, `${k} ${year}`); assert.ok((c.user + c.system) / 1000 < 1500 && svg.length < 3e6, `${k} : ${Math.round((c.user + c.system) / 1000)} ms, ${svg.length} caractères`); }
});
step('cartes : une longitude collée sans sa virgule (« 1987654321 ») ne fait pas des millions de tours', () => {
    const G = sandbox.window.LCNDA_EXT.diagramCartes, view = Object.values(G.MAPS)[0].view, at = lon => ['robinson', 'laea', 'mercator', 'ortho'].map(p => [...G.fitProj(p, view, 600, 400, false).p(lon, 45.1)]), c0 = process.cpuUsage(), far = at(1987654321), c = process.cpuUsage(c0);
    assert.ok((c.user + c.system) / 1000 < 1000, `${Math.round((c.user + c.system) / 1000)} ms de calcul`); assert.ok(far.flat().every(Number.isFinite)); far.flat().forEach((v, i) => assert.ok(Math.abs(v - at(1987654321 % 360).flat()[i]) < .1));
});
step('fils des personnages : une année de fin tapée de travers se dessine quand même', () => {
    const s = R.KINDS.storyline.sample(), g = R.KINDS.storyline.grids.find(x => (s[x.key] || []).some(r => 'to' in r)); assert.ok(g, 'une colonne « à »'); for (const to of ['18500512', '1000000000']) { const c0 = process.cpuUsage(), svg = draw('storyline', { ...s, [g.key]: s[g.key].map((r, i) => (i ? r : { ...r, to })) }), c = process.cpuUsage(c0); sane(svg, `storyline ${to}`); assert.ok((c.user + c.system) / 1000 < 1500 && svg.length < 3e6, `${to} : ${Math.round((c.user + c.system) / 1000)} ms, ${svg.length} caractères`); }
});
step('nuage d’unités : une population entière tapée dans la liste reste un dessin qu’on peut voir, avec son vrai total', () => {
    const s = R.KINDS.unitdots.sample(), g = R.KINDS.unitdots.grids[0], num = g.cols.find(c => c.type === 'number').k, c0 = process.cpuUsage(), svg = draw('unitdots', { ...s, [g.key]: s[g.key].map((r, i) => (i ? r : { ...r, [num]: '36000000' })) }), c = process.cpuUsage(c0);
    sane(svg, 'unitdots'); assert.ok((c.user + c.system) / 1000 < 1500 && svg.length < 3e6, `${svg.length} caractères`); assert.ok(Number(svg.match(/viewBox="[-\d.]+ [-\d.]+ [-\d.]+ ([-\d.]+)"/)[1]) < 20000); assert.match(svg, />3600\d{4}</, 'le vrai total est écrit');
});
step('briques des ancêtres : dix générations sur un petit écran, chaque brique garde une largeur', () => {
    const s = R.KINDS.p25bricks.sample(); for (const [gens, W] of [[10, 900], [8, 360], [10, 360]]) { const svg = draw('p25bricks', { ...s, o: { ...s.o, gens } }, W); sane(svg, `${gens} générations`); assert.equal([...svg.matchAll(/<rect[^>]* width="0(?:\.0)?"/g)].length, 0); }
});
step('registres : des années à l’envers sont remises dans l’ordre', () => {
    const s = R.KINDS.vieregistres.sample(), g = R.KINDS.vieregistres.grids[0], [a, b] = g.cols.map(c => c.k).filter(k => /^(from|to|start|end|y0|y1|a|b)$/.test(k));
    assert.ok(a && b, 'les deux colonnes d’années'); const t = structuredClone(s); t[g.key].forEach(r => { [r[a], r[b]] = [r[b], r[a]]; });
    sane(draw('vieregistres', t), 'registres'); assert.equal(draw('vieregistres', t).match(/<rect/g).length, draw('vieregistres', s).match(/<rect/g).length);
});
step('haltères et pente avec une seule série : la valeur qui manque n’est pas inventée', () => {
    const spec = { series: [{ name: 'Lui' }], rows: [{ label: 'Jean et Marie', s0: '25' }, { label: 'Pierre et Anne', s0: '30' }] };
    const h = draw('dumbbell', spec); assert.doesNotMatch(h, /undefined/); assert.equal((h.match(/<circle/g) || []).length, 2, 'un seul point par ligne');
    assert.match(draw('slope', spec), /Ajoute des lignes avec une valeur/); assert.doesNotMatch(draw('slope', spec), /→ 0/);
});
step('une hauteur négative tapée dans un réglage : la hauteur habituelle', () => {
    for (const k of ['donut', 'halfdonut', 'radar']) { const s = R.KINDS[k].sample(), t = structuredClone(s); s.o = { ...(s.o || {}), height: '' }; t.o = { ...(t.o || {}), height: -50 }; sane(draw(k, t), k); assert.equal(draw(k, t), draw(k, s), k); }
});
step('comptage en bâtons : un nombre énorme s’arrête à « … », un petit reste exact', () => {
    const lines = v => (draw('tally', { rows: [{ label: 'Baptêmes', value: String(v) }] }).match(/<line/g) || []).length;
    assert.equal(lines(23), 23); assert.equal(lines(1850), 1850);
    for (const v of ['1000000000', '1e300']) { const c0 = process.cpuUsage(), s = draw('tally', { rows: [{ label: 'Baptêmes', value: v }] }), c = process.cpuUsage(c0); assert.ok(s.length < 6e6 && (c.user + c.system) / 1000 < 1500, `${v} : ${s.length} octets`); assert.match(s, /…/); }
});
step('tige et feuilles : un nombre énorme dans la liste élargit les tiges au lieu de dessiner des millions de lignes', () => {
    const s = R.KINDS.stemleaf.sample(), normal = draw('stemleaf', s); assert.match(normal, /Exemple : \d+ \| 4 = \d+</);
    for (const v of [36000000, 1e9, 1e300]) { const c0 = process.cpuUsage(), svg = draw('stemleaf', { ...s, rows: [...s.rows, { value: v }] }), c = process.cpuUsage(c0); sane(svg, `valeur ${v}`); assert.ok(svg.length < 400000 && (c.user + c.system) / 1000 < 900, `${v} : ${svg.length} octets`); }
    assert.equal(draw('stemleaf', { ...s, rows: [...s.rows, { value: 140 }] }).match(/Exemple[^<]+/)[0].replace(/\d+/g, 'n'), normal.match(/Exemple[^<]+/)[0].replace(/\d+/g, 'n'), 'un âge un peu grand ne change pas l’échelle');
});
step('nombres collés d’un tableur allemand ou anglais : « 1.234,56 », « 1,234,567 » ; le reste comme avant', () => {
    for (const [t, n] of [['1.234,56', 1234.56], ['1,234.56', 1234.56], ['1,234,567', 1234567], ['1.234.567', 1234567], ['-1.234,5', -1234.5], ['1 234,5', 1234.5], ['1,5', 1.5], ['1,234', 1.234], ['1.234', 1.234], ['12 ans', 12], ['abc', 0], ['', 0], ['12.05.1850', 12.05]]) assert.equal(R.num(t), n, t);
});

/* ───────── les nombres tapés dans les carnets et la vie de famille ───────── */
step('carnets de la vie : « environ 50 » ou « abc » n’est pas un nombre, « 1 234,50 € » en est un', () => {
    const K = require(path.join(JS, 'app-carnets-vie-core.js'));
    for (const t of ['environ 50', 'abc', '1/2', '12.5.3', '.', '-']) assert.equal(K.isNum(t), false, t);
    for (const [t, n] of [['12', 12], ['1,5', 1.5], ['1 234,50 €', 1234.5], ['1.234,50', 1234.5], ['1,234.50', 1234.5], ['−3,5', -3.5], ['3,5 kg', 3.5], ['0', 0]]) { assert.equal(K.isNum(t), true, t); assert.equal(K.num(t), n, t); }
});
step('budget d’une fête : « 200 € » vaut 200 et « environ 200 » est refusé, jamais changé en zéro', () => {
    const php = process.env.PHP_BINARY || 'php', src = fs.readFileSync(path.join(root, 'lib/vie_famille.php'), 'utf8');
    const f = n => src.match(new RegExp(`function ${n}\\([\\s\\S]*?\\n}\\n`))?.[0] || '';
    const code = `${f('vf_num')}${f('vf_amount')} foreach (json_decode(stream_get_contents(STDIN)) as $x) { try { $r[] = vf_amount($x); } catch (RuntimeException $e) { $r[] = 'refus'; } } echo json_encode($r);`;
    const T = [['200', 200], ['200 €', 200], ['1 200', 1200], ['1\u202f200,50', 1200.5], ['1.200,50', 1200.5], ['', 0], [null, 0], [12.5, 12.5], ['environ 200', 'refus'], ['-5', 'refus'], ['99999999999', 'refus']];
    const r = spawnSync(php, ['-r', code], { input: JSON.stringify(T.map(x => x[0])), encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.deepEqual(JSON.parse(r.stdout), T.map(x => x[1]));
});

/* ───────── le studio son : la mémoire ───────── */
class FakeBuffer { constructor({ length, numberOfChannels, sampleRate }) { Object.assign(this, { length, numberOfChannels, sampleRate }); this.d = Array.from({ length: numberOfChannels }, () => new Float32Array(length)); } get duration() { return this.length / this.sampleRate; } getChannelData(c) { return this.d[c]; } copyToChannel(a, c, o = 0) { this.d[c].set(a, o); } }
const soundEngine = () => { const w = { window: {}, console, setTimeout, clearTimeout, AudioBuffer: FakeBuffer, document: { addEventListener() {} }, navigator: {} }; w.window.AudioBuffer = FakeBuffer; vm.createContext(w); vm.runInContext(fs.readFileSync(path.join(JS, 'heritage-audio-engine.js'), 'utf8'), w, { filename: 'heritage-audio-engine.js' }); return w.window.LCNDA_EXT.audioEngine; };
step('studio son : vingt réglages d’affilée sur une longue cassette ne gardent pas une copie du son à chaque fois', async () => {
    const E = soundEngine(), b = new FakeBuffer({ length: 4000, numberOfChannels: 2, sampleRate: 8000 }), one = 4000 * 2 * 4, cache = new Map(), kept = () => [...cache.values()].reduce((n, x) => n + x.length * x.numberOfChannels * 4, 0);
    const turn = async n => { for (let i = 0; i < n; i++) await E.renderRack(b, [{ type: 'gain', params: { db: i / 10 } }], { cache, source: b }); };
    await turn(20); assert.equal(cache.size, 12, 'un son court : douze étapes, comme avant');
    E.KEEP_BYTES = one * 3.5; cache.clear(); await turn(20); assert.ok(cache.size >= 1 && kept() <= E.KEEP_BYTES, `${cache.size} copies gardées`);
    E.KEEP_BYTES = one / 2; cache.clear(); await turn(5); assert.equal(cache.size, 1, 'un son plus lourd que la limite : la dernière étape seulement');
});
step('studio son : ↶ garde les dernières étapes quand les sons deviennent lourds, et toutes quand le son ne change pas', () => {
    const E = soundEngine(), mk = () => new FakeBuffer({ length: 1000, numberOfChannels: 1, sampleRate: 8000 }), one = 4000; E.KEEP_BYTES = one * 3;
    const h = Array.from({ length: 30 }, (_, i) => ({ i, base: mk() })); E.trimHist(h, x => x.base); assert.deepEqual(h.map(x => x.i), [27, 28, 29]);
    E.KEEP_BYTES = one / 4; E.trimHist(h, x => x.base); assert.deepEqual(h.map(x => x.i), [28, 29], 'on peut toujours annuler une fois');
    const same = mk(), k = Array.from({ length: 40 }, (_, i) => ({ i, base: same })); E.trimHist(k, x => x.base); assert.equal(k.length, 40, 'des réglages sur le même son ne pèsent rien');
    const cutThenSet = [{ base: mk() }, { base: same }, { base: same }, { base: same }]; E.trimHist(cutThenSet, x => x.base); assert.equal(cutThenSet.length, 4, 'une coupe puis des réglages : la coupe s’annule encore');
});

/* ───────── la carte libre exportée en page web ───────── */
step('carte exportée avec sa frise : une année tapée de travers (18500512) ne fait pas des centaines de milliers d’images', () => {
    const w = { window: {}, console, setTimeout, clearTimeout, Intl, document: { addEventListener() {}, documentElement: {}, querySelectorAll: () => [] }, navigator: {} }; vm.createContext(w); vm.runInContext(fs.readFileSync(path.join(JS, 'heritage-carte-libre-export.js'), 'utf8'), w);
    const ext = w.window.LCNDA_EXT, X = Object.values(ext).find(x => x?.timeFrames); let n = 0; ext.carteLibre = { renderSync: () => { if (++n > 3000) throw new Error('plus de 3 000 images'); return '<svg><defs></defs><g data-cl-layer="a"></g></svg>'; } };
    const frames = ys => { n = 0; return X.timeFrames({ layers: [{ id: 'a', type: 'points' }] }, { a: { type: 'FeatureCollection', features: ys.map(year => ({ type: 'Feature', properties: { year }, geometry: { type: 'Point', coordinates: [1.77, 45.27] } })) } }).frames; };
    const f = frames([1700, 1990]); assert.equal(f.length, 30); assert.equal(f.at(-1).y, 1990); assert.ok(frames([1850, 18500512]).length < 500); assert.ok(frames([1, 1e9]).length < 500);
});

/* ───────── « ↶ Annuler » dans un message : jamais autre chose que ce qui est écrit ───────── */
/** la fonction « undoable » d'un atelier, sortie de son fichier et branchée sur un faux historique (S.steps : les états, S.pos : où on est) */
const undoableOf = file => {
    const src = fs.readFileSync(path.join(JS, file), 'utf8'), a = src.search(/(?:const undoable = |^ {8}undoable\()/m); assert.ok(a > 0, `${file} : pas de garde sur « ↶ Annuler »`);
    let code = src.slice(a).trimStart(), i = code.startsWith('const') ? code.indexOf('=>') : code.indexOf(')'), d = 0; do { i++; if (code[i] === '{') d++; else if (code[i] === '}') d--; } while (d || code[i] !== '}');
    code = code.startsWith('const') ? code.slice('const undoable = '.length, i + 1) : `function ${code.slice(0, i + 1)}`;
    const S = { steps: [{ n: 0 }], pos: 0, toast: null, past: [] }, go = k => { S.past = k < S.pos ? S.past.slice(0, k - S.pos) : [...S.past, {}]; S.pos = k; }, el = { isConnected: true }; // past : la carte libre garde les états d'avant, un nouvel objet à chaque geste
    const ctx = { A: () => ({ undoToast: (m, o) => { S.toast = o; } }), T: x => x, i18n: x => x, toast: () => {}, dl: el, dlg: el, el, openings: 1, me: 1, histTimer: 0, record: () => {}, restore: go, goHist: go, undoTo: go, undo: () => go(S.pos - 1), redo: () => go(S.pos + 1), travel: n => go(S.pos + n),
        get history() { return S.steps; }, get timeline() { return S.steps; }, get hist() { return file === 'heritage-carte-libre.js' ? S.past : S.steps; }, get hi() { return S.pos; }, get hpos() { return S.pos; }, get pos() { return S.pos; } };
    const ed = { get site() { return S.steps[S.pos]; }, pageIdx: 0, closed: false, hist: { commit: () => {} }, undo: ctx.undo, redo: ctx.redo };
    const fn = new Function('ctx', `with (ctx) { return (${code}); }`)(ctx);
    return { S, say: () => fn.call(ed, 'Calque supprimé'), act: (n, cap = 99) => { S.steps = [...S.steps.slice(0, S.pos + 1), { n }]; S.past = [...S.past, {}]; if (S.steps.length > cap) { S.steps.shift(); S.past.shift(); } S.pos = S.steps.length - 1; }, back: ctx.undo, at: () => S.steps[S.pos].n };
};
step('« ↶ Annuler » d’un message : défait ce qui est écrit, ou dit que d’autres changements ont suivi (jamais autre chose)', async () => {
    for (const f of ['heritage-vector.js', 'heritage-house.js', 'heritage-studio.js', 'heritage-layout.js', 'heritage-studio-av.js', 'heritage-audio-studio.js', 'heritage-carte-libre.js', 'heritage-site-web.js']) {
        const no = async u => assert.rejects(async () => u.S.toast.undo(), /d’autres changements ont suivi/, f);
        let u = undoableOf(f); u.act(1); u.act('supprimé'); u.say(); await u.S.toast.undo(); assert.equal(u.at(), 1, `${f} : tout de suite`);
        if (u.S.toast.redo) { await u.S.toast.redo(); assert.equal(u.at(), 'supprimé', `${f} : ↷`); }
        u = undoableOf(f); u.act('supprimé'); u.say(); u.act('déplacé'); await no(u); assert.equal(u.at(), 'déplacé', `${f} : un autre geste après`);
        u = undoableOf(f); u.act('supprimé'); u.say(); u.back(); u.act('déplacé'); await no(u); assert.equal(u.at(), 'déplacé', `${f} : ⌘Z, puis un autre geste`);
        u = undoableOf(f); for (let i = 1; i < 6; i++) u.act(i, 6); u.act('supprimé', 6); u.say(); u.act('déplacé', 6); await no(u); assert.equal(u.at(), 'déplacé', `${f} : l’historique est plein`);
    }
});

step('site web, réglages changés en plusieurs pas : « ↶ Annuler » remet l’avant, sauf si ces réglages ont changé depuis', () => {
    const src = fs.readFileSync(path.join(JS, 'heritage-site-web.js'), 'utf8').match(/\n        (undoPart\(text, get, put, before\) \{[\s\S]*?\n        \})\n/)[1]; let toast = null;
    const ed = vm.runInNewContext(`({${src}})`, { A: () => ({ undoToast: (t, o) => { toast = o; } }), i18n: x => x, JSON, Error }); let v = { a: 1 }; const put = x => { v = x; }, say = b => ed.undoPart('Réglages changés', () => v, put, b);
    v = { a: 2 }; say({ a: 1 }); toast.undo(); assert.equal(v.a, 1); toast.redo(); assert.equal(v.a, 2); toast.undo(); assert.deepEqual({ ...toast.undo() }, { already: true });
    v = { a: 2 }; say(undefined); v = { a: 3 }; assert.throws(() => toast.undo(), /d’autres changements ont suivi/); assert.equal(v.a, 3); v = { a: 2 }; toast.undo(); assert.equal(v, undefined);
    v = { a: 2 }; say({ a: 1 }); ed.closed = true; assert.throws(() => toast.undo(), /Le site est fermé/); assert.equal(v.a, 2);
});
/** UI.undoOnly (app-ui.js) : reprendre un seul geste quand d'autres ont suivi */
const undoOnly = new Function('i18n', `return (${fs.readFileSync(path.join(JS, 'app-ui.js'), 'utf8').match(/UI\.undoOnly = (function only\([\s\S]*?\n {4}\});/)[1]})`)(x => x), copy = v => JSON.parse(JSON.stringify(v));
step('Carte, mes couches : « ↶ Annuler » d’un point ne reprend que lui, le point posé juste après reste', async () => {
    const src = fs.readFileSync(path.join(JS, 'heritage-cartes-outils.js'), 'utf8').match(/async function changeLayer\([\s\S]*?\n {4}\}\n/)[0], L = { list: [{ id: 1, name: 'Ma couche', color: '#d9480f', visible: true, features: [] }] }, said = []; let n = 0;
    const change = new Function('ctx', `with (ctx) { return (${src}); }`)({ L, clone: copy, layerById: id => L.list.find(l => l.id === id), redraw() {}, closePop() {}, toast() {}, i18n: x => x, UI: () => ({ undoOnly }), A: () => ({ undoToast: (m, o) => said.push(o) }), saveLayer: async l => (L.list[0] = { ...copy(l), updated_at: String(++n) }) });
    const pt = name => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [1.77, 45.27] }, properties: { kind: 'point', name } }), names = () => L.list[0].features.map(f => f.properties.name);
    await change(1, l => l.features.push(pt('Moulin')), 'a'); await change(1, l => l.features.push(pt('Lavoir')), 'b');
    await said[0].undo(); assert.deepEqual(names(), ['Lavoir']); await said[0].redo(); assert.deepEqual(names(), ['Moulin', 'Lavoir']);
    L.list[0].visible = false; await said[1].undo(); assert.deepEqual([names(), L.list[0].visible], [['Moulin'], false]);
    await change(1, l => { l.features[0].properties.name = 'Moulin de VALOMBRE'; }, 'c'); await assert.rejects(async () => said[0].undo(), /d’autres changements ont suivi/); assert.deepEqual(names(), ['Moulin de VALOMBRE']);
});
step('diagrammes, couleur fixée par nom et modèles de zoom : « ↶ Annuler » ne défait pas ceux choisis juste après', () => {
    const store = {}, said = [], w = { window: {}, console, setTimeout, clearTimeout, Intl, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } }, document: { addEventListener() {}, querySelectorAll: () => [], documentElement: { classList: { contains: () => false }, dataset: {} }, body: { classList: { contains: () => false } } }, navigator: {}, addEventListener() {} };
    Object.assign(w.window, { LCNDA_APP: { undoToast: (m, o) => said.push(o), toast() {} }, LCNDA_UI: { undoOnly }, localStorage: w.localStorage, document: w.document, addEventListener() {} }); vm.createContext(w); for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-perso-plus.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), w, { filename: f });
    const ext = w.window.LCNDA_EXT, on = {}, spec = { kind: 'columns', o: {} }, host = { dataset: { dgppName: '' }, contains: () => true, addEventListener: (k, f) => (on[k] = on[k] || []).push(f) }, api = { spec: () => spec, changed() {} }, P = ext.diagramPersoPlus, names = () => copy(P.named());
    ext.diagramPersoExtra.find(x => x.bind).bind(host, api, undefined);
    const pick = (name, value) => { const t = { value, dataset: {}, matches: () => false, hasAttribute: a => a === 'data-dgpp-ncol', closest: q => (q === '[data-dgpp-name]' ? { dataset: { dgppName: name } } : null) }; on.change[0]({ type: 'change', target: t }); };
    pick('DURAND', '#ff0000'); pick('MAZAUD', '#0000ff'); assert.deepEqual(names(), { DURAND: '#ff0000', MAZAUD: '#0000ff' }); said[0].undo(); assert.deepEqual(names(), { MAZAUD: '#0000ff' });
    const src = fs.readFileSync(path.join(JS, 'heritage-diagram-cartes.js'), 'utf8'); assert.doesNotMatch(src, /undo: \(\) => \{ writeZoomTemplates\(before\)/);
    let list = []; const back = new Function('window', 'zoomTemplates', 'writeZoomTemplates', `${src.match(/\n {4}const backZoomTemplates = [^\n]+/)[0]}\nreturn backZoomTemplates;`)(w.window, () => copy(list), x => { list = x; }); list = [{ id: 'a' }, { id: 'b' }]; back([{ id: 'a' }], []); assert.deepEqual(list, [{ id: 'b' }]);
});
step('fiche d’un spectacle : « ↶ Annuler » d’un geste garde ce qui a été écrit depuis dans la fiche', async () => {
    const src = fs.readFileSync(path.join(JS, 'heritage-scene.js'), 'utf8').match(/SC\.saveWithUndo = (async \(C, it, data, msg\) => \{[\s\S]*?\n {4}\});/)[1], it = { id: 5, kind: 'artwork', data: { skind: 'concert', notes: '', setlist: [{ t: 'item', txt: 'Bourrée' }] } }; let said = null;
    const C = { store: { get: () => it }, reload: async () => {}, paint() {} }, keep = new Function('ctx', `with (ctx) { const SC = {}; return SC.saveWithUndo = ${src}; }`)({ U: { clone: copy }, ART: { saveItem: async (st, k, id, d) => { it.data = copy(d); } }, window: { LCNDA_UI: { undoOnly } }, A: () => ({ toast() {}, undoToast: (m, o) => { said = o; } }) });
    await keep(C, it, { ...copy(it.data), skind: 'bal', setlist: [...it.data.setlist, { t: 'item', txt: 'Valse' }] }, 'Ce soir devient : bal'); it.data = { ...it.data, notes: 'Chez les VALOMBRE' };
    await said.undo(); assert.deepEqual(it.data, { skind: 'concert', notes: 'Chez les VALOMBRE', setlist: [{ t: 'item', txt: 'Bourrée' }] }); await said.redo(); assert.equal(it.data.skind, 'bal'); assert.equal(it.data.notes, 'Chez les VALOMBRE'); assert.equal(it.data.setlist.length, 2);
});
step('tableaux : « poser du panier » sans rien pouvoir poser rend le bouton, au lieu de le laisser grisé', async () => {
    const src = fs.readFileSync(path.join(JS, 'heritage-boards.js'), 'utf8').match(/\[data-bd-bkput\]'\)\?\.addEventListener\('click', (async e => \{[\s\S]*?\n {12}\})\);/)[1], btn = { disabled: false }, ev = { currentTarget: btn };
    const run = new Function('ctx', `with (ctx) { return (${src}); }`)({ bk: { items: [{ id: 1 }] }, picked: new Set([1]), K: {}, toast() {}, i18n: x => x, placeCx: async () => { ev.currentTarget = null; return null; }, close() { throw new Error('fermé'); } });
    await run(ev); assert.equal(btn.disabled, false);
});
step('atelier de niveaux : « ↶ Annuler » cliqué après avoir quitté l’atelier ne se dessine pas sur la page qu’on lit', () => {
    const store = {}, said = [], w = { window: {}, console, setTimeout, clearTimeout, Intl, AbortController, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } }, document: { body: { classList: { contains: () => false } }, documentElement: { classList: { contains: () => false } }, createElement: () => ({ className: '', innerHTML: '', querySelector: () => ({ addEventListener() {} }), appendChild() {} }), addEventListener() {} } };
    Object.assign(w.window, { localStorage: w.localStorage, document: w.document, LCNDA_APP: { undoToast: (m, o) => said.push(o), toast() {}, empty: String } }); w.globalThis = w; vm.createContext(w); for (const f of ['app-jeu-atelier-niveaux-moteur.js', 'app-jeu-atelier-niveaux.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), w, { filename: f });
    const lv = { uid: 'abcdefgh', part: 1, w: 7, h: 5, name: 'Le grenier de VALOMBRE', d: '#######' + '#     #'.repeat(3) + '#######', o: ' '.repeat(35), x: {}, recs: [] }; store['genealogie-cartons-mes-niveaux'] = JSON.stringify({ v: 1, me: '', list: [lv] });
    const on = [], ws = { innerHTML: '', isConnected: true, contains: () => true, querySelectorAll: () => [], querySelector: q => (q === '.atn' && ws.innerHTML.includes(' atn"') ? {} : null), addEventListener: (k, f) => on.push(f) }, AT = w.window.LCNDA_ATELIER_NIVEAUX, saved = () => JSON.parse(store['genealogie-cartons-mes-niveaux']).list.length;
    assert.equal(AT.open(ws, {}, 'mes'), true); const b = { dataset: { atnR: 'del' }, closest: q => (q === 'button' ? b : { dataset: { uid: 'abcdefgh' } }) }; on.at(-1)({ target: b }); assert.equal(saved(), 0);
    ws.innerHTML = '<p>Une autre page</p>'; said[0].undo(); assert.equal(ws.innerHTML, '<p>Une autre page</p>'); assert.equal(saved(), 1, 'le niveau est bien revenu');
    AT.open(ws, {}, 'mes'); on.at(-1)({ target: b }); said[1].undo(); assert.match(ws.innerHTML, /Le grenier de VALOMBRE/, 'dans l’atelier, il se redessine');
});
step('Carte, options créées : « ↶ Annuler » ne touche pas aux options cochées ou changées depuis', () => {
    const file = fs.readFileSync(path.join(JS, 'heritage-carte-options-plus.js'), 'utf8'), a = file.indexOf('    /** ↶ : ce geste seulement'), b = file.indexOf('    const newId = ', a), said = []; assert.ok(a > 0 && b > a); let list = ['a', 'b', 'c'].map(id => ({ id, name: `Option ${id}`, on: false, conds: [] })), n = 0;
    const F = new Function('ctx', `with (ctx) { ${file.slice(a, b)}; return { remove, duplicate }; }`)({ customs: () => copy(list), setCustoms: l => { list = copy(l); }, after() {}, reside() {}, T: x => x, newId: () => `n${++n}`, undoToast: (m, o) => said.push(o), UI: () => ({ undoOnly }) }), state = () => list.map(x => x.id + (x.on ? '+' : '')).join(' ');
    F.remove('a'); list.find(x => x.id === 'b').on = true; said[0].undo(); assert.equal(state(), 'a b+ c');
    F.duplicate('c'); assert.equal(state(), 'a b+ c n1'); list.find(x => x.id === 'c').on = true; list.push({ id: 'z', name: 'Créée après', on: true, conds: [] }); said[1].undo(); assert.equal(state(), 'a b+ c+ z+');
    assert.doesNotMatch(file, /undo: \(\) => \{ setCustoms\(before\)/); // « créée » et « modifiée » : la même règle
});
step('maison : une taille tapée de travers (« 1000000000 ») ne fige pas la page, ni à la frappe, ni quand la maison est rouverte', () => {
    const file = fs.readFileSync(path.join(JS, 'heritage-house.js'), 'utf8'), el = () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, append() {}, appendChild() {}, setAttribute() {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] });
    const win = { LCNDA_EXT: {}, LCNDA_APP: {}, LCNDA_UI: {}, LCNDA_I18N: { t: x => x }, addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) }, noStore = { getItem: () => null, setItem() {} }; win.window = win;
    const box = vm.createContext({ window: win, document: { createElement: el, head: el(), body: el(), documentElement: { ...el(), lang: 'fr' }, addEventListener() {}, querySelector: () => null, getElementById: () => null, querySelectorAll: () => [] }, localStorage: noStore, navigator: { userAgent: '', language: 'fr' }, console, setTimeout, clearTimeout, Intl, URL, CSS: { escape: x => x } });
    const at = file.indexOf('    const H_FREE = '), clean = new Function(`${file.slice(at, file.indexOf('    /* ═════════ L\'éditeur', at))}; return { cleanHouse, sized: typeof sized === 'function' ? sized : v => v };`)(); assert.ok(at > 0);
    const back = clean.cleanHouse({ floors: [{ height: 1e9, items: [{ kind: 'cloture', w: 1e9, d: '1000000000', h: 120, x: 5e8 }, { kind: 'lit', w: 140.5, d: 190, h: 55 }] }], meta: { census: [123456789] } });
    assert.deepEqual(back.floors[0].items.map(i => [i.w, i.d, i.h]), [[100000, 100000, 120], [140.5, 190, 55]]); assert.equal(back.floors[0].height, 100000); assert.equal(back.meta.census[0], 123456789, 'les numéros ne sont pas des tailles');
    assert.equal(clean.sized(1e9, 'w'), 100000); assert.equal(clean.sized(80, 'h'), 80); assert.ok((file.match(/\bsized\(Number\(v\)/g) || []).length >= 3, 'à la frappe aussi : objet, hauteur, étage');
    for (const f of ['heritage-house.js', 'heritage-house-lib.js', 'heritage-house-more.js', 'heritage-house-plus.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), box, { filename: f });
    const H = win.LCNDA_EXT, time = f => { const c = process.cpuUsage(), out = f(), d = process.cpuUsage(c); return [out, (d.user + d.system) / 1000]; };
    /* les combles : la surface « Carrez » d'une pièce de 1 km ; les vraies pièces gardent le même chiffre */
    const attic = (W, D) => { const p = [[0, 0], [W, 0], [W, D], [0, D]], f = { id: 'f', level: 1, height: 250, wallT: 20, knee: 60, attic: true, walls: p.map((a, i) => ({ id: `w${i}`, a, b: p[(i + 1) % 4], t: 20 })), rooms: [{ id: 'r', pts: p, name: 'Grenier' }], items: [], openings: [], dims: [], labels: [] }; return [{ floors: [f], roof: { on: true, shape: 'gable', pitch: 40, over: 35 } }, f]; };
    const [h1, f1] = attic(1200, 900), s1 = H.housePlus.roomSurfaces(h1, f1, f1.rooms[0]); assert.equal(Math.round(s1.carrez), 744000); assert.equal(Math.round(s1.hmin * 10), 642); assert.equal(H.housePlus.lowZones(h1, f1).length, 14);
    const [h2, f2] = attic(1e9, 1e9), [, ms] = time(() => [H.housePlus.roomSurfaces(h2, f2, f2.rooms[0]), H.housePlus.lowZones(h2, f2)]); assert.ok(ms < 9000, `${Math.round(ms)} ms de calcul`);
    /* les meubles dessinés lame par lame, à la plus grande taille possible */
    for (const kind of ['cloture', 'haie', 'paravent', 'escalier', 'n_bookcase']) { const [svg, t] = time(() => H.houseInternals.sym2d({ kind, w: clean.sized(1e7, 'w'), d: clean.sized(1e7, 'd'), h: 100 })); assert.ok(svg.length > 50 && svg.length < 5e6, `${kind} : ${svg.length} signes`); assert.ok(t < 2000, `${kind} : ${Math.round(t)} ms`); }
});
/* ───────── le film, les flux de cartes, la copie ───────── */
const cut = (f, from, to) => { const src = fs.readFileSync(path.join(JS, f), 'utf8'), a = src.indexOf(from), b = src.indexOf(to, a); assert.ok(a > 0 && b > a, `${f} : ${from}`); return src.slice(a, b); };
step('film : un âge maximum ou une année tapés de travers ne bloquent pas la page, et un film normal ne change pas', () => {
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), make = (name, end) => new Function('clamp', `${cut('heritage-anim-render.js', `    function ${name}(`, end)}; return ${name};`)(clamp);
    const pyramid = make('pyramidData', '    /** 📈'), warp = make('makeWarp', '    /** la caméra'), people = [1, 2, 3, 4].map(i => ({ g: i % 2 ? 'm' : 'f', by: 1800 + i * 9, dy: 1860 + i * 9 }));
    const c0 = process.cpuUsage(), P = pyramid({ people }, { step: 5, maxAge: 1000000000 }), w = warp(1800, 18500512, [1850, 1860, 1900], .55), c = process.cpuUsage(c0);
    assert.ok(P.bands <= 200, `${P.bands} tranches`); assert.equal(pyramid({ people }, { step: 5, maxAge: 100 }).bands, 20); assert.equal(pyramid({ people }, { step: 1, maxAge: 120 }).bands, 120);
    assert.equal(w.length, 101); assert.ok(w.every(Number.isFinite) && w[0] === 1800 && Math.round(w[100]) === 18500512); assert.ok((c.user + c.system) / 1000 < 1500);
    const n = warp(1800, 1900, [1810, 1811, 1812, 1890], .55); assert.ok(n.every((y, i) => !i || y >= n[i - 1])); assert.equal(n[0], 1800); assert.ok(Math.abs(n[100] - 1900) < 1e-6);
});
step('film abîmé (la liste des scènes est vide, nulle, ou contient autre chose que des scènes) : il s’ouvre avec ce qui se lit', () => {
    const line = fs.readFileSync(path.join(JS, 'heritage-anim-studio.js'), 'utf8').match(/P\.data\.scenes = (\(Array\.isArray\(P\.data\.scenes\)[^;]*);/)[1], read = scenes => new Function('P', `return ${line}`)({ data: { scenes } });
    for (const bad of [null, undefined, 'abc', 5, {}]) assert.deepEqual(read(bad), []); assert.deepEqual(read([null, { type: 'title' }, 'x', 4]), [{ type: 'title' }]);
});
step('carte, flux d’un service : un zoom absurde annoncé par le service ne fait pas chercher des tuiles sans fin', () => {
    const w = { window: {}, console, URL }; w.globalThis = w; vm.createContext(w); vm.runInContext(fs.readFileSync(path.join(JS, 'heritage-carte-donnees-core.js'), 'utf8'), w, { timeout: 20000 });
    const K = Object.values(w.window.LCNDA_EXT || w.LCNDA_EXT).find(x => x?.readTileJson), read = minzoom => K.readTileJson({ tiles: ['https://exemple.test/{z}/{x}/{y}.pbf'], minzoom, maxzoom: 14 }, 'https://exemple.test/t.json');
    for (const z of [1000, 100000, -4]) { const m = read(z), zoom = K.pickZoom([1.4, 45, 1.9, 45.4], { min: m.minzoom, max: m.maxzoom, tiles: 16 }); assert.ok(zoom >= 0 && zoom <= 30, String(zoom)); w.K = K; w.z = zoom; vm.runInContext('K.tilesOf([1.4, 45, 1.9, 45.4], z, 24)', w, { timeout: 4000 }); }
    assert.equal(read(5).minzoom, 5); assert.equal(read('abc').minzoom, 0);
});
step('« copié » n’est dit que si c’est copié ; jamais de fenêtre du navigateur pour recopier à la main', async () => {
    const said = [], src = cut('heritage-studio-av.js', '        const copyOut = async', '        const chaptersText');
    for (const [ok, want] of [[true, ['Chapitres copiés.', undefined]], [false, ['Copie impossible ici.', 'error']], [undefined, ['Copie impossible ici.', 'error']]]) {
        const window = ok === undefined ? {} : { LCNDA_UI: { colors: { copyText: async () => ok } } }; await new Function('window', 'toast', `${src}; return copyOut;`)(window, (...a) => said.push(a))('0:00 Début', 'Chapitres copiés.'); assert.deepEqual(said.pop(), want);
    }
    for (const f of ['heritage-studio-av.js', 'heritage-retouch-outils.js', 'app-jeu-echecs.js', 'heritage-diagram-description.js', 'heritage-diagram-perso-plus.js', 'heritage-studio.js', 'heritage-successoral-plus2.js', 'heritage-vector.js']) {
        const s = fs.readFileSync(path.join(JS, f), 'utf8'); assert.doesNotMatch(s, /navigator\.clipboard\?\.writeText/, `${f} : le presse-papiers n’existe pas depuis un autre appareil`); assert.match(s, /colors\?\.copyText/, f); assert.doesNotMatch(s, /[^.\w]prompt\(/, f);
    }
});
/* ───────── les fichiers vidéo et GIF ───────── */
const exportOf = () => { let cur = 0, peak = 0; const sb = { console, TextEncoder, Uint8Array, Uint8ClampedArray, Uint16Array, Uint32Array, Float32Array, DataView, Math, Number, Map, Set, Intl, DOMException, setTimeout, Blob: class { constructor(p) { this.p = p; } }, LCNDA_EXT: {} }; sb.window = sb;
    const shot = c => { const d = new Uint8ClampedArray(c.width * c.height * 4); for (let i = 0; i < d.length; i++) d[i] = ((i >> 4) * 7 + cur * (3 + (i & 3) * 5)) & 255; peak = Math.max(peak, process.memoryUsage().arrayBuffers); return { data: d }; };
    sb.document = { createElement: () => ({ width: 0, height: 0, getContext() { return { clearRect() {}, getImageData: () => shot(this) }; } }) };
    sb.LCNDA_EXT.animRender = { totalDur: p => p.dur, prepare: async () => {}, drawFrame: async (g, p, t) => { cur = Math.round(t * 10); } }; vm.createContext(sb); vm.runInContext(fs.readFileSync(path.join(JS, 'heritage-anim-export.js'), 'utf8'), sb);
    return { X: sb.LCNDA_EXT.animExport, draw: async (g, t) => { cur = Math.round(t * 10); }, peak: () => { const p = peak; peak = 0; return p; } }; };
step('vidéo MP4 : un film d’une heure avec le son s’écrit (avant : arrêt à la dernière seconde dès une demi-heure)', () => {
    const { X } = exportOf(), d = new Uint8Array(3), film = min => X.mp4({ w: 640, h: 360, fps: 25, frames: Array.from({ length: min * 1500 }, (_, i) => ({ data: d, ts: i, key: i % 60 === 0 })), avcC: new Uint8Array(8), audio: { frames: Array.from({ length: Math.round(min * 60 * 48000 / 1024) }, () => d), asc: Uint8Array.from([0x11, 0x90]), sr: 48000, ch: 2 } });
    assert.ok(film(60).length > 2.8e6); assert.equal(require('node:crypto').createHash('md5').update(film(1)).digest('hex'), 'f0bd09d4f5e03de67b2391470570bf16', 'un film court : le même fichier qu’avant');
});
step('GIF d’un film : les images ne restent pas toutes en mémoire, et le fichier est le même', async () => {
    const { X, draw, peak } = exportOf(), all = Array.from({ length: 400 }, (_, k) => { const d = new Uint8ClampedArray(160 * 90 * 4); for (let i = 0; i < d.length; i++) d[i] = ((i >> 4) * 7 + k * (3 + (i & 3) * 5)) & 255; return d; }), whole = Buffer.from(X.gif({ w: 160, h: 90, frames: all, delay: 10 })); all.length = 0;
    for (const make of [() => X.makeGif({ scenes: [{}], dur: 40 }, { W: 160, H: 90, fps: 10 }), () => X.encodeFrames({ W: 160, H: 90, fps: 10, total: 40, format: 'gif', draw })]) { peak(); const m0 = process.memoryUsage().arrayBuffers, r = await make(); assert.ok(Buffer.from(r.blob.p[0]).equals(whole), 'le même fichier'); assert.ok(peak() - m0 < 20e6, `mémoire des images : ${Math.round((peak() - m0) / 1e6)} Mo`); }
});
step('carte libre : un calque qui ne se charge pas ne fait plus redessiner la carte (ni appeler le serveur) sans fin', async () => {
    const quiet = { error() {}, log() {}, warn() {} }, noop = () => {}; let asked = 0;
    const sb = { window: {}, console: quiet, setTimeout, clearTimeout, setInterval, clearInterval, Intl, Math, JSON, Date, Promise, TextDecoder, TextEncoder, Blob, Response, document: { addEventListener: noop, documentElement: { lang: 'fr', dataset: {}, classList: { contains: () => false } }, querySelector: () => null, querySelectorAll: () => [] }, localStorage: { getItem: () => null, setItem: noop } };
    Object.assign(sb.window, { LCNDA_APP: { api: async () => { asked++; await new Promise(r => setTimeout(r, 5)); throw new Error('Introuvable.'); }, state: {} }, LCNDA_EXT: {}, document: sb.document, localStorage: sb.localStorage, addEventListener: noop }); vm.createContext(sb);
    const src = fs.readFileSync(path.join(JS, 'heritage-carte-libre.js'), 'utf8'); for (const [f, code] of [['heritage-diagrams-render.js'], ['heritage-carte-libre.js', src.replace('const carteLibre = {open,', 'const carteLibre = {loadLayer, open,')], ['heritage-cartes-separees.js']]) vm.runInContext(code || fs.readFileSync(path.join(root, 'assets/js', f), 'utf8'), sb, { filename: f });
    const C = sb.window.LCNDA_EXT.carteLibre, a = src.indexOf('function drawMap('), b = src.indexOf('\n', src.indexOf('drawT = setTimeout(', a)); assert.equal(typeof C.loadLayer, 'function'); assert.ok(a > 0 && b > a);
    for (const [quoi, layer] of [['lignes rangées introuvables', { store: { set: 999999, map: 0 } }], ['source qui n’existe plus', { source: 'nexistepas' }]]) {
        const spec = C.normalize({ title: 'Essai', layers: [{ id: 'a1', type: 'points', name: 'Lieux', ...layer }] }), el = { isConnected: true }; let draws = 0; asked = 0;
        const mapBox = { innerHTML: '', style: {}, querySelector: () => ({ getAttribute: () => (/data-cl-pending="([^"]*)"/.exec(mapBox.innerHTML) || [])[1] || null }) };
        const drawMap = new Function('renderSync', 'spec', 'mapBox', 'layerOf', 'loadLayer', 'el', 'drawLayers', `let drawT = 0; ${src.slice(a, b)}\n}; return drawMap;`)((...x) => { draws++; return C.renderSync(...x); }, spec, mapBox, id => spec.layers.find(L => L.id === id), C.loadLayer, el, noop);
        drawMap(); await new Promise(r => setTimeout(r, 2000)); el.isConnected = false; assert.ok(draws >= 2 && draws <= 10 && asked <= 10, `${quoi} : ${draws} dessins et ${asked} demandes en 2 secondes`);
    }
});
step('double clic sur « ⧉ » (un livre, un modèle de tableau) : une seule copie, et le bouton resert ensuite', async () => {
    const late = v => new Promise(r => setTimeout(() => r(v), 20));
    for (const [f, sel, from, to, data] of [['heritage-layout.js', 'button', "dlg.addEventListener('click', async e => {\n            const b = e.target.closest('button');", "\n        });", { dup: '7' }], ['heritage-boards-plus-b.js', '[data-bpb-m]', "list.addEventListener('click', async e => {\n            const b0 = e.target.closest('[data-bpb-m]');", "\n        });", { bpbM: 'dup', t: 'x' }]]) {
        const src = fs.readFileSync(path.join(JS, f), 'utf8'), a = src.indexOf(from), b = src.indexOf(to, a) + to.length; assert.ok(a > 0 && b > a, f);
        let click = null, copies = 0; const on = { addEventListener: (t, fn) => { click = fn; } }, button = { dataset: data }, press = () => click({ target: { closest: s => (s === sel ? button : null) } });
        new Function('dlg', 'list', 'api', 'post', 'toast', 'draw', 'paint', 'i18n', 'all', src.slice(a, b))(on, on, () => late({ name: 'Livre MAZAUD', doc: {} }), () => { copies++; return late({}); }, () => {}, () => late(), () => late(), s => s, { builtin: [], mine: [{ tkey: 'x', name: 'Modèle' }] });
        await Promise.all([press(), press(), press()]); assert.equal(copies, 1, `${f} : ${copies} copies pour un triple clic`); await press(); assert.equal(copies, 2, f + ' : le bouton resert');
    }
});
step('l’atelier de niveaux ne garde pas ⌘Z pour lui une fois quitté', () => {
    const src = fs.readFileSync(path.join(JS, 'app-jeu-atelier-niveaux.js'), 'utf8'), end = '}, {...sig, capture: true});', b = src.indexOf(end) + end.length, a = src.lastIndexOf('window.addEventListener(', b); assert.ok(a > 0 && b > a);
    let handler = null, undone = 0, shown = true; const ws = { offsetParent: {}, isConnected: true, dataset: {}, querySelector: s => (s === '.atn' && shown ? {} : null), contains: () => true }, here = new Function('ws', 'return ' + src.match(/const here = ([^;]+);/)[1])(ws);
    new Function('ws', 'window', 'document', 'undo', 'redo', 'view', 'here', 'sig', src.slice(a, b))(ws, { addEventListener: (t, f) => { handler = f; } }, { querySelector: () => null, body: {} }, () => undone++, () => {}, 'atelier', here, {});
    const press = () => { let kept = false; handler({ key: 'z', metaKey: true, target: { closest: () => null }, preventDefault() {}, stopPropagation() { kept = true; } }); return kept; };
    assert.equal(press(), true, 'dans l’atelier : le geste'); assert.equal(undone, 1); shown = false; assert.equal(press(), false, 'une autre page est à l’écran : la touche est à l’app'); assert.equal(undone, 1);
    assert.ok(!/\bws\.dataset\.ownUndo/.test(src), 'la marque va sur l’atelier, jamais sur la page');
});
step('« Annuler » dans le choix d’un fichier (l’événement « cancel » remonte jusqu’à la fenêtre) ne ferme pas l’outil', () => {
    for (const [f, d] of [['heritage-vector.js', 'dlg'], ['heritage-carte-libre.js', 'el'], ['heritage-carte-libre-outils.js', 'el'], ['heritage-layout.js', 'dl'], ['heritage-studio-av.js', 'dl'], ['heritage-studio.js', 'dlg']]) assert.ok(fs.readFileSync(path.join(JS, f), 'utf8').includes(`${d}.addEventListener('cancel', e => { if (e.target !== ${d}) return;`), f);
});
step('des listes très longues (plan d’architecte, long parcours, cent mille lieux) passent jusqu’au bout', async () => {
    const D = require(path.join(JS, 'heritage-house-dxf.js')), S = require(path.join(JS, 'heritage-carte-libre-sig.js')), F = require(path.join(JS, 'app-carte-formats-core.js')), { classBreaks } = require(path.join(JS, 'heritage-carte-libre-qgis3.js'));
    const plan = n => ({ units: 0, polys: [], texts: [], skipped: {}, layers: ['MURS'], lines: Array.from({ length: n }, (_, i) => ({ layer: 'MURS', a: [(i % 300) * 9, Math.floor(i / 300) * 9], b: [(i % 300) * 9 + 8, Math.floor(i / 300) * 9 + 7] })) });
    const big = plan(70000), few = plan(40), r = D.toFloor(big, { scale: D.unitsGuess(big) * 10 }); assert.equal(r.walls.length, 5000); assert.equal(r.cut, true, 'le reste n’est pas laissé sans le dire'); assert.equal(D.toFloor(few, { scale: 1 }).cut, false);
    const track = n => [{ name: 'Chemin', fc: { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: Array.from({ length: n }, (_, i) => [1 + i / 1e5, 45]) } }] } }]; assert.ok(S.toGPKG(track(70000)).length > 1.1e6, 'GeoPackage : le parcours entier');
    const places = { type: 'FeatureCollection', features: Array.from({ length: 130000 }, (_, i) => ({ type: 'Feature', properties: { nom: `L${i}`, h: i % 977 }, geometry: { type: 'Point', coordinates: [1 + (i % 1000) / 1000, 45 + (i % 777) / 777] } })) }, land = { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[0, 44], [3, 44], [3, 47], [0, 47], [0, 44]]] } }] };
    const [z] = S.pointsInZones(land, places, { field: 'h' }); assert.deepEqual([z.n, z.min, z.max], [130000, 0, 976]); assert.equal(classBreaks(Array.from({ length: 160000 }, (_, i) => i % 500), 5).length, 5);
    assert.ok((await F.writeShapefileZip([{ name: 'Lieux', fc: places }])).bytes.length > 1e6, 'Shapefile : tous les lieux');
});
step('film : « ↶ Annuler » de « Musique retirée » n’écrase jamais une musique choisie depuis', () => {
    const geste = [...fs.readFileSync(path.join(JS, 'heritage-anim-studio.js'), 'utf8').matchAll(/\{ const old = D\(\)\.music; D\(\)\.music = null;.*?return; \}/g)].map(m => m[0]); assert.equal(geste.length, 2, 'la liste des sons, le panneau');
    for (const g of geste) {
        const P = { music: { title: 'Valse' } }, said = [], [undo] = [() => said[0]()]; new Function('D', 'changed', 'undoMsg', 'T', 'later', `let aSel = ''; (() => ${g})();`)(() => P, () => {}, (m, fn) => said.push(fn), x => x, () => new Error('d’autres changements ont suivi'));
        assert.equal(P.music, null); P.music = { title: 'Bourrée' }; assert.throws(undo, /d’autres changements/); assert.equal(P.music.title, 'Bourrée', 'la musique choisie depuis reste'); P.music = null; undo(); assert.equal(P.music.title, 'Valse'); assert.deepEqual(undo(), { already: true });
    }
});
step('film sans scène : le GIF et les images le disent (avant : une image noire)', async () => {
    const { X } = exportOf(); for (const make of [X.makeGif, X.makePngZip]) await assert.rejects(make({ scenes: [], dur: 0 }, { W: 160, H: 90 }), /Le film est vide/);
});

/* ───────── au navigateur ───────── */
if (!process.argv.includes('--node')) {
    const Robot = require('./robot-maladroit.js'), sleep = ms => new Promise(r => setTimeout(r, ms)); let B, page;
    const js = (fn, arg) => page.evaluate(fn, arg), until = (fn, arg, ms = 30000) => page.waitForFunction(fn, arg, { timeout: ms }).then(h => h.jsonValue());
    /** la réponse du serveur à « action » n'arrive qu'après .go() : le temps de faire un autre geste pendant l'enregistrement */
    const hold = async action => {
        let open, came; const gate = new Promise(r => { open = r; }), seen = new Promise(r => { came = r; }), pat = u => u.pathname.endsWith('/api.php') && u.searchParams.get('action') === action, h = async r => { came(); await gate; await r.continue().catch(() => {}); };
        await page.route(pat, h); return { seen: Promise.race([seen, sleep(30000).then(() => { throw new Error(`${action} : rien n’est parti`); })]), go: async () => { const back = page.waitForResponse(r => pat(new URL(r.url())), { timeout: 30000 }).catch(() => {}); open(); await back; await sleep(700); await page.unroute(pat, h); } };
    };
    /** le bouton « ↶ Annuler » du message qui porte ce texte ; renvoie les messages affichés ensuite */
    const undoFrom = async text => { const b = page.locator('.toast:not(.is-leaving)', { hasText: text }).last().locator('.ui-toast-btn', { hasText: 'Annuler' }); await B.toasts(); await b.dispatchEvent('click'); await sleep(700); return (await B.toasts()).join(' | '); };
    const menu = async text => { await page.locator('.ui-actmenu-i', { hasText: text }).last().dispatchEvent('click'); await sleep(500); };
    const ask = () => js(() => { const d = [...document.querySelectorAll('dialog[open]')].at(-1); return /Fermer sans enregistrer/.test(d?.innerText || ''); });
    const state = sel => js(q => { const t = [...document.querySelectorAll(`${q} .ui-status-txt`)].map(x => x.className).join(' '); return /is-dirty/.test(t) ? 'modifié' : /is-saved/.test(t) ? 'enregistré' : /is-error/.test(t) ? 'erreur' : /is-saving/.test(t) ? 'en cours' : ''; }, sel);
    const web = (name, fn) => step(name, async () => { try { await turn(fn); } catch (e) { if (!/Target crashed|has been closed/.test(String(e))) throw e; console.log('  … la page a été arrêtée par l’ordinateur (mémoire) : l’essai recommence'); await turn(fn); } });
    const turn = async fn => { if (B && await page.evaluate(() => document.querySelectorAll('dialog[open]').length).catch(() => -1)) { /* page arrêtée, ou fenêtre laissée par une étape qui a échoué */ await page.close().catch(() => {}); page = B.page = await B.openPage(); await js(() => { window.confirm = () => { throw new Error('confirm'); }; }); } if (!B) { B = await Robot.start({ base: 'famille', browserArgs: ['--autoplay-policy=no-user-gesture-required'] }); page = B.page; const rate = 8000, n = rate * 3, w = Buffer.alloc(44 + n * 2); w.write('RIFF', 0); w.writeUInt32LE(36 + n * 2, 4); w.write('WAVEfmt ', 8); w.writeUInt32LE(16, 16); w.writeUInt16LE(1, 20); w.writeUInt16LE(1, 22); w.writeUInt32LE(rate, 24); w.writeUInt32LE(rate * 2, 28); w.writeUInt16LE(2, 32); w.writeUInt16LE(16, 34); w.write('data', 36); w.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) w.writeInt16LE(Math.round(Math.sin(i / 6) * 9000), 44 + i * 2); fs.writeFileSync(path.join(B.data, 'media', 'son.wav'), w);
            await js(() => { window.confirm = () => { throw new Error('confirm'); }; }); }
        try { await fn(); } finally { await page.unrouteAll({ behavior: 'ignoreErrors' }).catch(() => {}); await B.back2?.(); await js(() => { document.querySelectorAll('.toast').forEach(t => t.remove()); }).catch(() => {}); } };
    /** les ateliers : ouvrir, faire un changement n, enregistrer (⌘S), l'état affiché, fermer (×) */
    const T = {
        anim: { nom: 'studio d’animation', action: 'save_anim_project', sel: '.an-dlg[open]', open: () => js(() => { LCNDA_EXT.openAnimStudio({ template: 'grandfilm' }); }), ready: () => until(() => !!document.querySelector('.an-dlg[open]') && !!LCNDA_EXT.__anim),
            change: n => js(n => { const a = LCNDA_EXT.__anim; a.P.data.scenes[0].name = `Geste ${n}`; a.changed(); }, n), save: () => js(() => { LCNDA_EXT.__anim.save(); }), close: () => js(() => { LCNDA_EXT.__anim.close(); }) },
        montage: { nom: 'montage vidéo', action: 'save_montage_project', sel: 'dialog[open]:has([data-mt-canvas])', open: () => js(() => { LCNDA_EXT.newMontage(() => {}); }), ready: () => until(() => !!document.querySelector('dialog[open] [data-mt-canvas]')),
            change: n => js(n => { const i = document.querySelector('dialog[open] [data-avx-name]'); i.value = `Montage ${n}`; i.dispatchEvent(new Event('input', { bubbles: true })); }, n), save: () => page.locator('dialog[open] [data-mt-saveproj]').dispatchEvent('click') },
        vecteur: { nom: 'dessin vectoriel', action: 'save_vector_doc', sel: '.vx-dlg[open]', open: () => js(() => { LCNDA_EXT.openVectorEditor({}); }), ready: () => until(() => !!document.querySelector('.vx-dlg[open] [data-vx-stage]')),
            change: async n => { await page.locator('.vx-dlg[open] [data-vx-tool="rect"]').dispatchEvent('click'); const b = await page.locator('.vx-dlg[open] [data-vx-stage]').boundingBox(), x = b.x + b.width / 2 + n * 14, y = b.y + b.height / 2; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 40, y + 30, { steps: 3 }); await page.mouse.up(); await sleep(150); }, save: () => page.locator('.vx-dlg[open] [data-vx-cmd="save"]').first().dispatchEvent('click') },
        maison: { nom: 'maison', action: 'save_house', sel: '.h-hs-dlg[open]', open: () => js(() => { window.__maison = LCNDA_EXT.openHouse({}); Promise.resolve(window.__maison).then(h => { window.__maison = h; }); }), ready: () => until(() => !!document.querySelector('.h-hs-dlg[open] [data-hs-stage]') && !!window.__maison?.getH || !!window.__maison?.commit),
            change: n => js(n => { const h = window.__maison; h.house.floors[0].name = `Étage ${n}`; h.commit('nom'); }, n), save: () => js(() => { window.__maison.save(); }) },
        page: { nom: 'mise en page', action: 'save_layout_doc', sel: '.ly-editor[open]', open: async () => { await js(() => { LCNDA_EXT.newLayoutDoc('blank', () => {}); }); await until(() => !!document.querySelector('dialog[open] button[type=submit]')); await sleep(300); await js(() => { [...document.querySelectorAll('dialog[open] button[type=submit]')].at(-1).click(); }); }, ready: () => until(() => !!document.querySelector('.ly-editor[open]') && !!LCNDA_EXT.layoutInternals?.doc?.pages),
            change: () => page.locator('.ly-editor[open] [data-ly-cmd="addend"]').first().dispatchEvent('click'), save: () => page.locator('.ly-editor[open] [data-ly-cmd="save"]').first().dispatchEvent('click') },
        site: { nom: 'site web', action: 'save_website', sel: '.sw-dlg[open]', open: () => js(() => { LCNDA_EXT.openWebsite({ name: 'Mon site' }); }), ready: () => until(() => !!LCNDA_EXT.siteWeb?.current?.site?.pages),
            change: n => js(n => { const e = LCNDA_EXT.siteWeb.current; e.page().html += `<p>Geste ${n}</p><script>1</script>`; e.changed(true); }, n), save: () => js(() => { LCNDA_EXT.siteWeb.current.save({ quiet: true }); }), close: () => js(() => { LCNDA_EXT.siteWeb.current.close(); }) },
        son: { nom: 'studio son', action: 'save_audio_project', sel: 'dialog.h-as[open]', open: () => js(() => { LCNDA_EXT.openAudioStudio({ id: 901, title: 'Cassette', filename: 'son.wav', media_type: 'audio' }); }), ready: () => until(() => !!document.querySelector('dialog.h-as[open]')?._as),
            change: n => js(n => { document.querySelector('dialog.h-as[open]')._as.addFx(['gain', 'reverb', 'limit', 'eqg'][n % 4]); }, n), save: () => js(() => { document.querySelector('dialog.h-as[open]')._as.saveProj(); }) },
    };
    const closeBy = t => (t.close ? t.close() : js(q => { document.querySelector(q).querySelector('[data-as-cmd="close"], [data-hs-cmd="close"], [data-ly-cmd="close"], [data-vx-close], [data-avx-close]').click(); }, t.sel));
    for (const [k, t] of Object.entries(T)) web(`${t.nom} : un geste fait pendant l’enregistrement reste « modifié », et la fermeture ne le perd pas sans rien dire`, async () => {
        await t.open(); await t.ready(); await sleep(900); await t.change(1); await sleep(300);
        const h = await hold(t.action); await t.save(); if (k === 'montage') { await sleep(300); await js(() => { const d = [...document.querySelectorAll('dialog[open]')].at(-1); if (!d.querySelector('[data-mt-canvas]')) d.querySelector('button[type=submit]')?.click(); }); }
        await h.seen; await t.change(2); await h.go();
        assert.equal(await state(t.sel), 'modifié', 'le geste 2 n’est pas parti : « ✓ Enregistré » serait faux');
        if (k === 'site') assert.match(await js(() => LCNDA_EXT.siteWeb.current.page().html), /Geste 2/, 'ce qui est tapé pendant l’enregistrement reste dans la page');
        await closeBy(t); await sleep(1500);
        if (k === 'anim') { await until(() => !document.querySelector('.an-dlg[open]')); assert.match(B.sql('SELECT data FROM anim_projects ORDER BY id DESC LIMIT 1')[0][0], /Geste 2/); return; } // le studio enregistre en fermant
        assert.ok(await ask(), 'la fermeture demande avant de perdre le geste 2');
        await js(() => { const d = [...document.querySelectorAll('dialog[open]')].at(-1); [...d.querySelectorAll('button')].find(b => /Fermer sans enregistrer/.test(b.textContent)).click(); }); await sleep(600);
        assert.equal(await js(q => !!document.querySelector(q), t.sel), false, 'fermé');
    });
    web('studio d’animation : la scène supprimée, ⌘Z, puis « ↶ Annuler » du message : une seule scène remise', async () => {
        await T.anim.open(); await T.anim.ready(); await sleep(900); const n = () => js(() => LCNDA_EXT.__anim.P.data.scenes.length), n0 = await n();
        await page.locator('.an-dlg[open] [data-an-scm="0"]').click(); await page.locator('.ui-actmenu-i', { hasText: 'Supprimer la scène' }).last().click(); await sleep(500); assert.equal(await n(), n0 - 1);
        await page.keyboard.press('Control+z'); await sleep(500); assert.equal(await n(), n0, '⌘Z a remis la scène'); assert.match(await undoFrom('Scène supprimée'), /Déjà remis/); assert.equal(await n(), n0, 'pas de scène en double');
        await page.locator('.an-dlg[open] [data-an-scm="0"]').dispatchEvent('click'); await menu('Supprimer la scène'); await T.anim.change(7); assert.match(await undoFrom('Scène supprimée'), /↶ Annulé/); assert.equal(await n(), n0); assert.ok(await js(() => LCNDA_EXT.__anim.P.data.scenes.some(s => s.name === 'Geste 7')), 'le travail fait depuis est gardé');
        await T.anim.close(); await sleep(1200);
    });
    web('studio d’animation : ouvrir et fermer aussitôt n’enregistre qu’un seul film', async () => {
        const c = () => Number(B.sql('SELECT count(*) n FROM anim_projects')[0][0]), n0 = c(); await T.anim.open(); await T.anim.ready(); await T.anim.change(1); const h = await hold('save_anim_project'); await T.anim.save(); await h.seen; await T.anim.save(); T.anim.close(); await sleep(300); await h.go(); await until(() => !document.querySelector('.an-dlg[open]')); await sleep(500);
        assert.equal(c() - n0, 1);
    });
    web('film d’un montage : fermer deux fois pendant qu’il est refait n’en fabrique qu’un ; fermer pendant « Continuer dans le Montage vidéo » l’arrête', async () => {
        /* la fabrication est remplacée par une attente : elle finit, ou s'arrête, quand l'essai le dit */
        await js(() => { const X = LCNDA_EXT.animExport, P = LCNDA_MEDIA_PICKER; window.__mk = []; window.__ouvert = 0; window.__vrai = [X.makeVideo, P.importMediaFile, LCNDA_EXT.openAvEditor];
            X.makeVideo = (p, o) => new Promise((ok, no) => { const c = { stop: false, end: () => ok({ blob: new Blob(['x'], { type: 'video/mp4' }), ext: 'mp4' }) }; window.__mk.push(c); o.signal?.addEventListener('abort', () => { c.stop = true; no(new DOMException('Arrêté', 'AbortError')); }); });
            P.importMediaFile = async () => ({ id: 1, filename: 'film.mp4' }); LCNDA_EXT.openAvEditor = () => { window.__ouvert++; }; });
        const mk = () => js(() => ({ n: window.__mk.length, stop: window.__mk.at(-1)?.stop, ouvert: window.__ouvert })), id = () => Number(B.sql('SELECT max(id) n FROM anim_projects')[0][0]), gone = () => js(() => !document.querySelector('.an-dlg[open]'));
        try {
            await T.anim.open(); await T.anim.ready(); await sleep(1500); await T.anim.change(1); await T.anim.save(); await sleep(1500);
            await page.locator('.an-dlg[open] [data-an="export"]').first().dispatchEvent('click'); await until(() => !!document.querySelector('dialog.an-exp[open] [data-montage]')); await page.locator('dialog.an-exp[open] [data-montage]').dispatchEvent('click');
            await until(() => window.__mk.length === 1); await T.anim.close(); await until(() => window.__mk.at(-1).stop && !document.querySelector('.an-dlg[open]')).catch(() => {}); await sleep(500); assert.deepEqual(await mk(), { n: 1, stop: true, ouvert: 0 }, 'fermé : la fabrication s’arrête, le montage ne s’ouvrira pas tout seul'); assert.ok(await gone());
            await js(i => { window.__mk = []; window.__retour = 0; LCNDA_EXT.openAnimStudio({ id: i, remake: true, toMontage: async () => { window.__retour++; } }); }, id()); await T.anim.ready(); await sleep(1500); await T.anim.change(2);
            await T.anim.close(); await until(() => window.__mk.length === 1); await T.anim.close(); await sleep(1200); assert.equal((await mk()).n, 1, 'un seul film à la fois');
            await js(() => { window.__mk[0].end(); }); await until(() => window.__retour === 1 && !document.querySelector('.an-dlg[open]')); await sleep(500); assert.equal(await js(() => window.__retour), 1, 'un seul retour dans le montage');
        } finally { await js(() => { [LCNDA_EXT.animExport.makeVideo, LCNDA_MEDIA_PICKER.importMediaFile, LCNDA_EXT.openAvEditor] = window.__vrai; }).catch(() => {}); }
    });
    web('fenêtre d’un diagramme : ce qui est tapé pendant l’enregistrement n’est pas perdu, la fenêtre reste ouverte', async () => {
        const D = 'dialog[open]:has([data-dg-save])', open = () => js(q => !!document.querySelector(q), D), name = v => page.locator(`${D} [data-dg-name]`).fill(v), last = () => B.sql('SELECT name FROM diagrams ORDER BY id DESC LIMIT 1')[0][0];
        await js(() => { LCNDA_EXT.diagramsInternals.openEditor(null, { kind: 'columns', onSave: () => {} }); }); await until(q => !!document.querySelector(q), D); await sleep(900); await name('Récoltes MAZAUD 1');
        const h = await hold('save_diagram'); await page.locator(`${D} [data-dg-save]`).dispatchEvent('click'); await h.seen; await name('Récoltes MAZAUD 2'); await h.go(); await sleep(900);
        assert.ok(await open(), 'la fenêtre reste ouverte'); assert.equal(await state(D), 'modifié'); assert.equal(last(), 'Récoltes MAZAUD 1');
        await page.locator(`${D} [data-dg-save]`).dispatchEvent('click'); await until(q => !document.querySelector(q), D); assert.equal(last(), 'Récoltes MAZAUD 2', 'le deuxième enregistrement garde tout, sans créer un double'); assert.equal(B.sql("SELECT count(*) FROM diagrams WHERE name LIKE 'Récoltes MAZAUD%'")[0][0], 1);
    });
    /* le bouton cliqué disparaît avec sa ligne : la touche arrive alors au document, et l'app défaisait la dernière modification d'une FICHE */
    const noFiche = async fn => { const calls = [], on = r => { const m = r.url().match(/action=(undo\w*)/); if (m) calls.push(m[1]); }; page.on('request', on); await fn(); await page.keyboard.press('Control+z'); await sleep(1500); page.off('request', on); assert.deepEqual(calls, [], 'aucune fiche n’est touchée'); };
    web('⌘Z juste après un clic : la carte libre et le diagramme de l’onglet défont leur geste, jamais celui d’une fiche', async () => {
        await js(() => { window.__c = LCNDA_EXT.carteLibre.openTool({ name: 'Carte MAZAUD' }).tool; }); await sleep(1800); await js(() => { window.__c.mutate(s => { s.layers = [...(s.layers || []), { id: 't1', type: 'text', text: 'Bourg', at: [1.77, 45.27] }, { id: 't2', type: 'text', text: 'Moulin', at: [1.8, 45.3] }]; }); }); await sleep(800);
        const layers = () => js(() => document.querySelectorAll('dialog.cl-tool[open] [data-cl-li]').length), n0 = await layers();
        await noFiche(async () => { await page.click('dialog.cl-tool[open] [data-cl-li="t1"] [data-cl-pick]'); await page.click('dialog.cl-tool[open] [data-cl-li="t1"] [data-cl-del]'); await sleep(600); assert.equal(await layers(), n0 - 1, 'le calque est supprimé'); }); assert.equal(await layers(), n0, 'carte libre : le calque est revenu');
        await js(() => { window.__c = null; document.querySelector('dialog.cl-tool[open]').remove(); LCNDA_EXT.openDiagramEditor(null, { kind: 'columns' }); }); await until(() => !!document.querySelector('[data-dg-row="del"]')); await sleep(1200);
        const rows = () => js(() => document.querySelectorAll('[data-dg-row="del"]').length), r0 = await rows();
        await noFiche(async () => { await page.locator('[data-dg-row="del"]').first().click(); await sleep(600); assert.equal(await rows(), r0 - 1, 'la ligne est retirée'); }); assert.equal(await rows(), r0, 'diagramme : la ligne est revenue');
    });
    web('⌘Z dans une patience et dans l’atelier de niveaux : le coup, jamais une fiche', async () => {
        const setup = async key => { await js(async () => { document.documentElement.classList.add('a11y-calm'); await LCNDA_APP.setModule('jeu'); }); await until(() => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_JEUX_FAMILLE?.KEYS?.includes('patience')); await js(() => LCNDA_APP.setModule('jeu')); await sleep(500); if (!await page.$('select[name="variant"]')) await page.click('[data-jf-new]'); await until(() => !!document.querySelector('select[name="variant"]')); await page.selectOption('select[name="variant"]', key); };
        await setup('patience'); await until(() => !!document.querySelector('.jf-patience #jf-setup-form')); await page.click('#jf-setup-form [type=submit]'); await until(() => !!document.querySelector('.pc-board')); await sleep(900); await noFiche(() => page.locator('.pc-board').click({ position: { x: 5, y: 5 } }));
        await setup('cartons'); await until(() => !!document.querySelector('[data-atn-open="atelier"]')); await page.click('[data-atn-open="atelier"]'); await until(() => !!document.querySelector('[data-atn-board]')); await page.click('[data-atn-el="carton"]');
        const cell = () => page.locator('[data-atn-board] .atn-c').nth(20).getAttribute('aria-label'), before = await cell(); await noFiche(async () => { await page.locator('[data-atn-board] .atn-c').nth(20).click(); await sleep(500); assert.notEqual(await cell(), before, 'le carton est posé'); }); assert.equal(await cell(), before, 'atelier : le carton est retiré');
        await page.locator('[data-atn-board] .atn-c').nth(20).click(); await sleep(400); const steps = () => js(() => LCNDA_ATELIER_NIVEAUX._state().ed.undo.length), n = await steps(); await js(() => LCNDA_APP.setModule('faq')); await sleep(900); await page.keyboard.press('ControlOrMeta+z'); await sleep(400); assert.equal(await steps(), n, 'atelier quitté : ⌘Z n’y touche plus'); await js(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
    });
    web('« Annuler » dans le choix d’un fichier : la fenêtre de l’outil reste ouverte', async () => {
        const quit = sel => js(q => { document.querySelector(q).dispatchEvent(new Event('cancel', { bubbles: true })); }, sel); // ce que le navigateur envoie quand on ferme le choix d'un fichier sans rien choisir
        await js(() => { LCNDA_EXT.openVectorEditor(); }); await until(() => !!document.querySelector('.vx-dlg[open] [data-vx-file]')); await sleep(900); await quit('.vx-dlg[open] [data-vx-file]'); await sleep(600); assert.equal(await js(() => document.querySelectorAll('dialog[open]').length), 1, 'dessin vectoriel : toujours ouvert, aucune question');
        await js(() => { document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); }); LCNDA_EXT.carteLibre.openTool({ name: 'Carte MAZAUD' }); }); await sleep(1500); await js(() => { const f = document.createElement('input'); f.type = 'file'; f.id = 'essai-fichier'; document.querySelector('dialog.cl-tool[open]').appendChild(f); }); await quit('#essai-fichier'); await sleep(500);
        assert.ok(await js(() => !!document.querySelector('dialog.cl-tool[open]')), 'carte libre : toujours ouverte'); await js(() => document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); }));
    });
    web('serveur arrêté : fermer le studio d’animation ou la carte demande avant de perdre le travail', async () => {
        await T.anim.open(); await T.anim.ready(); await sleep(2500); await T.anim.change(3); B.cut(); B.back2 = async () => { await B.back(); B.back2 = null; };
        await T.anim.close(); await sleep(2500); assert.ok(await js(() => !!document.querySelector('.an-dlg[open]')), 'le film est toujours là'); assert.ok(await ask(), 'la question est posée');
        await js(() => { const d = [...document.querySelectorAll('dialog[open]')].at(-1); [...d.querySelectorAll('button')].find(b => /Annuler|Retour|Non/.test(b.textContent)).click(); }); await sleep(400); await B.back2(); await sleep(300);
        await T.anim.close(); await until(() => !document.querySelector('.an-dlg[open]')); assert.match(B.sql('SELECT data FROM anim_projects ORDER BY id DESC LIMIT 1')[0][0], /Geste 3/, 'le serveur revenu, rien n’est perdu');
        await js(() => { window.__carte = LCNDA_EXT.carteLibre.openTool({ name: 'Carte MAZAUD' }).tool; }); await sleep(1500); await js(() => { window.__carte.mutate(s => { s.layers = [...(s.layers || []), { id: 'texte1', type: 'text', text: 'Bourg', at: [1.77, 45.27] }]; }); }); B.cut(); B.back2 = async () => { await B.back(); B.back2 = null; };
        await js(() => { const d = document.querySelector('dialog.cl-tool[open]'); d.querySelector('[data-cl-cmd="close"]').click(); }); await sleep(2500); assert.ok(await js(() => !!document.querySelector('dialog.cl-tool[open]')), 'la carte est toujours là'); assert.ok(await ask(), 'une carte jamais enregistrée : la question est posée');
        await B.back2();
        await js(() => { document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); }); window.__carte = LCNDA_EXT.carteLibre.openTool({ name: 'Carte LACOMBE' }).tool; }); await sleep(900); await js(() => { window.__carte.mutate(s => { s.view.bbox = [1, 45, 2, 46]; }); document.querySelector('dialog.cl-tool[open] [data-cl-cmd="close"]').click(); });
        await until(() => !document.querySelector('dialog[open]')); // on n’a fait que se déplacer : rien à demander
    });
    step('(fin du navigateur)', async () => { await B?.stop(); });
}
(async () => {
    const only = process.argv.find(a => a.startsWith('--seulement='))?.slice(12); let bad = 0, n = 0;
    for (const [name, fn] of steps) { if (only && !name.startsWith('(fin') && !new RegExp(only, 'i').test(name)) continue; n++; try { await fn(); console.log('  ✓', name); } catch (e) { bad++; console.log('  ✗', name); console.log('   ', String(e?.stack || e).split('\n').slice(0, 6).join('\n    ')); } }
    console.log(bad ? `${bad} échec(s) sur ${n}` : `${n} essais : tout est bon.`); process.exit(bad ? 1 : 0);
})();
