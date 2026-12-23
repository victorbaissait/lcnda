'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ➕ Diagrammes « plus 40 », première moitié (assets/js/heritage-diagram-plus40a.js) : graphique de contrôle, droite de tendance avec
 *    marge d'erreur, matrice de corrélation, carte des ressemblances (ACP), diagramme en forêt, nuage de pluie, décomposition d'une série,
 *    nuage en alvéoles, comparer à la courbe en cloche, cible, fleurs de données, arbre de Pythagore, courbe en cercle, carte de chaleur
 *    en rond, horloge de 24 h, pyramide à étages, tableau périodique pour n'importe quelles données, barres en 3D, lignes d'égale valeur,
 *    champ de flèches.
 *     node tests/test-diagrammes-plus40a.js     (captures : SHOTS=dossier ; sans navigateur : NO_BROWSER=1 ; port : PORT_P4=21017)
 *  1. Bac à sable : chaque sorte (icône, groupe, aide, tableaux, réglages, couleurs, exemple aux noms inventés, « Partir des données ») ;
 *     chaque exemple se dessine à 900 et 390 px avec tous ses réglages, sans NaN ni « #id » ; vide → un message qui dit quoi ajouter ;
 *     calculs de référence : limites de contrôle, pente et R² des moindres carrés, r de Pearson (et Spearman), première composante de
 *     l'ACP sur une droite plantée, quantiles normaux du QQ, alvéoles qui comptent tous les points, période et saison retrouvées ;
 *     réglages gardés (genealogie-diagram-plus40a) ; textes traduits ; index.php ; rien en ligne.
 *  2. Navigateur (PHP + Playwright ; sinon sauté), petite base avec un vivant et une fiche confidentielle, à 1440 px, 390 px et 390 px
 *     en sombre : catalogue (TEMPLATES), tuiles, chaque sorte dans l'éditeur, état vide, « Partir des données » sans vivant ni fiche
 *     confidentielle, export SVG et PNG, pas de défilement de côté, aucune erreur JavaScript.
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

