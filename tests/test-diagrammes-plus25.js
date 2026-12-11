'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ➕ Diagrammes « plus 25 » (assets/js/heritage-diagram-plus25.js, lib/diagram_plus25.php) : délais des actes, prénoms redonnés, côté des
 *    parrains, mères décédées peu après une naissance, noms « dit », signatures alignées, chaîne de propriété, qualité des fiches, arbre
 *    des sources, poids des indices, cités ensemble, posent ensemble, correspondances en arcs, qui faire tester en ADN, terminaisons des
 *    noms de lieux, deux lieux à la même échelle, carte-ruban, tableau synchronoptique, dispersion connectée, Circos, réseau en matrice,
 *    mur de briques, arbre en pixels, récit animé, deux diagrammes à curseur.
 *     node tests/test-diagrammes-plus25.js     (captures : SHOTS=dossier ; sans navigateur : NO_BROWSER=1 ; port : PORT_P25=21025)
 *  1. Bac à sable : chaque sorte (icône, groupe, aide, tableaux, réglages, couleurs, exemple aux noms inventés, « Partir des données ») ;
 *     chaque exemple se dessine à 900 et 390 px avec tous ses réglages, sans NaN ni « #id » ; vide → un message qui dit quoi ajouter ;
 *     calculs de référence : délais en jours, prénom redonné, décès de la mère à 42 jours, Bayes, arêtes « cités ensemble », terminaisons,
 *     même échelle (km par pixel), « qui faire tester » sans vivant ; réglages gardés ; textes traduits ; index.php ; rien en ligne.
 *  2. Navigateur (PHP + Playwright ; sinon sauté), petite base avec un vivant et une fiche confidentielle, à 1440 px, 390 px et 390 px en
 *     sombre : catalogue (TEMPLATES), tuiles, chaque sorte dans l'éditeur, état vide, « Partir des données » sans vivant ni fiche
 *     confidentielle, valeurs plantées retrouvées, export SVG et PNG, pas de défilement de côté, aucune erreur JavaScript.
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
const sb = { window: {}, console, setTimeout, clearTimeout, setInterval, clearInterval, Intl, performance, TextDecoder, TextEncoder, Response, Blob, DecompressionStream, MutationObserver: class { observe() {} },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    fetch: async url => { try { const b = readF(url); return { ok: true, json: async () => JSON.parse(b.toString('utf8')), text: async () => b.toString('utf8'), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; } catch (_) { return { ok: false }; } },
    document: { addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => ({}), createElement: () => ({}), head: { appendChild() {} }, documentElement: {} } };
sb.window.document = sb.document; sb.window.fetch = sb.fetch; sb.window.localStorage = sb.localStorage;
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-cartes2.js', 'heritage-diagram-cartes-plus2.js', 'heritage-diagram-cartes-plus7.js', 'heritage-diagram-fond-carte.js', 'heritage-diagram-habillage.js', 'heritage-diagram-loin-de.js',
    'heritage-diagram-genea.js', 'heritage-diagram-vie.js', 'heritage-diagram-manquants.js', 'heritage-diagram-lot17.js', 'heritage-diagram-lot17b.js', 'heritage-diagram-nouveaux5.js', 'app-lune-core.js', 'heritage-diagram-pousses.js', 'heritage-diagram-plus40a.js', 'heritage-diagram-plus40b.js', 'heritage-diagram-plus25.js'])
    vm.runInContext(src('assets/js/' + f), sb, { filename: f });
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, P = ext.diagramPlus25;
const KINDS = ['p25delays', 'p25renamed', 'p25godside', 'p25mothers', 'p25dit', 'p25sigs', 'p25owners', 'p25quality', 'p25srctree', 'p25bayes', 'p25cites', 'p25photos', 'p25letters', 'p25dnatest', 'p25suffix',
    'p25samescale', 'p25strip', 'p25synchro', 'p25connected', 'p25circos', 'p25adjmatrix', 'p25bricks', 'p25pixel', 'p25story', 'p25slider'];
