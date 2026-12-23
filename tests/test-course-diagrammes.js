'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🎢 Vidéos d'évolution : les six dessins, leurs données, les formes de barres (heritage-diagram-course.js, heritage-diagram-course-donnees.js,
 * lib/diagram_appcount.php out=course).
 *     node tests/test-course-diagrammes.js        (captures : SHOTS=dossier ; sans navigateur : NO_BROWSER=1)
 *  1. Bac à sable : une ancienne course de barres et d'anciennes bulles se dessinent à l'octet près comme avant tant que o.course et o.motion
 *     manquent ; « ✨ Passer à la nouvelle course » garde les chiffres ; les six sortes à quatre formats et 360 px, sans NaN ; formes de barres,
 *     aussi sur des colonnes ordinaires ; un dessin par donnée, une seule horloge ; sources écrites, valeurs calculées dites ;
 *     listes avec et sans date, question, tableau, Tableur, autre diagramme, « 🎞 Mettre en mouvement » ; la recette seule est enregistrée.
 *  2. Serveur (petite base inventée) : out=course, jamais un vivant ni une fiche confidentielle, critères et groupe suivis.
 *  3. Navigateur : ajouter des données dans l'éditeur, à 1440 px, 390 px et 390 px en sombre ; ↶ ; rien ne dépasse ; aucune erreur JavaScript.
 */
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), net = require('node:net'), path = require('node:path'), vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');
const appRoot = path.resolve(__dirname, '..'), SHOTS = process.env.SHOTS || '';
let failed = 0, passed = 0; const t = async (n, f) => { try { await f(); passed++; console.log('✓', n); } catch (e) { failed++; console.error('✗', n, '\n ', e && e.stack || e); } };
const J = x => JSON.parse(JSON.stringify(x));

