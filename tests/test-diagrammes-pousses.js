'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🌱 Diagrammes « pousses » (assets/js/heritage-diagram-pousses.js, lib/diagram_pousses.php) : rose des vents, climatogramme, bandes du
 *    climat, spirale des températures, soleil sur l'année, calendrier des lunes, carte façon Minard, fils de vies, courbe annotée,
 *    réseau en ruche, liens en faisceaux, Euler à la bonne taille, carte de chaleur triée, courbes de niveau de densité, incertitude
 *    en dégradé, tableau à mini-courbes, mosaïque de Voronoï, étoiles de comparaison ; et la courbe de Lorenz rendue générale.
 *     node tests/test-diagrammes-pousses.js     (captures : SHOTS=dossier ; sans navigateur : NO_BROWSER=1 ; port : PORT_PP=21016)
 *  1. Bac à sable : chaque sorte (icône, groupe, aide, tableaux, réglages, exemple aux noms inventés, « Partir des données ») ; chaque
 *     exemple se dessine à 900 et 390 px avec tous ses réglages, sans NaN ni « #id » ; vide → un message qui dit quoi ajouter ;
 *     calculs de référence : lever et coucher du soleil à Paris (± 2 min), une pleine lune connue, Gini d'une distribution connue,
 *     aires d'Euler à deux ensembles (± 2 %), la classification qui regroupe une matrice en blocs, les aires de Voronoï ;
 *     réglages gardés (genealogie-diagram-pousses) ; textes traduits ; index.php, api.php, rien en ligne.
 *  2. Navigateur (PHP + Playwright ; sinon sauté), petite base avec un vivant et une fiche confidentielle, à 1440 px, 390 px et
 *     390 px en sombre : tuiles, chaque sorte dans l'éditeur, état vide, « Partir des données » sans vivant ni fiche confidentielle,
 *     export SVG et PNG, pas de défilement de côté, aucune erreur JavaScript.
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
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-cartes2.js', 'heritage-diagram-cartes-plus2.js', 'heritage-diagram-fond-carte.js', 'heritage-diagram-habillage.js', 'heritage-diagram-loin-de.js',
    'heritage-diagram-genea.js', 'heritage-diagram-vie.js', 'heritage-diagram-manquants.js', 'heritage-diagram-lot17.js', 'heritage-diagram-lot17b.js', 'app-lune-core.js', 'heritage-diagram-pousses.js'])
    vm.runInContext(src('assets/js/' + f), sb, { filename: f });
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, PP = ext.diagramPousses;
const KINDS = ['windrose', 'climograph', 'stripes', 'tempspiral', 'sunyear', 'moongrid', 'minard', 'storyline', 'annotline', 'hiveplot', 'edgebundle', 'eulerprop', 'clusterheat', 'kdecontour', 'fanchart', 'sparktable', 'voronoitree', 'starglyphs'];
const GROUP = { windrose: 'Climat et ciel', climograph: 'Climat et ciel', stripes: 'Climat et ciel', tempspiral: 'Climat et ciel', sunyear: 'Climat et ciel', moongrid: 'Climat et ciel', minard: 'Récit', storyline: 'Récit', annotline: 'Récit',
    hiveplot: 'Liens', edgebundle: 'Liens', eulerprop: 'Liens', clusterheat: 'Chiffres', kdecontour: 'Chiffres', fanchart: 'Chiffres', sparktable: 'Chiffres', voronoitree: 'Chiffres', starglyphs: 'Chiffres' };
const BAD = /Dessin impossible|NaN|undefined|Infinity|#\d+\b(?![0-9a-f])|fiche n°/;
const FICTIF = /^(MAZAUD|LACOMBE|DURAND|VALOMBRE)$/;
const J = x => JSON.parse(JSON.stringify(x));
const sampleOf = k => ({ kind: k, ...J(R.KINDS[k].sample()) });
const svgOf = (spec, W = 800) => R.svg(spec, W);
const clean = s => s.replace(/(fill|stroke|color)="#[0-9a-f]{3,6}"/gi, '');

