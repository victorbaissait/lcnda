'use strict';
/**
 * 📊 Huit diagrammes de plus (assets/js/heritage-diagram-nouveaux1.js, données : lib/diagram_nouveaux1.php) :
 * 🪭 éventail de descendance, 🧬 génogramme, 🔁 consanguinité couple par couple, 👪 taille des familles par époque,
 * 🧶 tresse des lignées, 🏛️ notre famille et l'Histoire, 〰️ courbes compactes (horizon), ⚖️ comparer deux familles.
 *     node tests/test-diagramme-nouveaux1.js        (N1_PORT=20471 par défaut ; N1_SHOTS=<dossier> pour les captures)
 *  1. Node : les calculs (parts de l'éventail, symboles du génogramme, F = 1/16 et 1/64 par la méthode de Wright, tailles des
 *     familles, fils de la tresse, événements historiques seulement avec une source, bandes de l'horizon, indicateurs comparés),
 *     le dessin de chaque exemple (900 et 390 px), vide et lignes abîmées, textes et couleurs piégés, beaucoup de lignes,
 *     les textes traduits dans les 7 langues ;
 *  2. navigateur (base de test, tests/fixtures/diagramme-nouveaux1-seed.php) : données du serveur (fiche confidentielle jamais
 *     nommée, « pour partager » sans les vivants, santé seulement montrée et jamais pour un vivant), galerie (les 8 dans leur
 *     groupe), « Depuis l'app » pour les 8, export SVG, 1440 / 390 px / mode sombre sans débordement ni erreur.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');
const appRoot = path.resolve(__dirname, '..');
let failed = 0, n = 0;
const t = (name, fn) => { try { fn(); n++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

/* ── 1. Node ── */
const sb = {window: {}, console, setTimeout, clearTimeout, Intl};
sb.globalThis = sb; vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'app-diagram-plus-core.js', 'heritage-diagram-nouveaux1.js']) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sb, {filename: f});
const R = sb.window.LCNDA_EXT.diagramRender, N = sb.window.LCNDA_EXT.diagramNouveaux1;
const ALL = ['n1descfan', 'n1genogram', 'n1inbreed', 'n1famsize', 'n1braid', 'n1history', 'n1horizon', 'n1compare'];
const GROUP = {n1descfan: 'Généalogie', n1genogram: 'Généalogie', n1inbreed: 'Généalogie', n1famsize: 'Couples et familles', n1braid: 'Généalogie', n1history: 'Frises', n1horizon: 'Chiffres', n1compare: 'Couples et familles'};
const TRAP = '<img src=x onerror="window.__xss=1">\'"&';
const deq = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b, m); // les tableaux faits dans le bac à sable vm
const count = (s, re) => (s.match(re) || []).length;
const svgOf = (kind, spec, W = 900) => R.svg({kind, ...spec}, W);