/* ─── le bac à sable : deux listes inventées, l'une datée, l'autre non ─── */
const LISTS = [
    {id: 'ecoles', icon: '🏫', label: 'Écoles', source: 'Inventaire (exemple)', period: true, geo: true, load() {}, fields: [{key: 'nom', label: 'Nom', type: 'text'}, {key: 'dep', label: 'Département', type: 'enum'}, {key: 'ferme', label: 'Fermeture', type: 'text'}, {key: 'eleves', label: 'Élèves', type: 'number'}],
        rows: Array.from({length: 60}, (_, i) => ({nom: 'École ' + i, dep: ['Corrèze', 'Cantal', 'Lot'][i % 3], y: 1800 + i, ferme: String(1880 + i), eleves: 10 + i, lat: 45 + i % 3, lon: 1.5}))},
    {id: 'proverbes', icon: '📜', label: 'Proverbes', load() {}, fields: [{key: 'nom', label: 'Nom', type: 'text'}, {key: 'sorte', label: 'Sorte', type: 'enum'}], rows: Array.from({length: 20}, (_, i) => ({nom: 'P' + i, sorte: i % 2 ? 'a' : 'b'}))},
];
const CALLS = [];
function make(files) {
    const sb = {window: {}, console, setTimeout, clearTimeout, Intl, performance, MutationObserver: class { observe() {} }, DecompressionStream, Response, Blob, TextDecoder, URL,
        fetch: async u => { const f = path.join(appRoot, String(u).split('?')[0]); if (!fs.existsSync(f)) throw new Error('hors ligne ' + u); return new Response(fs.readFileSync(f)); },
        document: {addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => ({}), createElement: () => ({}), head: {appendChild() {}}, documentElement: {}}};
    const store = new Map(); sb.localStorage = {getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k)}; sb.window.localStorage = sb.localStorage;
    sb.window.document = sb.document; sb.window.fetch = sb.fetch; sb.window.addEventListener = () => {};
    sb.window.LCNDA_APP = {state: {bootstrap: {}}, toast() {}, api: async (a, q) => { CALLS.push([a, q]); return {rows: [['MAZAUD', 1850, 2], ['MAZAUD', 1860, 3], ['DURAND', 1850, 1]], others: [], step: 10, from: 1850, to: 1860, zero: true, geo: {}, keys: 2, no_date: 1, counted: 6, unit: 'count', unit_label: 'naissances'}; }};
    sb.window.LCNDA_EXT = {dataListsEngine: {list: () => LISTS, shown: () => true, isInstalled: async () => true, blank: () => ({}), periodOf: (d, r) => (d.period ? [r.y, r.y] : null), geoOf: (d, r) => (r.lat ? [r.lat, r.lon] : null), fetchPage: async d => ({all: d.rows, rows: d.rows})}};
    sb.window.LCNDA_EXT.__app = sb.window.LCNDA_APP; vm.createContext(sb); for (const f of files) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sb, {filename: f}); return sb.window.LCNDA_EXT;
}
const BASE = ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-options.js', 'heritage-diagram-donnees.js', 'heritage-diagram-lot17.js', 'heritage-diagram-perso.js', 'heritage-diagram-perso-plus2.js'];
const old = make(BASE), ext = make([...BASE, 'app-course-core.js', 'heritage-diagram-course.js', 'heritage-diagram-course-donnees.js']), X = ext.course, R = ext.diagramRender, CD = ext.courseData;
const clean = (svg, what) => { assert.match(svg, /^<svg/, what); assert.doesNotMatch(svg, /NaN|undefined|Infinity|\[object/, what); return svg; };
const src = (id, type, label, more = {}) => ({id, type, label, recipe: {}, meta: {}, ...more});
/** les morceaux d'une image, à leur place dans l'image entière : {bars, texts, leader, year} — boîtes [gauche, haut, droite, bas] */
function pieces(svg, textW) {
    const st = [], out = {bars: [], texts: [], parts: {}}; const n = (tag, k, d = 0) => { const m = tag.match(new RegExp(` ${k}="(-?[\\d.]+)"`)); return m ? Number(m[1]) : d; };
    for (const m of svg.matchAll(/<(\/?)([a-zA-Z]+)\b([^>]*?)(\/?)>([^<]*)/g)) {
        const [, end, el, attrs, self, inner] = m; if (end) { while (st.length && st.pop().el !== el); continue; }
        const up = st[st.length - 1] || {x: 0, y: 0, op: 1, bar: '', place: '', skip: false}, tr = attrs.match(/ transform="translate\((-?[\d.]+)[ ,]+(-?[\d.]+)\)"/), me = {el, x: up.x + (tr ? +tr[1] : 0), y: up.y + (tr ? +tr[2] : 0), op: up.op * n(attrs, 'opacity', 1), bar: (attrs.match(/ data-crs-bar="([^"]*)"/) || [])[1] ?? up.bar, place: (attrs.match(/ data-course-place="([^"]*)"/) || [])[1] ?? up.place, skip: up.skip || / transform="(?!translate)/.test(attrs) || ['defs', 'clipPath', 'desc', 'title'].includes(el), clip: up.clip};
        const cp = attrs.match(/ clip-path="url\(#([\w-]+)\)"/), cr = cp && svg.match(new RegExp(`<clipPath id="${cp[1]}"><rect ([^>]*)`)); if (cr) { const x = me.x + n(' ' + cr[1], 'x'), y = me.y + n(' ' + cr[1], 'y'), c = [x, y, x + n(' ' + cr[1], 'width'), y + n(' ' + cr[1], 'height')], u = up.clip || c; me.clip = [Math.max(c[0], u[0]), Math.max(c[1], u[1]), Math.min(c[2], u[2]), Math.min(c[3], u[3])]; } // ce qui dépasse d'un cadre qui coupe ne se voit pas
        const cut = b => (me.clip ? [Math.max(b[0], me.clip[0]), Math.max(b[1], me.clip[1]), Math.min(b[2], me.clip[2]), Math.min(b[3], me.clip[3])] : b);
        if (!me.skip && el === 'rect') { const b = [me.x + n(attrs, 'x'), me.y + n(attrs, 'y')]; b.push(b[0] + n(attrs, 'width'), b[1] + n(attrs, 'height')); if (me.place === 'leader') (out.parts.leader ||= []).push(b); else if (me.place === 'year') (out.parts.year ||= []).push(b); else if (me.bar) out.bars.push({b: cut(b), name: me.bar, op: me.op}); }
        if (!me.skip && el === 'circle' && me.place === 'year') { const r = n(attrs, 'r'), x = me.x + n(attrs, 'cx'), y = me.y + n(attrs, 'cy'); (out.parts.year ||= []).push([x - r, y - r, x + r, y + r]); }
        if (!me.skip && el === 'text' && inner.trim()) { const f = n(attrs, 'font-size', 12), s = inner.replace(/&(?:#\d+|\w+);/g, '-'), w = textW(s, f), an = (attrs.match(/ text-anchor="(\w+)"/) || [])[1], x = me.x + n(attrs, 'x') - (an === 'end' ? w : an === 'middle' ? w / 2 : 0), y = me.y + n(attrs, 'y'), mid = /dominant-baseline="middle"/.test(attrs), b = [x, y - f * (mid ? .4 : .75), x + w, y + f * (mid ? .4 : .08)];
            if (me.place === 'year') (out.parts.year ||= []).push(b); else if (me.place !== 'leader' && me.place !== 'bubble') out.texts.push({b: cut(b), s, f, op: me.op * n(attrs, 'fill-opacity', 1), title: st.some(q => q.title)}); }
        if (!self) st.push({...me, title: / class="dg-title"/.test(attrs)});
    }
    const box = l => l && [Math.min(...l.map(b => b[0])), Math.min(...l.map(b => b[1])), Math.max(...l.map(b => b[2])), Math.max(...l.map(b => b[3]))]; return {...out, leader: box(out.parts.leader), year: box(out.parts.year)};
}
/** de combien deux boîtes se chevauchent (0 : elles ne se touchent pas) */
const over = (a, b) => (a && b ? Math.max(0, Math.min(Math.min(a[2], b[2]) - Math.max(a[0], b[0]), Math.min(a[3], b[3]) - Math.max(a[1], b[1]))) : 0);

const sandbox = async () => {
    await t('anciennes courses et anciennes bulles : à l’octet près comme avant, sans o.course ni o.motion', () => {
        let n = 0; for (const k of ['barrace', 'bubblemove']) for (const o of [{}, {top: 4}, {cumul: true}, {palette: 'pastel', at: 1900}, {title: 'Mon titre', height: 320}]) for (const W of [900, 640, 390]) for (const y of [undefined, 1850, 1874.5]) {
            const a = old.diagramRender.KINDS[k].sample(), b = R.KINDS[k].sample(); [a, b].forEach(s => { s.kind = k; s.o = {...s.o, ...o, ...(y ? {__year: y} : {})}; }); assert.equal(R.svg(b, W), old.diagramRender.svg(a, W), `${k} ${JSON.stringify(o)} ${W} ${y}`); n++; }
        assert.equal(n, 90); for (const k of ['barrace', 'bubblemove']) { const s = R.KINDS[k].sample(); assert.equal(ext.courseDraw.on({kind: k, ...s}), false); assert.deepEqual(J(R.KINDS[k].time.range(s)), J(old.diagramRender.KINDS[k].time.range(s))); }
    });
    await t('✨ Passer à la nouvelle course : les chiffres ne changent pas, le top et le cumul sont repris', () => { for (const k of ['barrace', 'bubblemove']) { const s = {...R.KINDS[k].sample(), kind: k}; s.o = {...s.o, top: 4, cumul: k === 'barrace'}; const b = X.upgrade(s); assert.deepEqual(J(b.rows), J(s.rows)); assert.equal(b.o.course.top, 4); if (k === 'barrace') assert.equal(b.o.course.calc, 'cumul'); assert.equal(s.o.course, undefined, 'l’original intact'); clean(R.svg(b, 900), k); } });
    await t('les six sortes, quatre formats et 360 px, au début, au milieu et à la fin', () => {
        for (const k of X.KINDS) { const s = k === 'bubblemove' ? X.upgrade({...R.KINDS[k].sample(), kind: k}) : X.sample(k); for (const tt of [0, .31, .5, 1]) { for (const f of Object.keys(X.FORMATS)) { const v = clean(X.svgAt(s, tt, {format: f}), k + f), [w, h] = X.FORMATS[f]; assert.match(v, new RegExp(`viewBox="0 0 ${w} ${h}"`), k + ' ' + f); } clean(X.svgAt(s, tt, {width: 360}), k + ' 360'); } assert.notEqual(X.svgAt(s, 0), X.svgAt(s, .5), k + ' bouge'); }
    });
    await t('🔷 cinq formes de barres : dans une course et sur des colonnes et barres ordinaires ; rien ne change sans forme', () => {
        const base = k => ({kind: k, ...J(R.KINDS[k].sample())}); const SH = Array.isArray(ext.barShapes.SHAPES) ? ext.barShapes.SHAPES : Object.keys(ext.barShapes.SHAPES); assert.equal(SH.length, 5);
        for (const k of ['columns', 'bars']) { const none = R.svg(base(k), 900); assert.equal(none, old.diagramRender.svg({kind: k, ...J(old.diagramRender.KINDS[k].sample())}, 900)); const seen = new Set([none]); for (const f of SH) { const s = base(k); s.o = {...s.o, p2: {shape: f}}; seen.add(clean(R.svg(s, 900), k + f)); } assert.equal(seen.size, 6, k); }
        const seen = new Set(); for (const f of ['', ...SH]) { const s = X.sample('barrace'); if (f) s.o.p2 = {shape: f}; seen.add(clean(X.svgAt(s, .5, {format: '16:9'}), f)); } assert.equal(seen.size, 6);
    });
    await t('image répétée : seules les images sûres passent', () => { assert.ok(ext.barShapes.okImg('data:image/png;base64,AAAA')); for (const u of ['javascript:alert(1)', 'https://exemple.test/a.png', 'data:text/html,<b>', '../x.png']) assert.ok(!ext.barShapes.okImg(u), u); });
    await t('un dessin par donnée : quatre cadres au plus, la même année partout, chaque unité, chaque source', () => {
        const S = ['a', 'b', 'c', 'd', 'e'].map((x, i) => src(x, 'table', 'Donnée ' + x, {meta: {unit: 'unité ' + x, source: 'Source ' + x}})), rows = S.flatMap((s, i) => ['MAZAUD', 'DURAND'].flatMap(n => [1800, 1850].map(y => ({name: n, year: String(y), value: String(i + 1 + (y - 1800) / 10), src: s.id}))));
        const v = clean(X.svgAt({kind: 'barrace', rows, o: {course: {sources: S, show: 'split'}}}, .5, {format: '16:9'}), 'split'); assert.equal((v.match(/data-crs-split=/g) || []).length, 4); ['a', 'b', 'c', 'd'].forEach(x => { assert.ok(v.includes('unité ' + x), x); assert.ok(v.includes('Source ' + x), x); }); assert.match(v, /valeurs sont calculées/);
    });
    await t('🧰 une liste datée : date, colonnes, bornes ; « combien existent » jusqu’à la fermeture', async () => {
        const s = src('s1', 'list', 'Écoles', {recipe: {cfg: {list: 'ecoles'}}}), r = await CD.compute(s); assert.equal(s.dateField, '_period'); assert.equal(s.recipe.key, 'dep'); assert.deepEqual([...new Set(r.rows.map(x => x.name))].sort(), ['Cantal', 'Corrèze', 'Lot']); assert.equal(r.rows.reduce((a, x) => a + +x.value, 0), 60); assert.ok(r.rows.some(x => x.lat)); assert.ok(r.meta.dates.some(d => d.key === 'ferme')); assert.equal(r.meta.source, 'Inventaire (exemple)');
        const o = await CD.compute(src('s2', 'list', 'Écoles', {recipe: {cfg: {list: 'ecoles'}, key: '_one', agg: 'open', step: 10}, dateField: '_period', endField: 'ferme'})); const at = y => +o.rows.find(x => +x.year === y).value; assert.equal(at(1800), 10); assert.equal(at(1860), 60); assert.ok(at(1920) < 40);
        const f = await CD.compute(src('s3', 'list', 'Écoles', {recipe: {cfg: {list: 'ecoles'}, key: '_one'}, dateField: 'ferme'})); assert.equal(Math.min(...f.rows.map(x => +x.year)), 1880, 'l’année de fermeture');
    });
    await t('📅 une liste sans date : on dit clairement pourquoi', async () => { await assert.rejects(CD.compute(src('s1', 'list', 'P', {recipe: {cfg: {list: 'proverbes'}}})), /pas de date utilisable/); });
    await t('🌳 mon arbre : demandé sans les vivants (share=1), avec ses critères ; tenu à jour, la recette seule est enregistrée', async () => {
        CALLS.length = 0; const s = {kind: 'barrace', rows: [{name: 'A', year: '1800', value: '3', src: 't'}], live: {course: true}, o: {course: {sources: [src('s1', 'tree', 'Naissances', {recipe: {what: 'births', by: 'last_name', pop: 'anc', gens: 5}}), src('t', 'table', 'Main')]}}};
        const r = await X.resolve(s); assert.equal(CALLS[0][0], 'diagram_app_count'); const q = CALLS[0][1]; assert.equal(q.out, 'course'); assert.equal(q.share, 1); assert.equal(q.dg_pop, 'anc'); assert.deepEqual(J(r.rows.map(x => x.src)), ['s1', 's1', 's1', 't']); assert.equal(r.o.course.sources[0].meta.unit, 'naissances');
        const k = X.slim(r); assert.deepEqual(J(k.rows.map(x => x.src)), ['t']); assert.equal(r.rows.length, 4); const e = J(k); assert.equal(X.hydrate(e, r), true, 'une donnée vient de recevoir ses chiffres : l’écran se redessine'); assert.equal(e.rows.length, 4); assert.equal(X.hydrate(e, r), false, 'une seule fois'); assert.equal(e.rows.length, 4); delete r.live; assert.equal(X.slim(r).rows.length, 4, 'figée : les chiffres restent');
    });
    await t('une donnée qui ne répond plus garde les autres, et dit pourquoi', async () => { const r = await X.resolve({kind: 'coursecols', rows: [], live: {course: true}, o: {course: {sources: [src('a', 'list', 'P', {recipe: {cfg: {list: 'proverbes'}}}), src('b', 'tree', 'N', {recipe: {what: 'births', by: 'last_name'}})]}}}); assert.equal(r.rows.length, 3); assert.match(r.o.course.sources[0].meta.err, /date/); });
    await t('🎞 mettre en mouvement : un diagramme daté, un compte refait par années, et le refus expliqué', async () => {
        const I = ext.diagramsInternals = {resolveLive: async s => s, specOf: d => ({...J(d.spec), kind: d.kind}), get: async id => (id === 7 ? {id: 7, name: 'Mes écoles', kind: 'columns', spec: {series: [{name: 'Écoles'}], rows: [{label: '1800', s0: 2}, {label: '1810', s0: 5}], o: {}}} : null)};
        let r = await CD.toMotion({kind: 'line', series: [{name: 'Tulle'}], rows: [{label: '1800', s0: 1}, {label: '1810', s0: 5}], o: {title: 'Habitants', unit: 'hab.'}}); assert.ok(r.ok); assert.equal(r.kind, 'courselines'); assert.equal(r.spec.rows.length, 2); clean(X.svgAt(r.spec, .5), 'ligne');
        r = await CD.toMotion({kind: 'pie', series: [{name: 'n'}], rows: [{label: 'MAZAUD', s0: 5}], live: {q: {what: 'births', by: 'last_name'}}, o: {title: 'Noms'}}); assert.ok(r.ok); assert.equal(r.kind, 'coursering'); assert.ok(r.spec.live.course); assert.equal(r.spec.o.course.sources[0].type, 'tree');
        r = await CD.toMotion({kind: 'pie', series: [{name: 'n'}], rows: [{label: 'MAZAUD', s0: 5}], o: {}}); assert.equal(r.ok, false); assert.match(r.why, /pas de dates/);
        const d = await CD.compute(src('s1', 'diagram', 'x', {recipe: {id: 7}})); assert.equal(d.rows.length, 2); assert.equal(d.meta.source, 'Mes écoles'); await assert.rejects(CD.compute(src('s1', 'diagram', 'x', {recipe: {id: 99}})), /n’existe plus/); void I;
    });
    await t('la première donnée chasse l’exemple, mais jamais de vrais chiffres', () => {
        const a = CD.adopt({...X.sample('coursecols')}, true); assert.equal(a.rows.length, 0); assert.equal(a.o.title, undefined);
        const mine = X.sample('coursecols'); mine.o.title = 'Mon titre à moi'; const m2 = CD.adopt(mine, true); assert.equal(m2.o.title, 'Mon titre à moi', 'un titre écrit à la main reste'); assert.equal(m2.o.source, undefined, 'la source de l’exemple s’en va');
        const b = CD.adopt({kind: 'barrace', rows: [{name: 'MAZAUD', year: '1800', value: '4'}, {name: 'MAZAUD', year: '1810', value: '5'}], o: {course: {}}}, true); assert.equal(b.rows.length, 2); assert.equal(b.o.course.sources.length, 1); assert.equal(b.rows[0].src, b.o.course.sources[0].id); assert.match(CD.rowsText(b, 't0'), /^Nom\t1800\t1810\nMAZAUD\t4\t5$/);
    });
    await t('le titre écrit tout seul suit les données, mais ne revient jamais quand on l’a effacé ou changé', () => {
        const s = {kind: 'barrace', rows: [{name: 'A', year: '1800', value: '1', src: 'a'}, {name: 'A', year: '1810', value: '2', src: 'a'}], o: {course: {sources: [src('a', 'table', 'Écoles')]}}};
        CD.autoTitle(s); assert.equal(s.o.title, 'Écoles, de 1800 à 1810'); s.o.course.sources[0].label = 'Collèges'; CD.autoTitle(s); assert.equal(s.o.title, 'Collèges, de 1800 à 1810'); s.o.title = ''; CD.autoTitle(s); assert.equal(s.o.title, ''); s.o.title = 'À moi'; CD.autoTitle(s); assert.equal(s.o.title, 'À moi');
    });
    await t('une donnée qui ne fait qu’une barre : la barre porte son nom ; les critères d’un autre éditeur ne s’ajoutent pas', async () => {
        const n = async s => [...new Set((await CD.compute(s)).rows.map(r => r.name))]; CALLS.length = 0; assert.deepEqual(await n(src('s1', 'tree', 'Au village', {named: 1, recipe: {what: 'births', by: 'none'}})), ['Au village']); assert.equal(CALLS[0][1].dg_rules, '[]');
        assert.deepEqual(await n(src('s1', 'tree', 'Ancien nom', {recipe: {what: 'births', by: 'none'}})), ['Naissances'], 'sans nom écrit : celui de ce qu’on compte'); assert.deepEqual(await n(src('s1', 'list', 'Mes écoles', {named: 1, recipe: {cfg: {list: 'ecoles'}, key: '_one'}})), ['Mes écoles']); assert.deepEqual(await n(src('s1', 'tree', 'x', {recipe: {what: 'births', by: 'last_name'}})), ['MAZAUD', 'DURAND']);
    });
    await t('🫧 bulles : sans taille aussi ; écrites à la main, elles deviennent des données sans que le dessin change ; le premier est celui de la taille', () => {
        const rows = [['MAZAUD', 'Cantal'], ['DURAND', 'Paris'], ['LACOMBE', 'Cantal']].flatMap(([name, group], i) => [1800, 1850, 1900].map((y, k) => ({name, year: String(y), x: String(2 + i + k), y: String(30 + i * 5 - k), size: String(10 + i * 7 + k), group}))), noSize = rows.map(({size, ...r}) => r);
        const bub = v => [...v.matchAll(/<g data-crs-bubble="([^"]+)"><title>[^<]*<\/title><circle ([^>]+)>/g)].map(m => m[1] + ' ' + m[2]).sort(), course = {show: 'one', calc: 'n', gap: 'smooth', top: 30, order: 'rank', sources: []};
        const a = clean(X.svgAt({kind: 'bubblemove', rows: noSize, o: {course}}, .5, {format: '16:9'}), 'sans taille'); assert.equal(bub(a).length, 3); assert.match(a, /Pas de donnée pour la taille/);
        const one = {kind: 'bubblemove', rows, o: {title: 'À moi', source: 'Relevé', xLabel: 'Enfants', yLabel: 'Âge', sizeLabel: 'Naissances', course}}, two = CD.adopt(one, true); assert.deepEqual(J(two.o.course.sources.map(s => s.label)), ['Enfants', 'Âge', 'Naissances']); assert.equal(two.rows.length, 27); assert.equal(two.o.title, 'À moi'); assert.equal(two.o.xLabel, undefined);
        for (const y of [1800, 1825, 1900]) assert.deepEqual(bub(X.svgAt(two, 0, {format: '16:9', year: y})), bub(X.svgAt(one, 0, {format: '16:9', year: y})), 'mêmes places, tailles et couleurs en ' + y); assert.equal(one.rows[0].src, undefined, 'l’original intact');
        const tb = X.build(two), st = X.atYear(tb, 1900); assert.equal(st.leader.label, 'LACOMBE', 'la plus grande bulle, sans mélanger les unités'); assert.equal(st.leader.value, 26); assert.ok(X.overtakes(tb).every(o => !/\(/.test(o.label)));
        const cols = s => R.KINDS.bubblemove.grids[0].cols.filter(c => !c.when || c.when({kind: 'bubblemove', ...s})).map(c => c.k); assert.deepEqual(J(cols(one)), ['name', 'year', 'x', 'y', 'size', 'group', 'color']); assert.deepEqual(J(cols(two)), ['name', 'year', 'value', 'group', 'color']); assert.deepEqual(J(cols({rows, o: {}})), ['name', 'year', 'x', 'y', 'size', 'group', 'color']);
    });
    await t('🗺️ carte : les noms du classement restent, qu’on les écrive ou non sur la carte ; un nom caché l’est dans toutes les données', () => {
        for (const names of [true, false, undefined]) { const s = X.sample('coursemap'); s.o.names = names; assert.ok((X.svgAt(s, .5, {format: '16:9'}).match(/>MAZAUD</g) || []).length >= 1, String(names)); }
        const s = {kind: 'barrace', rows: ['a', 'b'].flatMap(k => ['MAZAUD', 'DURAND'].flatMap(name => [1800, 1810].map(y => ({name, year: String(y), value: '3', src: k})))), o: {course: {sources: [src('a', 'table', 'Un'), src('b', 'table', 'Deux')], hide: ['MAZAUD']}}}; assert.deepEqual(J(X.build(s).series.map(x => x.label)), ['DURAND (Un)', 'DURAND (Deux)']);
    });
    await t('un fichier importé sans numéros de données, ou avec deux fois le même, reste lisible', () => { const s = CD.adopt({kind: 'barrace', rows: [{name: 'A', year: '1800', value: '1'}], o: {course: {sources: [{type: 'table', label: 'Un'}, {id: 'x"]', type: 'table', label: 'Deux'}, {id: 'x"]', type: 'table', label: 'Trois'}, null]}}}); assert.equal(new Set(s.o.course.sources.map(x => x.id)).size, 4); clean(R.svg(s, 900), 'import'); });
    await t('🎢 la carte du premier et l’année ne cachent rien ; rien ne sort de l’image ; deux noms qui se croisent restent lisibles', () => {
        const F = make([...BASE, 'app-course-core.js', 'heritage-diagram-course.js', 'heritage-diagram-course-donnees.js', 'heritage-diagram-course-mouvement.js']), W0 = F.diagramRender.textW, CM = F.courseMouvement, N = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE', 'MAZAUD-LACOMBE', 'DURAND-VALOMBRE', 'LACOMBE-DURAND', 'VALOMBRE-MAZAUD'];
        // le pire cas : huit noms presque égaux (toutes les barres sont longues), de grands nombres, un titre et des notes longs
        const near = N.flatMap((n, i) => [1750, 1760, 1770, 1800, 1850, 1860, 1870, 1900].map((y, j) => ({name: n, year: String(y), value: String(20000 + Math.round(900 * Math.sin(j * 1.7 + i))), lat: 44.5 + i * .25, lon: 1.3 + (i * 3 % 8) * .25})));
        const hard = kind => ({kind, rows: J(near), o: {title: 'Évolution du nombre de naissances par famille dans tout le département, de 1750 à 1900', unit: 'naissances', source: 'Archives départementales (exemple inventé), registres paroissiaux et d’état civil, relevé complet de toutes les communes du canton', course: {sources: [], show: 'one', calc: 'n', gap: 'hold', top: 6, order: 'rank'}, motion: {dur: 20, hold: 2}}});
        let n = 0; const bad = [];
        for (const kind of ['barrace', 'coursecols', 'courselines', 'coursering', 'coursemap']) for (const data of ['exemple', 'serré']) for (const style of ['count', 'dial', 'frieze']) for (const view of kind === 'coursering' ? ['', 'area'] : ['']) for (const [f, o] of [['16:9', {format: '16:9'}], ['1:1', {format: '1:1'}], ['9:16', {format: '9:16'}], ['900', {width: 900}], ['360', {width: 360}]]) {
            const s = data === 'serré' ? hard(kind) : F.course.sample(kind); s.o.motion.year = {on: true, style}; if (view) s.o.view = view; const film = CM.film(s);
            for (const y of [1755, 1803, 1861.5, 1866, 1880, 1888.8, 1900]) { const v = film.svg(y, o), [W, H] = CM.sizeOf(v), p = pieces(v, W0), id = [kind, view, data, style, f, y].filter(x => x !== '').join(' '), small = Math.sqrt(W * H) / 960; n++; clean(v, id); assert.ok(p.leader && p.year, id + ' : la carte et l’année sont là');
                for (const [what, z] of [['la carte', p.leader], ['l’année', p.year]]) { p.bars.forEach(b => { if (over(b.b, z) > 1.5) bad.push(`${id} : ${what} cache la barre ${b.name} (${over(b.b, z).toFixed(1)})`); }); p.texts.forEach(x => { if (x.op > .15 && over(x.b, z) > 2.5 * Math.max(.6, small)) bad.push(`${id} : ${what} cache « ${x.s} » (${over(x.b, z).toFixed(1)})`); }); }
                p.texts.forEach(x => { if (x.b[0] < -3 || x.b[2] > W + 3 || x.b[1] < -3 || x.b[3] > H + 3) bad.push(`${id} : « ${x.s} » sort de l’image (${x.b.map(q => q.toFixed(0))} sur ${W} × ${H})`); });
                if (kind !== 'coursemap') p.texts.forEach((a, i) => p.texts.slice(i + 1).forEach(b => { if (a.op > .5 && b.op > .5 && over(a.b, b.b) > Math.min(a.f, b.f) * .42) bad.push(`${id} : « ${a.s} » et « ${b.s} » se chevauchent (${over(a.b, b.b).toFixed(1)})`); })); } }
        assert.equal(n, 1260); assert.deepEqual(bad.slice(0, 40), [], bad.length + ' défauts');
    });
    await t('un titre trop long passe sur deux lignes, un titre court ne change pas ; un dessin par donnée n’a pas de « numéro 1 » pour tous', () => {
        const F = make([...BASE, 'app-course-core.js', 'heritage-diagram-course.js', 'heritage-diagram-course-donnees.js', 'heritage-diagram-course-mouvement.js']), CM = F.courseMouvement, title = v => [...((v.match(/<g class="dg-title"[^>]*>([\s\S]*?)<\/g>/) || [])[1] || '').matchAll(/<text[^>]*>([^<]*)</g)].map(m => m[1]);
        const s = F.course.sample('barrace'), long = 'Évolution du nombre de naissances par famille dans tout le département, de 1750 à 1900'; assert.deepEqual(title(CM.film(s).svg(1800, {format: '9:16'})), [s.o.title]);
        s.o.title = long; const l = title(CM.film(s).svg(1800, {format: '9:16'})); assert.equal(l.length, 2); assert.equal(l.join(' '), long); assert.deepEqual(title(CM.film(s).svg(1800, {format: '16:9'})), [long]); assert.equal(s.o.title, long, 'le diagramme n’est pas touché'); assert.equal(s.o.tx, undefined);
        const S = ['a', 'b'].map((x, i) => src(x, 'table', 'Donnée ' + x, {meta: {unit: ['naissances', 'habitants'][i]}})), rows = S.flatMap((q, i) => ['MAZAUD', 'DURAND'].flatMap((n, j) => [1800, 1850].map(y => ({name: n, year: String(y), value: String((i + 1) * 100 + j * (y - 1800)), src: q.id})))), sp = show => CM.film({kind: 'barrace', rows, o: {course: {sources: S, show}, motion: {dur: 20}}}).svg(1850, {format: '16:9'});
        assert.doesNotMatch(sp('split'), /data-course-place="leader"/); assert.match(sp('one'), /data-course-place="leader"/); assert.match(sp('split'), /data-course-place="year"/);
    });
    await t('26 et 100 données : toutes gardées, dessinées et enregistrées ; lues trois par trois en laissant la main à l’écran ; 200 au plus, écrit', async () => {
        const many = n => ({kind: 'barrace', rows: [], live: {course: true}, o: {title: 'Beaucoup', course: {top: 10, sources: Array.from({length: n}, (_, i) => src('s' + (i + 1), 'tree', 'Donnée ' + (i + 1), {named: 1, recipe: {what: 'births', by: 'last_name', step: String(i + 1)}}))}}}), api0 = ext.__app.api; let now = 0, peak = 0, calls = 0;
        ext.__app.api = async (a, q) => { calls++; peak = Math.max(peak, ++now); await new Promise(r => setTimeout(r, 12)); now--; const i = q.tstep; return {rows: Array.from({length: 12}, (_, j) => Array.from({length: 10}, (_, y) => ['NOM' + i + '-' + j, 1800 + y * 10, 1 + (i * 7 + j * 3 + y) % 50])).flat(), others: [], step: 10, from: 1800, to: 1890, zero: true, geo: {}, keys: 12, no_date: 0, counted: 100, unit: 'count', unit_label: 'naissances'}; };
        try { for (const n of [26, 100]) {
            CD.forget(); now = peak = calls = 0; let beats = 0, on = true; (function beat() { beats++; if (on) setTimeout(beat, 1); })();
            const s = await X.resolve(many(n)); on = false; assert.equal(calls, n, 'chaque donnée lue une fois'); assert.ok(peak <= 3, `${peak} à la fois`); assert.ok(beats > n / 3, `l’écran a eu la main ${beats} fois`);
            assert.equal(X.courseOf(s).sources.length, n); assert.equal(s.rows.length, n * 120); const tb = X.build(s); assert.equal(new Set(tb.series.map(x => x.src)).size, n, 'aucune donnée laissée de côté sans le dire');
            const last = X.sample('barrace'); last.o.course.sources = many(n).o.course.sources; last.rows = [{name: 'MAZAUD', year: '1800', value: '5', src: 's' + n}, {name: 'MAZAUD', year: '1850', value: '9', src: 's' + n}]; assert.match(X.svgAt(last, .5, {format: '16:9'}), /MAZAUD/, 'la dernière donnée court aussi');
            for (const k of ['barrace', 'courselines', 'coursering']) clean(X.svgAt({...s, kind: k}, .5, {format: '16:9'}), n + ' données, ' + k); await X.resolve(s); assert.equal(calls, n, 'gardées en mémoire : rien n’est relu à chaque retouche');
            const k = X.slim(s); assert.equal(k.rows.length, 0); assert.equal(k.o.course.sources.length, n); assert.ok(JSON.stringify(k).length < 150000, 'la recette tient dans un diagramme'); const e = J(k); assert.equal(X.hydrate(e, s), true); assert.equal(e.rows.length, s.rows.length);
        } } finally { ext.__app.api = api0; CD.forget(); }
        assert.equal(X.MAX_SOURCES, 200); assert.equal(X.courseOf(many(230)).sources.length, 200); const code = fs.readFileSync(path.join(appRoot, 'assets/js/heritage-diagram-course-donnees.js'), 'utf8'); assert.doesNotMatch(code, /autant de données que tu veux|Vingt-quatre/); assert.match(code, /Mêle jusqu’à \{n\} données/);
    });
    await t('ce qui change pendant une longue lecture n’est pas écrasé ; les sources du bas : huit, et le nombre des autres', async () => {
        const S = [src('s1', 'tree', 'Naissances', {recipe: {what: 'births', by: 'last_name'}}), src('t', 'table', 'Main')], s = {kind: 'barrace', rows: [{name: 'A', year: '1800', value: '3', src: 't'}], live: {course: true}, o: {course: {sources: S}}}, r = await X.resolve(s);
        const e = J(s); e.o.course.sources[0].recipe.what = 'deaths'; e.o.course.sources.push(src('s2', 'tree', 'Mariages')); e.rows = [{name: 'A', year: '1800', value: '99', src: 't'}, {name: 'LACOMBE', year: '1810', value: '4', src: 's2'}]; assert.equal(X.hydrate(e, r), false); assert.deepEqual(J(e.rows.map(x => [x.name, x.value])), [['A', '99'], ['LACOMBE', '4']]);
        const back = X.refill(J(X.slim(r)), r); assert.equal(back.rows.length, r.rows.length, '↶ : les chiffres reviennent sans relire'); const other = J(X.slim(r)); other.o.course.sources[0].recipe.what = 'deaths'; assert.deepEqual(J(X.refill(other, r).rows.map(x => x.src)), ['t'], 'une autre recette : relue, jamais les anciens chiffres');
        const many = {kind: 'barrace', rows: [], o: {course: {sources: Array.from({length: 30}, (_, i) => src('s' + i, 'table', 'D' + i, {meta: {source: 'Source ' + i}}))}}}; many.rows = many.o.course.sources.flatMap((x, i) => [1800, 1850].map(y => ({name: 'N' + i, year: String(y), value: '3', src: x.id}))); const note = ext.courseDraw.footNotes(many, X.build(many)).find(x => x.k === 'src').text; assert.match(note, /Source 7 ; et 22 autres/);
        many.o.course.sources[0].meta.names = 3471; assert.match(ext.courseDraw.footNotes(many, X.build(many)).map(x => x.text).join('\n'), /3.500 noms en tout ; les 10 premiers sont montrés/, 'le vrai nombre de noms, même quand la donnée n’en garde que les plus grands');
    });
    await t('trop de chiffres : le premier de chaque date reste, les autres s’additionnent dans « Autres », les tableaux écrits à la main ne bougent pas', () => {
        const mk = (i, own) => ({own, meta: {zero: true, step: 10, from: 1700, to: 1990}, rows: Array.from({length: 120}, (_, j) => Array.from({length: 30}, (_, y) => ({name: 'N' + j, year: String(1700 + y * 10), value: String(1 + (j * 31 + y * 17 + i) % 97)}))).flat()});
        const P = Array.from({length: 40}, (_, i) => mk(i, i === 3)), sums = p => { const m = {}; p.rows.forEach(r => { m[r.year] = (m[r.year] || 0) + Number(r.value); }); return m; }, best = p => { const m = {}; p.rows.forEach(r => { if (!r.rest) m[r.year] = Math.max(m[r.year] || 0, Number(r.value)); }); return m; }, was = P.map(p => [sums(p), best(p)]), own = P[3].rows;
        CD.trim(P, 10); assert.equal(P[3].rows, own); assert.ok(!P[3].meta.kept); assert.ok(P[0].meta.kept >= 10 && P[0].meta.kept < 120); P.forEach((p, i) => { assert.deepEqual(sums(p), was[i][0], 'les totaux'); assert.deepEqual(best(p), was[i][1], 'les premiers'); });
        const M = Array.from({length: 40}, (_, i) => mk(i)); M.forEach(p => { p.meta = {zero: false}; }); CD.trim(M, 10); assert.ok(M[0].meta.kept < 120 && !M[0].rows.some(r => r.rest), 'une moyenne ne s’additionne pas');
        const Q = [mk(0)], q = Q[0].rows; CD.trim(Q, 10); assert.equal(Q[0].rows, q, 'une donnée ordinaire n’est pas touchée');
    });
    await t('🧾 le Tableur : une plage liée est relue', async () => { ext.sheetLink = {cells: async L => (L.wb === 3 ? {cells: [['Nom', '1800', '1810'], ['LACOMBE', '2', '6']], label: 'Classeur'} : null)}; const r = await CD.compute(src('s1', 'table', 'C', {recipe: {sheet: {wb: 3}}})); assert.equal(r.rows.length, 2); await assert.rejects(CD.compute(src('s1', 'table', 'C', {recipe: {sheet: {wb: 4}}})), /introuvable/); });
    await t('textes piégés : rien ne sort du dessin', () => { const bad = '"><script>alert(1)</script>'; for (const k of X.KINDS) { const s = X.sample(k); s.rows.forEach((r, i) => { if (i < 20) { r.name = bad; r.color = '"onload="x'; r.img = 'javascript:x'; } }); s.o.title = bad; s.o.course.sources = [src('a', 'table', bad, {meta: {unit: bad, source: bad}})]; assert.doesNotMatch(X.svgAt(s, .5), /<script|onload="x|javascript:/, k); } });
    await t('index.php charge tout, dans l’ordre', () => { const i = fs.readFileSync(path.join(appRoot, 'index.php'), 'utf8'), at = f => { const k = i.indexOf(f + '?v='); assert.ok(k > 0, f); return k; }; const L = ['heritage-diagram-lot17.js', 'heritage-diagram-perso-plus2.js', 'app-course-core.js', 'heritage-diagram-course.js', 'heritage-diagram-course-donnees.js', 'heritage-diagram-course-mouvement.js'].map(at); assert.deepEqual([...L].sort((a, b) => a - b), L); at('assets/css/course.css'); });
};

/* ═════ 2. et 3. Serveur, navigateur ═════ */
const SEED = String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(id,name,county,country,latitude,longitude,admin2_code) VALUES (1,'Tulle','Corrèze','France',45.2694,1.768,'19'),(2,'Naves','Corrèze','France',45.3118,1.7521,'19')");
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)');
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,title) VALUES(?,?,?,?,?,?,?,?,?)');
$N = ['MAZAUD','LACOMBE','DURAND','VALOMBRE'];
for ($i = 1; $i <= 60; $i++) { $y = 1750 + $i * 2; $ins->execute([$i, $i % 2 ? 'Jean' : 'Marie', $N[$i % 4], $i % 2 ? 'male' : 'female', 'deceased', $i === 1 ? 1 : 0, 0]); $ev->execute(['person', $i, null, $t('BIRT'), (string) $y, $y, (string) $y, 1 + $i % 2, '']); }
$ins->execute([61,'Paul','VIVANT','male','living',0,0]); $ev->execute(['person',61,null,$t('BIRT'),'1990',1990,'1990',1,'']);
$ins->execute([62,'Rose','SECRET','female','deceased',0,1]); $ev->execute(['person',62,null,$t('BIRT'),'1850',1850,'1850',1,'']);
$ins->execute([63,'Anne','MAZAUD','female','living',0,0]); $ev->execute(['person',63,null,$t('BIRT'),'1985',1985,'1985',1,'']);
$ins->execute([64,'Luc','MAZAUD','male','deceased',0,0]); $ev->execute(['person',64,null,$t('BIRT'),'',null,null,1,'']);
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2),(2,61,62)"); $ev->execute(['family',null,1,$t('MARR'),'1775',1775,'1775',1,'']); $ev->execute(['family',null,2,$t('MARR'),'2012',2012,'2012',1,'']);
echo 'ok';`;
const server = async () => {
    const php = findPhp([devBundledPhp()]); if (!php) { console.log('— PHP absent : serveur et navigateur sautés'); return; }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-course-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'}; fs.mkdirSync(path.join(dir, 'media'));
    const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', SEED], {cwd: appRoot, encoding: 'utf8', env}); if (r.status !== 0 || !String(r.stdout).includes('ok')) throw new Error(r.stderr || r.stdout);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); }), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, [...phpRuntimeArgs(php), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
        let cookie = ''; await fetch(base).then(x => { cookie = (x.headers.get('set-cookie') || '').split(';')[0]; return x.text(); });
        const cnt = async q => (await fetch(`${base}api.php?action=diagram_app_count&${new URLSearchParams({out: 'course', limit: 0, ...q})}`, {headers: {Cookie: cookie}})).json(), sum = x => x.rows.reduce((a, l) => a + l[2], 0);
        await t('serveur : naissances par nom et par pas d’années', async () => { const x = await cnt({what: 'births', by: 'last_name', share: 1}); assert.equal(x.error, undefined, x.error); assert.equal(sum(x), 60); assert.equal(x.keys, 4); assert.equal(x.zero, true); assert.equal(x.no_date, 1, 'Luc, sans date'); const y = await cnt({what: 'births', by: 'last_name', share: 1, tstep: 50}); assert.equal(y.step, 50); assert.equal(sum(y), 60); });
        await t('serveur : share=1 ne compte ni ne nomme un vivant ou une fiche confidentielle, dans aucune mesure', async () => {
            const a = await cnt({what: 'births', by: 'last_name'}); assert.equal(sum(a), 63, 'à l’écran, sans share, tout'); 
            for (const what of ['persons', 'births', 'marriages', 'events', 'families', 'p_birth', 'places']) for (const by of ['last_name', 'commune', 'sex', 'first_name']) { const x = await cnt({what, by, share: 1}); assert.doesNotMatch(JSON.stringify(x), /VIVANT|SECRET|Paul|Rose|198[05]|199|201/, what + ' ' + by); }
        });
        await t('serveur : par commune avec ses coordonnées ; groupe et critères suivis', async () => { const x = await cnt({what: 'births', by: 'commune', share: 1}); assert.deepEqual(x.geo.Tulle, [45.2694, 1.768]); assert.equal(sum(await cnt({what: 'births', by: 'last_name', share: 1, rules: JSON.stringify([{field: 'gender', value: 'male'}])})), 30); });
        if (!process.env.NO_BROWSER) await browserPart(base);
    } finally { proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};
async function browserPart(base) {
    let chromium = null; try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({chromium} = require('playwright')); } catch (_) {} }
    if (!chromium) { console.log('— Playwright absent : navigateur sauté'); return; }
    const browser = await chromium.launch();
    try { for (const [w, dark] of [[1440, false], [390, false], [390, true]]) await t(`navigateur : ${w} px${dark ? ', sombre' : ''}`, async () => {
        const p = await browser.newPage({viewport: {width: w, height: 900}, colorScheme: dark ? 'dark' : 'light'}), errs = []; p.setDefaultTimeout(60000); p.on('pageerror', e => errs.push(String(e))); await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
        try {
        await p.goto(base, {waitUntil: 'domcontentloaded', timeout: 120000}); await p.waitForFunction(() => window.LCNDA_EXT?.courseData && window.LCNDA_EXT.openDiagramEditor && window.LCNDA_APP?.state?.bootstrap, null, {timeout: 120000}); if (dark) await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
        const shot = async n => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, `course-${n}-${w}${dark ? '-sombre' : ''}.png`)}); } }, spec = () => p.evaluate(() => [...document.querySelectorAll('.h-dg-dlg')].pop()._spec());
        const click = s => p.evaluate(q => { const e = [...document.querySelectorAll('.h-dg-dlg ' + q)].pop(); if (!e) throw new Error('absent : ' + q); e.click(); }, s);
        const wide = async n => assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('[data-crs], [data-crs] *')].filter(e => e.offsetParent && !e.closest('textarea, select, .h-crs-nm') && (e.getBoundingClientRect().right > innerWidth + 1 || e.matches('[data-crs]') && e.scrollWidth > e.clientWidth + 2)).slice(0, 4).map(e => e.outerHTML.slice(0, 120))), [], n + ' : rien ne dépasse');
        await p.evaluate(() => window.LCNDA_EXT.openDiagramEditor(null, {spec: window.LCNDA_EXT.course.sample('coursecols'), name: 'Essai'})); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg');
        await click('[data-dg-tab="app"]'); await p.waitForSelector('[data-crs-addbox]'); await wide('ajouter'); await shot('ajouter');
        await click('[data-crs-new="tree"]'); await p.waitForFunction(() => /\d noms/.test(document.querySelector('[data-crs-status]')?.textContent || ''), null, {timeout: 20000}); let s = await spec(); assert.equal(s.o.course.sources.length, 1); assert.ok(s.live.course); assert.ok(s.rows.every(r => !/VIVANT|SECRET/.test(r.name))); await wide('arbre'); await shot('arbre');
        await click('[data-crs-open]'); await click('[data-crs-add]'); await click('[data-crs-new="table"]'); await p.fill('.h-dg-dlg [data-crs-text]', 'Nom\t1760\t1860\nTulle\t4\t30'); await click('[data-crs-textok]'); await p.waitForFunction(() => [...document.querySelectorAll('.h-dg-dlg')].pop()._spec().rows.some(r => r.name === 'Tulle'));
        await click('[data-crs-set="show"][value="split"]'); await p.waitForFunction(() => document.querySelectorAll('[data-dg-preview] [data-crs-split]').length === 2, null, {timeout: 15000}); await wide('deux dessins'); await shot('deux-dessins');
        await click('[data-crs-src]:last-child [data-crs-del]'); assert.equal((await spec()).o.course.sources.length, 1); await p.evaluate(() => { const b = [...document.querySelectorAll('button')].filter(x => x.getClientRects().length && /Annuler/.test(x.textContent) && !x.matches('[data-dg-undo]')).pop(); if (!b) throw new Error('pas de ↶ Annuler'); b.click(); }); assert.equal((await spec()).o.course.sources.length, 2, '↶');
        await click('[data-crs-adv] > summary'); await p.waitForSelector('[data-crs-name]'); await wide('avancés'); await click('[data-crs-adv] > summary');
        await click('[data-dg-tab="perso"]'); assert.ok(await p.evaluate(() => [...document.querySelectorAll('.h-dg-dlg *')].some(e => /Barres et parts/.test(e.textContent)))); await click('[data-dg-tab="data"]'); await p.waitForSelector('[data-dg-tomotion]', {state: 'attached'});
        // cent données : la liste se replie, se cherche, s'écrit trente par trente ; une de plus s'ajoute
        await p.evaluate(() => { const n = 100, sources = Array.from({length: n}, (_, i) => ({id: 's' + (i + 1), type: 'table', label: 'Donnée ' + (i + 1), named: 1, recipe: {}, meta: {source: 'Source ' + (i + 1), unit: 'habitants'}})), rows = sources.flatMap((x, i) => [1800, 1850, 1900].map((y, k) => ({name: 'Lieu ' + (i + 1), year: String(y), value: String(10 + (i * 7 + k * 13) % 90), src: x.id}))); window.LCNDA_EXT.openDiagramEditor(null, {spec: {kind: 'barrace', rows, o: {title: 'Cent données', course: {sources, show: 'one', calc: 'n', gap: 'smooth', top: 10}}}, name: 'Cent données'}); });
        await p.waitForFunction(() => /Lieu/.test([...document.querySelectorAll('.h-dg-dlg')].pop()?.querySelector('[data-dg-preview] svg')?.textContent || '')); await click('[data-dg-tab="app"]'); await p.waitForSelector('[data-crs-fold]'); const cards = () => p.evaluate(() => [...document.querySelectorAll('.h-dg-dlg')].pop().querySelectorAll('article[data-crs-src]').length);
        assert.equal(await cards(), 30); await wide('cent données'); await shot('cent-donnees'); await click('[data-crs-more]'); assert.equal(await cards(), 60); await p.evaluate(() => { const i = [...document.querySelectorAll('.h-dg-dlg [data-crs-find]')].pop(); i.focus(); i.value = 'donnee 87'; i.dispatchEvent(new Event('input', {bubbles: true})); }); await p.waitForFunction(() => [...document.querySelectorAll('.h-dg-dlg')].pop().querySelectorAll('article[data-crs-src]').length === 1); assert.ok(await p.evaluate(() => document.activeElement.matches('[data-crs-find]')), 'on peut continuer d’écrire');
        await click('[data-crs-src] [data-crs-open]'); await p.waitForSelector('[data-crs-recipe]'); await wide('une donnée sur cent'); await shot('une-sur-cent'); await click('[data-crs-src] [data-crs-first]'); assert.equal((await spec()).o.course.sources[0].label, 'Donnée 87'); await click('[data-crs-add]'); await click('[data-crs-new="hand"]'); assert.equal((await spec()).o.course.sources.length, 101); await click('[data-crs-fold] > summary'); await shot('cent-repliees');
        assert.deepEqual(errs, []); } catch (e) { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, `course-rate-${w}${dark ? '-sombre' : ''}.png`)}).catch(() => {}); } if (errs.length) e.message += '\n  page : ' + errs.join(' | '); throw e; } finally { await p.close(); }
    }); } finally { await browser.close(); }
}
(async () => { await sandbox(); await server().catch(e => { failed++; console.error('✗ serveur', e); }); console.log(`\n${passed} réussis, ${failed} ratés`); process.exit(failed ? 1 : 0); })();