const readF = url => fs.readFileSync(path.join(appRoot, decodeURIComponent(String(url).split('?')[0])));
const store = {};
const sb = { window: {}, console, setTimeout, clearTimeout, Intl, performance, TextDecoder, TextEncoder, Response, Blob, DecompressionStream, MutationObserver: class { observe() {} },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    fetch: async url => { try { const b = readF(url); return { ok: true, json: async () => JSON.parse(b.toString('utf8')), text: async () => b.toString('utf8'), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; } catch (_) { return { ok: false }; } },
    document: { addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => ({}), createElement: () => ({}), head: { appendChild() {} }, documentElement: {} } };
sb.window.document = sb.document; sb.window.fetch = sb.fetch; sb.window.localStorage = sb.localStorage;
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-cartes2.js', 'heritage-diagram-cartes-plus2.js', 'heritage-diagram-cartes-plus7.js', 'heritage-diagram-fond-carte.js', 'heritage-diagram-habillage.js', 'heritage-diagram-loin-de.js',
    'heritage-diagram-genea.js', 'heritage-diagram-vie.js', 'heritage-diagram-manquants.js', 'heritage-diagram-lot17.js', 'heritage-diagram-lot17b.js', 'heritage-diagram-nouveaux5.js', 'app-lune-core.js', 'heritage-diagram-pousses.js', 'heritage-diagram-plus40a.js'])
    vm.runInContext(src('assets/js/' + f), sb, { filename: f });
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, P4 = ext.diagramPlus40a;
const KINDS = ['controlchart', 'olsband', 'corrmatrix', 'pcabiplot', 'forestplot', 'raincloud', 'decompose', 'hexbin', 'qqplot', 'bullseye', 'dataflowers', 'pythagoras', 'radialline', 'radialheat', 'clock24', 'steppyramid', 'periodicany', 'isobars', 'isolinemap', 'flowfield'];
const GROUP = k => (KINDS.indexOf(k) < 10 ? 'Statistiques' : KINDS.indexOf(k) < 18 ? 'Formes' : 'Cartes');
const NO_APP = ['radialheat', 'clock24']; // des heures : rien dans la base ne les donne, seulement le tableau ou l'exemple
const BAD = /Dessin impossible|NaN|undefined|Infinity|#\d+\b(?![0-9a-f])|fiche n°/;
const FICTIF = /^(MAZAUD|LACOMBE|DURAND|VALOMBRE)$/;
const J = x => JSON.parse(JSON.stringify(x));
const sampleOf = k => ({ kind: k, ...J(R.KINDS[k].sample()) });
const svgOf = (spec, W = 800) => R.svg(spec, W);
const clean = s => s.replace(/(fill|stroke|color)="#[0-9a-f]{3,6}"/gi, '').replace(/url\(#[\w-]+\)|id="[\w-]+"/g, '');
const attrs = (svg, re) => [...svg.matchAll(re)].map(m => m.slice(1));

async function sandbox() {
    svgOf(sampleOf('isolinemap'), 900); svgOf(sampleOf('flowfield'), 900); await ext.diagramCartes.pending(); await ext.diagramCartes.pending();
    await t('les 20 sortes : icône, groupe, aide, tableaux, réglages, couleurs, exemple, « Partir des données », vectoriel ; aucun nom déjà pris', () => {
        assert.deepEqual(J(P4.KINDS), KINDS);
        for (const k of KINDS) { const K = R.KINDS[k]; assert.ok(K && K.icon && K.label && String(K.help).length > 60, k);
            assert.equal(K.group, GROUP(k), k + ' : groupe'); assert.equal(typeof K.render, 'function'); assert.ok(K.vector, k); assert.equal(typeof K.afterDraw, 'function', k + ' : réglages gardés');
            assert.ok(K.grids.length >= 1 && K.grids.every(g => g.key && g.cols.length), k + ' : tableaux'); assert.ok(K.options.length >= 1, k + ' : réglages');
            assert.ok(K.app && K.app.sources.at(-1)[0] === 'ex', k + ' : « Partir des données »'); if (!NO_APP.includes(k)) assert.ok(K.app.sources.length >= 2, k + ' : un départ depuis la base');
            assert.ok(K.options.filter(o => o.type === 'color').length >= 1, k + ' : des couleurs (UI.colorField)'); }
        const others = fs.readdirSync(path.join(appRoot, 'assets/js')).filter(f => /^heritage-diagram/.test(f) && f !== 'heritage-diagram-plus40a.js').map(f => src('assets/js/' + f)).join('');
        for (const k of KINDS) assert.doesNotMatch(others, new RegExp(`\\b${k}: \\{icon|add\\('${k}'|\\b${k}: \\['`), k + ' : nom libre');
    });
    await t('exemples : seulement des noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE) et marqués « exemple »', () => {
        for (const k of KINDS) { const s = R.KINDS[k].sample(), txt = JSON.stringify(s);
            const caps = [...new Set([...txt.matchAll(/\b[A-ZÀ-Ý]{4,}\b/gu)].map(m => m[0]))].filter(w => !FICTIF.test(w)); assert.deepEqual(caps, [], k);
            assert.match(txt, /exemple/i, k + ' : marqué exemple'); }
    });
    await t('chaque exemple se dessine à 900 et 390 px, avec chacun de ses réglages, sans NaN ni « #id »', () => {
        for (const k of KINDS) for (const W of [900, 390]) {
            const s = sampleOf(k), svg = svgOf(s, W); assert.doesNotMatch(clean(svg), BAD, `${k} ${W}`); assert.doesNotMatch(svg, /data-geo-wait/, k);
            const vb = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/); assert.ok(vb && +vb[2] > 80 && +vb[2] < 20000, `${k} ${W} : ${vb && vb[0]}`);
            for (const o of R.KINDS[k].options) { if (o.type === 'html' || /^hb/.test(o.k)) continue;
                const vals = o.choices ? o.choices.map(c => c[0]) : o.type === 'check' ? [true, false] : o.type === 'number' || o.type === 'range' ? [o.min ?? 0, o.max ?? 100] : o.type === 'color' ? ['#123456'] : ['Murat'];
                for (const v of vals) { const sp = J(s); sp.o = { ...(sp.o || {}), [o.k]: v }; assert.doesNotMatch(clean(svgOf(sp, W)), /NaN|Dessin impossible|undefined|Infinity/, `${k} ${W} ${o.k}=${v}`); } }
        }
    });
    await t('vide : un message clair qui dit quoi ajouter (jamais un dessin blanc), et rien ne casse', () => {
        for (const k of KINDS) for (const W of [390, 900]) {
            const s = svgOf({ kind: k }, W); assert.match(s, /<text[^>]*>[^<]*(Ajoute|ajoute)[^<]*</, `${k} ${W} : message`);
            for (const spec of [{ kind: k, rows: [null, 'x', 4, [], {}], o: null }, { kind: k, rows: [{ name: '<b>x</b>', x: 'zzz', value: 'x', month: 99, lat: 'a', from: '25:99' }] }])
                assert.doesNotMatch(svgOf(spec, W), /NaN|Dessin impossible|<b>x/, k);
        }
    });
    await t('🚦 limites de contrôle d’une série connue : moyenne 10, écart type 2, limites 4 et 16 ; le point à 30 est hors limites', () => {
        const v = [8, 12, 8, 12, 8, 12, 8, 12, 8, 12]; const c = P4.control(v); near(c.mean, 10, 1e-12, 'moyenne'); near(c.sd, Math.sqrt(40 / 9), 1e-12, 'écart type (n − 1)');
        near(c.ucl, 10 + 3 * Math.sqrt(40 / 9), 1e-12, 'limite haute'); near(c.lcl, 10 - 3 * Math.sqrt(40 / 9), 1e-12, 'limite basse'); assert.deepEqual(J(c.out), []);
        const m = P4.control(v, { method: 'mr' }); near(m.sd, 4 / 1.128, 1e-12, 'étendue mobile');
        const w = [...Array(19).fill(10), 30], c2 = P4.control(w); assert.deepEqual(J(c2.out), [19]); near(c2.mean, 11, 1e-12, 'moyenne 2');
        const svg = svgOf({ kind: 'controlchart', rows: w.map((x, i) => ({ x: String(1900 + i), value: String(x) })) }, 800);
        assert.equal((svg.match(/data-p4-out="1"/g) || []).length, 1); assert.match(svg, /data-p4-limit="ucl" data-v="24.42"/); assert.match(svg, /1 points? hors limites sur 20/);
    });
    await t('📉 moindres carrés exacts : y = 2x + 1 → pente 2, R² 1 ; un jeu connu → pente 0,6 et R² 0,6', () => {
        const f = P4.ols([1, 2, 3, 4, 5], [3, 5, 7, 9, 11]); near(f.b, 2, 1e-12, 'pente'); near(f.a, 1, 1e-12, 'ordonnée'); near(f.r2, 1, 1e-12, 'R²'); near(f.band(3), 0, 1e-9, 'aucune marge');
        const g = P4.ols([1, 2, 3, 4, 5], [2, 4, 5, 4, 5]); near(g.b, .6, 1e-12, 'pente'); near(g.a, 2.2, 1e-12, 'ordonnée'); near(g.r2, .6, 1e-12, 'R²');
        near(g.band(3), 3.182 * Math.sqrt(2.4 / 3) * Math.sqrt(1 / 5), 1e-9, 'demi-largeur au centre (Student, 3 degrés)'); assert.ok(g.band(1) > g.band(3), 'la bande s’élargit au bord');
        near(P4.tq(30), 2.042, .002, 't à 30 degrés'); near(P4.tq(100), 1.984, .002, 't à 100 degrés');
        const svg = svgOf({ kind: 'olsband', rows: [[1, 2], [2, 4], [3, 5], [4, 4], [5, 5]].map(([x, y]) => ({ x: String(x), y: String(y) })) }, 800);
        assert.match(svg, /data-slope="0.600000" data-r2="0.6000"/); assert.match(svg, /R² = 0,6/); assert.match(svg, /y = 2,2 \+ 0,6 × x/); assert.match(svg, /data-p4-band="conf"/);
    });
    await t('🔵 r de Pearson sur des données connues (0,7746), Spearman sur les rangs, la matrice', () => {
        near(P4.pearson([1, 2, 3, 4, 5], [2, 4, 5, 4, 5]), Math.sqrt(.6), 1e-12, 'Pearson'); near(P4.pearson([1, 2, 3], [3, 2, 1]), -1, 1e-12, 'Pearson −1');
        near(P4.spearman([1, 2, 3, 4, 5], [1, 4, 9, 16, 100]), 1, 1e-12, 'Spearman monotone'); assert.deepEqual(J(P4.ranks([10, 20, 20, 30])), [1, 2.5, 2.5, 4]);
        const rows = []; [[1, 2], [2, 4], [3, 5], [4, 4], [5, 5]].forEach(([a, b], i) => { rows.push({ item: 'P' + i, measure: 'A', value: String(a) }, { item: 'P' + i, measure: 'B', value: String(b) }); });
        const svg = svgOf({ kind: 'corrmatrix', rows }, 800); assert.match(svg, /data-p4-r="1-0" data-r="0.7746"/); assert.match(svgOf({ kind: 'corrmatrix', rows, o: { method: 'spearman' } }, 800), /Spearman/);
    });
    await t('🧭 ACP : sur une droite plantée (y = 2x), la première composante est (1, 2)/√5 et garde presque tout', () => {
        const X = []; for (let i = 0; i < 30; i++) { const tt = i - 15, e = ((i * 7) % 5 - 2) * .01; X.push([tt + 2 * e, 2 * tt - e]); }
        const P = P4.pca(X, { scale: false }); near(Math.abs(P.vectors[0][0]), 1 / Math.sqrt(5), 1e-3, 'v1 x'); near(Math.abs(P.vectors[0][1]), 2 / Math.sqrt(5), 1e-3, 'v1 y'); assert.ok(P.pct[0] > 99.9, String(P.pct[0]));
        const E = P4.eigSym([[2, 1, 0], [1, 2, 0], [0, 0, 1]]); near(E.values[0], 3, 1e-9, 'λ1'); near(E.values[1], 1, 1e-9, 'λ2'); near(E.values[2], 1, 1e-9, 'λ3');
        const rows = []; X.forEach((r, i) => { rows.push({ item: 'I' + i, measure: 'X', value: String(r[0]) }, { item: 'I' + i, measure: 'Y', value: String(r[1]) }); });
        const svg = svgOf({ kind: 'pcabiplot', rows, o: { scale: 'cov' } }, 800); assert.equal((svg.match(/data-p4-ind="/g) || []).length, 30); assert.equal((svg.match(/data-p4-var="/g) || []).length, 2); assert.ok(+svg.match(/data-p4-pct="([\d.]+)"/)[1] > 99.9);
    });
    await t('🔔 QQ : les points sont sur les quantiles de la loi normale ((i − ½)/n)', () => {
        near(P4.qnorm(.975), 1.959964, 1e-6, 'z 97,5 %'); near(P4.qnorm(.5), 0, 1e-12, 'médiane'); near(P4.qnorm(.01), -2.326348, 1e-6, 'z 1 %');
        const Q = P4.qqPoints([50, 10, 30, 20, 40]); assert.deepEqual(J(Q.map(q => q.y)), [10, 20, 30, 40, 50]);
        [-1.281552, -.524401, 0, .524401, 1.281552].forEach((z, i) => near(Q[i].z, z, 1e-5, 'quantile ' + i));
        const svg = svgOf({ kind: 'qqplot', rows: [50, 10, 30, 20, 40].map(v => ({ value: String(v) })) }, 800); assert.deepEqual(attrs(svg, /data-z="([-\d.]+)"/g).map(a => +a[0]), [-1.2816, -.5244, 0, .5244, 1.2816]);
    });
    await t('⬢ alvéoles : les comptes font toujours n, et deux points au même endroit tombent dans la même alvéole', () => {
        for (const n of [2, 57, 900]) { const r = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(n), rows = Array.from({ length: n }, () => ({ x: String(r() * 100), y: String(r() * 50) }));
            for (const bins of [5, 18, 60]) { const svg = svgOf({ kind: 'hexbin', rows, o: { bins } }, 800); assert.equal(attrs(svg, /data-p4-hex="(\d+)"/g).reduce((s, a) => s + +a[0], 0), n, `n = ${n}, ${bins} alvéoles`); } }
        const a = P4.hexOf(10.2, 7.7, 5), b = P4.hexOf(10.2, 7.7, 5); assert.deepEqual(J(a), J(b)); const c = P4.hexOf(a[2], a[3], 5); assert.deepEqual(J(c.slice(0, 2)), J(a.slice(0, 2)), 'le centre est dans son alvéole');
    });
    await t('🧩 décomposition : la période plantée (12) est retrouvée, et la saison aussi', () => {
        const v = Array.from({ length: 96 }, (_, i) => 50 + .3 * i + 8 * Math.sin(2 * Math.PI * i / 12) + ((i * 37) % 7 - 3) * .2);
        assert.equal(P4.detectPeriod(v), 12, 'période 12'); const D = P4.decompose(v, 12); D.season.forEach((s, k) => near(s, 8 * Math.sin(2 * Math.PI * k / 12), .6, 'saison ' + k));
        assert.equal(P4.detectPeriod(Array.from({ length: 70 }, (_, i) => 3 * Math.cos(2 * Math.PI * i / 7) + i * .1)), 7, 'période 7');
        const svg = svgOf({ kind: 'decompose', rows: v.map((x, i) => ({ t: String(i), value: String(x) })) }, 800); assert.match(svg, /data-p4-period="12"/); assert.equal((svg.match(/data-p4-panel="/g) || []).length, 4); assert.match(svg, /trouvée toute seule/);
    });
    await t('les autres : forêt (référence), pluie (boîtes), cible, fleurs, Pythagore, cercle, rond, horloge, étages, tableau périodique, 3D, isolignes, flèches', () => {
        const fo = svgOf(sampleOf('forestplot'), 800); assert.equal((fo.match(/data-p4-row="/g) || []).length, 5); assert.match(fo, /data-p4-ref="52"/); assert.match(svgOf({ ...sampleOf('forestplot'), o: { log: true } }, 800), /data-p4-ref="1"/);
        const rc = svgOf({ kind: 'raincloud', rows: [1, 2, 3, 4, 5].map(v => ({ group: 'A', value: String(v) })) }, 800); assert.match(rc, /data-p4-box="3"/); assert.match(rc, /data-n="5"/);
        const be = svgOf({ kind: 'bullseye', rows: [{ name: 'a', score: '10', category: 'x' }, { name: 'b', score: '0', category: 'y' }] }, 800), rr = attrs(be, /data-p4-item="[\d-]+" data-r="([\d.]+)"/g).map(a => +a[0]); assert.ok(rr[0] < rr[1], 'note haute au centre');
        assert.equal((svgOf(sampleOf('dataflowers'), 800).match(/data-p4-flower="/g) || []).length, 4); assert.equal((svgOf(sampleOf('dataflowers'), 800).match(/data-p4-petal="/g) || []).length, 20);
        const py = svgOf(sampleOf('pythagoras'), 800); assert.equal((py.match(/data-p4-sq="/g) || []).length, 15); assert.match(py, /data-depth="3"/);
        assert.equal((svgOf(sampleOf('radialline'), 800).match(/data-p4-ring="/g) || []).length, 6); assert.equal((svgOf(sampleOf('radialheat'), 800).match(/data-p4-cell="/g) || []).length, 7 * 24);
        assert.equal(P4.minOf('7:30'), 450); assert.equal(P4.minOf('21 h'), 1260); assert.equal(P4.minOf('6.5'), 390); assert.ok(Number.isNaN(P4.minOf('25:00')));
        const ck = svgOf(sampleOf('clock24'), 800); assert.equal((ck.match(/data-p4-seg="/g) || []).length, 12); assert.match(ck, /data-p4-seg="0" data-min="450"/, 'après minuit');
        const sp = attrs(svgOf(sampleOf('steppyramid'), 800), /data-p4-step="\d" data-w="([\d.]+)"/g).map(a => +a[0]); assert.equal(sp.length, 5); assert.ok(sp.every((w, i) => !i || w >= sp[i - 1]), 'du plus étroit au plus large');
        const pa = svgOf(sampleOf('periodicany'), 800); assert.equal((pa.match(/data-p4-el="/g) || []).length, 15); assert.match(pa, />Cu</);
        assert.match(svgOf({ kind: 'periodicany', rows: [{ symbol: 'H', name: 'Un', row: 1, col: 1 }, { symbol: 'He', name: 'Deux', row: 1, col: 18 }] }, 900), /data-p4-el="1"/);
        assert.match(svgOf({ kind: 'periodic', ...J(R.KINDS.periodic.sample()) }, 800), /data-n5-el="1"/, 'le tableau périodique de la famille garde sa mise en page');
        assert.equal((svgOf(sampleOf('isobars'), 800).match(/data-p4-bar="/g) || []).length, 16);
        const il = svgOf(sampleOf('isolinemap'), 900); assert.match(il, /data-geo-map=/); assert.ok((il.match(/data-p4-iso="/g) || []).length >= 3); assert.equal((il.match(/data-p4-site="1"/g) || []).length, 12);
        const ff = svgOf(sampleOf('flowfield'), 900); assert.match(ff, /data-geo-map=/); assert.ok((ff.match(/data-p4-arrow="/g) || []).length >= 3);
        const tot = attrs(ff, /data-p4-arrow="[\d,-]+" data-n="(\d+)"/g).reduce((s, a) => s + +a[0], 0), want = sampleOf('flowfield').rows.reduce((s, r) => s + +r.count, 0); assert.equal(tot, want, 'chaque départ compté une fois');
        const C1 = P4.flowCells([{ a: 'A', x1: 5, y1: 5, x2: 105, y2: 5, n: 3 }, { a: 'A', x1: 6, y1: 6, x2: 6, y2: 106, n: 1 }], 50); assert.equal(C1.length, 1); near(C1[0].ang, Math.atan2(1, 3) * 180 / Math.PI, 1e-9, 'direction moyenne');
    });
    await t('💾 les derniers choix d’allure sont gardés (genealogie-diagram-plus40a) et repris par l’exemple ; rien en mode consultation', () => {
        const spec = { kind: 'hexbin', o: { highColor: '#aa0000', scale: 'lin', title: 'pas gardé' } }, api = { spec: () => spec };
        R.KINDS.hexbin.afterDraw({}, api); const v = JSON.parse(store['genealogie-diagram-plus40a']); assert.deepEqual(J(v.hexbin), { highColor: '#aa0000', scale: 'lin' });
        assert.equal(R.KINDS.hexbin.sample().o.highColor, '#aa0000');
        delete store['genealogie-diagram-plus40a']; sb.window.LCNDA_GUEST = true; try { R.KINDS.hexbin.afterDraw({}, api); assert.equal(store['genealogie-diagram-plus40a'], undefined, 'invité : rien'); } finally { delete sb.window.LCNDA_GUEST; }
    });
    await t('textes traduits (en, es, de, it, pt, pl, nl) : libellés, aides, groupes, tableaux, réglages, exemples, messages', () => {
        const seen = new Set(); const old = sb.window.LCNDA_I18N;
        sb.window.LCNDA_I18N = { t: (s, v) => { seen.add(String(s)); return String(s).replace(/\{(\w+)\}/g, (m, x) => (v && x in v ? String(v[x]) : m)); } };
        try {
            for (const k of KINDS) { const K = R.KINDS[k]; [K.label, K.help, K.group, K.app.title, K.app.hint, K.app.done].forEach(x => seen.add(x)); K.grids.forEach(g => { seen.add(g.label); g.cols.forEach(c => { seen.add(c.label); (c.choices || []).forEach(x => seen.add(x[1])); }); });
                K.options.forEach(o => { if (/^hb/.test(o.k)) return; if (o.label) seen.add(o.label); (o.choices || []).forEach(c => seen.add(c[1])); }); K.app.sources.forEach(s => seen.add(s[1]));
                for (const W of [900, 390]) { R.svg(sampleOf(k), W); R.svg({ kind: k }, W); const s = sampleOf(k); for (const o of K.options) if (o.choices && !/^hb/.test(o.k)) for (const c of o.choices) R.svg({ ...J(s), o: { ...s.o, [o.k]: c[0] } }, W); } }
            R.svg({ kind: 'decompose', rows: [1, 2, 3, 4, 5, 6, 7, 8].map(v => ({ value: v })) }, 900); R.svg({ kind: 'qqplot', rows: [1, 1, 1, 1, 9, 30].map(v => ({ value: v })) }, 900); R.svg({ kind: 'qqplot', rows: [1, 30, 30, 30, 30, 31].map(v => ({ value: v })) }, 900);
        } finally { sb.window.LCNDA_I18N = old; }
        const NAMES = /^(?:[A-ZÉ][a-zéèëçï]+ )?(?:MAZAUD|LACOMBE|DURAND|VALOMBRE)$|^(Murat|Paris|Sosa|mm|°C)$/;
        const keys = [...seen].filter(s => s && /\p{L}{2}/u.test(s) && !NAMES.test(s));
        assert.ok(keys.length > 200, String(keys.length));
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) { const d = JSON.parse(src(`assets/i18n/${l}.json`)); const miss = keys.filter(x => !d[x]); if (process.env.DUMP_MISSING && l === 'en') fs.writeFileSync(process.env.DUMP_MISSING, miss.join('\n')); assert.deepEqual(miss, [], l); }
        assert.ok(fs.existsSync(path.join(appRoot, 'assets/i18n/src/diagrammes-plus40a.tsv')));
    });
    await t('index.php charge le fichier après les pousses (et les cartes) ; rien en ligne', () => {
        const idx = src('index.php'); assert.match(idx, /<script src="assets\/js\/heritage-diagram-plus40a\.js\?v=\d+" defer><\/script>/);
        for (const f of ['pousses', 'nouveaux5', 'cartes-plus7', 'loin-de', 'habillage']) assert.ok(idx.indexOf('heritage-diagram-plus40a.js') > idx.indexOf(`heritage-diagram-${f}.js`), f);
        const js = src('assets/js/heritage-diagram-plus40a.js'); assert.doesNotMatch(js, /fetch\(|XMLHttpRequest|https?:\/\//, 'pas de requête'); assert.match(js, /is-kiosk/); assert.match(js, /LCNDA_GUEST/); assert.doesNotMatch(js, /localStorage\.setItem\((?!LS_KEY)/);
    });
}

/* ═════ 2. Navigateur ═════ */
async function serverPart() {
    let php = null; try { const P = require('../electron/php-server'); php = P.findPhp([P.devBundledPhp()]); var phpArgs = P.phpRuntimeArgs(php); } catch (_) {}
    if (process.env.NO_BROWSER) { console.log('— NO_BROWSER : navigateur sauté'); return; }
    if (!php) { console.log('— PHP absent : navigateur sauté'); return; }
    let chromium = null; try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({ chromium } = require('playwright')); } catch (_) {} }
    if (!chromium) { console.log('— Playwright absent : navigateur sauté'); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-p4-')), dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
    const seed = spawnSync(php, [...phpArgs, '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pl = []; foreach ([['Aurillac', 44.93, 2.44], ['Murat', 45.11, 2.87], ['Salers', 45.14, 2.5], ['Paris', 48.857, 2.352]] as $x) { $pdo->prepare('INSERT INTO places(name,latitude,longitude) VALUES(?,?,?)')->execute($x); $pl[$x[0]] = (int) $pdo->lastInsertId(); }
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_private,is_start) VALUES(?,?,?,?,?,?,?)');
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?)');
$SUR = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE']; $P = ['Aurillac', 'Murat', 'Salers', 'Paris'];
$person = function ($id, $f, $l, $g, $by, $dy, $st = 'deceased', $priv = 0, $start = 0) use ($ins, $ev, $t, $pl, $P) {
  $ins->execute([$id, $f, $l, $g, $st, $priv, $start]);
  $ev->execute(['person', $id, $t('BIRT'), (1 + $id % 27) . ' mai ' . $by, $by, $pl[$P[$id % 4]]]);
  if ($dy) $ev->execute(['person', $id, $t('DEAT'), "9 juin $dy", $dy, $pl[$P[($id + 1) % 4]]]);
  $ev->execute(['person', $id, $t('RESI'), (string) ($by + 25), $by + 25, $pl[$P[($id + 2) % 4]]]); };
$fam = function ($a, $b, $y, $kids) use ($pdo, $t, $pl, $P) { $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $pdo->lastInsertId();
  $pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,year,date_text,place_id) VALUES('family',?,?,?,?,?)")->execute([$f, $t('MARR'), $y, "$y", $pl[$P[$f % 4]]]);
  foreach ($kids as $k) $pdo->prepare('INSERT INTO family_children(family_id,child_id,relation_to_partner1,relation_to_partner2) VALUES(?,?,?,?)')->execute([$f, $k, 'biological', 'biological']); };
for ($s = 1; $s <= 31; $s++) { $g = (int) floor(log($s, 2)); $by = 1880 - 30 * $g + ($s % 3); $male = $s === 1 || $s % 2 === 0; $pat = in_array($s, [1, 2, 4, 8, 16], true);
  $person($s, $male ? ['Jean', 'Pierre', 'Antoine', 'Louis'][$s % 4] : ['Marie', 'Anne', 'Louise', 'Jeanne'][$s % 4], $pat ? 'MAZAUD' : $SUR[($s * 3) % 4], $male ? 'male' : 'female', $by, $by + 50 + $s % 25, 'deceased', 0, $s === 1 ? 1 : 0); }
for ($s = 1; $s <= 15; $s++) $fam(2 * $s, 2 * $s + 1, 1880 - 30 * (int) floor(log($s, 2)) - 2, [$s]);
$person(50, 'Zéphirin', 'VIVANTNOM', 'male', 1995, null, 'living'); $person(52, 'Louise', 'VALOMBRE', 'female', 1885, 1950); $fam(1, 52, 1905, [50]);
$person(51, 'Ursule', 'SECRETNOM', 'female', 1856, 1930, 'deceased', 1); $fam(51, 2, 1876, []);
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
    const port = Number(process.env.PORT_P4) || 21017, base = `http://127.0.0.1:${port}/`;
    await new Promise((res, rej) => { const s = net.createServer(); s.once('error', rej); s.listen(port, '127.0.0.1', () => s.close(res)); }).catch(() => { throw new Error(`le port ${port} est pris (PORT_P4=… pour en choisir un autre)`); });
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
            await p.goto(base, { timeout: 60000 });
            await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramPlus40a && window.LCNDA_EXT?.diagramsInternals, null, { timeout: 30000 });
            if (/sombre/.test(label)) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const shot = async name => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, `${name}-${tag}.png`) }); } };
            const noSide = async what => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté ' + (what || ''));
            const preview = () => p.$eval('.h-dg-dlg [data-dg-preview]', e => e.innerHTML);
            const waitGeo = () => p.waitForFunction(() => !document.querySelector('.h-dg-dlg [data-dg-preview] [data-geo-wait]'), null, { timeout: 20000 });
            const open = async (kind, spec) => { await closeAll(p); await p.evaluate(([kind, spec]) => window.LCNDA_EXT.openDiagramEditor(null, spec ? { spec: { kind, o: {}, ...spec } } : { kind }), [kind, spec || null]); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg', { timeout: 20000 }); };
            await t(`navigateur : les 20 sortes dans le catalogue (TEMPLATES) une seule fois, et leurs tuiles (${label})`, async () => {
                const inTpl = await p.evaluate(kinds => { const all = window.LCNDA_EXT.diagramsInternals.TEMPLATES(); return kinds.map(k => all.filter(x => x.kind === k).length); }, KINDS);
                assert.deepEqual(inTpl, KINDS.map(() => 1), 'une fois chacune dans le catalogue');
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
            for (const k of KINDS) await t(`navigateur : ${k} — dessiné dans l’éditeur, réglages, départs, état vide (${label})`, async () => {
                await open(k); if (/map$|field$/.test(k)) await waitGeo();
                assert.doesNotMatch(await preview(), /Dessin impossible|NaN/); await noSide('dessin'); await shot(k);
                await p.click('.h-dg-dlg [data-dg-tab="opts"]'); await p.waitForSelector('.h-dg-dlg [data-opt]'); await noSide('réglages');
                assert.ok(await p.waitForFunction(() => [...document.querySelectorAll('.h-dg-dlg [data-opt][type="color"]')].every(e => !e.offsetParent || e.closest('.ui-color')), null, { timeout: 8000 }).then(() => true, () => false), 'les couleurs : le sélecteur de l’app (UI.colorField)');
                await p.click('dialog[open].h-dg-dlg [data-dg-tab="app"]'); await p.waitForSelector('dialog[open] .h-dg-side [data-dg-kapp]'); await noSide('départ');
                await open(k, { rows: [], o: {} });
                const e = await preview(); assert.match(e, /Ajoute|ajoute/, 'état vide : dire quoi ajouter'); assert.doesNotMatch(clean(e).replace(/#[0-9a-f]{6}\b/gi, ''), /#\d+\b(?![0-9a-f])/, 'jamais « #id »'); await noSide('vide');
            });
            if (full) await t(`navigateur : 💾 un réglage d’allure changé est gardé dans genealogie-diagram-plus40a (${label})`, async () => {
                await open('olsband'); await p.click('.h-dg-dlg [data-dg-tab="opts"]'); await p.waitForSelector('.h-dg-dlg [data-opt="showBand"]');
                await p.click('.h-dg-dlg [data-opt="showBand"]'); await p.waitForFunction(() => /"showBand":false/.test(localStorage.getItem('genealogie-diagram-plus40a') || ''), null, { timeout: 8000 });
            });
            if (full) await t(`navigateur : « Partir des données » depuis la petite base — sans vivant nommé ni fiche confidentielle (${label})`, async () => {
                const res = await p.evaluate(async kinds => { const R = window.LCNDA_EXT.diagramRender, out = {};
                    for (const k of kinds) { const K = R.KINDS[k];
                        for (const [key] of K.app.sources) { if (key === 'ex') continue;
                            try { const s = await K.app.fill({ kind: k, o: {} }, key); const svg = R.svg(s, 700);
                                out[k + ':' + key] = { ok: true, n: (s.rows || []).length, txt: JSON.stringify(s) + svg, nan: /NaN|Dessin impossible/.test(svg) }; }
                            catch (e) { out[k + ':' + key] = { ok: false, msg: String(e && e.message || e) }; } } }
                    return out; }, KINDS);
                for (const [key, r] of Object.entries(res)) {
                    if (key === 'decompose:all' || key === 'radialline:all') { assert.ok(r.ok || /datées au jour près/.test(r.msg), key + ' : ' + r.msg); if (!r.ok) continue; }
                    assert.ok(r.ok, key + ' : ' + r.msg);
                    assert.ok(r.n > 0, key + ' : des lignes'); assert.ok(!r.nan, key + ' : sans NaN'); assert.doesNotMatch(r.txt, /SECRETNOM|Ursule/, key + ' : fiche confidentielle'); assert.doesNotMatch(r.txt, /VIVANTNOM|Zéphirin/, key + ' : vivant'); assert.doesNotMatch(r.txt, /\b1995\b/, key + ' : vivant (année)');
                    assert.doesNotMatch(r.txt.replace(/="#[0-9a-f]{3,8}"/gi, '').replace(/url\(#[\w-]+\)/g, ''), /fiche n°|"#\d+"|>#\d+</, key + ' : jamais « #id »');
                }
            });
            if (full) await t(`navigateur : export SVG et PNG des 20 sortes (${label})`, async () => {
                const exp = async fmt => { await p.click('.h-dg-dlg [data-dg-expdlg]'); await p.waitForSelector(`[data-fmt="${fmt}"]`); await p.click(`[data-fmt="${fmt}"]`); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-ui-go]')]); return fs.readFileSync(await dl.path()); };
                for (const k of KINDS) {
                    await open(k); if (/map$|field$/.test(k)) await waitGeo(); const svg = String(await exp('svg')); assert.match(svg, /<svg/, k); assert.doesNotMatch(svg, /NaN/, k);
                    await closeAll(p); await open(k); if (/map$|field$/.test(k)) await waitGeo(); const png = await exp('png'); assert.equal(png.slice(1, 4).toString(), 'PNG', k); assert.ok(png.length > 3000, k);
                    await closeAll(p);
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
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ ➕ Diagrammes « plus 40 » (1re moitié) : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