const GROUP = k => { const i = KINDS.indexOf(k); return i < 15 ? 'Généalogie' : i < 17 ? 'Cartes' : i < 19 ? 'Temps' : i < 23 ? 'Réseaux et formes' : 'Présenter'; };
const NO_APP = ['p25bayes']; // des indices pesés à la main : rien dans la base ne les donne
const GEO = ['p25suffix', 'p25samescale'];
const BAD = /Dessin impossible|NaN|undefined|Infinity|#\d+\b(?![0-9a-f])|fiche n°/;
const FICTIF = /^(MAZAUD|LACOMBE|DURAND|VALOMBRE)$/;
const J = x => JSON.parse(JSON.stringify(x));
const sampleOf = k => ({ kind: k, ...J(R.KINDS[k].sample()) });
const svgOf = (spec, W = 800) => R.svg(spec, W);
const clean = s => s.replace(/(fill|stroke|color)="#[0-9a-f]{3,6}"/gi, '').replace(/url\(#[\w-]+\)|id="[\w-]+"/g, '');
const attrs = (svg, re) => [...svg.matchAll(re)].map(m => m.slice(1));
const hav = (a, b) => { const r = Math.PI / 180, x = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2; return 2 * 6371.0088 * Math.asin(Math.sqrt(x)); };

async function sandbox() {
    for (const k of GEO) { svgOf(sampleOf(k), 900); svgOf(sampleOf(k), 390); } for (let i = 0; i < 4; i++) await ext.diagramCartes.pending();
    await t('les 25 sortes : icône, groupe, aide, tableaux, réglages, couleurs, exemple, « Partir des données », vectoriel ; aucun nom déjà pris', () => {
        assert.deepEqual(J(P.KINDS), KINDS);
        for (const k of KINDS) { const K = R.KINDS[k]; assert.ok(K && K.icon && K.label && String(K.help).length > 60, k);
            assert.equal(K.group, GROUP(k), k + ' : groupe'); assert.equal(typeof K.render, 'function'); assert.ok(K.vector, k); assert.equal(typeof K.afterDraw, 'function', k + ' : réglages gardés');
            assert.ok(K.grids.length >= 1 && K.grids.every(g => g.key && g.cols.length), k + ' : tableaux'); assert.ok(K.options.length >= 1, k + ' : réglages');
            assert.ok(K.app && K.app.sources.at(-1)[0] === 'ex', k + ' : « Partir des données »'); if (!NO_APP.includes(k)) assert.ok(K.app.sources.length >= 2, k + ' : un départ depuis la base');
            assert.ok(K.options.filter(o => o.type === 'color').length >= 1, k + ' : des couleurs (UI.colorField)'); }
        const others = fs.readdirSync(path.join(appRoot, 'assets/js')).filter(f => /^heritage-diagram/.test(f) && f !== 'heritage-diagram-plus25.js').map(f => src('assets/js/' + f)).join('');
        for (const k of KINDS) assert.doesNotMatch(others, new RegExp(`\\b${k}: \\{icon|add\\('${k}'|\\b${k}: \\['`), k + ' : nom libre');
        assert.equal(typeof R.KINDS.p25story.time.range, 'function', 'récit : ▶ Lecture (vidéo WebM)'); assert.deepEqual(J(R.KINDS.p25story.time.range(sampleOf('p25story'))), [0, 2]);
    });
    await t('exemples : seulement des noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE) et marqués « exemple inventé »', () => {
        for (const k of KINDS) { const s = R.KINDS[k].sample(), txt = JSON.stringify(s);
            const caps = [...new Set([...txt.matchAll(/\b[A-ZÀ-Ý]{4,}\b/gu)].map(m => m[0]))].filter(w => !FICTIF.test(w)); assert.deepEqual(caps, [], k);
            assert.match(txt, /exemple invent/i, k + ' : marqué exemple'); }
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
            for (const spec of [{ kind: k, rows: [null, 'x', 4, [], {}], o: null }, { kind: k, rows: [{ name: '<b>x</b>', person: '<b>x</b>', people: '<b>x</b> ; <b>y</b>', from: '25:99', to: 'x', born: 'x', sosa: 'x', spec: '{bad', year: 'x', lat: 'a' }] }])
                assert.doesNotMatch(svgOf(spec, W), /NaN|Dessin impossible|<b>x/, k);
        }
    });
    await t('⏱ délais des actes : jours exacts (années bissextiles, mois en lettres), un délai par acte, médiane par siècle', () => {
        assert.equal(P.daysBetween('1790-05-03', '1790-05-05'), 2); assert.equal(P.daysBetween('28/02/1800', '01/03/1800'), 1, '1800 n’est pas bissextile'); assert.equal(P.daysBetween('28/02/1804', '01/03/1804'), 2, '1804 l’est');
        assert.equal(P.daysBetween('3 mai 1790', '1 juin 1790'), 29); assert.equal(P.daysBetween('1er janvier 1801', '31 DEC 1801'), 364); assert.ok(Number.isNaN(P.daysBetween('1790', '1790-01-02')), 'une année seule : pas de délai');
        const rows = [{ kind: 'b', from: '1790-05-03', to: '1790-05-05' }, { kind: 'b', from: '1790-06-01', to: '1790-06-04' }, { kind: 'b', from: '1795-06-01', to: '1795-06-08' }, { kind: 'd', from: '1850-01-01', to: '1850-01-02' }, { kind: 'b', from: '1790', to: '1790-01-02' }, { kind: 'b', from: '1790-05-05', to: '1790-05-03' }];
        const D = P.delaysOf({ rows }); assert.deepEqual(J(D.list.map(x => [x.k, x.n, x.c])), [['b', 2, 18], ['b', 3, 18], ['b', 7, 18], ['d', 1, 19]]); assert.equal(D.bad, 1, 'un délai négatif : signalé, pas compté');
        const svg = svgOf({ kind: 'p25delays', rows }, 800); assert.match(svg, /data-p25-delay="b\|18" data-n="3" data-median="3"/); assert.match(svg, /data-p25-delay="d\|19" data-n="1" data-median="1"/);
    });
    await t('🔁 prénoms redonnés : un prénom repris après la mort d’un aîné est trouvé, pas un prénom repris d’un vivant', () => {
        const rows = [{ family: 'MAZAUD', name: 'Jean', born: '1800', died: '1801' }, { family: 'MAZAUD', name: 'Jean', born: '1803' }, { family: 'MAZAUD', name: 'Marie', born: '1805' },
            { family: 'LACOMBE', name: 'Pierre', born: '1810', died: '1880' }, { family: 'LACOMBE', name: 'Pierre', born: '1812' }];
        const r = P.renamedOf({ rows }); assert.equal(r.reuses.length, 1); assert.equal(r.reuses[0].family, 'MAZAUD'); assert.equal(r.reuses[0].name, 'Jean'); assert.equal(r.reuses[0].first.b, 1800); assert.equal(r.reuses[0].second.b, 1803);
        const svg = svgOf({ kind: 'p25renamed', rows }, 800); assert.equal((svg.match(/data-p25-reuse="Jean"/g) || []).length, 1); assert.doesNotMatch(svg, /data-p25-reuse="Pierre"/);
    });
    await t('🕯 mères : un décès 42 jours après la naissance compte, 43 jours non ; l’année entière à part ; tableau par âge et par rang', () => {
        const rows = [{ mother: 'a', mborn: '1775', birth: '1800-01-01', death: '1800-02-12', rank: '1' }, { mother: 'b', mborn: '1770', birth: '1800-01-01', death: '1800-02-13', rank: '2' }, { mother: 'c', mborn: '1780', birth: '1800-01-01', death: '1800-12-31', rank: '2' }, { mother: 'd', mborn: '1780', birth: '1810-03-01', rank: '1' }];
        const M = P.maternal({ rows }); assert.equal(M.births.length, 4); assert.equal(M.d42, 1); assert.equal(M.y1, 3); assert.deepEqual(J(M.births.map(x => x.d42)), [true, false, false, false]);
        const svg = svgOf({ kind: 'p25mothers', rows }, 800); assert.match(svg, /data-p25-mat="rank\|1" data-births="2" data-d42="1" data-y1="1"/); assert.match(svg, /data-p25-mat="rank\|2" data-births="2" data-d42="0" data-y1="2"/);
        assert.doesNotMatch(src('assets/js/heritage-diagram-plus25.js'), /mortes? en couches|tuée|fatal/i, 'des mots neutres');
    });
    await t('⚖ poids des indices : la chaîne bayésienne est juste (rapports écrits 3, 1/2, ÷2, ×3)', () => {
        const b = P.bayes(.2, [3, 2, .5]); near(b[1], .428571, 1e-6, 'après ×3'); near(b[2], .6, 1e-9, 'après ×2'); near(b[3], .428571, 1e-6, 'après ÷2');
        assert.equal(P.parseLR('1/2'), .5); assert.equal(P.parseLR('÷2'), .5); assert.equal(P.parseLR('×3'), 3); assert.equal(P.parseLR('2,5'), 2.5); assert.ok(Number.isNaN(P.parseLR('beaucoup')));
        const svg = svgOf({ kind: 'p25bayes', o: { prior: '20' }, rows: [{ clue: 'a', lr: '3' }, { clue: 'b', lr: '2' }, { clue: 'c', lr: '1/2' }] }, 800);
        const got = attrs(svg, /data-p25-step="\d+" data-p="([\d.]+)"/g).map(a => +a[0]); assert.equal(got.length, 4); [.2, 3 / 7, .6, 3 / 7].forEach((x, i) => near(got[i], x, 1e-4, 'étape ' + i));
        assert.match(svg, /aide au raisonnement|aide à raisonner/i, 'une note : ce n’est qu’une aide');
    });
    await t('👥 cités ensemble : le nombre d’actes par paire, sans doublon dans une même ligne ; le réseau en matrice le reprend', () => {
        const rows = [{ act: 'x', people: 'A ; B ; C' }, { act: 'y', people: 'B ; A' }, { act: 'z', people: 'A ; A ; B' }];
        const E = P.coEdges(rows); assert.deepEqual(J([...E.edges].sort()), [['A\u0001B', 3], ['A\u0001C', 1], ['B\u0001C', 1]]); assert.deepEqual(J([...E.nodes].sort()), [['A', 3], ['B', 3], ['C', 1]]);
        const svg = svgOf({ kind: 'p25cites', o: { min: '1' }, rows }, 800); assert.match(svg, /data-p25-edge="A\|B" data-n="3"/); assert.match(svg, /data-p25-edge="A\|C" data-n="1"/);
        const m = svgOf({ kind: 'p25adjmatrix', rows: [{ from: 'A', to: 'B', value: '2' }, { from: 'B', to: 'C', value: '1' }] }, 800); assert.match(m, /data-p25-cell="0\|1" data-v="2"/); assert.match(m, /data-p25-cell="2\|1" data-v="1"/);
        const W = new Map([['D\u0001E', 5], ['A\u0001B', 1]]); assert.deepEqual(J(P.orderOf(['E', 'D', 'C', 'B', 'A'], W, 'name')), ['A', 'B', 'C', 'D', 'E']); assert.deepEqual(J(P.orderOf(['E', 'D', 'C', 'B', 'A'], W, 'degree')), ['D', 'E', 'A', 'B', 'C']);
        const cl = P.orderOf(['A', 'B', 'C', 'D', 'E'], new Map([['A\u0001D', 4], ['B\u0001E', 4], ['A\u0001B', 1]]), 'cluster'); assert.equal(Math.abs(cl.indexOf('A') - cl.indexOf('D')), 1, 'grappes voisines'); assert.equal(Math.abs(cl.indexOf('B') - cl.indexOf('E')), 1);
    });
    await t('🔤 terminaisons : le plus long motif sur le mot principal (sans « Saint », « Le », parenthèses), jamais le mot entier', () => {
        const pats = ['-ac', '-at', '-ieu', '-lieu', '-ville', '-court'];
        assert.deepEqual(J(['Aurillac', 'Saint-Flour', 'Murat', 'Le Vigean', 'Mauriac (Cantal)', 'Beaulieu', 'ac', 'Saint-Martin-Valmeroux', 'Laville'].map(n => P.suffixOf(n, pats))), ['-ac', '', '-at', '', '-ac', '-lieu', '', '', '-ville']);
        const svg = svgOf(sampleOf('p25suffix'), 800), want = sampleOf('p25suffix').rows.filter(r => P.suffixOf(r.name, sampleOf('p25suffix').patterns.map(x => x.suffix))).length;
        assert.equal((svg.match(/data-p25-suf="-/g) || []).length, want, 'un point par lieu reconnu');
    });
    await t('📐 même échelle : les deux contours ont le même nombre de km par pixel, et largeur en px × km/px = largeur vraie', () => {
        for (const W of [900, 390]) { const svg = svgOf(sampleOf('p25samescale'), W), g = attrs(svg, /data-p25-shape="(\d)" data-kmpx="([\d.]+)" data-wkm="([\d.]+)" data-wpx="([\d.]+)"/g).map(a => a.map(Number));
            assert.equal(g.length, 2, 'deux contours ' + W); assert.equal(g[0][1], g[1][1], 'même échelle ' + W); g.forEach(([, k, wkm, wpx]) => near(wpx * k / wkm, 1, .01, 'largeur ' + W)); }
        const rows = [[0, 0], [0, 1], [1, 1]].map(([la, lo]) => ({ shape: 'A', lat: String(la), lon: String(lo) })).concat([[45, 0], [45, 2], [46, 2]].map(([la, lo]) => ({ shape: 'B', lat: String(la), lon: String(lo) })));
        const g = attrs(svgOf({ kind: 'p25samescale', o: { level: 'table' }, rows }, 800), /data-p25-shape="(\d)" data-kmpx="([\d.]+)" data-wkm="([\d.]+)" data-wpx="([\d.]+)"/g).map(a => a.map(Number));
        near(g[0][2] / hav([.5, 0], [.5, 1]), 1, .01, 'A : 1° de longitude à l’équateur'); near(g[1][2] / hav([45.5, 0], [45.5, 2]), 1, .01, 'B : 2° à 45,5° N'); assert.equal(g[0][1], g[1][1]);
        near(g[1][3] / g[0][3], g[1][2] / g[0][2], .01, 'les largeurs dessinées gardent le rapport des vraies');
    });
    await t('🧬 qui faire tester : des places dans l’arbre (jamais un nom de vivant), triées par pouvoir de départager', () => {
        assert.equal(P.pOf('at', 4), 1); assert.equal(P.pOf('at', 12), .2); assert.equal(P.pOf('Y', 30), .95);
        const spec = { kind: 'p25dnatest', hyps: [{ name: 'Jean MAZAUD' }, { name: 'Pierre LACOMBE' }], rows: [{ position: 'Un descendant de Jean MAZAUD de père en fils', test: 'Y', meioses: '9', matches: 'Jean MAZAUD' }, { position: 'Un cousin des deux côtés', test: 'at', meioses: '8', matches: 'Jean MAZAUD ; Pierre LACOMBE' }] };
        const D = P.discrim(spec); assert.equal(D.list[0].pos, 'Un descendant de Jean MAZAUD de père en fils'); near(D.list[0].score, .95, 1e-9, 'départage'); near(D.list[1].score, 0, 1e-9, 'ne départage pas');
        const s = sampleOf('p25dnatest'), txt = JSON.stringify(s) + svgOf(s, 800); assert.ok(s.rows.every(r => /^Un|^Une|descend|cousin|petit|arrière/i.test(r.position)), 'des places, pas des personnes');
        assert.doesNotMatch(txt, /vivant[^e]/i);
    });
    await t('les autres : parrains, dit, signatures, propriété, qualité (tri, fiche), sources, photos, lettres, ruban, synchro, dispersion, Circos, briques, pixels, récit, curseur', () => {
        const gs = svgOf({ kind: 'p25godside', rows: [{ child: 'a', rank: '1', godparent: 'g', role: 'm', side: 'pere' }, { child: 'b', rank: '1', godparent: 'h', role: 'm', side: 'pere' }, { child: 'c', rank: '2', godparent: 'i', role: 'f', side: 'mere' }] }, 800);
        assert.match(gs, /data-p25-side="m\|1\|pere" data-n="2"/); assert.match(gs, /data-p25-side="f\|2\|mere" data-n="1"/);
        assert.ok((svgOf(sampleOf('p25dit'), 800).match(/data-p25-pass/g) || []).length >= 1, 'un surnom transmis');
        const sg = svgOf(sampleOf('p25sigs'), 800); assert.equal((sg.match(/data-p25-sig="/g) || []).length, sampleOf('p25sigs').rows.length);
        assert.equal((svgOf(sampleOf('p25owners'), 800).match(/data-p25-owner="/g) || []).length, sampleOf('p25owners').rows.length);
        const q = sampleOf('p25quality'), qs = svgOf(q, 800), sc = attrs(qs, /data-p25-q="\d+" data-score="([\d.]+)"/g).map(a => +a[0]); assert.equal(sc.length, q.rows.length); assert.match(qs, /data-p25-sort=/);
        const asc = attrs(svgOf({ ...q, o: { ...q.o, sort: 'score' } }, 800), /data-p25-q="\d+" data-score="([\d.]+)"/g).map(a => +a[0]); assert.ok(asc.every((v, i) => !i || v >= asc[i - 1]), 'tri par score : les fiches les plus pauvres d’abord');
        const qr = svgOf({ kind: 'p25quality', rows: [{ person: 'Jean MAZAUD', born: '1800', bd: 'oui', ref: 'person:12' }] }, 800); assert.match(qr, /data-ref="person:12"/); assert.doesNotMatch(qr, />[^<]*person:12/, 'la référence ne se lit pas');
        sb.window.LCNDA_GUEST = true; try { assert.doesNotMatch(svgOf({ kind: 'p25quality', rows: [{ person: 'Jean MAZAUD', born: '1800', ref: 'person:12' }] }, 800), /data-ref=/, 'consultation : rien ne s’ouvre'); } finally { delete sb.window.LCNDA_GUEST; }
        const st = svgOf(sampleOf('p25srctree'), 800); assert.match(st, /data-p25-src="orig"/); assert.match(st, /data-p25-src="deriv"/); assert.match(st, /data-p25-legend|Original|original/); assert.equal(P.srcLevel('Registre paroissial', 'original'), 'orig');
        assert.ok((svgOf(sampleOf('p25photos'), 800).match(/data-p25-edge="/g) || []).length >= 3); assert.equal((svgOf(sampleOf('p25letters'), 800).match(/data-p25-letter="/g) || []).length, sampleOf('p25letters').rows.length);
        const sp = P.stripStops(sampleOf('p25strip')).main; assert.ok(sp.length >= 4); const kms = sp.map(x => x.km); assert.ok(kms.every((v, i) => !i || v >= kms[i - 1]), 'les kilomètres montent'); assert.ok((svgOf(sampleOf('p25strip'), 800).match(/data-p25-stage="/g) || []).length >= 4);
        assert.ok((svgOf(sampleOf('p25synchro'), 800).match(/data-p25-sync="/g) || []).length >= 3); assert.equal((svgOf(sampleOf('p25connected'), 800).match(/data-p25-pt="/g) || []).length, sampleOf('p25connected').rows.length);
        const cx = attrs(svgOf({ kind: 'p25connected', rows: [{ year: '1800', x: '10', y: '1' }, { year: '1810', x: '20', y: '3' }, { year: '1820', x: '30', y: '2' }] }, 800), /data-p25-pt="\d+"[^>]*>(?:<title>[^<]*<\/title>)?<circle cx="([\d.]+)" cy="([\d.]+)"/g).map(a => a.map(Number));
        assert.equal(cx.length, 3); assert.ok(cx[0][0] < cx[1][0] && cx[1][0] < cx[2][0], 'dispersion : x croît avec la première valeur ' + JSON.stringify(cx)); assert.ok(cx[1][1] < cx[2][1] && cx[2][1] < cx[0][1], 'y : plus haut quand la seconde valeur grandit');
        const ci = svgOf(sampleOf('p25circos'), 800); assert.equal((ci.match(/data-p25-seg="/g) || []).length, sampleOf('p25circos').segs.length); assert.equal((ci.match(/data-p25-chord="/g) || []).length, sampleOf('p25circos').links.length);
        const br = svgOf(sampleOf('p25bricks'), 800); assert.equal((br.match(/data-p25-brick="/g) || []).length, 63, 'six générations : 63 briques'); assert.equal((br.match(/data-known="1"/g) || []).length, sampleOf('p25bricks').rows.length);
        const px = sampleOf('p25pixel'); assert.equal(svgOf(px, 800), svgOf(J(px), 800), 'arbre en pixels : toujours le même dessin'); const pg = x => JSON.stringify([...P.pixelGrid(x).cells].sort()); assert.ok(pg(px).length > 500); assert.equal(pg(px), pg(J(px)), 'mêmes pixels'); assert.match(svgOf(px, 800), new RegExp(`data-p25-leaves="${px.rows.length}"`));
        const so = sampleOf('p25story'); assert.match(svgOf(so, 800), /data-p25-story-step="0"/); assert.match(svgOf({ ...so, o: { ...so.o, __step: 2 } }, 800), /data-p25-story-step="2"/); assert.equal(P.specOf('{"kind":"p25story"}'), null, 'pas de récit dans un récit');
        const sl = svgOf(sampleOf('p25slider'), 800); assert.match(sl, /data-p25-left="1"/); assert.match(sl, /data-p25-right="1"/); assert.match(sl, /data-p25-handle="1" data-pos="50"/);
        assert.match(svgOf({ ...sampleOf('p25slider'), o: { pos: '20' } }, 800), /data-pos="20"/);
    });
    await t('💾 les derniers choix d’allure sont gardés (genealogie-diagram-plus25) et repris par l’exemple ; rien en mode consultation', () => {
        const spec = { kind: 'p25delays', o: { boxColor: '#aa0000', title: 'pas gardé', style: 'dots' } }, api = { spec: () => spec, set() {} };
        R.KINDS.p25delays.afterDraw({}, api); const v = JSON.parse(store['genealogie-diagram-plus25']); assert.deepEqual(J(v.p25delays), { boxColor: '#aa0000', style: 'dots' });
        assert.equal(R.KINDS.p25delays.sample().o.boxColor, '#aa0000');
        delete store['genealogie-diagram-plus25']; sb.window.LCNDA_GUEST = true; try { R.KINDS.p25delays.afterDraw({}, api); assert.equal(store['genealogie-diagram-plus25'], undefined, 'invité : rien'); } finally { delete sb.window.LCNDA_GUEST; }
    });
    await t('textes traduits (en, es, de, it, pt, pl, nl) : libellés, aides, groupes, tableaux, réglages, exemples, messages', () => {
        const seen = new Set(); const old = sb.window.LCNDA_I18N;
        sb.window.LCNDA_I18N = { t: (s, v) => { seen.add(String(s)); return String(s).replace(/\{(\w+)\}/g, (m, x) => (v && x in v ? String(v[x]) : m)); } };
        try {
            for (const k of KINDS) { const K = R.KINDS[k]; [K.label, K.help, K.group, K.app.title, K.app.hint, K.app.done].forEach(x => seen.add(x)); K.grids.forEach(g => { seen.add(g.label); g.cols.forEach(c => { seen.add(c.label); (c.choices || []).forEach(x => seen.add(x[1])); }); });
                K.options.forEach(o => { if (/^hb/.test(o.k)) return; if (o.label) seen.add(o.label); (o.choices || []).forEach(c => seen.add(c[1])); }); K.app.sources.forEach(s => seen.add(s[1]));
                for (const W of [900, 390]) { R.svg(sampleOf(k), W); R.svg({ kind: k }, W); const s = sampleOf(k); for (const o of K.options) if (o.choices && !/^hb/.test(o.k)) for (const c of o.choices) R.svg({ ...J(s), o: { ...s.o, [o.k]: c[0] } }, W); } }
        } finally { sb.window.LCNDA_I18N = old; }
        const NAMES = /^(?:[A-ZÉ][a-zéèëçï]+ )*(?:MAZAUD|LACOMBE|DURAND|VALOMBRE)(?: \([^)]*\))?$|^(Murat|Paris|Lyon|Bordeaux|Aurillac|Salers|Saint-Flour|Mauriac|Maurs|Cantal|Riom-ès-Montagnes|Chaudes-Aigues|Clermont-Ferrand|Arpajon-sur-Cère|Vic-sur-Cère|Ytrac|Jussac|Laroquebrou|Polminhac|Massiac|Allanche|Marcenat|Pleaux|Ydes|Condat|Lanobre|Montsalvy|Pierrefort|Ruynes-en-Margeride|Saignes|Champs-sur-Tarentaine|Thiézac|Neuvéglise|Lacapelle-Viescamp|Le Rouget|Sansac-de-Marmiesse|Naucelles|Crandelles|Reilhac|Marmanhac|Laveissière|Giou-de-Mamou|Carlat|Labrousse|Nevers|Moulins|Limoges|Brive|Figeac|Rodez|Tulle|Ussel|Bort-les-Orgues|personne|famille|evenement|lieu|source)$/;
        const keys = [...seen].filter(s => s && /\p{L}{2}/u.test(s) && !NAMES.test(s));
        assert.ok(keys.length > 250, String(keys.length));
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) { const d = JSON.parse(src(`assets/i18n/${l}.json`)); const miss = keys.filter(x => !d[x]); if (process.env.DUMP_MISSING && l === 'en') fs.writeFileSync(process.env.DUMP_MISSING, miss.join('\n')); assert.deepEqual(miss, [], l); }
        assert.ok(fs.existsSync(path.join(appRoot, 'assets/i18n/src/diagrammes-plus25.tsv')));
    });
    await t('index.php charge le fichier après les autres diagrammes ; rien en ligne ; le serveur ne lit que des fiches visibles et n’écrit rien', () => {
        const idx = src('index.php'); assert.match(idx, /<script src="assets\/js\/heritage-diagram-plus25\.js\?v=\d+" defer><\/script>/);
        for (const f of ['plus40b', 'plus40a', 'pousses', 'lot17', 'cartes']) assert.ok(idx.indexOf('heritage-diagram-plus25.js') > idx.indexOf(`heritage-diagram-${f}.js`), f);
        const js = src('assets/js/heritage-diagram-plus25.js'); assert.doesNotMatch(js, /fetch\(|XMLHttpRequest|https?:\/\/(?!www\.w3\.org\/2000\/svg)/, 'pas de requête (seul l’espace de noms SVG)'); assert.match(js, /is-kiosk/); assert.match(js, /LCNDA_GUEST/); assert.doesNotMatch(js, /localStorage\.setItem\((?!LS_KEY)/);
        const php = src('lib/diagram_plus25.php'); assert.match(php, /df_hidden_people/); assert.doesNotMatch(php, /\b(INSERT|UPDATE|DELETE)\b/); assert.doesNotMatch(php, /curl_|file_get_contents\(['"]https?/);
        assert.match(src('lib/diagram_lot17.php'), /str_starts_with\(\$what, 'p25'\)/);
    });
}

/* ═════ 2. Navigateur ═════ */
async function serverPart() {
    let php = null; try { const Ph = require('../electron/php-server'); php = Ph.findPhp([Ph.devBundledPhp()]); var phpArgs = Ph.phpRuntimeArgs(php); } catch (_) {}
    if (process.env.NO_BROWSER) { console.log('— NO_BROWSER : navigateur sauté'); return; }
    if (!php) { console.log('— PHP absent : navigateur sauté'); return; }
    let chromium = null; try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({ chromium } = require('playwright')); } catch (_) {} }
    if (!chromium) { console.log('— Playwright absent : navigateur sauté'); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-p25-')), dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
    const seed = spawnSync(php, [...phpArgs, '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
foreach (['lib/migrations.php', 'lib/evenements_partages.php', 'lib/hypothesis_compare.php', 'lib/cadastre.php', 'lib/diagrams.php'] as $f) require_once $f;
foreach (['ensure_schema', 'schema_v1_api_part', 'schema_v59', 'evp_ensure', 'hypothesis_compare_schema', 'cadastre_schema', 'diagrams_ensure'] as $fn) if (function_exists($fn)) $fn($pdo);
foreach (["ALTER TABLE media_tags ADD COLUMN tag_type TEXT NOT NULL DEFAULT 'person'", "ALTER TABLE media ADD COLUMN correspondence_type TEXT NOT NULL DEFAULT ''", "ALTER TABLE media ADD COLUMN correspondent_name TEXT NOT NULL DEFAULT ''", "ALTER TABLE media ADD COLUMN correspondent_json TEXT NOT NULL DEFAULT ''"] as $q) { try { $pdo->exec($q); } catch (Throwable $_) {} }
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pl = []; foreach ([['Aurillac', 44.93, 2.44], ['Murat', 45.11, 2.87], ['Salers', 45.14, 2.5], ['Paris', 48.857, 2.352]] as $x) { $pdo->prepare('INSERT INTO places(name,latitude,longitude) VALUES(?,?,?)')->execute($x); $pl[$x[0]] = (int) $pdo->lastInsertId(); }
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_private,is_start) VALUES(?,?,?,?,?,?,?)');
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?)');
$SUR = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE']; $P = ['Aurillac', 'Murat', 'Salers', 'Paris'];
$person = function ($id, $f, $l, $g, $by, $dy, $st = 'deceased', $priv = 0, $start = 0) use ($ins, $ev, $t, $pl, $P) {
  $ins->execute([$id, $f, $l, $g, $st, $priv, $start]);
  $ev->execute(['person', $id, $t('BIRT'), (1 + $id % 27) . ' mai ' . $by, $by, $pl[$P[$id % 4]]]);
  $ev->execute(['person', $id, $t('CHR'), (3 + $id % 27) . ' mai ' . $by, $by, $pl[$P[$id % 4]]]);
  if ($dy) { $ev->execute(['person', $id, $t('DEAT'), "9 juin $dy", $dy, $pl[$P[($id + 1) % 4]]]); $ev->execute(['person', $id, $t('BURI'), "11 juin $dy", $dy, $pl[$P[($id + 1) % 4]]]); }
  $ev->execute(['person', $id, $t('RESI'), (string) ($by + 25), $by + 25, $pl[$P[($id + 2) % 4]]]); };
$fam = function ($a, $b, $y, $kids) use ($pdo, $t, $pl, $P) { $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $pdo->lastInsertId();
  $pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,year,date_text,place_id) VALUES('family',?,?,?,?,?)")->execute([$f, $t('MARR'), $y, "12 février $y", $pl[$P[$f % 4]]]);
  $pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,year,date_text,place_id) VALUES('family',?,?,?,?,?)")->execute([$f, $t('MARC'), $y, "2 février $y", $pl[$P[$f % 4]]]);
  foreach ($kids as $k) $pdo->prepare('INSERT INTO family_children(family_id,child_id,relation_to_partner1,relation_to_partner2) VALUES(?,?,?,?)')->execute([$f, $k, 'biological', 'biological']); return $f; };
for ($s = 1; $s <= 31; $s++) { $g = (int) floor(log($s, 2)); $by = 1880 - 30 * $g + ($s % 3); $male = $s === 1 || $s % 2 === 0; $pat = in_array($s, [1, 2, 4, 8, 16], true);
  $person($s, $male ? ['Jean', 'Pierre', 'Antoine', 'Louis'][$s % 4] : ['Marie', 'Anne', 'Louise', 'Jeanne'][$s % 4], $pat ? 'MAZAUD' : $SUR[($s * 3) % 4], $male ? 'male' : 'female', $by, $by + 50 + $s % 25, 'deceased', 0, $s === 1 ? 1 : 0); }
for ($s = 1; $s <= 15; $s++) $fam(2 * $s, 2 * $s + 1, 1880 - 30 * (int) floor(log($s, 2)) - 2, [$s]);
$person(50, 'Zéphirin', 'VIVANTNOM', 'male', 1995, null, 'living'); $person(52, 'Louise', 'VALOMBRE', 'female', 1885, 1950); $person(53, 'Paul', 'MAZAUD dit LA BRUYÈRE', 'male', 1908, 1979); $fam(1, 52, 1905, [50, 53]);
$person(51, 'Ursule', 'SECRETNOM dit CACHÉDIT', 'female', 1856, 1930, 'deceased', 1); $fam(51, 2, 1876, []);
$pdo->prepare("INSERT INTO name_variants(person_id,type,first_name,last_name) VALUES(50,'nickname','','SURNOMVIVANT')")->execute();
// 🕯 une mère (60) décédée le 9 juin 1890, 32 jours après la naissance de son enfant (61, le 8 mai 1890)
$person(60, 'Anne', 'DURAND', 'female', 1862, 1890); $person(62, 'Louis', 'LACOMBE', 'male', 1860, 1930); $person(61, 'Jeanne', 'LACOMBE', 'female', 1890, 1960); $fam(62, 60, 1888, [61]);
// 🔁 un prénom redonné : Antoine (70) né en 1850, décédé en 1851 ; un second Antoine (71) en 1852
$person(63, 'Pierre', 'VALOMBRE', 'male', 1820, 1890); $person(64, 'Marie', 'DURAND', 'female', 1825, 1895); $person(70, 'Antoine', 'VALOMBRE', 'male', 1850, 1851); $person(71, 'Antoine', 'VALOMBRE', 'male', 1852, 1920); $fam(63, 64, 1848, [70, 71]);
$birth = fn($pid) => (int) $pdo->query("SELECT e.id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=$pid AND t.gedcom_tag='CHR'")->fetchColumn();
$w = $pdo->prepare('INSERT INTO event_witnesses(event_id,person_id,note) VALUES(?,?,?)');
$w->execute([$birth(1), 4, 'parrain']); $w->execute([$birth(1), 6, 'marraine']); $w->execute([$birth(2), 50, 'parrain']); $w->execute([$birth(2), 8, 'témoin']); $w->execute([$birth(2), 51, 'marraine']);
$pp = $pdo->prepare('INSERT INTO event_participants(event_id,person_id,role) VALUES(?,?,?)'); $pp->execute([$birth(3), 12, 'godfather']); $pp->execute([$birth(3), 14, 'godmother']); $pp->execute([$birth(4), 8, 'witness']); $pp->execute([$birth(4), 16, 'witness']);
$pdo->exec("UPDATE events SET signed1=1, signed2=0 WHERE event_type_id=" . $t('MARR'));
$im = imagecreatetruecolor(200, 100); imagefill($im, 0, 0, imagecolorallocate($im, 250, 250, 245)); imageline($im, 30, 60, 170, 40, imagecolorallocate($im, 10, 10, 60)); imagepng($im, MEDIA_DIR . '/sig.png');
$pdo->exec("INSERT INTO media(id,title,media_type,filename,date_text) VALUES(1,'Acte de mariage','image','sig.png','1905')");
$pdo->exec("INSERT INTO media_tags(media_id,person_id,x,y,w,h,tag_type) VALUES(1,1,10,30,80,40,'signature'),(1,50,10,30,80,40,'signature')");
$pdo->exec("INSERT INTO media(id,title,media_type,date_text) VALUES(2,'Noce de 1905','image','1905'),(3,'MOTPHOTO à la plage','image','2001')");
$pdo->exec("INSERT INTO media_tags(media_id,person_id,tag_type) VALUES(2,1,'person'),(2,52,'person'),(2,2,'person'),(3,53,'person'),(3,50,'person'),(3,1,'person')");
$pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(2,'person',1)");
$pdo->exec("INSERT INTO media(id,title,media_type,date_text,correspondence_type,correspondent_name) VALUES(4,'Lettre de Pierre','document','12 mars 1905','letter','Antoine LACOMBE ; Zéphirin VIVANTNOM'),(5,'MOTLETTRE','document','3 avril 1931','letter','Paul MAZAUD'),(6,'Réponse','document','5 avril 1906','letter','Louis MAZAUD')");
$pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(4,'person',2),(5,'person',51),(6,'person',4)");
$c = $pdo->prepare("INSERT INTO cadastre_parcels(commune_name,section,numero,lieu_dit) VALUES('Murat','A','12','Le Pré Long')"); $c->execute(); $parc = (int) $pdo->lastInsertId();
$cl = $pdo->prepare('INSERT INTO cadastre_parcel_links(parcel_id,kind,target_id,txt,role,date_from,date_to,sort_order) VALUES(?,?,?,?,?,?,?,?)');
foreach ([[8, 'propriétaire', '1830', '1860'], [4, 'propriétaire', '1860', '1890'], [2, 'héritier', '1890', '1925'], [50, 'propriétaire', '2010', ''], [51, 'propriétaire', '1925', '1930'], [53, 'fermier', '1930', '1940']] as $i => [$who, $role, $a, $b]) $cl->execute([$parc, 'person', $who, '', $role, $a, $b, $i]);
$cl->execute([$parc, 'person', null, 'Antoine LACOMBE', 'acquéreur', '1930', '1950', 9]);
$pdo->exec("INSERT INTO sources(title,agency) VALUES('Registre paroissial de Murat','Archives départementales'),('Relevé des mariages de Murat','Cercle généalogique'),('Arbre en ligne de MAZAUD','')");
$pdo->exec("INSERT INTO source_links(entity_type,entity_id,source_record_id) VALUES('person',1,1),('person',2,2),('person',4,1)");
$pdo->exec("INSERT INTO hypotheses(person_id,related_person_id,title,status) VALUES(4,8,'Le père d’Antoine',  'open'),(2,50,'Le cousin de Zéphirin VIVANTNOM','open')");
$pdo->exec("INSERT INTO hypothesis_options(hypothesis_id,label,sort_order) VALUES(1,'Louis LACOMBE',1),(1,'Zéphirin VIVANTNOM',2),(1,'Pierre DURAND',3)");
$d = $pdo->prepare('INSERT INTO diagrams(name,kind,spec_json,updated_at) VALUES(?,?,?,?)');
$d->execute(['Mes colonnes', 'columns', json_encode(['kind' => 'columns', 'rows' => [['label' => 'a', 's1' => '3'], ['label' => 'b', 's1' => '5']]]), '2026-01-01 10:00:00']);
$d->execute(['Mon camembert', 'pie', json_encode(['kind' => 'pie', 'rows' => [['label' => 'a', 'value' => '3'], ['label' => 'b', 'value' => '5']]]), '2026-01-02 10:00:00']);
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
    const port = Number(process.env.PORT_P25) || 21025, base = `http://127.0.0.1:${port}/`;
    await new Promise((res, rej) => { const s = net.createServer(); s.once('error', rej); s.listen(port, '127.0.0.1', () => s.close(res)); }).catch(() => { throw new Error(`le port ${port} est pris (PORT_P25=… pour en choisir un autre)`); });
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
            await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramPlus25 && window.LCNDA_EXT?.diagramsInternals, null, { timeout: 30000 });
            if (/sombre/.test(label)) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const shot = async name => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, `${name}-${tag}.png`) }); } };
            const noSide = async what => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté ' + (what || ''));
            const preview = () => p.$eval('.h-dg-dlg [data-dg-preview]', e => e.innerHTML);
            const waitGeo = () => p.waitForFunction(() => !document.querySelector('.h-dg-dlg [data-dg-preview] [data-geo-wait]'), null, { timeout: 30000 });
            const open = async (kind, spec) => { await closeAll(p); await p.evaluate(([kind, spec]) => window.LCNDA_EXT.openDiagramEditor(null, spec ? { spec: { kind, o: {}, ...spec } } : { kind }), [kind, spec || null]); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg', { timeout: 20000 }); };
            await t(`navigateur : les 25 sortes dans le catalogue (TEMPLATES) une seule fois, et leurs tuiles (${label})`, async () => {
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
                await open(k); if (GEO.includes(k)) await waitGeo();
                assert.doesNotMatch(await preview(), /Dessin impossible|NaN/); await noSide('dessin'); await shot(k);
                await p.click('.h-dg-dlg [data-dg-tab="opts"]'); await p.waitForSelector('.h-dg-dlg [data-opt]'); await noSide('réglages');
                assert.ok(await p.waitForFunction(() => [...document.querySelectorAll('.h-dg-dlg [data-opt][type="color"]')].every(e => !e.offsetParent || e.closest('.ui-color')), null, { timeout: 8000 }).then(() => true, () => false), 'les couleurs : le sélecteur de l’app (UI.colorField)');
                await p.click('dialog[open].h-dg-dlg [data-dg-tab="app"]'); await p.waitForSelector('dialog[open] .h-dg-side [data-dg-kapp]'); await noSide('départ');
                await open(k, { rows: [], hyps: [], segs: [], tracks: [], links: [], patterns: [], o: {} });
                const e = await preview(); assert.match(e, /Ajoute|ajoute/, 'état vide : dire quoi ajouter'); assert.doesNotMatch(clean(e).replace(/#[0-9a-f]{6}\b/gi, ''), /#\d+\b(?![0-9a-f])/, 'jamais « #id »'); await noSide('vide');
            });
            if (full) await t(`navigateur : 🎬 récit ◀ ▶ ⏵, ↔ curseur glissé, 📐 contour glissé, ✅ tri par clic (${label})`, async () => {
                await open('p25story'); await p.waitForSelector('.h-dg-dlg [data-p25-next]'); await p.click('.h-dg-dlg [data-p25-next]');
                await p.waitForFunction(() => document.querySelector('.h-dg-dlg [data-p25-story-step]')?.getAttribute('data-p25-story-step') === '1', null, { timeout: 8000 });
                await p.click('.h-dg-dlg [data-p25-prev]'); await p.click('.h-dg-dlg [data-p25-prev]');
                await p.waitForFunction(() => document.querySelector('.h-dg-dlg [data-p25-story-step]')?.getAttribute('data-p25-story-step') === '2', null, { timeout: 8000 });
                await p.click('.h-dg-dlg [data-p25-auto]'); await p.waitForFunction(() => /⏸/.test(document.querySelector('.h-dg-dlg [data-p25-auto]').textContent), null, { timeout: 4000 }); await p.click('.h-dg-dlg [data-p25-auto]');
                await open('p25slider'); const h = await p.$eval('.h-dg-dlg [data-p25-handle]', g => { const r = g.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
                await p.mouse.move(h[0], h[1]); await p.mouse.down(); await p.mouse.move(h[0] - 150, h[1], { steps: 5 }); await p.mouse.up();
                await p.waitForFunction(() => +document.querySelector('.h-dg-dlg [data-p25-handle]').getAttribute('data-pos') < 45, null, { timeout: 8000 });
                await open('p25samescale'); await waitGeo(); const g = await p.$eval('.h-dg-dlg [data-p25-drag]', e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
                await p.mouse.move(g[0], g[1]); await p.mouse.down(); await p.mouse.move(g[0] - 80, g[1] + 20, { steps: 5 }); await p.mouse.up(); await waitGeo(); assert.doesNotMatch(await preview(), /NaN/);
                await open('p25quality'); await p.click('.h-dg-dlg [data-p25-sort="bd"]'); await p.waitForFunction(() => document.querySelector('.h-dg-dlg [data-p25-sort="bd"] rect')?.getAttribute('fill') === '#e8eef6', null, { timeout: 8000 });
                const first = await p.$$eval('.h-dg-dlg [data-p25-q]', g => g.length); assert.ok(first > 3, 'les fiches sont toujours là');
            });
            if (full) await t(`navigateur : 💾 un réglage d’allure changé est gardé dans genealogie-diagram-plus25 (${label})`, async () => {
                await open('p25bricks'); await p.click('.h-dg-dlg [data-dg-tab="opts"]'); await p.waitForSelector('.h-dg-dlg [data-opt="gaps"]');
                await p.click('.h-dg-dlg [data-opt="gaps"]'); await p.waitForFunction(() => /"gaps":/.test(localStorage.getItem('genealogie-diagram-plus25') || ''), null, { timeout: 8000 });
            });
            if (full) await t(`navigateur : « Partir des données » depuis la petite base — sans vivant ni fiche confidentielle, valeurs plantées retrouvées (${label})`, async () => {
                const res = await p.evaluate(async kinds => { const R = window.LCNDA_EXT.diagramRender, out = {};
                    for (const k of kinds) { const K = R.KINDS[k];
                        for (const [key] of K.app.sources) { if (key === 'ex') continue;
                            try { const s = await K.app.fill({ kind: k, o: {} }, key); let svg = R.svg(s, 700); for (let i = 0; i < 40 && /data-geo-wait/.test(svg); i++) { await window.LCNDA_EXT.diagramCartes.pending(); svg = R.svg(s, 700); }
                                out[k + ':' + key] = { ok: true, n: ['rows', 'hyps', 'segs', 'links'].reduce((a, g) => a + (s[g] || []).length, 0), txt: JSON.stringify(s) + svg, svg, nan: /NaN|Dessin impossible/.test(svg) }; }
                            catch (e) { out[k + ':' + key] = { ok: false, msg: String(e && e.message || e) }; } } }
                    return out; }, KINDS);
                for (const [key, r] of Object.entries(res)) {
                    assert.ok(r.ok, key + ' : ' + r.msg);
                    if (key === 'p25samescale:base') assert.equal((r.svg.match(/data-p25-shape="/g) || []).length, 2, key + ' : les deux communes dessinées'); else if (key !== 'p25suffix:fr') assert.ok(r.n > 0, key + ' : des lignes'); assert.ok(!r.nan, key + ' : sans NaN'); assert.doesNotMatch(r.txt, /SECRETNOM|Ursule|CACHÉDIT|MOTLETTRE/, key + ' : fiche confidentielle'); assert.doesNotMatch(r.txt, /VIVANTNOM|Zéphirin|SURNOMVIVANT|MOTPHOTO/, key + ' : vivant'); assert.doesNotMatch(r.txt, /\b1995\b|\b2010\b/, key + ' : vivant (année)');
                    assert.doesNotMatch(r.txt.replace(/="#[0-9a-f]{3,8}"/gi, '').replace(/url\(#[\w-]+\)/g, ''), /fiche n°|"#\d+"|>#\d+</, key + ' : jamais « #id »');
                }
                assert.match(res['p25suffix:fr'].svg, /data-p25-suf="-/, 'les communes de France');
                const mo = res['p25mothers:base'].svg, d42 = attrs(mo, /data-p25-mat="age\|[^"]*" data-births="\d+" data-d42="(\d+)"/g).reduce((s, a) => s + +a[0], 0); assert.equal(d42, 1, 'la mère décédée 32 jours après la naissance : comptée une fois');
                assert.match(res['p25renamed:base'].svg, /data-p25-reuse="Antoine"/, 'le second Antoine');
                assert.match(res['p25delays:base'].svg, /data-p25-delay="b\|\d+" data-n="\d+" data-median="2"/, 'baptême 2 jours après la naissance');
                assert.match(res['p25godside:base'].txt, /data-p25-side="m\|1\|/); assert.match(res['p25dit:base'].txt, /LA BRUYÈRE/);
                const sig = res['p25sigs:base'].txt; assert.match(sig, /data:image\/jpeg;base64,/, 'la signature découpée (data:, rien en ligne)'); assert.match(sig, /data-img="1" data-signed="y"/, 'a signé, avec son image');
                assert.match(res['p25owners:base'].txt, /Le Pré Long/); assert.match(res['p25owners:base'].txt, /Antoine LACOMBE/); assert.doesNotMatch(res['p25owners:base'].txt, /fermier|LA BRUYÈRE/, 'un fermier n’est pas propriétaire');
                assert.match(res['p25cites:base'].svg, /data-p25-edge="/); assert.match(res['p25photos:base'].txt, /Noce de 1905/); assert.match(res['p25letters:base'].txt, /Antoine LACOMBE/);
                assert.match(res['p25dnatest:base'].txt, /Louis LACOMBE/); assert.match(res['p25srctree:base'].txt, /Registre paroissial de Murat/);
                assert.match(res['p25quality:base'].svg, /data-ref="person:\d+"/, 'cliquer une ligne ouvre la fiche');
                assert.match(res['p25story:saved'].txt, /Mes colonnes/); assert.match(res['p25slider:slider'].svg, /data-p25-left="1"/);
            });
            if (full) await t(`navigateur : export SVG et PNG des 25 sortes (${label})`, async () => {
                const exp = async fmt => { await p.click('.h-dg-dlg [data-dg-expdlg]'); await p.waitForSelector(`[data-fmt="${fmt}"]`); await p.click(`[data-fmt="${fmt}"]`); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-ui-go]')]); return fs.readFileSync(await dl.path()); };
                for (const k of KINDS) {
                    await open(k); if (GEO.includes(k)) await waitGeo(); const svg = String(await exp('svg')); assert.match(svg, /<svg/, k); assert.doesNotMatch(svg, /NaN/, k);
                    await closeAll(p); await open(k); if (GEO.includes(k)) await waitGeo(); const png = await exp('png'); assert.equal(png.slice(1, 4).toString(), 'PNG', k); assert.ok(png.length > 3000, k);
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
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ ➕ Diagrammes « plus 25 » : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
