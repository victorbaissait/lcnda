'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📊 Quatre diagrammes de plus (assets/js/heritage-diagram-nouveaux4.js) : ± barres d'erreur, ┤ barres OHLC, ⌐ Kagi, ✕ point et figure.
 *     node tests/test-diagramme-nouveaux4.js        (captures : SHOTS=dossier node tests/test-diagramme-nouveaux4.js)
 *  1. Bac à sable : rangés dans « Chiffres » ; barres d'erreur : bouts = valeur ± marge (ou bas / haut écrits), au bon endroit du dessin,
 *     debout et couché, moustaches et point réglables ; colonnes groupées : déjà là (📊 Colonnes : séries côte à côte, sans chevauchement) ;
 *     OHLC : trait du plus bas au plus haut, petit trait d'ouverture à gauche, de clôture à droite ; Kagi : on ne tourne que si l'écart
 *     atteint le seuil, épais au-dessus de l'ancienne épaule, fin sous l'ancienne taille ; point et figure : cases, X / O, retournement
 *     à 3 cases sur une série connue ; mêmes données et mêmes « Des données de mon arbre » que les 🕯 chandeliers ; textes piégés échappés ;
 *     textes traduits (7 langues).
 *  2. Navigateur (PHP + Playwright ; sinon sauté) à 1440 px, 390 px et en sombre : les quatre tuiles dans la galerie « Nouveau diagramme »,
 *     dessinées dans l'aperçu de l'éditeur, pas de défilement de côté, aucune erreur JavaScript.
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
const KINDS = ['errorbars', 'ohlc', 'kagi', 'pnf'];
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');

