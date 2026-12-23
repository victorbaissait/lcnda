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
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-chiffres.js', 'heritage-diagram-vie.js', 'heritage-diagram-manquants.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), sandbox, { filename: f });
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

/* ───────── au navigateur ───────── */
(async () => {
    let bad = 0; for (const [name, fn] of steps) { try { await fn(); console.log('  ✓', name); } catch (e) { bad++; console.log('  ✗', name); console.log('   ', String(e?.stack || e).split('\n').slice(0, 6).join('\n    ')); } }
    console.log(bad ? `${bad} échec(s) sur ${steps.length}` : `${steps.length} essais : tout est bon.`); process.exit(bad ? 1 : 0);
})();