async function sandbox() {
    // le fond de carte du Minard : chargé une fois (comme dans l'app)
    svgOf(sampleOf('minard'), 900); await ext.diagramCartes.pending(); await ext.diagramCartes.pending();
    await t('les 18 sortes : icône, groupe, aide, tableaux, réglages, exemple, « Partir des données », vectoriel ; aucun nom déjà pris', () => {
        assert.deepEqual(J(PP.KINDS), KINDS);
        for (const k of KINDS) { const K = R.KINDS[k]; assert.ok(K && K.icon && K.label && String(K.help).length > 60, k);
            assert.equal(K.group, GROUP[k], k + ' : groupe'); assert.equal(typeof K.render, 'function'); assert.ok(K.vector, k); assert.equal(typeof K.afterDraw, 'function', k + ' : réglages gardés');
            assert.ok(K.grids.length >= 1 && K.grids.every(g => g.key && g.cols.length), k + ' : tableaux'); assert.ok(K.options.length >= 1, k + ' : réglages');
            assert.ok(K.app && K.app.sources.length >= 1 && K.app.sources.at(-1)[0] === 'ex', k + ' : « Partir des données »');
            assert.ok(K.options.filter(o => o.type === 'color').length >= 1 || ['storyline', 'hiveplot', 'edgebundle'].includes(k), k + ' : des couleurs (UI.colorField)'); }
        const others = fs.readdirSync(path.join(appRoot, 'assets/js')).filter(f => /^heritage-diagram/.test(f) && f !== 'heritage-diagram-pousses.js').map(f => src('assets/js/' + f)).join('');
        for (const k of KINDS) assert.doesNotMatch(others, new RegExp(`\\b${k}: \\{icon|add\\('${k}'|\\b${k}: \\['`), k + ' : nom libre');
    });
    await t('exemples : seulement des noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE) ; ceux qui ne viennent pas de l’app disent « exemple »', () => {
        for (const k of KINDS) { const s = R.KINDS[k].sample(), txt = JSON.stringify(s);
            const caps = [...new Set([...txt.matchAll(/\b[A-ZÀ-Ý]{4,}\b/gu)].map(m => m[0]))].filter(w => !FICTIF.test(w)); assert.deepEqual(caps, [], k);
            if (!['sunyear', 'moongrid'].includes(k)) assert.match(txt, /exemple/i, k + ' : marqué exemple'); }
    });
    await t('chaque exemple se dessine à 900 et 390 px, avec chacun de ses réglages, sans NaN ni « #id »', () => {
        for (const k of KINDS) for (const W of [900, 390]) {
            const s = sampleOf(k), svg = svgOf(s, W); assert.doesNotMatch(clean(svg), BAD, `${k} ${W}`); assert.doesNotMatch(svg, /data-geo-wait/, k);
            const vb = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/); assert.ok(vb && +vb[2] > 80 && +vb[2] < 20000, `${k} ${W} : ${vb && vb[0]}`);
            for (const o of R.KINDS[k].options) { if (o.type === 'html') continue;
                const vals = o.choices ? o.choices.map(c => c[0]) : o.type === 'check' ? [true, false] : o.type === 'number' || o.type === 'range' ? [o.min ?? 0, o.max ?? 100] : o.type === 'color' ? ['#123456'] : ['Murat'];
                for (const v of vals) { const sp = J(s); sp.o = { ...(sp.o || {}), [o.k]: v }; assert.doesNotMatch(clean(svgOf(sp, W)), /NaN|Dessin impossible|undefined|Infinity/, `${k} ${W} ${o.k}=${v}`); } }
        }
    });
    await t('vide : un message clair qui dit quoi ajouter (jamais un dessin blanc), et rien ne casse', () => {
        for (const k of KINDS) for (const W of [390, 900]) {
            const s = svgOf({ kind: k }, W); assert.match(s, /<text[^>]*>[^<]*(Ajoute|ajoute)[^<]*</, `${k} ${W} : message`);
            for (const spec of [{ kind: k, rows: [null, 'x', 4, [], {}], nodes: [{}], o: null }, { kind: k, rows: [{ name: '<b>x</b>', x: 'zzz', value: 'x', month: 99, lat: 'a' }], places: [{ lat: 300 }] }])
                assert.doesNotMatch(svgOf(spec, W), /NaN|Dessin impossible|<b>x/, k);
        }
    });
    await t('☀ lever et coucher du soleil à Paris (NOAA) à ± 2 min : 21 juin 2024 05:47 / 21:58, 21 décembre 2024 08:42 / 16:56 (heure légale)', () => {
        const at = (y, m, d) => { const s = PP.sunTimes(y, m, d, 48.8566, 2.3522), o = PP.offsetOf('', y, m, d, 48.8566, 2.3522) * 60; return [s.rise + o, s.set + o]; };
        const [r1, s1] = at(2024, 6, 21); near(r1, 5 * 60 + 47, 2, 'lever 21 juin'); near(s1, 21 * 60 + 58, 2, 'coucher 21 juin');
        const [r2, s2] = at(2024, 12, 21); near(r2, 8 * 60 + 42, 2, 'lever 21 déc.'); near(s2, 16 * 60 + 56, 2, 'coucher 21 déc.');
        assert.equal(PP.sunTimes(2024, 6, 21, 78.2, 15.6).polar, 'day', 'Svalbard : soleil de minuit'); assert.equal(PP.sunTimes(2024, 12, 21, 78.2, 15.6).polar, 'night');
        const svg = svgOf({ kind: 'sunyear', places: [{ name: 'Paris', lat: '48.8566', lon: '2.3522' }], o: { year: 2024 } }, 900); assert.match(svg, /data-pp-sun="long" data-len="16 h 1\d"/);
    });
    await t('🌕 la pleine lune du 25 janvier 2024 (17 h 54 TU) et celle du 21 janvier 2000 ; même sans window.LCNDA_LUNE', () => {
        assert.equal(PP.moonDay(2024, 1, 25, 1).key, 'full'); assert.equal(PP.moonDay(2024, 1, 24, 1).key, ''); assert.equal(PP.moonDay(2000, 1, 21, 0).key, 'full'); assert.equal(PP.moonDay(2024, 1, 11, 1).key, 'new');
        const jd = Date.UTC(2024, 0, 25, 17, 54) / 864e5 + 2440587.5; near(PP.moonElong(jd), 180, .3, 'Meeus'); near(PP.moonElong(jd, true), 180, 1.5, 'calcul court');
        const svg = svgOf({ kind: 'moongrid', o: { year: 2024 }, marks: [{ date: '2024-06-21', label: 'Mariage' }] }, 900);
        assert.match(svg, /data-pp-moon="full" data-day="2024-01-25"/); assert.equal((svg.match(/data-pp-moon="full"/g) || []).length, 12); assert.match(svg, /Mariage/);
        const L = sb.window.LCNDA_LUNE; sb.window.LCNDA_LUNE = undefined; try { assert.equal(PP.moonDay(2024, 1, 25, 1).key, 'full', 'sans la Lune de l’app'); } finally { sb.window.LCNDA_LUNE = L; }
    });
    await t('⚖ Lorenz : Gini d’une distribution connue ; la courbe prend n’importe quelles valeurs et a d’autres départs que les héritages', () => {
        const g = ext.diagramLot17b.gini; near(g([1, 1, 1, 1]).g, 0, 1e-9, 'tous pareils'); near(g([0, 0, 0, 10]).g, .75, 1e-9, 'un seul a tout (n = 4)'); near(g([1, 2, 3, 4, 5]).g, .2667, 1e-3, '1 à 5');
        const K = R.KINDS.lorenz; assert.match(K.label, /n’importe quelle valeur/); assert.deepEqual(J(K.app.sources.map(s => s[0])), ['her', 'kids', 'life', 'surn', 'place', 'ex']);
        const svg = svgOf({ kind: 'lorenz', rows: [0, 0, 0, 10].map((v, i) => ({ name: 'Lieu ' + i, value: String(v) })) }, 800); assert.match(svg, /Gini 0,75/);
    });
    await t('◐ Euler à deux ensembles : les aires à ± 2 % ; à trois, l’écart est dit', () => {
        for (const [a, b, ab] of [[60, 30, 20], [100, 10, 5], [40, 40, 70]]) {
            const svg = svgOf({ kind: 'eulerprop', rows: [{ sets: 'A', value: a }, { sets: 'B', value: b }, { sets: 'A+B', value: ab }] }, 800);
            const C = [...svg.matchAll(/data-pp-set="(\d)" data-area="([\d.]+)" data-r="([\d.]+)" data-cx="([\d.-]+)" data-cy="([\d.-]+)"/g)].map(m => ({ area: +m[2], r: +m[3], x: +m[4], y: +m[5] }));
            assert.equal(C.length, 2); const A = Math.max(a, b) + ab, B = Math.min(a, b) + ab; near(C[0].area, A, A * .02, 'aire du premier'); near(C[1].area, B, B * .02, 'aire du second');
            const d = Math.hypot(C[0].x - C[1].x, C[0].y - C[1].y); near(PP.lens(C[0].r, C[1].r, d), ab, ab * .02, 'partie commune'); }
        const s3 = svgOf(sampleOf('eulerprop'), 800), e = +s3.match(/data-pp-euler="3" data-err="([\d.]+)"/)[1]; assert.ok(e >= 0 && e < 15, 'écart ' + e); assert.match(s3, /écart aux vrais nombres/);
    });
    await t('🧬 la classification regroupe une matrice en blocs mélangée', () => {
        const rows = [], R0 = ['a1', 'b1', 'a2', 'b2', 'a3', 'b3', 'a4', 'b4'], C0 = ['x1', 'y1', 'x2', 'y2', 'x3', 'y3'];
        R0.forEach((r, i) => C0.forEach((c, j) => rows.push({ row: r, col: c, value: String((r[0] === 'a') === (c[0] === 'x') ? 10 + ((i * 7 + j * 3) % 3) : 1 + ((i + j) % 2)) })));
        const svg = svgOf({ kind: 'clusterheat', rows }, 900), ro = svg.match(/data-pp-rows="([^"]+)"/)[1].split('|'), co = svg.match(/data-pp-cols="([^"]+)"/)[1].split('|');
        const blocks = L => L.map(x => x[0]).join('').replace(/(.)\1+/g, '$1').length; assert.equal(blocks(ro), 2, ro.join(' ')); assert.equal(blocks(co), 2, co.join(' '));
        assert.deepEqual(J(PP.hclust([[0], [10], [1], [11]]).order).sort().join(), '0,1,2,3'); const o = PP.hclust([[0], [10], [1], [11]]).order; assert.equal(Math.abs(o.indexOf(0) - o.indexOf(2)), 1);
        assert.match(svg, /<path d="M[^"]+" fill="none" stroke="#1d1d1f" stroke-width=".8"\/>/, 'dendrogrammes');
    });
    await t('⬡ Voronoï : chaque case a l’aire de son poids (écart total < 3 %, chaque case à ± 12 %)', () => {
        for (const [w, shape] of [[[48, 22, 31, 12, 9, 14], 'circle'], [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'square'], [[5, 5, 5], 'hexagon']]) {
            const Pg = PP.shapeOf(shape, 200, 200, 200), V = PP.voronoiTreemap(w, Pg, 'essai'), tot = w.reduce((s, x) => s + x, 0);
            assert.ok(V.err < .03, `${shape} : écart ${V.err}`); V.cells.forEach((c, i) => near(c.area / PP.polyArea(Pg), w[i] / tot, w[i] / tot * .12, `${shape} case ${i}`)); }
        const svg = svgOf(sampleOf('voronoitree'), 800); assert.equal((svg.match(/data-pp-cell="/g) || []).length, 6);
    });
    await t('les autres calculs : rose (directions), climatogramme (mois secs), bandes (écart), spirale, Minard (ruban, courbe reliée), fils de vies (rencontres), ruche, faisceaux, densité, éventail, flèches', () => {
        assert.equal(PP.dirOf('SO'), 225); assert.equal(PP.dirOf('WSW'), 247.5); assert.equal(PP.dirOf('90'), 90);
        const wr = svgOf(sampleOf('windrose'), 800); assert.match(wr, /data-pp-dir="11"/); assert.equal((svgOf({ ...sampleOf('windrose'), o: { by: 'months' } }, 800).match(/data-pp-month="/g) || []).length, 12);
        const cl = svgOf({ kind: 'climograph', rows: [[20, 10], [22, 5], [5, 200]].map(([t0, p], i) => ({ month: String(i + 1), temp: String(t0), rain: String(p) })) }, 800); assert.match(cl, /data-pp-zone="dry"/); assert.match(cl, /data-pp-zone="wet"/); assert.match(cl, /2 mois secs/);
        const st = svgOf({ kind: 'stripes', rows: [1, 2, 3, 4].map(i => ({ year: String(1900 + i), value: String(i) })), o: { refFrom: 1901, refTo: 1902 } }, 800); assert.match(st, /data-pp-year="1904" data-anom="2.5"/);
        assert.equal((svgOf(sampleOf('tempspiral'), 800).match(/data-pp-turn="/g) || []).length, 3); assert.ok((svgOf({ ...sampleOf('tempspiral'), o: { layout: 'spiral' } }, 800).match(/data-pp-day="/g) || []).length > 1000);
        const mn = svgOf(sampleOf('minard'), 900); assert.match(mn, /data-geo-map=/); assert.equal((mn.match(/data-pp-ribbon="0-/g) || []).length, 5); assert.equal((mn.match(/data-pp-ribbon="1-/g) || []).length, 2); assert.equal((mn.match(/data-pp-link="/g) || []).length, 6); assert.match(mn, /class="hb-phrase"/);
        assert.match(svgOf({ ...sampleOf('minard'), o: { ...sampleOf('minard').o, hbPoster: true } }, 390), /class="hb-poster"/, 'affiche (habillage des cartes)');
        const sl = svgOf(sampleOf('storyline'), 900); assert.match(sl, /data-pp-meet="Aurillac"/); assert.match(sl, /data-pp-meet="Paris"/); assert.equal((sl.match(/data-pp-life="/g) || []).length, 6);
        const hv = svgOf(sampleOf('hiveplot'), 800); assert.equal((hv.match(/data-pp-edge="/g) || []).length, 12); assert.equal((svgOf({ ...sampleOf('hiveplot'), o: { axes: '3' } }, 800).match(/stroke-width="2"\/><text/g) || []).length, 3);
        const eb = svgOf(sampleOf('edgebundle'), 800); assert.equal((eb.match(/data-pp-bundle="/g) || []).length, 14); assert.match(eb, /d="M[\d. ]+L[\d. ]+C/, 'courbes « basis »');
        assert.ok((svgOf(sampleOf('kdecontour'), 800).match(/data-pp-level="/g) || []).length === 5);
        const fc = svgOf(sampleOf('fanchart'), 800); assert.match(fc, /data-pp-band="95"/); assert.match(svgOf({ ...sampleOf('fanchart'), o: { style: 'gradient' } }, 800), /data-pp-band="g14"/);
        assert.equal(PP.trendOf([1, 2, 3, 4]).k, 'up'); assert.equal(PP.trendOf([4, 3, 2, 1]).k, 'down'); assert.equal(PP.trendOf([5, 5, 5]).k, 'flat');
        const sp = svgOf(sampleOf('sparktable'), 800); assert.match(sp, /data-pp-trend="up"/); assert.match(sp, /data-pp-trend="down"/);
        assert.equal((svgOf(sampleOf('starglyphs'), 800).match(/data-pp-star="/g) || []).length, 4);
        const an = svgOf(sampleOf('annotline'), 800); assert.equal((an.match(/data-pp-note="/g) || []).length, 3); assert.match(svgOf({ ...sampleOf('annotline'), o: { ...sampleOf('annotline').o, poster: true } }, 800), /data-pp-poster="1"/);
    });
    await t('💾 les derniers choix d’allure sont gardés (genealogie-diagram-pousses) et repris par l’exemple ; rien en mode consultation', () => {
        const spec = { kind: 'stripes', o: { hotColor: '#aa0000', labels: false, title: 'pas gardé' } }, api = { spec: () => spec };
        R.KINDS.stripes.afterDraw({}, api); const v = JSON.parse(store['genealogie-diagram-pousses']); assert.deepEqual(J(v.stripes), { hotColor: '#aa0000', labels: false });
        assert.equal(R.KINDS.stripes.sample().o.hotColor, '#aa0000');
        delete store['genealogie-diagram-pousses']; sb.window.LCNDA_GUEST = true; try { R.KINDS.stripes.afterDraw({}, api); assert.equal(store['genealogie-diagram-pousses'], undefined, 'invité : rien'); } finally { delete sb.window.LCNDA_GUEST; }
    });
    await t('textes traduits (en, es, de, it, pt, pl, nl) : libellés, aides, groupes, tableaux, réglages, exemples, messages', () => {
        const seen = new Set(); const old = sb.window.LCNDA_I18N;
        sb.window.LCNDA_I18N = { t: (s, v) => { seen.add(String(s)); return String(s).replace(/\{(\w+)\}/g, (m, x) => (v && x in v ? String(v[x]) : m)); } };
        try {
            for (const k of [...KINDS, 'lorenz']) { const K = R.KINDS[k]; [K.label, K.help, K.group, K.app.title, K.app.hint, K.app.done].forEach(x => seen.add(x)); K.grids.forEach(g => { seen.add(g.label); g.cols.forEach(c => { seen.add(c.label); (c.choices || []).forEach(x => seen.add(x[1])); }); });
                K.options.forEach(o => { if (o.label) seen.add(o.label); (o.choices || []).forEach(c => seen.add(c[1])); }); K.app.sources.forEach(s => seen.add(s[1]));
                for (const W of [900, 390]) { R.svg(sampleOf(k), W); R.svg({ kind: k }, W); const s = sampleOf(k); for (const o of K.options) if (o.choices) for (const c of o.choices) R.svg({ ...J(s), o: { ...s.o, [o.k]: c[0] } }, W); } }
            R.svg({ kind: 'moongrid', o: { year: 2024 } }, 900); R.svg({ kind: 'windrose', rows: [{ month: 1, dir: 'N', speed: 5 }], o: { month: 3 } }, 900);
        } finally { sb.window.LCNDA_I18N = old; }
        const NAMES = /^(?:[A-ZÉ][a-zéèëçï]+ )?(?:MAZAUD|LACOMBE|DURAND|VALOMBRE)$|^(Murat|Paris|Oslo|Sosa|N|E|S|O|mm|°C)$/;
        const keys = [...seen].filter(s => s && /\p{L}{2}/u.test(s) && !NAMES.test(s));
        assert.ok(keys.length > 200, String(keys.length));
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) { const d = JSON.parse(src(`assets/i18n/${l}.json`)); const miss = keys.filter(x => !d[x]); if (process.env.DUMP_MISSING && l === 'en') fs.writeFileSync(process.env.DUMP_MISSING, miss.join('\n')); assert.deepEqual(miss, [], l); }
        assert.ok(fs.existsSync(path.join(appRoot, 'assets/i18n/src/diagrammes-pousses.tsv')));
    });
    await t('index.php charge le fichier après les douze de plus ; api.php a la route ; rien en ligne', () => {
        const idx = src('index.php'); assert.match(idx, /<script src="assets\/js\/heritage-diagram-pousses\.js\?v=\d+" defer><\/script>/);
        assert.ok(idx.indexOf('heritage-diagram-pousses.js') > idx.indexOf('heritage-diagram-nouveaux5.js')); assert.ok(idx.indexOf('heritage-diagram-pousses.js') > idx.indexOf('heritage-diagram-cartes-plus10.js'));
        assert.match(src('lib/diagram_lot17.php'), /diagram_pousses\.php/);
        const php = src('lib/diagram_pousses.php'); assert.doesNotMatch(php, /https?:\/\//, 'rien en ligne');
        const js = src('assets/js/heritage-diagram-pousses.js'); assert.doesNotMatch(js, /fetch\(|XMLHttpRequest|https?:\/\//, 'pas de requête'); assert.match(js, /share: '1'/); assert.match(js, /is-kiosk/); assert.match(js, /LCNDA_GUEST/);
    });
}

/* ═════ 2. Navigateur ═════ */
async function serverPart() {
    let php = null; try { const P = require('../electron/php-server'); php = P.findPhp([P.devBundledPhp()]); var phpArgs = P.phpRuntimeArgs(php); } catch (_) {}
    if (process.env.NO_BROWSER) { console.log('— NO_BROWSER : navigateur sauté'); return; }
    if (!php) { console.log('— PHP absent : navigateur sauté'); return; }
    let chromium = null; try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({ chromium } = require('playwright')); } catch (_) {} }
    if (!chromium) { console.log('— Playwright absent : navigateur sauté'); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-pp-')), dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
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
$fam = function ($a, $b, $y, $kids) use ($pdo, $t, $pl) { $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $pdo->lastInsertId();
  $pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,year,date_text,place_id) VALUES('family',?,?,?,?,?)")->execute([$f, $t('MARR'), $y, "$y", $pl['Murat']]);
  foreach ($kids as $k) $pdo->prepare('INSERT INTO family_children(family_id,child_id,relation_to_partner1,relation_to_partner2) VALUES(?,?,?,?)')->execute([$f, $k, 'biological', 'biological']); };
for ($s = 1; $s <= 31; $s++) { $g = (int) floor(log($s, 2)); $by = 1880 - 30 * $g + ($s % 3); $male = $s === 1 || $s % 2 === 0; $pat = in_array($s, [1, 2, 4, 8, 16], true);
  $person($s, $male ? ['Jean', 'Pierre', 'Antoine', 'Louis'][$s % 4] : ['Marie', 'Anne', 'Louise', 'Jeanne'][$s % 4], $pat ? 'MAZAUD' : $SUR[($s * 3) % 4], $male ? 'male' : 'female', $by, $by + 50 + $s % 25, 'deceased', 0, $s === 1 ? 1 : 0); }
for ($s = 1; $s <= 15; $s++) $fam(2 * $s, 2 * $s + 1, 1880 - 30 * (int) floor(log($s, 2)) - 2, [$s]);
$person(50, 'Zéphirin', 'VIVANTNOM', 'male', 1995, null, 'living'); $person(52, 'Louise', 'VALOMBRE', 'female', 1885, 1950); $fam(1, 52, 1905, [50]);
$person(51, 'Ursule', 'SECRETNOM', 'female', 1856, 1930, 'deceased', 1); $fam(51, 2, 1876, []);
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
    const port = Number(process.env.PORT_PP) || 21016, base = `http://127.0.0.1:${port}/`;
    await new Promise((res, rej) => { const s = net.createServer(); s.once('error', rej); s.listen(port, '127.0.0.1', () => s.close(res)); }).catch(() => { throw new Error(`le port ${port} est pris (PORT_PP=… pour en choisir un autre)`); });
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
            await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramPousses && window.LCNDA_EXT?.diagramsInternals, null, { timeout: 30000 });
            if (/sombre/.test(label)) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const shot = async name => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, `${name}-${tag}.png`) }); } };
            const noSide = async what => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté ' + (what || ''));
            const preview = () => p.$eval('.h-dg-dlg [data-dg-preview]', e => e.innerHTML);
            const open = async (kind, spec) => { await closeAll(p); await p.evaluate(([kind, spec]) => window.LCNDA_EXT.openDiagramEditor(null, spec ? { spec: { kind, o: {}, ...spec } } : { kind }), [kind, spec || null]); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg', { timeout: 20000 }); };
            await t(`navigateur : les 18 sortes dans le catalogue (TEMPLATES) et leurs tuiles (${label})`, async () => {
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
                await open(k); if (k === 'minard') await p.waitForFunction(() => !document.querySelector('.h-dg-dlg [data-dg-preview] [data-geo-wait]'), null, { timeout: 20000 });
                assert.doesNotMatch(await preview(), /Dessin impossible|NaN/); await noSide('dessin'); await shot(k);
                await p.click('.h-dg-dlg [data-dg-tab="opts"]'); await p.waitForSelector('.h-dg-dlg [data-opt]'); await noSide('réglages');
                assert.ok(await p.waitForFunction(() => [...document.querySelectorAll('.h-dg-dlg [data-opt][type="color"]')].every(e => !e.offsetParent || e.closest('.ui-color')), null, { timeout: 8000 }).then(() => true, () => false), 'les couleurs : le sélecteur de l’app (UI.colorField)');
                await p.click('dialog[open].h-dg-dlg [data-dg-tab="app"]'); await p.waitForSelector('dialog[open] .h-dg-side [data-dg-kapp]'); await noSide('départ');
                await open(k, { rows: [], nodes: [], edges: [], places: [], notes: [], marks: [], o: { year: '' } });
                const e = await preview(); assert.match(e, /Ajoute|ajoute/, 'état vide : dire quoi ajouter'); await noSide('vide');
            });
            if (full) await t(`navigateur : 💾 un réglage d’allure changé est gardé dans genealogie-diagram-pousses (${label})`, async () => {
                await open('stripes'); await p.click('.h-dg-dlg [data-dg-tab="opts"]'); await p.waitForSelector('.h-dg-dlg [data-opt="line"]');
                await p.click('.h-dg-dlg [data-opt="line"]'); await p.waitForFunction(() => /"line":true/.test(localStorage.getItem('genealogie-diagram-pousses') || ''), null, { timeout: 8000 });
            });
            if (full) await t(`navigateur : 💬 un clic sur un point de la courbe annotée ajoute une bulle (${label})`, async () => {
                await open('annotline'); const n0 = (await preview()).match(/data-pp-note="/g).length;
                await p.click('.h-dg-dlg [data-dg-preview] [data-pp-pt="0-20"]', { force: true }); await p.fill('.pp-pop [data-pp-text]', 'Une bulle ajoutée'); await p.click('.pp-pop [data-pp-add]');
                await p.waitForFunction(n => (document.querySelector('.h-dg-dlg [data-dg-preview]').innerHTML.match(/data-pp-note="/g) || []).length === n + 1, n0, { timeout: 8000 });
                assert.match(await preview(), /Une bulle ajoutée/);
            });
            if (full) await t(`navigateur : « Partir des données » depuis la petite base — sans vivant nommé ni fiche confidentielle (${label})`, async () => {
                const res = await p.evaluate(async kinds => { const R = window.LCNDA_EXT.diagramRender, out = {};
                    for (const k of [...kinds, 'lorenz']) { const K = R.KINDS[k];
                        for (const [key] of K.app.sources) { if (key === 'ex' || key === 'her') continue;
                            try { const s = await K.app.fill({ kind: k, o: {} }, key); const svg = R.svg(s, 700);
                                out[k + ':' + key] = { ok: true, n: Object.values(s).filter(Array.isArray).reduce((a, r) => a + r.length, 0), txt: JSON.stringify(s) + svg, nan: /NaN|Dessin impossible/.test(svg) }; }
                            catch (e) { out[k + ':' + key] = { ok: false, msg: String(e && e.message || e) }; } } }
                    return out; }, KINDS);
                for (const [key, r] of Object.entries(res)) {
                    if (/^(climograph|stripes|tempspiral):meteo$/.test(key)) { assert.ok(!r.ok && /Météo d’autrefois/.test(r.msg), key + ' : packs absents, on le dit — ' + r.msg); continue; }
                    assert.ok(r.ok, key + ' : ' + r.msg);
                    assert.ok(r.n > 0, key + ' : des lignes'); assert.ok(!r.nan, key + ' : sans NaN'); assert.doesNotMatch(r.txt, /SECRETNOM|Ursule/, key + ' : fiche confidentielle'); assert.doesNotMatch(r.txt, /VIVANTNOM|Zéphirin/, key + ' : vivant'); if (!/:clim:/.test(key)) assert.doesNotMatch(r.txt, /\b1995\b/, key + ' : vivant (année)'); // les séries nationales de température contiennent l’année 1995 sans rien devoir à la base
                    assert.doesNotMatch(r.txt.replace(/="#[0-9a-f]{3,8}"/gi, ''), /fiche n°|"#\d+"|>#\d+</, key + ' : jamais « #id »');
                }
                assert.match(res['stripes:clim:FR'].txt, /"year":"1750"/); assert.match(res['storyline:tree'].txt, /data-pp-meet=/); assert.match(res['minard:tree'].txt, /data-pp-ribbon=/);
                const bad = await p.evaluate(async () => { try { await window.LCNDA_APP.api('diagram_lot17', { what: 'ppmeteo', lat: 'x', lon: '2' }); return ''; } catch (e) { return String(e.message || e); } }); assert.ok(bad, 'une latitude incorrecte est refusée');
                const nom = await p.evaluate(() => window.LCNDA_APP.api('diagram_lot17', { what: 'ppmeteo', lat: '45.1', lon: '2.8', mode: 'normals' })); assert.equal(nom.installed, false);
            });
            if (full) await t(`navigateur : export SVG et PNG des 18 sortes (${label})`, async () => {
                const exp = async fmt => { await p.click('.h-dg-dlg [data-dg-expdlg]'); await p.waitForSelector(`[data-fmt="${fmt}"]`); await p.click(`[data-fmt="${fmt}"]`); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-ui-go]')]); return fs.readFileSync(await dl.path()); };
                for (const k of KINDS) {
                    await open(k); const svg = String(await exp('svg')); assert.match(svg, /<svg/, k); assert.doesNotMatch(svg, /NaN/, k);
                    await closeAll(p); await open(k); const png = await exp('png'); assert.equal(png.slice(1, 4).toString(), 'PNG', k); assert.ok(png.length > 3000, k);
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
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ 🌱 Diagrammes « pousses » : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