const sb = { window: {}, console, setTimeout, clearTimeout, Intl };
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-lot-b.js', 'heritage-diagram-nouveaux4.js']) vm.runInContext(src('assets/js/' + f), sb, { filename: f });
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, N = ext.diagramNouveaux4;
const J_N = { kagi: (...a) => J(N.kagi(...a)), pnf: (...a) => J(N.pnf(...a)) };
const BAD = /Dessin impossible|NaN|undefined|Infinity/;
const num = s => Number(s);
const J = x => JSON.parse(JSON.stringify(x)); // les tableaux du bac à sable (autre « realm ») → tableaux d'ici
const groups = (svg, attr) => [...svg.matchAll(new RegExp(`<g ${attr}="(\\d+)"([^>]*)>([\\s\\S]*?)</g>`, 'g'))].map(m => ({ i: +m[1], a: Object.fromEntries([...m[2].matchAll(/data-([\w-]+)="([^"]*)"/g)].map(x => [x[1], x[2]])), body: m[3] }));
const lines = (body, cls) => [...body.matchAll(new RegExp(`<line x1="([-\\d.]+)" y1="([-\\d.]+)" x2="([-\\d.]+)" y2="([-\\d.]+)"[^>]*class="${cls}"`, 'g'))].map(m => m.slice(1, 5).map(Number));
const TRAP = '<img src=x onerror="window.__xss=1">\'"&';

const sandbox = async () => {
    await t('les quatre sortes sont dans « Chiffres » : icône, aide, tableau, réglages, exemple (noms inventés)', () => {
        assert.deepEqual([...N.KINDS], KINDS);
        for (const k of KINDS) { const K = R.KINDS[k]; assert.equal(K.group, 'Chiffres', k); assert.ok(K.icon && K.label && String(K.help).length > 60, k);
            assert.ok(K.grids.length >= 1 && K.options.length >= 8 && typeof K.sample === 'function', k);
            const s = K.sample(); assert.ok(s.rows.length >= 5, k); assert.doesNotMatch(JSON.stringify(s), /DURAND|MARTIN|Dupont/i, 'noms inventés'); }
        assert.equal(R.KINDS.columns.label, 'Colonnes'); assert.ok(!R.KINDS.grouped, 'pas de « colonnes groupées » en double');
    });
    await t('chaque exemple se dessine (900 et 390 px), avec tous les réglages possibles, sans NaN', () => {
        for (const k of KINDS) for (const W of [900, 390]) { const sp = R.KINDS[k].sample(), s = R.svg({ kind: k, ...sp }, W);
            assert.match(s, /^<svg [^>]*role="img"/, k); assert.doesNotMatch(s, BAD, `${k} ${W}`); assert.ok(s.length > 2000, `${k} ${W}`);
            for (const o of [{ orient: 'h', bars: true, whiskers: false, mean: false, colorBy: 'one' }, { colorBy: 'row', values: false }, { revMode: 'abs', revAbs: 2, price: 'mid', values: true, labels: false }, { method: 'hl', box: 0, rev: 1, grid: false }, { oneColor: true, ma: 3, unit: 'none', unitFree: 'sols' }, { height: 300 }])
                assert.doesNotMatch(R.svg({ kind: k, ...sp, o: { ...sp.o, ...o } }, W), BAD, `${k} ${JSON.stringify(o)}`); }
    });

    /* ± barres d'erreur */
    await t('barres d’erreur : les bouts sont valeur ± marge, ou le bas et le haut écrits', () => {
        assert.deepEqual({ ...N.errorOf({ value: '45', margin: '5' }) }, { value: 45, lo: 40, hi: 50, guessed: false });
        assert.deepEqual({ ...N.errorOf({ value: 45, margin: -5 }) }, { value: 45, lo: 40, hi: 50, guessed: false }, 'une marge négative compte comme ±');
        assert.deepEqual({ ...N.errorOf({ low: '1780', high: '1785' }) }, { value: 1782.5, lo: 1780, hi: 1785, guessed: true }, '« entre 1780 et 1785 »');
        assert.deepEqual({ ...N.errorOf({ value: '60', low: '50', high: '62' }) }, { value: 60, lo: 50, hi: 62, guessed: false }, 'marge pas pareille des deux côtés');
        assert.deepEqual({ ...N.errorOf({ value: '3,5', margin: '0,5' }) }, { value: 3.5, lo: 3, hi: 4, guessed: false }, 'virgule française');
        assert.equal(N.errorOf({ label: 'x' }), null);
    });
    await t('barres d’erreur : dans le dessin, debout puis couché, le trait va de valeur − marge à valeur + marge, moustaches et point', () => {
        const rows = [{ label: 'A', value: '45', margin: '5' }, { label: 'B', value: '30', margin: '10' }, { label: 'C', low: '20', high: '26' }];
        for (const orient of ['v', 'h']) {
            const s = R.svg({ kind: 'errorbars', rows, o: { orient } }, 700), g = groups(s, 'data-n4-eb');
            assert.equal(g.length, 3, orient);
            assert.deepEqual(g.map(x => [num(x.a.v), num(x.a.lo), num(x.a.hi)]), [[45, 40, 50], [30, 20, 40], [23, 20, 26]], orient);
            g.forEach(x => { const lo = num(x.a.plo), v = num(x.a.pv), hi = num(x.a.phi);
                if (x.i < 2) assert.ok(Math.abs((v - lo) - (hi - v)) < .05, `${orient} ${x.i} : marge pareille des deux côtés en pixels`);
                const caps = lines(x.body, 'n4-cap'); assert.equal(caps.length, 2, 'deux moustaches');
                const at = orient === 'v' ? caps.map(c => c[1]).sort((a, b) => a - b) : caps.map(c => c[0]).sort((a, b) => a - b);
                assert.deepEqual(at, [lo, hi].sort((a, b) => a - b), `${orient} : moustaches aux deux bouts`);
                assert.match(x.body, /class="n4-mean"/); });
            // l'échelle : 10 unités ↔ même longueur pour A (±5 → 10) et la moitié de B (±10 → 20)
            const span = x => Math.abs(num(x.a.phi) - num(x.a.plo)); assert.ok(Math.abs(span(g[1]) - 2 * span(g[0])) < .1, orient + ' : proportionnel');
            if (orient === 'v') assert.ok(num(g[0].a.phi) < num(g[0].a.plo), 'debout : le haut est plus haut à l’écran');
        }
        const off = R.svg({ kind: 'errorbars', rows, o: { whiskers: false, mean: false } }, 700); assert.doesNotMatch(off, /n4-cap|n4-mean/, 'sans moustaches ni point');
        assert.match(R.svg({ kind: 'errorbars', rows, o: {} }, 700), /45 ± 5/, 'la valeur et sa marge écrites');
    });
    await t('colonnes groupées : déjà faites par 📊 Colonnes — les séries d’une catégorie côte à côte, même largeur, sans chevauchement', () => {
        const spec = { kind: 'columns', series: [{ name: 'Baptêmes' }, { name: 'Mariages' }, { name: 'Sépultures' }], rows: [{ label: '1700', s0: 30, s1: 8, s2: 25 }, { label: '1710', s0: 28, s1: 9, s2: 40 }] };
        const rects = [...R.svg(spec, 800).matchAll(/<rect x="([\d.]+)" y="[\d.]+" width="([\d.]+)" height="([\d.]+)" fill="(#[0-9a-f]+)"/g)].map(m => ({ x: +m[1], w: +m[2], h: +m[3], c: m[4] }));
        assert.equal(rects.length, 6, 'une colonne par série et par catégorie');
        for (const cat of [rects.slice(0, 3), rects.slice(3)]) {
            assert.equal(new Set(cat.map(r => r.c)).size, 3, 'trois couleurs'); assert.ok(cat.every(r => Math.abs(r.w - cat[0].w) < .01), 'même largeur');
            for (let i = 1; i < 3; i++) assert.ok(cat[i].x >= cat[i - 1].x + cat[i - 1].w - .01, 'côte à côte, sans chevauchement'); }
        assert.ok(rects[3].x > rects[2].x + rects[2].w, 'la catégorie suivante plus loin');
        const s1 = rects.slice(0, 3).map(r => r.h); assert.ok(s1[0] > s1[2] && s1[2] > s1[1], 'hauteurs ∝ valeurs (30 > 25 > 8)');
    });

    await t('barres d’erreur : « Des données de mon arbre » = âge au décès / mariage / 1er enfant, moyenne et marge par quart de siècle', async () => {
        const app = R.KINDS.errorbars.app; assert.ok(app && app.sources.length >= 2, 'au moins deux choix');
        assert.deepEqual([...app.sources.map(s => s[0])], [...ext.diagramLotB.MARGIN_SRC.map(s => s[0])]);
        const real = ext.diagramLotB; ext.diagramLotB = { ...real, tree: async () => ({ people: [{ id: 1, start: true }] }), walk: () => new Set([1]),
            marginRows: () => [{ label: '1700', s0: '52.5', s1: '40', s2: '65', n: '12' }, { label: '1725', s0: '55', s1: '45', s2: '66', n: '8' }] };
        try { const s = await R.KINDS.errorbars.app.fill({ kind: 'errorbars', o: {} }, 'lb:death:sd:anc');
            assert.deepEqual(J(s.rows), [{ label: '1700–1724', value: '52.5', low: '40', high: '65' }, { label: '1725–1749', value: '55', low: '45', high: '66' }]);
            assert.match(s.o.title, /Âge au décès/); const g = groups(R.svg(s, 600), 'data-n4-eb'); assert.deepEqual(g.map(x => [num(x.a.v), num(x.a.lo), num(x.a.hi)]), [[52.5, 40, 65], [55, 45, 66]]);
        } finally { ext.diagramLotB = real; }
    });
    /* ┤ OHLC */
    await t('OHLC : trait du plus bas au plus haut, ouverture à gauche, clôture à droite, couleur selon hausse / baisse', () => {
        const rows = [{ label: '1770', open: 10, close: 14, low: 10, high: 14 }, { label: '1771', open: 14, close: 11, low: 9, high: 15 }];
        const s = R.svg({ kind: 'ohlc', rows, o: { upColor: '#00aa00', downColor: '#aa0000' } }, 600), g = groups(s, 'data-n4-ohlc');
        assert.equal(g.length, 2);
        const [hl0] = lines(g[0].body, 'n4-hl'), [op0] = lines(g[0].body, 'n4-open'), [cl0] = lines(g[0].body, 'n4-close');
        const yTop = Math.min(hl0[1], hl0[3]), yBot = Math.max(hl0[1], hl0[3]);
        assert.equal(op0[1], yBot, 'ouverture = plus bas (10) : en bas du trait'); assert.equal(cl0[1], yTop, 'clôture = plus haut (14) : en haut');
        assert.ok(op0[0] < hl0[0] && op0[2] === hl0[0], 'ouverture : petit trait à gauche'); assert.ok(cl0[0] === hl0[0] && cl0[2] > hl0[0], 'clôture : petit trait à droite');
        assert.match(g[0].body, /stroke="#00aa00"/); assert.match(g[1].body, /stroke="#aa0000"/);
        const [hl1] = lines(g[1].body, 'n4-hl'), [op1] = lines(g[1].body, 'n4-open'), [cl1] = lines(g[1].body, 'n4-close'), px = (hl0[3] - hl0[1]) / (10 - 14);
        assert.ok(Math.abs(op1[1] - op0[1] - px * (14 - 10)) < .05 && Math.abs(cl1[1] - op0[1] - px * (11 - 10)) < .05, 'même échelle : 14 et 11 au bon niveau');
        assert.ok(Math.abs(Math.min(hl1[1], hl1[3]) - op0[1] - px * (15 - 10)) < .05, 'plus haut 15');
    });
    await t('OHLC, Kagi, point et figure : mêmes colonnes et mêmes « Des données de mon arbre » que les 🕯 chandeliers', () => {
        const keys = g => g[0].cols.map(c => c.k).join(',');
        for (const k of ['ohlc', 'kagi', 'pnf']) assert.equal(keys(R.KINDS[k].grids), keys(R.KINDS.candles.grids), k);
        const fake = { sources: [['births', 'x']], fill: async s => s }; R.KINDS.candles.app = fake;
        for (const k of ['ohlc', 'kagi', 'pnf']) assert.equal(R.KINDS[k].app, fake, k + ' : la source des chandeliers');
        delete R.KINDS.candles.app;
        const cs = R.KINDS.candles.sample(); for (const k of ['ohlc', 'kagi', 'pnf']) assert.doesNotMatch(R.svg({ ...cs, kind: k }, 700), BAD, k + ' avec l’exemple des chandeliers');
    });

    /* ⌐ Kagi */
    await t('Kagi : on ne tourne que si le prix revient d’au moins le seuil', () => {
        const k = J_N.kagi([10, 12, 11.5, 14, 13, 10, 11, 9, 12, 15], 2);
        assert.deepEqual(k.cols.map(c => [c.dir, c.start, c.end]), [[1, 10, 14], [-1, 14, 9], [1, 9, 15]], '11,5 (−0,5), 13 (−1), 11 (+1) : pas de tournant');
        assert.deepEqual(J_N.kagi([10, 14, 12], 2).cols.map(c => [c.dir, c.start, c.end]), [[1, 10, 14], [-1, 14, 12]], 'écart = seuil (2) : on tourne');
        assert.deepEqual(J_N.kagi([10, 14, 12.01], 2).cols.map(c => [c.dir, c.start, c.end]), [[1, 10, 14]], 'écart 1,99 < seuil : on ne tourne pas');
        assert.deepEqual(J_N.kagi([100, 120, 114], 5, true).cols.length, 2, '6 sur 120 = 5 % : on tourne');
        assert.deepEqual(J_N.kagi([100, 120, 115], 5, true).cols.length, 1, '5 sur 120 < 5 % : on ne tourne pas');
        assert.deepEqual(J_N.kagi([5], 1).cols, []);
    });
    await t('Kagi : épais au-dessus de l’ancienne épaule, fin sous l’ancienne taille (le changement au bon niveau)', () => {
        const { cols, segs } = J_N.kagi([10, 12, 11.5, 14, 13, 10, 11, 9, 12, 15], 2);
        assert.deepEqual(segs.map(s => [s.col, s.y0, s.y1, s.thick]), [[0, 10, 14, true], [1, 14, 10, true], [1, 10, 9, false], [2, 9, 14, false], [2, 14, 15, true]]);
        assert.deepEqual(cols.map(c => [c.thickStart, c.thickEnd]), [[true, true], [true, false], [false, true]]);
        // une baisse qui ne passe pas sous la taille reste épaisse ; une hausse qui ne passe pas l'épaule reste fine
        const b = J_N.kagi([10, 14, 11, 13, 11], 2); assert.equal(b.cols.length, 4); assert.ok(b.segs.every(s => s.thick), 'jamais sous la taille d’avant (10 puis 11) : toujours épais');
        const b2 = J_N.kagi([10, 14, 11, 13, 10.5], 2); assert.deepEqual(b2.segs.slice(-2).map(s => [s.y0, s.y1, s.thick]), [[13, 11, true], [11, 10.5, false]], 'sous la taille 11 : fin à partir de 11');
        const c = J_N.kagi([20, 15, 18, 16, 18], 2); assert.equal(c.cols.length, 4); assert.ok(c.segs.every(s => !s.thick), 'jamais au-dessus de l’épaule d’avant (20 puis 18) : toujours fin');
        const svg = R.svg({ kind: 'kagi', rows: [10, 12, 11.5, 14, 13, 10, 11, 9, 12, 15].map((v, i) => ({ label: String(1760 + i), close: v })), o: { revMode: 'abs', revAbs: 2, thickW: 5, thinW: 1 } }, 600);
        assert.equal((svg.match(/class="n4-kagi-thick"/g) || []).length, 3); assert.equal((svg.match(/class="n4-kagi-thin"/g) || []).length, 2);
        assert.match(svg, /stroke-width="5" class="n4-kagi-thick"/); assert.match(svg, /stroke-width="1" class="n4-kagi-thin"/);
        assert.equal((svg.match(/data-n4-kagi="/g) || []).length, 3, 'trois colonnes');
    });

    /* ✕ point et figure */
    await t('point et figure : cases d’une taille donnée, colonnes X / O, retournement à 3 cases (série connue)', () => {
        const P = [10, 11, 12, 13, 12, 11, 10, 9, 10, 11, 12, 13, 14];
        assert.deepEqual(J_N.pnf(P, 1, 3).map(c => [c.type, c.from, c.to]), [['X', 11, 13], ['O', 12, 9], ['X', 10, 14]]);
        assert.deepEqual(J_N.pnf(P, 1, 4).map(c => [c.type, c.from, c.to]), [['X', 11, 13], ['O', 12, 9], ['X', 10, 14]], 'à 4 cases : 13 → 9 suffit (4 cases), 9 → 13 aussi');
        assert.deepEqual(J_N.pnf(P, 1, 5).map(c => [c.type, c.from, c.to]), [['X', 11, 14]], 'à 5 cases : 13 → 9 ne suffit pas');
        assert.deepEqual(J_N.pnf(P.map(v => v * 2), 2, 3).map(c => [c.type, c.from, c.to]), [['X', 11, 13], ['O', 12, 9], ['X', 10, 14]], 'case de 2 : mêmes colonnes');
        assert.deepEqual(J_N.pnf([10, 10.4, 10.9, 11.2], 1, 3).map(c => [c.type, c.from, c.to]), [['X', 11, 11]], 'une case remplie seulement quand le prix l’atteint');
        assert.deepEqual(J_N.pnf([10, 10.5, 10.2], 1, 3), [], 'moins d’une case : rien');
        const hl = J_N.pnf([{ high: 10, low: 10 }, { high: 13.5, low: 12 }, { high: 12.5, low: 9.8 }], 1, 3, true).map(c => [c.type, c.from, c.to]);
        assert.deepEqual(hl, [['X', 11, 13], ['O', 12, 10]], 'plus haut / plus bas');
        assert.equal(N.autoBox(10, 30), 1); assert.equal(N.autoBox(1000, 3000), 100);
        const svg = R.svg({ kind: 'pnf', rows: P.map((v, i) => ({ label: String(1760 + i), close: v })), o: { box: 1, rev: 3 } }, 600);
        assert.equal((svg.match(/class="n4-x"/g) || []).length, 3 + 5, 'X : 3 + 5 cases'); assert.equal((svg.match(/<ellipse class="n4-o"/g) || []).length, 4, 'O : 4 cases');
        assert.deepEqual(groups(svg, 'data-n4-pf').map(g => [g.a.type, +g.a.from, +g.a.to]), [['X', 11, 13], ['O', 12, 9], ['X', 10, 14]]);
    });

    await t('vide, lignes abîmées, réglages absurdes : un message, jamais d’erreur ; beaucoup de lignes : rapide', () => {
        for (const k of KINDS) {
            for (const spec of [{ kind: k }, { kind: k, rows: [] }, { kind: k, rows: [null, 'x', 4, [], {}, { label: {}, value: 'x', open: [], close: null, margin: 'abc' }], o: null },
                { kind: k, rows: [{ label: 'a', value: 1e300, margin: 1e300, open: 1e300, close: -1e300, low: 0, high: 1 }, { label: 'b', open: 1, close: 1 }], o: { box: -3, rev: 1e9, revPct: -1, capW: 1e9, dot: -1, height: -5, decimals: 9 } },
                { kind: k, rows: [{ label: 'a', close: 5 }, { label: 'b', close: 5 }] }]) {
                const s = R.svg(spec, 390); assert.doesNotMatch(s, /Dessin impossible|NaN/, `${k} ${JSON.stringify(spec).slice(0, 100)}`); }
            const rows = Array.from({ length: 3000 }, (_, i) => ({ label: String(1000 + i), value: i % 70, margin: i % 7, open: 10 + Math.sin(i / 9) * 5, close: 10 + Math.sin((i + 1) / 9) * 5, low: 4, high: 16 }));
            const t0 = Date.now(), s = R.svg({ kind: k, rows, o: { box: 0.01 } }, 900); assert.ok(Date.now() - t0 < 4000, k); assert.ok(s.length < 8e6, k); assert.doesNotMatch(s, BAD, k);
        }
    });
    await t('textes et couleurs piégés : échappés, couleurs refusées', () => {
        for (const k of KINDS) {
            const rows = Array.from({ length: 6 }, (_, i) => ({ label: TRAP + i, value: i + 1, margin: 1, group: TRAP, open: 10 + i, close: 12 - i, low: 5, high: 20, color: '"><script>' }));
            const s = R.svg({ kind: k, rows, bands: [{ label: TRAP, from: TRAP, to: '', color: 'url(javascript:x)' }], o: { title: TRAP, unit: TRAP, unitFree: TRAP, upColor: 'javascript:x', downColor: '"/><x', thickColor: 'expression(1)', xColor: 'url(x)', barColor: '"><script>' } }, 700);
            assert.doesNotMatch(s, /<img|<script|onerror="|javascript:|url\(|expression\(/, k);
        }
    });
    await t('textes traduits (en, es, de, it, pt, pl, nl) : libellés, aides, réglages, messages', () => {
        const S = new Set();
        for (const k of KINDS) { const K = R.KINDS[k]; [K.label, K.help].forEach(x => S.add(x)); K.grids.forEach(g => { S.add(g.label); g.cols.forEach(c => S.add(c.label)); });
            K.options.forEach(o => { S.add(o.label); (o.choices || []).forEach(c => S.add(c[1])); }); const sp = K.sample(); [sp.o.title, sp.o.subtitle].forEach(x => S.add(x)); }
        for (const m of src('assets/js/heritage-diagram-nouveaux4.js').matchAll(/(?:i18n\(|empty\(W, fs, )'((?:[^'\\]|\\.)*)'/g)) S.add(m[1]);
        const keys = [...S].filter(s => s && /\p{L}{3}/u.test(s));
        assert.ok(keys.length > 60, keys.length);
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) { const d = JSON.parse(src(`assets/i18n/${l}.json`)); const miss = keys.filter(x => !d[x]); assert.deepEqual(miss, [], l); }
        assert.match(src('index.php'), /<script src="assets\/js\/heritage-diagram-nouveaux4\.js\?v=\d+" defer><\/script>/);
    });
};

/* ═════ 2. Navigateur ═════ */
async function serverPart() {
    let php = null; try { const P = require('../electron/php-server'); php = P.findPhp([P.devBundledPhp()]); var phpArgs = P.phpRuntimeArgs(php); } catch (_) {}
    if (process.env.NO_BROWSER) { console.log('— NO_BROWSER : navigateur sauté'); return; }
    if (!php) { console.log('— PHP absent : navigateur sauté'); return; }
    let chromium = null; try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({ chromium } = require('playwright')); } catch (_) {} }
    if (!chromium) { console.log('— Playwright absent : navigateur sauté'); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-nouveaux4-')), dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
    const seed = spawnSync(php, [...phpArgs, '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(?,?,?,?,?,?)');
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES(?,?,?,?,?)');
for ($i = 1; $i <= 30; $i++) { $ins->execute([$i, ['Jean', 'Marie', 'Pierre'][$i % 3], ['MAZAUD', 'LACOMBE'][$i % 2], $i % 2 ? 'male' : 'female', 'deceased', $i === 1 ? 1 : 0]); $y = 1700 + $i * 4; $ev->execute(['person', $i, $t('BIRT'), (string) $y, $y]); }
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); }), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, [...phpArgs, '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const browser = await chromium.launch();
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        const closeAll = p => p.evaluate(() => document.querySelectorAll('dialog[open], .h-dg-gallery').forEach(d => { if (d.close) try { d.close(); } catch (_) {} d.remove(); }));
        for (const [label, opts] of [['1440 px', { viewport: { width: 1440, height: 900 } }], ['390 px', { viewport: { width: 390, height: 844 } }], ['sombre', { viewport: { width: 1280, height: 860 }, colorScheme: 'dark' }]]) {
            const ctx = await browser.newContext(opts), p = await ctx.newPage(), errors = [], tag = label.replace(/\W+/g, '');
            p.on('pageerror', e => errors.push(e.message));
            p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
            await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
            await p.goto(base);
            await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramNouveaux4 && window.LCNDA_EXT?.diagramsInternals, null, { timeout: 30000 });
            if (label === 'sombre') await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const shot = async name => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, `${name}-${tag}.png`) }); } };
            const noSide = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté');
            await t(`navigateur : les quatre tuiles dans « Nouveau diagramme → Chiffres », avec leur vignette (${label})`, async () => {
                await closeAll(p); p.evaluate(() => { window.LCNDA_EXT.diagramsInternals.chooseType({}); });
                await p.waitForSelector('dialog.h-dg-gallery .h-dg-tile', { state: 'attached', timeout: 20000 });
                await p.waitForSelector('.h-dg-gallery[data-dg-ready]', { state: 'attached', timeout: 30000 }); // ⚡ toutes les vignettes dessinées (elles arrivent après l’ouverture : heritage-diagrams.js)
                const found = await p.evaluate(kinds => { const R = window.LCNDA_EXT.diagramRender, tr = s => window.LCNDA_I18N ? window.LCNDA_I18N.t(s) : s, out = {};
                    const sec = [...document.querySelectorAll('dialog.h-dg-gallery h4')].find(h => h.textContent.trim() === tr('Chiffres') || h.textContent.trim() === 'Chiffres');
                    const tiles = sec ? [...sec.nextElementSibling.querySelectorAll('.h-dg-tile')] : [];
                    kinds.forEach(k => { const tile = tiles.find(x => x.textContent.includes(tr(R.KINDS[k].label))); out[k] = tile ? !!tile.querySelector('.h-dg-mini svg') && !/Dessin impossible|NaN/.test(tile.innerHTML) : null; });
                    return { out, sec: !!sec }; }, KINDS);
                assert.ok(found.sec, 'le groupe « Chiffres »');
                for (const k of KINDS) assert.equal(found.out[k], true, k + ' : une tuile avec sa vignette');
                await noSide(); await shot('galerie');
            });
            for (const k of KINDS) await t(`navigateur : ${k} — l’éditeur s’ouvre avec l’exemple dessiné, réglages, « Depuis l’app » (≥ 2 choix) (${label})`, async () => {
                await closeAll(p); await p.evaluate(kind => window.LCNDA_EXT.openDiagramEditor(null, { kind }), k);
                const mark = { errorbars: 'data-n4-eb', ohlc: 'data-n4-ohlc', kagi: 'data-n4-kagi', pnf: 'data-n4-pf' }[k];
                await p.waitForSelector(`[data-dg-preview] svg [${mark}]`, { timeout: 20000 });
                const html = await p.$eval('[data-dg-preview]', e => e.innerHTML); assert.doesNotMatch(html, /Dessin impossible|NaN/);
                await noSide(); await shot(k);
                await p.click('[data-dg-tab="opts"]'); await p.waitForSelector('[data-opt]'); await noSide();
                // « Depuis l'app » : « Graphique » avec au moins deux choix (comme chaque type : tests/test-verif-demandes.js)
                await p.click('dialog[open].h-dg-dlg [data-dg-tab="app"]');
                await p.waitForFunction(() => [...document.querySelectorAll('dialog[open] .h-dg-side label')].some(l => /^Graphique/.test(l.textContent.trim()) && [...(l.querySelector('select')?.options || [])].filter(o => o.value && !o.disabled).length >= 2), null, { timeout: 8000 });
                await noSide();
                await closeAll(p);
            });
            await t(`navigateur : aucune erreur JavaScript (${label})`, () => assert.deepEqual(errors, []));
            await ctx.close();
        }
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
}

(async () => {
    await sandbox();
    try { await serverPart(); } catch (e) { failed++; console.error('✗ navigateur\n ', e && e.stack || e); }
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ 📊 Quatre diagrammes de plus (nouveaux4) : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