t('les 8 sortes sont au catalogue : icône, groupe, aide, tableaux, réglages, exemple, « Depuis l’app »', () => {
    deq([...N.KINDS], ALL);
    ALL.forEach(k => { const K = R.KINDS[k]; assert.ok(K.icon && K.label && K.help && K.grids.length && K.options.length >= 4 && typeof K.sample === 'function' && K.fromApp?.html && K.fromApp?.bind, k); assert.equal(K.group, GROUP[k], k); });
});
t('🪭 éventail de descendance : une part par descendant, jusqu’à la génération choisie', () => {
    const rows = [{id: 'r', parent: '', name: 'Racine'}, {id: 'a', parent: 'r', name: 'A', sex: 'h'}, {id: 'b', parent: 'r', name: 'B', sex: 'f'}, {id: 'a1', parent: 'a', name: 'A1'}, {id: 'a2', parent: 'a', name: 'A2'}, {id: 'b1', parent: 'b', name: 'B1'}, {id: 'a11', parent: 'a1', name: 'A11'}];
    const L3 = N.descLayout({rows, o: {gens: 3}}), L1 = N.descLayout({rows, o: {gens: 1}});
    assert.equal(L3.sectors.length, 6); assert.equal(L1.sectors.length, 2);
    // la taille d'une part suit le nombre de bouts de branche : A (2 petits-enfants…) = 2/3 du tout, B = 1/3
    const A = L3.sectors.find(s => s.n.id === 'a'), B = L3.sectors.find(s => s.n.id === 'b');
    assert.ok(Math.abs((A.a1 - A.a0) - 2 / 3) < 1e-9 && Math.abs((B.a1 - B.a0) - 1 / 3) < 1e-9);
    assert.equal(N.descLayout({rows, o: {gens: 3, size: 'equal'}}).sectors.find(s => s.n.id === 'a').a1, .5);
    assert.equal(count(svgOf('n1descfan', {rows, o: {gens: 3}}), /data-n1d=/g), 6);
    assert.equal(count(svgOf('n1descfan', {rows, o: {gens: 2}}), /data-n1d="2"/g), 3);
    const s = R.KINDS.n1descfan.sample(); assert.equal(count(svgOf('n1descfan', s), /data-n1d=/g), N.descLayout(s).sectors.length);
});
t('🧬 génogramme : carré, rond, losange, croix des décès, divorce, union, jumeaux, adoption, santé', () => {
    const s = R.KINDS.n1genogram.sample(), svg = svgOf('n1genogram', s), G = N.genoLayout(s);
    const want = sex => G.people.filter(p => (p.sex || 'u') === sex).length;
    assert.equal(G.people.length, 16, 'toutes les personnes de l’exemple, sur 4 générations');
    assert.equal(count(svg, /data-sym="h"/g), want('h')); assert.equal(count(svg, /data-sym="f"/g), want('f')); assert.equal(count(svg, /data-sym="u"/g), 1);
    assert.equal(count(svg, /data-dead="1"/g), G.people.filter(p => p.dead).length);
    assert.equal(count(svg, /data-slash="d"/g), 2, 'divorce : deux barres'); assert.equal(count(svg, /data-twin="1"/g), 2, 'jumeaux : deux traits qui se rejoignent');
    assert.equal(count(svg, /data-adopt="1"/g), 1); assert.equal(count(svg, /data-health="1"/g), 1);
    assert.match(svg, /<rect [^>]*fill="none" stroke="currentColor" stroke-width="1.2"/, 'la personne choisie : double contour');
    assert.doesNotMatch(svgOf('n1genogram', {...s, o: {...s.o, health: false}}), /data-health/);
    // 3 générations seulement : les grands-parents et leurs autres enfants disparaissent
    const g3 = N.genoLayout({...s, o: {gens: 'g3'}}); assert.ok(g3.people.every(p => p.level >= -1)); assert.ok(!g3.people.some(p => p.id === '1'));
    // séparation : une barre ; union libre : trait pointillé
    const sp = svgOf('n1genogram', {rows: [{id: '1', name: 'A', sex: 'h', focus: '1'}, {id: '2', name: 'B', sex: 'f'}, {id: '3', name: 'C', sex: 'f'}, {id: '4', name: 'D', sex: 'h', father: '1', mother: '2'}], unions: [{a: '1', b: '2', status: 'séparés'}, {a: '1', b: '3', status: 'union libre'}]});
    assert.equal(count(sp, /data-slash="s"/g), 1); assert.match(sp, /data-union="u"><line[^>]+stroke-dasharray/);
    // les parents de chaque enfant au-dessus de lui
    const P = new Map(G.people.map(p => [p.id, p])); G.people.filter(p => P.has(p.fa)).forEach(c => assert.equal(P.get(c.fa).level, c.level - 1, c.name));
});
t('🔁 consanguinité : F = 1/16 pour des cousins germains, 1/64 pour des cousins issus de germains (Wright)', () => {
    const I = N.inbreedCouples(R.KINDS.n1inbreed.sample());
    assert.equal(I.list.length, 2);
    const [c1, c2] = I.list;
    assert.equal(c1.key, '7-8'); assert.ok(Math.abs(c1.F - 1 / 16) < 1e-12); assert.equal(c1.fraction, '1/16'); assert.equal(c1.loops.length, 2, 'deux ancêtres communs : les deux arrière-grands-parents');
    assert.equal(c2.key, '16-17'); assert.ok(Math.abs(c2.F - 1 / 64) < 1e-12); assert.equal(c2.fraction, '1/64');
    // un couple sans ancêtre commun : absent ; des demi-cousins (un seul ancêtre commun) : 1/32
    const half = {rows: [{id: 'x', sex: 'h'}, {id: 'm1', sex: 'f'}, {id: 'm2', sex: 'f'}, {id: 'a', sex: 'h', father: 'x', mother: 'm1'}, {id: 'b', sex: 'f', father: 'x', mother: 'm2'}, {id: 'c', sex: 'h', father: 'a'}, {id: 'd', sex: 'f', mother: 'b'}, {id: 'z', sex: 'h'}], unions: [{a: 'c', b: 'd'}, {a: 'z', b: 'd'}]};
    const H = N.inbreedCouples(half); assert.equal(H.list.length, 1); assert.ok(Math.abs(H.list[0].F - 1 / 32) < 1e-12);
    const svg = svgOf('n1inbreed', R.KINDS.n1inbreed.sample());
    assert.equal(count(svg, /data-f="/g), 2); assert.match(svg, /data-f="0\.0625"/); assert.match(svg, /data-f="0\.015625"/); assert.match(svg, /F = 1\/16 = 6,25 %/);
    assert.equal(count(svg, /data-path="1"/g), 4, 'le couple choisi : deux boucles, deux branches chacune');
    assert.match(svgOf('n1inbreed', {...R.KINDS.n1inbreed.sample(), o: {couple: '16-17'}}), /Henri LACOMBE ⚭ Louise MAZAUD : F = 1\/64/);
    assert.match(svgOf('n1inbreed', {rows: [{id: '1'}, {id: '2'}], unions: [{a: '1', b: '2'}]}), /F = 0/);
});
t('👪 taille des familles : périodes, médianes, moyennes, nombre de couples, « arrivés à 15 ans »', () => {
    const rows = [{year: '1801', kids: '2', adults: '1'}, {year: '1810', kids: '4', adults: '3'}, {year: '1820', kids: '6', adults: ''}, {year: '1830', kids: '9', adults: '5'}, {year: '1910', kids: '1', adults: '1'}, {year: 'x', kids: '3'}, {year: '1950', kids: ''}];
    const S = N.famStats({rows, o: {step: 25}});
    deq(S.map(g => g.label), ['1800–1824', '1825–1849', '1900–1924']);
    deq(S.map(g => g.k.n), [3, 1, 1]); assert.equal(S[0].k.med, 4); assert.equal(S[0].k.mean, 4); assert.equal(S[0].a.n, 2); assert.equal(S[0].a.mean, 2);
    const C = N.famStats({rows, o: {step: 100}}); assert.equal(C.length, 2); assert.equal(C[0].label, '19e siècle'); assert.equal(C[0].k.n, 4); assert.equal(C[0].k.med, 5);
    const svg = svgOf('n1famsize', {rows, o: {step: 25}});
    assert.equal(count(svg, /data-box="kids"/g), 3); assert.equal(count(svg, /data-box="adults"/g), 3); assert.match(svg, /data-box="kids" data-med="4" data-n="3"/); assert.match(svg, /n = 3 · 2/);
    const bars = svgOf('n1famsize', {rows, o: {step: 25, style: 'bars'}}); assert.equal(count(bars, /data-bar="adults"/g), 3); assert.equal(count(bars, /data-bar="young"/g), 3);
});
t('🧶 tresse : 4, 8 ou 16 fils (un par quartier), qui se rejoignent en bas ; lignées par nom', () => {
    const rows = [{sosa: '1', name: 'Jean MAZAUD'}]; for (let s = 2; s < 32; s++) rows.push({sosa: String(s), name: `P${s} ${s % 2 ? 'DURAND' : 'MAZAUD'}`});
    for (const [mode, nT] of [['q4', 4], ['q8', 8], ['q16', 16]]) { const B = N.braidThreads({rows, o: {mode}}); assert.equal(B.threads.length, nT, mode); assert.equal(count(svgOf('n1braid', {rows, o: {mode}}), /data-thread="/g), nT, mode); }
    // tous les fils passent par la personne (Sosa 1) en bas ; à la génération 1, chaque fil est chez le père ou chez la mère
    const B = N.braidThreads({rows, o: {mode: 'q8'}}); assert.ok(B.threads.every(t => B.at[0].get(t.top)[0] === 1)); deq(B.threads.map(t => B.at[1].get(t.top)[0]), [2, 2, 2, 2, 3, 3, 3, 3]);
    // un quartier inconnu : un fil en pointillé ; en « lignées par nom », seulement les ancêtres connus, une couleur par nom
    const holes = rows.filter(r => r.sosa !== '9'); assert.match(svgOf('n1braid', {rows: holes, o: {mode: 'q8'}}), /data-thread="9"[^>]+stroke-dasharray/);
    const P = N.braidThreads({rows: holes, o: {mode: 'patri', gens: 4}}); assert.equal(P.threads.length, 7); deq([...new Set(P.threads.map(t => t.line))].sort(), ['DURAND', 'MAZAUD']);
});
t('🏛️ famille et Histoire : seulement les événements avec une source, filtrés par thème, sources ↗ listées', () => {
    const s = R.KINDS.n1history.sample(), ev = N.historyEvents(s);
    assert.equal(s.hist.length, 8); assert.equal(ev.length, 7); assert.ok(ev.every(e => e.src || e.url)); assert.ok(!ev.some(e => /Sans source/.test(e.title)));
    deq(N.historyEvents({...s, o: {theme: 'guerre'}}).map(e => e.title), ['Guerre franco-allemande de 1870', 'Première Guerre mondiale', 'Seconde Guerre mondiale']);
    deq(N.historyEvents({...s, o: {theme: 'sante'}}).map(e => e.cat), ['épidémie', 'épidémie']);
    assert.equal(N.historyEvents({hist: [{from: '1900', title: 'A', url: 'javascript:alert(1)'}, {from: '1901', title: 'B', url: 'https://exemple.org/b'}]}).map(e => e.title).join(), 'B', 'une adresse qui n’est pas http(s) ne compte pas comme source');
    const svg = svgOf('n1history', s);
    assert.equal(count(svg, /data-hist="/g), 7); assert.equal(count(svg, /data-src="/g), 7); assert.equal(count(svg, /data-life="1"/g), 6); assert.equal(count(svg, /data-mark="1"/g), 3);
    assert.match(svg, /Sources ↗/); assert.match(svg, /Wikipédia : Première Guerre mondiale ↗/); assert.doesNotMatch(svg, /Sans source/);
    assert.equal(count(svgOf('n1history', {...s, o: {theme: 'guerre'}}), /data-hist="/g), 3);
});
t('〰️ horizon : chaque valeur repliée en bandes (2 à 4), au-dessus et en dessous de la moyenne', () => {
    deq(N.horizonFold(7, 3, 9).map(v => Math.round(v * 1000) / 1000), [1, 1, .333]);
    deq(N.horizonFold(-4, 2, 8), [1, 0]); deq(N.horizonFold(0, 4, 8), [0, 0, 0, 0]); deq(N.horizonFold(20, 2, 8), [1, 1]);
    const spec = {rows: [{label: '1800', s0: '0', s1: '4'}, {label: '1810', s0: '9', s1: '4'}, {label: '1820', s0: '3', s1: '4'}], series: [{name: 'Tulle'}, {name: 'Brive'}]};
    const svg = svgOf('n1horizon', {...spec, o: {bands: 3}});
    assert.equal(count(svg, /data-band="\+/g), 5, 'Tulle remplit 3 bandes (9 = le plus haut), Brive 2 (4 sur 9)'); assert.doesNotMatch(svg, /data-band="-/);
    const dev = N.horizonData({...spec, o: {measure: 'dev'}}); deq(dev.S[0].v, [-4, 5, -1]); deq(dev.S[1].v, [0, 0, 0]);
    const sd = svgOf('n1horizon', {...spec, o: {bands: 2, measure: 'dev'}}); assert.match(sd, /data-band="-1"/); assert.match(sd, /data-band="\+2"/);
    assert.equal(count(svgOf('n1horizon', R.KINDS.n1horizon.sample()), /<path data-band/g) > 6, true);
});
t('⚖️ comparer deux familles : indicateurs calculés, « trop peu » quand n < 5', () => {
    const people = [], fam = [];
    const add = (id, o) => people.push({id, s: 'h', by: null, dy: null, liv: 0, bp: 0, dp: 0, sg: null, occ: '', ...o});
    for (let i = 1; i <= 6; i++) add(i, {by: 1800, dy: 1800 + 50 + i * 2, bp: i === 6 ? 2 : 1, dp: i <= 2 ? 2 : 1, sg: i <= 3 ? 1 : 0, occ: i <= 4 ? 'laboureur' : 'meunier'});
    add(7, {by: 1850, liv: 1}); add(8, {by: 1800, dy: 1860, bp: 3, dp: 3, sg: 1, occ: 'Tisserand'}); add(9, {by: 1810, dy: 1890, bp: 3, dp: 3});
    fam.push({id: 1, a: 1, b: 2, kids: [[3, 0], [4, 0], [5, 1]]}, {id: 2, a: 6, b: 0, kids: [[7, 0]]}, {id: 3, a: 8, b: 9, kids: [[9, 0], [8, 0], [1, 0], [2, 0]]});
    const D = {people, families: fam, places: {1: ['Tulle', 45.2675, 1.7703], 2: ['Brive', 45.1589, 1.5321], 3: ['Paris', 48.8566, 2.3522]}, byId: new Map(people.map(p => [p.id, p]))};
    const A = N.groupStats([1, 2, 3, 4, 5, 6, 7], D, 1), B = N.groupStats([8, 9], D, 8);
    assert.equal(A.age.n, 6); assert.equal(A.age.v, 57); assert.equal(A.kids.n, 2); assert.equal(A.kids.v, 1.5, 'les enfants adoptés ne comptent pas');
    assert.equal(A.sign.n, 6); assert.equal(A.sign.v, 50); assert.equal(A.mob.n, 6); assert.equal(A.mob.v, 50, 'morts ailleurs : 1, 2 (à Brive) et 6 (né à Brive)');
    assert.equal(A.dist.n, 6); assert.ok(Math.abs(A.dist.v - 22.1 / 6) < .3, `une naissance à Brive (≈ 22 km du berceau Tulle) : ${A.dist.v}`); assert.equal(A.occ.v, 'laboureur (4), meunier (2)');
    assert.equal(B.age.n, 2); assert.equal(B.dist.v, 0); assert.equal(B.occ.v, 'tisserand (1)');
    const rows = N.compareRows(A, B); assert.equal(rows.length, 6); deq(rows.map(r => r.kind), ['num', 'num', 'num', 'pct', 'text', 'pct']);
    const svg = svgOf('n1compare', {rows, o: {nameA: 'MAZAUD', nameB: 'DURAND'}});
    assert.equal(count(svg, /data-cmp="a"/g), 4, 'A : 4 barres (n ≥ 5) sauf « enfants par couple » (n = 2)'); assert.equal(count(svg, /data-cmp="b"/g), 0);
    assert.equal(count(svg, /trop peu \(n = /g), 1 + 5 + 1, 'A : enfants ; B : les 5 chiffres et les métiers'); assert.match(svg, /data-cmp="a" data-v="57"/);
    assert.equal(count(svgOf('n1compare', {rows, o: {minN: 1}}), /data-cmp="b"/g), 5, 'minN = 1 : les 5 chiffres de B');
});
t('chaque exemple se dessine (900 et 390 px), sans NaN ni texte cassé', () => {
    ALL.forEach(k => [900, 390].forEach(W => { const s = svgOf(k, R.KINDS[k].sample(), W);
        assert.match(s, /^<svg [^>]*role="img" aria-label="[^"]+"/, k); assert.doesNotMatch(s, /Dessin impossible|NaN|undefined|Infinity/, `${k} ${W}`); assert.ok(s.length > 2500, `${k} ${W}`);
        const w = +s.match(/viewBox="0 0 (\d+)/)[1]; assert.equal(w, W, `${k} : largeur`); }));
});
t('vide, lignes abîmées, réglages absurdes : un message, jamais d’erreur', () => {
    ALL.forEach(k => {
        for (const spec of [{kind: k}, {kind: k, rows: [], unions: [], hist: [], series: []}, {kind: k, rows: [null, 'x', 42, [], {}, {id: {}, parent: [], name: null, sosa: 'x', year: {}, kids: 'NaN', from: 'abc', s0: 'x'}], unions: [null, {a: 1}], hist: [{}], series: [null, {}], o: null},
            {kind: k, rows: [{id: 'a', parent: 'a', father: 'a', mother: 'a', sosa: '1e308', year: '1e308', kids: '1e308', adults: '-5', label: '1e308', s0: '1e308', a: '1e308', b: '-1e308', na: '1e9', start: '9999', end: '-9999', name: 'x'}],
                hist: [{from: '1e308', to: '-1', title: 'x', src: 'x'}], series: [{name: 'x'}], o: {gens: 1e9, bands: -4, step: 'x', mode: 'x', top: 1e9, rowH: -1, genH: 1e9, thick: -1, height: -3, maxHist: 1e9, minN: -1, from: 'x', to: 1e9}}]) {
            const s = R.svg(spec, 400); assert.doesNotMatch(s, /Dessin impossible|NaN|Infinity/, `${k} ${JSON.stringify(spec).slice(0, 90)}`);
        }
    });
});
t('textes et couleurs piégés : échappés, couleurs refusées', () => {
    const bad = {colors: ['javascript:x'], barColor: 'url(javascript:x)', selColor: '"><script>', kidsColor: 'x;y', adultsColor: 'expression(1)', youngColor: '"/><x', posColor: 'javascript:x', negColor: '"><x', colorA: 'url(x)', colorB: '"><x', healthColor: 'javascript:x', famColor: 'expression(1)'};
    ALL.forEach(k => {
        const rows = Array.from({length: 12}, (_, i) => ({id: String(i + 1), parent: i ? String(Math.ceil(i / 2)) : '', name: TRAP + i, sex: i % 2 ? 'f' : 'h', years: TRAP, father: i > 2 ? '1' : '', mother: i > 2 ? '2' : '', twin: TRAP, health: TRAP, focus: i === 3 ? '1' : '', sosa: String(i + 1), line: TRAP, year: String(1800 + i * 10), kids: String(i), adults: String(i ? i - 1 : 0), label: TRAP + i, s0: String(i), s1: String(-i), unit: TRAP, kind: i % 3 ? 'num' : 'text', a: i % 3 ? String(i) : TRAP, b: i % 3 ? String(i + 1) : TRAP, na: '9', nb: '9', start: String(1850 + i), end: String(1900 + i)}));
        const s = R.svg({kind: k, rows, unions: [{a: '1', b: '2', status: TRAP, year: TRAP}], marks: [{date: '1870', label: TRAP}], hist: [{from: '1870', to: '1871', title: TRAP, cat: TRAP, src: TRAP, url: 'javascript:alert(1)'}], series: [{name: TRAP}, {name: TRAP}], o: {title: TRAP, nameA: TRAP, nameB: TRAP, couple: TRAP, ...bad}}, 700);
        assert.doesNotMatch(s, /<img|<script|onerror="|javascript:|url\(|expression\(|"><x|x;y/, k);
    });
});
t('beaucoup de lignes : rapide et borné', () => {
    ALL.forEach(k => {
        const rows = Array.from({length: 5000}, (_, i) => ({id: String(i + 1), parent: i ? String(Math.ceil(i / 3)) : '', name: 'P' + i, sex: i % 2 ? 'f' : 'h', father: i > 1 ? String(Math.ceil(i / 2) - (i % 2)) : '', mother: i > 1 ? String(Math.ceil(i / 2) + 1) : '', sosa: String(i + 1), year: String(1600 + (i % 350)), kids: String(i % 12), adults: String(i % 7), label: String(1500 + i), s0: String(i % 50), s1: String(i % 9), start: String(1700 + (i % 250)), end: String(1760 + (i % 250)), a: String(i), b: String(i), na: '9', nb: '9'}));
        const hist = Array.from({length: 2000}, (_, i) => ({from: String(1700 + (i % 300)), to: String(1702 + (i % 300)), title: 'E' + i, cat: 'guerre', src: 'S'}));
        const t0 = Date.now(); const s = R.svg({kind: k, rows, hist, series: [{name: 'a'}, {name: 'b'}]}, 900); assert.ok(Date.now() - t0 < 6000, `${k} ${Date.now() - t0} ms`); assert.ok(s.length < 8e6, k);
    });
});
t('textes de l’interface traduits dans les 7 langues (assets/i18n/src/diagramme-nouveaux1.tsv)', () => {
    const X = require('../scripts/i18n-extract.js');
    const LEAD = /^[\s\p{Extended_Pictographic}\p{So}\p{Sm}️‍⃣·•]+/u, TRAIL = /[\s…:▾▸→↗]+$/u;
    const exact = (d, s) => { if (d[s] != null) return true; const lead = (s.match(LEAD) || [''])[0], rest = s.slice(lead.length), trail = (rest.match(TRAIL) || [''])[0], core = rest.slice(0, rest.length - trail.length); return d[rest] != null || d[core] != null || d[lead + core] != null; };
    const file = path.join(appRoot, 'assets/js/heritage-diagram-nouveaux1.js'), set = new Set(X.tCalls(file).map(x => x.text));
    ALL.forEach(k => { const K = R.KINDS[k]; [K.label, K.help].forEach(s => set.add(s)); K.grids.forEach(g => { set.add(g.label); g.cols.forEach(c => set.add(c.label)); }); K.options.forEach(o => { set.add(o.label); (o.choices || []).forEach(c => set.add(c[1])); }); });
    const src = fs.readFileSync(file, 'utf8'), forms = src.slice(src.indexOf('const FORMS = {'), src.indexOf('const appOf'));
    for (const m of forms.matchAll(/\[\s*'([^']+)',\s*'([^']+)'/g)) { set.add(m[1]); set.add(m[2]); }
    const presets = src.slice(src.indexOf('const PRESETS = {'), src.indexOf('const panels'));
    for (const m of presets.matchAll(/\[\['([^']+)'|\], \['([^']+)'/g)) set.add(m[1] || m[2]);
    const list = [...set].filter(s => s && !/^[a-z_0-9.]+$/.test(s) && !/^\d+$/.test(s));
    assert.ok(list.length > 200, `${list.length} textes`);
    for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) { const d = X.loadDict(l), miss = list.filter(s => !exact(d, s)); deq(miss, [], l); }
    const r = spawnSync(process.execPath, [path.join(appRoot, 'scripts/i18n-check.js')], {encoding: 'utf8'}); assert.equal(r.status, 0, r.stdout.slice(-600)); assert.match(r.stdout, / 0 erreur\(s\)/);
});

/* ── 2. Navigateur ── */
let chromium = null;
for (const p of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { ({chromium} = require(p)); break; } catch (_) { chromium = null; } }
const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-n1-'));
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1'});
const exe = ['/opt/pw-browsers/chromium-1194/chrome-linux/chrome'].find(p => fs.existsSync(p));
const SHOTS = process.env.N1_SHOTS || '';
const PORT = Number(process.env.N1_PORT) || 20471;
const seed = dir => {
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const init = spawnSync(php, ['-r', 'require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; db();'], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (init.status !== 0) throw new Error(init.stderr || init.stdout);
    const r = spawnSync(php, [path.join(appRoot, 'tests/fixtures/diagramme-nouveaux1-seed.php')], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    const m = String(r.stdout).match(/^ok n1 leon=(\d+) georges=(\d+) secret=(\d+) jean=(\d+) antoine=(\d+) berthe=(\d+) jules=(\d+)/m);
    if (r.status !== 0 || !m) throw new Error(r.stderr || r.stdout);
    return {leon: +m[1], georges: +m[2], secret: +m[3], jean: +m[4], antoine: +m[5], berthe: +m[6], jules: +m[7]};
};
const serve = async (dir, port) => {
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    return {proc, base};
};

(async () => {
    if (!chromium || !php) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); console.log(`${failed ? '✗' : '✓'} huit diagrammes de plus : ${n} vérifications`); process.exit(failed ? 1 : 0); }
    const dir = path.join(tmp, 'a'); let ids;
    try { ids = seed(dir); } catch (e) { failed++; console.error('✗ base de test\n ', e.message); process.exit(1); }
    const {proc, base} = await serve(dir, PORT);
    process.on('exit', () => { try { proc.kill(); } catch (_) {} });
    const browser = await chromium.launch(exe ? {executablePath: exe} : {});
    const errors = [];
    const tt = async (name, fn) => { try { await fn(); n++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
    const watch = (p, tag) => { p.on('pageerror', e => errors.push(tag + ' ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(tag + ' ' + m.text()); }); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const ready = async p => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramNouveaux1, null, {timeout: 30000}); await p.waitForTimeout(400); };
    const closeEditor = p => p.evaluate(() => document.querySelectorAll('.h-dg-dlg, dialog.dfa-people').forEach(d => { if (d.open) d.close(); d.remove(); }));
    const openKind = async (p, k) => { await closeEditor(p); await p.evaluate(k => { window.LCNDA_EXT.openDiagramEditor(null, {kind: k}); }, k); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg'); };
    const preview = p => p.$eval('.h-dg-dlg [data-dg-preview] svg', s => s.outerHTML);
    const shot = async (p, name, sel = '.h-dg-dlg') => { if (!SHOTS) return; fs.mkdirSync(SHOTS, {recursive: true}); const el = await p.$(sel); await (el || p).screenshot({path: path.join(SHOTS, name + '.png')}); };
    const setPk = (p, name, v) => p.evaluate(([name, v]) => window.LCNDA_PICKER.pickerSet(document.querySelector(`.h-dg-dlg [name="${name}"]`).closest('.pk'), v), [name, v]);
    const fromApp = async (p, k, before) => {
        await openKind(p, k); await p.click('.h-dg-dlg [data-dg-tab="app"]'); await p.waitForSelector('.h-dg-dlg [data-n1-go]');
        await p.evaluate(() => window.LCNDA_EXT.diagramNouveaux1.reset());
        if (before) await before();
        await p.click('.h-dg-dlg [data-n1-go]');
        await p.waitForFunction(() => document.querySelector('.h-dg-dlg [data-dg-tab="data"]')?.classList.contains('is-active') || /⚠️/.test(document.querySelector('.h-dg-dlg [data-n1-msg]')?.textContent || ''), null, {timeout: 20000});
        const msg = await p.$eval('.h-dg-dlg [data-n1-msg]', e => e.textContent).catch(() => '');
        assert.doesNotMatch(msg, /⚠️/, `${k} : ${msg}`);
        await p.waitForTimeout(300);
        return preview(p);
    };
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 950}, acceptDownloads: true});
        const p = await ctx.newPage(); watch(p, '1440'); await ready(p);
        const api = q => p.evaluate(q => window.LCNDA_APP.api('diagram_nouveaux1', q), q);
        await tt('serveur : une lecture bornée ; fiche confidentielle jamais nommée ; « pour partager » sans les vivants ; santé', async () => {
            const b = await api({what: 'base'}), by = new Map(b.people.map(x => [x.id, x]));
            assert.equal(b.root, ids.leon); assert.equal(b.health, true); assert.equal(b.people.length, 32);
            assert.deepEqual([by.get(ids.secret).n, by.get(ids.secret).pid, by.get(ids.secret).by], ['Fiche confidentielle', 0, null]);
            assert.ok(!JSON.stringify(b).includes('Secret'), 'le prénom de la fiche confidentielle ne sort jamais');
            assert.deepEqual(by.get(ids.berthe).hl, ['tuberculose']); assert.deepEqual(by.get(ids.jules).hl, ['choléra'], 'cause du décès d’après l’acte');
            assert.equal(by.get(ids.georges).hl, undefined, 'jamais la santé d’un vivant'); assert.ok(!JSON.stringify(b).includes('asthme'));
            const fams = b.families; assert.deepEqual(fams.filter(f => f.a === ids.leon).map(f => f.st).sort(), ['d', 'u']); assert.ok(fams.some(f => f.kids.some(k => k[1] === 1)), 'un enfant adopté');
            assert.equal(by.get(ids.leon).sg, 1); assert.equal(by.get(ids.jean).sg, 0);
            const sh = await api({what: 'base', share: '1'}), g = sh.people.find(x => x.id === ids.georges);
            assert.deepEqual([g.n, g.pid, g.by, g.bp], ['Personne vivante', 0, null, 0]); assert.ok(!JSON.stringify(sh).includes('Georges'));
            const bad = await p.evaluate(() => window.LCNDA_APP.api('diagram_nouveaux1', {what: 'rien'}).then(() => 'ok', e => e.message)); assert.match(bad, /inconnu/);
            const arr = await p.evaluate(() => fetch('api.php?action=diagram_nouveaux1&what[]=base').then(r => r.status)); assert.notEqual(arr, 500);
            // santé cachée dans les Réglages : plus rien
            await p.evaluate(() => window.LCNDA_APP.api('sante_write', {}, {method: 'POST', body: {op: 'show', show: 0}}));
            const off = await api({what: 'base'}); assert.equal(off.health, false); assert.ok(off.people.every(x => !x.hl));
            await p.evaluate(() => window.LCNDA_APP.api('sante_write', {}, {method: 'POST', body: {op: 'show', show: 1}}));
        });
        await tt('« Nouveau diagramme » : les 8 sortes rangées dans leur groupe, l’aide au survol', async () => {
            const pr = p.evaluate(() => window.LCNDA_EXT.diagramsInternals.chooseType());
            await p.waitForSelector('.h-dg-gallery .h-dg-tile');
            await p.waitForSelector('.h-dg-gallery[data-dg-ready]', { state: 'attached', timeout: 30000 }); // ⚡ toutes les vignettes dessinées (elles arrivent après l’ouverture : heritage-diagrams.js)
            const groups = await p.$$eval('.h-dg-gallery h4', hs => Object.fromEntries(hs.map(h => [h.textContent, [...h.nextElementSibling.querySelectorAll('.h-dg-tile')].map(x => [x.textContent.trim(), x.getAttribute('title') || '', x.querySelector('svg')?.outerHTML.length || 0])])));
            for (const k of ALL) { const {label, help} = await p.evaluate(k => window.LCNDA_EXT.diagramRender.KINDS[k], k); const tile = groups[GROUP[k]]?.find(([x]) => x.endsWith(label)); assert.ok(tile, `${k} dans ${GROUP[k]}`); assert.equal(tile[1], help, k + ' : aide'); assert.ok(tile[2] > 1500, k + ' : aperçu'); }
            await shot(p, 'galerie', '.h-dg-gallery');
            await p.click('.h-dg-gallery [data-close]'); assert.equal(await pr, null);
        });
        await tt('chaque sorte s’ouvre dans l’éditeur et se dessine avec son exemple', async () => {
            for (const k of ALL) { await openKind(p, k); const svg = await preview(p); assert.doesNotMatch(svg, /Dessin impossible|NaN/, k); await shot(p, 'exemple-' + k); }
        });
        const APP = {
            n1descfan: [async () => { await setPk(p, 'n1_root', ids.jean); }, s => { assert.equal(count(s, /data-n1d=/g), 12, 'Jean : 12 descendants sur 4 générations (la 5e est hors champ)'); assert.equal(count(s, /data-n1d="4"/g), 3); assert.match(s, /Descendance de Jean MAZAUD/); }],
            n1genogram: [null, s => { assert.equal(count(s, /data-slash="d"/g), 2); assert.match(s, /data-union="u"/); assert.equal(count(s, /data-twin="1"/g), 2); assert.equal(count(s, /data-adopt="1"/g), 1);
                assert.equal(count(s, /data-health="1"/g), 2, 'Berthe et Jules'); assert.doesNotMatch(s, /asthme/); assert.match(s, /tuberculose/); assert.ok(count(s, /data-dead="1"/g) >= 10); assert.match(s, /data-dfa-pid=/); }],
            n1inbreed: [null, s => { assert.equal(count(s, /data-f="/g), 2); assert.match(s, /data-f="0\.0625"/); assert.match(s, /data-f="0\.015625"/); assert.match(s, /Jules MAZAUD ⚭ Berthe DURAND : F = 1\/16/); }],
            n1famsize: [null, s => { assert.ok(count(s, /data-box="kids"/g) >= 4); assert.match(s, /data-box="kids" data-med="[\d.]+" data-n="\d+"/); }],
            n1braid: [null, s => { assert.equal(count(s, /data-thread="/g), 8); assert.ok(count(s, /data-thread="\d+"[^>]+stroke-dasharray/g) >= 4, 'des quartiers inconnus'); }],
            n1history: [null, s => { assert.ok(count(s, /data-hist="/g) > 3); assert.match(s, /Sources ↗/); assert.doesNotMatch(s, /sans source/i); assert.match(s, /data-life="1"/); }],
            n1horizon: [null, s => { assert.match(s, /Tulle/); assert.match(s, /Lyon/); assert.ok(count(s, /data-band="\+/g) >= 4); }],
            n1compare: [async () => { await setPk(p, 'n1_a', ids.jean); await setPk(p, 'n1_b', ids.antoine); }, s => { assert.match(s, /Descendants de Jean MAZAUD/); assert.match(s, /Descendants de Antoine LACOMBE/); assert.match(s, /data-cmp="a"/); assert.match(s, /trop peu \(n = 4\)/, 'métiers : 4 de chaque côté'); assert.match(s, /trop peu \(n = 0\)/, 'LACOMBE : aucune signature notée'); }],
        };
        for (const k of ALL) {
            await tt(`« Depuis l’app » : ${k}`, async () => {
                const s = await fromApp(p, k, APP[k][0]); assert.doesNotMatch(s, /<img|Dessin impossible|Secret/); assert.equal(await p.evaluate(() => window.__xss), undefined);
                APP[k][1](s); await shot(p, 'base-' + k);
            });
        }
        await tt('« Partir des données » : aussi « Graphique » (au moins deux choix), comme pour chaque type (test-verif-demandes)', async () => {
            for (const k of ALL) {
                await openKind(p, k); await p.click('.h-dg-dlg [data-dg-tab="app"]');
                await p.waitForFunction(() => [...document.querySelectorAll('.h-dg-dlg .h-dg-side label')].some(l => /^Graphique/.test(l.textContent.trim()) && [...(l.querySelector('select')?.options || [])].filter(o => o.value && !o.disabled).length >= 2), null, {timeout: 8000}).catch(() => {});
                const nG = await p.evaluate(() => { const lab = [...document.querySelectorAll('.h-dg-dlg .h-dg-side label')].find(l => /^Graphique/.test(l.textContent.trim())); const s = lab?.querySelector('select'); return s ? [...s.options].filter(o => o.value && !o.disabled).length : 0; });
                assert.ok(nG >= 2, `${k} : ${nG} choix dans « Graphique »`); assert.ok(await p.$('.h-dg-dlg [data-n1-go]'), k + ' : le panneau propre');
            }
        });
        await tt('génogramme « pour partager » : le vivant devient « Personne vivante »', async () => {
            const s = await fromApp(p, 'n1genogram', async () => { await p.check('.h-dg-dlg [data-n1="share"]'); });
            assert.match(s, /Personne vivante/); assert.doesNotMatch(s, /Georges/);
        });
        await tt('exports : SVG et PNG non vides', async () => {
            for (const k of ['n1genogram', 'n1braid']) {
                const id = await p.evaluate(async k => { const R = window.LCNDA_EXT.diagramRender, s = {kind: k, ...R.KINDS[k].sample()}; const {kind, ...spec} = s; const r = await window.LCNDA_APP.api('save_diagram', {}, {method: 'POST', body: {name: 'Test ' + k, kind, spec}}); return Number(r.result?.id || r.id); }, k);
                for (const fmt of ['svg', 'png']) {
                    await closeEditor(p);
                    await p.evaluate(i => window.LCNDA_EXT.openDiagram(i), id); await p.waitForSelector('[data-dg-pexpdlg]');
                    await p.click('[data-dg-pexpdlg]'); await p.click(`.ui-export-fmt[data-fmt="${fmt}"]`);
                    const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 15000}), p.click('[data-ui-go]')]);
                    const body = fs.readFileSync(await dl.path()); assert.ok(body.length > 2000, `${k} ${fmt} : ${body.length} octets`);
                    if (fmt === 'svg') assert.match(body.toString(), /^<svg[^>]+aria-label/); else assert.equal(body.slice(1, 4).toString(), 'PNG');
                    await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
                }
            }
        });
        await ctx.close();
        for (const [w, h, dark] of [[390, 844, false], [390, 844, true], [1440, 950, true]]) {
            await tt(`${w} px${dark ? ', mode sombre' : ''} : chaque sorte se dessine, sans débordement`, async () => {
                const c2 = await browser.newContext({viewport: {width: w, height: h}, colorScheme: dark ? 'dark' : 'light'});
                const q = await c2.newPage(); watch(q, `${w}${dark ? ' sombre' : ''}`); await ready(q);
                if (dark) await q.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
                for (const k of ALL) {
                    await openKind(q, k);
                    const svg = await preview(q); assert.doesNotMatch(svg, /Dessin impossible|NaN/, k);
                    const over = await q.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); assert.ok(over <= 1, `${k} : la page déborde de ${over} px`);
                    if (dark) { const [bg, fg] = await q.$eval('.h-dg-dlg [data-dg-preview] svg', s => [s.querySelector('.dg-bg')?.getAttribute('fill') || '', s.getAttribute('color')]); assert.deepEqual([bg, fg], ['#ffffff', '#1d1d1f'], k + ' : texte foncé sur fond clair, lisible en mode sombre'); }
                    await shot(q, `${w}${dark ? '-sombre' : ''}-${k}`);
                }
                if (w === 390) { await q.click('.h-dg-dlg [data-dg-tab="app"]').catch(() => {}); await q.waitForTimeout(300); const over = await q.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); assert.ok(over <= 1, `panneau « Depuis l’app » : ${over} px`); await shot(q, `${w}${dark ? '-sombre' : ''}-depuis-app`); }
                await c2.close();
            });
        }
        await tt('aucune erreur dans la page', async () => assert.deepEqual(errors, []));
    } finally {
        await browser.close(); proc.kill();
        fs.rmSync(tmp, {recursive: true, force: true});
    }
    console.log(`${failed ? '✗' : '✓'} huit diagrammes de plus : ${n} vérifications${failed ? `, ${failed} en échec` : ''}`);
    process.exit(failed ? 1 : 0);
})();
