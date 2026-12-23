'use strict';
/**
 * 🌷 Diagrammes vus d'en haut, lot e : jardins, eaux et ciel (heritage-diagram-haut-e-def.js, heritage-diagram-haut-e.js).
 *   vhjardin · vhdelta · vhlabyrinthe · vhronds · vhlune, et « Le cercle dans les blés » (fan@bles) : ce que chaque dessin doit tenir
 *   (tests/lib/diagrammes-haut.js), « Partir des données » sans un vivant ni une fiche confidentielle, puis des calculs vérifiés à la main :
 *   la symétrie du jardin, les descendants et les branches éteintes du delta, UN chemin et un seul dans tous les labyrinthes, la place des
 *   pierres dans l'étang, les cases couchées dans les blés, la phase et le côté éclairé de la Lune à des dates connues.
 * Node seulement. Une seule sorte : HAUT_SEUL=vhlune node tests/test-diagrammes-haut-e.js
 */
const assert = require('node:assert/strict'), H = require('./lib/diagrammes-haut.js');
const FILES = ['app-lune-core.js', 'heritage-diagram-haut-e-def.js', 'heritage-diagram-haut-e.js'], TOUS = ['vhjardin', 'vhdelta', 'vhlabyrinthe', 'vhronds', 'fan@bles', 'vhlune'], SEUL = process.env.HAUT_SEUL, SORTES = SEUL ? TOUS.filter(k => SEUL.split(',').includes(k)) : TOUS;
const t0 = H.compteur(), M = H.monde({files: FILES}), X = M.ext.diagramHautE, V = M.ext.vuHaut, D = V.dessin, {cos, sin, PI, hypot} = Math;
const pres = (a, b, tol, quoi) => assert.ok(Math.abs(a - b) <= tol, `${quoi} : ${a} au lieu de ${b} (à ${tol} près)`), aire = P => Math.abs(P.reduce((s, [x, y], i) => { const [u, v] = P[(i + P.length - 1) % P.length]; return s + u * y - x * v; }, 0) / 2);
/** un calcul ne tourne que si sa sorte est demandée */
const calcul = (id, nom, f) => (SORTES.includes(id) ? t0(`${id} : ${nom}`, f) : null), dessin = async (id, x = {}, W = 900) => M.corps(M.spec(id, x), W), cles = (svg, role) => H.cles(svg).filter(k => k === role || k.startsWith(role + ':')), liste = x => H.J([...x]);
const hasard = n => { let s = n; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
/** les noms de famille de l'exemple d'« Éventail d'ascendance », qui existait avant */
const MOTS = ['MARTIN', 'LEFÈVRE', 'MOREAU', 'GARNIER', 'ROUX', 'FOURNIER', 'GIRARD', 'BONNET', 'LAMBERT', 'FONTAINE', 'CHEVALIER', 'ROBIN', 'MASSON', 'PETIT', 'LEROY', 'GAUTIER', 'PERRIN', 'MOREL', 'BLANC', 'GUÉRIN', 'BOYER', 'COLIN', 'VIDAL', 'BRUNET', 'RENAUD', 'JOLY', 'ROCHE', 'NOËL', 'MEYER', 'LUCAS', 'DUMAS'];
const POUR = {'vhjardin:rows.year': {fleurs: 'siecle'}, 'vhjardin:rows.occ': {fleurs: 'metier'}, 'vhdelta:rows.place': {villages: 'noms'}, 'vhlune:rows.kids': {mesure: 'enfants'}, 'vhlune:rows.desc': {mesure: 'desc'}, 'fan@bles:rows.value': {labels: 'value'}, 'fan@bles:rows.detail': {labels: 'both'}};
const MUETS = {
    'vhronds.son': 'un bruit ne change pas l’image', 'vhronds.nb=8': 'l’exemple n’a que trois familles : essayé plus bas avec huit', 'vhlabyrinthe.combien=30': 'l’exemple n’a que huit impasses : essayé plus bas avec quarante',
    'fan@bles:cats.value': 'un champ n’a qu’une couleur : les couleurs par catégorie restent à l’éventail ordinaire', 'fan@bles:cats.color': 'la même raison',
};

(async () => {
    await H.eprouve(t0, M, SORTES, {pour: POUR, muets: MUETS, mots: MOTS});

    /* ═════════ 🌷 Le jardin ═════════ */
    await calcul('vhjardin', 'une rangée par génération, deux fois plus de massifs à chaque rangée, la même chose à gauche et à droite', () => {
        const C = {W: 900, H: 804, t: 52, b: 40, o: {allee: 100}}, P = X.planJardin(C, 5, {canal: true, maison: true, bassin: true, bosquets: true}), de = new Map(P.M.map(m => [m.s, m])); assert.equal(P.M.length, 2 + 4 + 8 + 16 + 32);
        for (const m of P.M) {
            assert.equal(m.g, Math.floor(Math.log2(m.s))); const n = 2 ** m.g, r = de.get(n + (2 * n - 1 - m.s)); pres(m.x + r.x + m.w, 900, 1e-6, `symétrie de ${m.s}`); assert.ok(m.x >= 0 && m.x + m.w <= 900 && m.y >= 52 && m.y + m.h <= 764, `${m.s} dans l’image`);
            const p = de.get(2 * m.s), q = de.get(2 * m.s + 1); if (p) { assert.ok(p.y + p.h < m.y && q.y + q.h < m.y, 'les parents sont au-dessus'); assert.ok(p.x + p.w / 2 > m.x - 1 && q.x + q.w / 2 < m.x + m.w + 1 && p.x < q.x, `les parents de ${m.s} sont au-dessus de lui, le père à gauche`); }
        }
        const L = [...P.M]; for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) { const a = L[i], b = L[j]; assert.ok(a.x + a.w <= b.x + 1e-6 || b.x + b.w <= a.x + 1e-6 || a.y + a.h <= b.y + 1e-6 || b.y + b.h <= a.y + 1e-6, `${a.s} et ${b.s} ne se touchent pas`); } return `${P.M.length} massifs`;
    });
    await calcul('vhjardin', 'l’exemple : 30 massifs, 24 ancêtres connus, 6 terres nues ; une couleur de fleurs par grand-parent', async () => {
        const {svg} = await dessin('vhjardin'), nums = r => cles(svg, r).map(k => Number(k.split('sosa-')[1])).filter(Boolean).sort((a, b) => a - b), connus = M.spec('vhjardin').rows.map(r => Number(r.sosa)); assert.deepEqual(nums('massif'), Array.from({length: 30}, (_, i) => i + 2)); assert.deepEqual(nums('manque'), [10, 19, 20, 21, 27, 30]); assert.deepEqual(nums('nom'), connus.sort((a, b) => a - b)); assert.equal(connus.length, 24);
        const rouge = (await dessin('vhjardin', {o: {c1: '#010203'}})).svg.split('data-pc="').filter(x => /#010203/i.test(x)).map(x => x.split('"')[0]), pere = s => { while (s > 7) s = Math.floor(s / 2); return s === 4; }; assert.deepEqual(rouge.map(k => Number(k.split('sosa-')[1])).sort((a, b) => a - b), [2, ...connus.filter(pere)], 'la couleur du père du père est chez lui, chez ses ancêtres, et pour moitié chez son fils ; nulle part ailleurs');
    });

    /* ═════════ 🏞 Le delta ═════════ */
    const PETIT = [['Aîné', '', 1750, 1810], ['Bras', 'Aîné', 1775, 1840], ['Coude', 'Aîné', 1780, 1850], ['Doux', 'Aîné', 1783, 1783], ['Est', 'Bras', 1800, 1870], ['Fond', 'Bras', 1803, 1820], ['Gué', 'Est', 1830, 1900], ['Haut', 'Gué', 1860, 1930], ['Île', 'Coude', 1810, 1880]].map(([name, parent, year, death]) => ({name, parent, year: String(year), death: String(death), n: '', place: '', fin: ''}));
    await calcul('vhdelta', 'qui descend de qui, combien, quelle branche s’éteint et quand (compté à la main)', () => {
        const c = X.calculDelta(PETIT), de = Object.fromEntries(c.L.map(p => [p.name, p])); assert.equal(c.root.name, 'Aîné'); assert.equal(c.prof, 5);
        assert.deepEqual(Object.fromEntries(c.L.map(p => [p.name, p.d])), {Aîné: 8, Bras: 4, Coude: 1, Doux: 0, Est: 2, Fond: 0, Île: 0, Gué: 1, Haut: 0}); assert.deepEqual(liste(c.L.filter(p => p.suite).map(p => p.name)).sort(), ['Aîné', 'Bras', 'Est', 'Gué', 'Haut']);
        assert.equal(de.Doux.stop, 1783); assert.equal(de.Fond.stop, 1820); assert.equal(de.Coude.stop, 1880, 'la branche de Coude s’éteint avec Île, en 1880, pas à la mort de Coude'); assert.equal(c.eteintes, 3);
        const s = X.calculDelta(M.spec('vhdelta').rows), S = Object.fromEntries(s.L.map(p => [p.name.split(' ')[0], p.d])); assert.equal(s.root.d, 132); assert.deepEqual([S.Pierre, S.Anne, S.Toinette, S.Léonard, S.Louise], [41, 18, 0, 47, 21]); assert.equal(41 + 18 + 0 + 47 + 21 + 5, 132, 'les cinq enfants et leurs descendants font tout le delta'); assert.equal(s.eteintes, 13);
    });
    await calcul('vhdelta', 'une date qui manque : 28 ans par génération, et c’est dit ; une boucle (« mon père est mon fils ») ne bloque rien', async () => {
        const c = X.calculDelta([{name: 'A', parent: '', year: '1800'}, {name: 'B', parent: 'A', year: ''}, {name: 'C', parent: 'B', year: ''}]); assert.deepEqual(liste(c.L.map(p => p.b)), [1800, 1828, 1856]); assert.equal(c.estime, 2);
        assert.ok(X.calculDelta([{name: 'A', parent: 'B'}, {name: 'B', parent: 'A'}]).L.length >= 1); assert.match(JSON.stringify((await dessin('vhdelta', {o: {__year: 1850}, rows: PETIT.map((r, i) => (i === 6 ? {...r, year: ''} : r))})).foot), /estimées : 28 ans par génération/);
    });
    await calcul('vhdelta', 'un bras est plus large quand la branche est plus nombreuse ; branches éteintes : à sec, en étang ou cachées', async () => {
        const a = (await dessin('vhdelta')).svg, n = (s, r) => cles(s, r).length, cache = (await dessin('vhdelta', {o: {eteint: 'cache'}})).svg, etang = (await dessin('vhdelta', {o: {eteint: 'etang'}})).svg; assert.ok(n(a, 'sec') >= 13, `${n(a, 'sec')} lits à sec`); assert.equal(n(cache, 'sec'), 0); assert.equal(n(cache, 'bras'), n(a, 'bras'), 'les bras vivants ne changent pas'); assert.ok(n(etang, 'etang') >= 5, 'des étangs');
        // la largeur d'un bras, mesurée sur le dessin : d'une rive à l'autre, au tiers de son cours
        const B = a.split('data-pc="bras:').slice(1).map(x => { const n = Number(x.match(/ : ([\d\s]+) descendants?"/)?.[1] ?? NaN), P = [...(x.match(/ d="M([^Z]+)Z/)?.[1] || '').matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])]), i = Math.round(P.length / 6); return P.length > 8 ? [n, hypot(P[i][0] - P[P.length - 1 - i][0], P[i][1] - P[P.length - 1 - i][1])] : [NaN]; }).filter(x => x[0] >= 0).sort((x, y) => x[0] - y[0]); assert.ok(B.length > 20, `${B.length} bras mesurés`); for (let i = 1; i < B.length; i++) assert.ok(B[i][0] === B[i - 1][0] || B[i][1] >= B[i - 1][1] - .5, `${B[i]} plus étroit que ${B[i - 1]}`); assert.ok(B[B.length - 1][1] > 4 * B[0][1], `${B[0]} et ${B[B.length - 1]}`); return `${B.length} bras mesurés`;
    });

    /* ═════════ 🧭 Le labyrinthe ═════════ */
    const ANC = Array.from({length: 40}, (_, i) => ({name: `Ancêtre ${i}`, raison: 'registre brûlé', year: 1600 + i * 5, found: i % 5 === 0}));
    /** tout ce qu'un labyrinthe doit tenir → le nombre de cases ; compté sans se servir du code qui l'a construit */
    const verifie = (G, quoi) => {
        const voisins = i => G.K[i].v.filter(([, m]) => G.ouvert.has(m)).map(([j]) => j), vu = new Set([G.entree]), L = [G.entree]; for (let i = 0; i < L.length; i++) for (const j of voisins(L[i])) if (!vu.has(j)) { vu.add(j); L.push(j); }
        const passages = G.M.filter(m => m.b >= 0 && G.ouvert.has(m.i) && vu.has(m.a) && vu.has(m.b)).length; assert.equal(passages, L.length - 1, `${quoi} : ${L.length} cases reliées par ${passages} passages : pour un seul chemin, il en faut une de moins`); assert.ok(vu.has(G.but), `${quoi} : le but est atteint`);
        let chemins = 0, long = 0; const pile = [[G.entree, -1, 0]]; while (pile.length) { const [i, de, n] = pile.pop(); if (i === G.but) { chemins++; long = n; continue; } for (const j of voisins(i)) if (j !== de) pile.push([j, i, n + 1]); } assert.equal(chemins, 1, `${quoi} : ${chemins} chemins`); assert.equal(long, G.chemin.length - 1, `${quoi} : le chemin doré est ce chemin`);
        G.impasses.forEach(z => { assert.equal(vu.has(z.fin), z.found, `${quoi} : ${z.name} : ${z.found ? 'l’acte est trouvé, le mur est ouvert' : 'bloqué, le mur est fermé'}`); assert.ok(vu.has(z.av)); assert.ok(!G.chemin.includes(z.fin)); }); return L.length;
    };
    await calcul('vhlabyrinthe', 'un chemin et un seul : carré, rond, les 26 lettres, toutes les tailles, les trois difficultés', () => {
        let n = 0, max = 0; const Z = {x0: 14, x1: 886, y0: 70, y1: 640}; for (const forme of ['', 'rond', 'lettre']) for (const dur of ['', 'facile', 'dur']) for (const taille of forme === 'lettre' ? [22] : [10, 13, 17, 22, 29, 36]) for (const lettre of forme === 'lettre' ? Object.keys(X.LETTRES) : ['']) for (const g of [1, 2]) { const quoi = `${forme || 'carré'} ${lettre} ${taille} ${dur}`; max = Math.max(max, verifie(X.Laby.construire(forme, Z, taille, lettre, dur, ANC.slice(0, 12), hasard(g * 7919 + taille)), quoi)); n++; } assert.equal(Object.keys(X.LETTRES).length, 26); return `${n} labyrinthes, jusqu’à ${max} cases`;
    });
    await calcul('vhlabyrinthe', 'suivre le chemin au doigt : on avance par les passages, on revient sur ses pas, on ne traverse pas une haie', () => {
        const G = X.Laby.construire('', {x0: 0, x1: 900, y0: 0, y1: 600}, 20, '', '', ANC.slice(0, 8), hasard(5)); let tr = [G.entree]; for (const i of G.chemin.slice(1)) tr = X.doigt(G, tr, i); assert.deepEqual([...tr], [...G.chemin]); tr = X.doigt(G, tr, G.chemin[3]); assert.deepEqual([...tr], [...G.chemin.slice(0, 4)], 'revenir en arrière efface');
        const ferme = G.impasses.find(z => !z.found); assert.deepEqual([...X.doigt(G, [ferme.av], ferme.fin)], [ferme.av], 'le mur d’un ancêtre bloqué ne s’ouvre pas');
    });
    await calcul('vhlabyrinthe', 'une impasse par ancêtre bloqué ; quarante lignes : au plus le nombre choisi, et c’est dit', async () => {
        const s = M.spec('vhlabyrinthe'), a = await dessin('vhlabyrinthe'); assert.equal(cles(a.svg, 'impasse').length, s.rows.length); const rows = ANC.map(x => ({name: x.name, reason: x.raison, year: String(x.year), found: x.found ? 'oui' : ''})), b = await dessin('vhlabyrinthe', {rows, o: {taille: 36, combien: 30}}), c = await dessin('vhlabyrinthe', {rows, o: {taille: 36, combien: 12}});
        assert.equal(cles(b.svg, 'impasse').length, 30); assert.equal(cles(c.svg, 'impasse').length, 12); assert.match(JSON.stringify(b.foot), /10 autres ancêtres bloqués/); assert.match(JSON.stringify(c.foot), /28 autres ancêtres bloqués/);
        const montre = o => dessin('vhlabyrinthe', {o}).then(x => cles(x.svg, 'chemin').length); assert.ok(await montre({}) > 0, 'montré'); assert.equal(await montre({chemin: 'cache'}), 0, 'caché'); assert.equal(await montre({chemin: 'doigt'}), 0, 'à trouver au doigt : le dessin ne le montre pas');
    });

    await calcul('vhlabyrinthe', 'dans l’aperçu (un faux écran) : le doigt part de l’entrée, suit les allées, trouve le but ; ailleurs, il ne trace rien', async () => {
        const or = (await dessin('vhlabyrinthe')).svg.split('data-pc="chemin"')[1].match(/ d="([^"]+)"/)[1], P = [...or.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])]), {svg} = await dessin('vhlabyrinthe', {o: {chemin: 'doigt'}}), id = svg.match(/data-laby="([^"]+)"/)[1];
        const ecran = () => { const E = {dit: {textContent: ''}, traits: [], suit: {}}, un = {inverse: () => ({a: 1, b: 0, c: 0, d: 1, e: 0, f: 0})}, g = {getAttribute: () => id, querySelectorAll: () => [E.dit]}, toile = {querySelector: () => g, getScreenCTM: () => un, appendChild() {}, setPointerCapture() {}, addEventListener: (n, f) => { E.suit[n] = f; }, ownerDocument: {createElementNS: () => { const p = {at: {}, setAttribute(k, v) { p.at[k] = v; }}; E.traits.push(p); return p; }}}; M.K.vhlabyrinthe.afterDraw({querySelector: q => (q === 'svg' ? toile : null)}, {spec: () => ({})}); E.va = (n, [x, y]) => E.suit[n]({clientX: x, clientY: y, pointerId: 1, preventDefault() {}}); return E; };
        const [a, b] = [P[0], P[P.length - 1]], debut = hypot(a[0] - 450, a[1] - 700) < hypot(b[0] - 450, b[1] - 700) ? P : [...P].reverse(), pas = []; debut.forEach((p, i) => { const q = debut[i - 1] || p, n = Math.max(1, Math.ceil(hypot(p[0] - q[0], p[1] - q[1]) / 6)); for (let k = 1; k <= n; k++) pas.push([q[0] + (p[0] - q[0]) * k / n, q[1] + (p[1] - q[1]) * k / n]); });
        const E = ecran(), i0 = pas.findIndex(p => { E.va('pointerdown', p); return E.dit.textContent; }); assert.ok(i0 >= 0 && i0 < 12, 'on attrape l’entrée'); pas.slice(i0).forEach(p => E.va('pointermove', p)); assert.equal(E.dit.textContent, 'Bravo, tu as trouvé le chemin !'); assert.equal(E.traits[1].at.stroke, '#f0b31f'); assert.ok(E.traits[1].at.d.length > 300);
        const Z = ecran(); Z.va('pointerdown', pas[Math.floor(pas.length * .6)]); pas.slice(Math.floor(pas.length * .6)).forEach(p => Z.va('pointermove', p)); assert.equal(Z.dit.textContent, '', 'partir du milieu ne compte pas');
    });

    /* ═════════ 💧 Les ronds ═════════ */
    await calcul('vhronds', 'les pierres sont posées pour que les ronds de deux familles se touchent l’année de leur premier mariage', () => {
        const s = M.spec('vhronds'), {F, M: L} = X.Ronds.lit(s, 6), {X: P, ecart} = X.Ronds.poser(F, L, 1930), i = n => F.findIndex(f => f.name === n), d = (a, b) => hypot(P[i(a)][0] - P[i(b)][0], P[i(a)][1] - P[i(b)][1]);
        // MAZAUD 1722, LACOMBE 1748, DURAND 1766 ; premiers mariages : 1821, 1848, 1836 → (1821 − 1722) + (1821 − 1748) = 172, etc.
        assert.deepEqual(Object.fromEntries(F.map(f => [f.name, f.y])), {MAZAUD: 1722, LACOMBE: 1748, DURAND: 1766}); pres(d('MAZAUD', 'LACOMBE'), 99 + 73, .5, 'MAZAUD et LACOMBE'); pres(d('MAZAUD', 'DURAND'), 126 + 82, .5, 'MAZAUD et DURAND'); pres(d('LACOMBE', 'DURAND'), 88 + 70, .5, 'LACOMBE et DURAND'); assert.ok(ecart < .5);
        const [x, y] = X.Ronds.touche([0, 0], 5, [6, 0], 5); pres(hypot(x, y), 5, 1e-9, 'à 5 de la première pierre'); pres(hypot(x - 6, y), 5, 1e-9, 'à 5 de la seconde'); assert.deepEqual([...X.Ronds.touche([0, 0], 4, [10, 0], 4)].map(v => Math.round(v * 1e6) / 1e6), [5, 0, 2], 'trop loin : au milieu, et l’écart est donné');
    });
    await calcul('vhronds', 'huit familles : six montrées, ou huit, et ce qui manque est dit ; un rond par génération, ou tous les dix ans', async () => {
        const N = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE', 'ROCHE', 'MOREL', 'PETIT', 'BLANC'], rows = N.map((name, i) => ({name, year: String(1700 + i * 9)})), mariages = N.map((a, i) => ({who: `Jean et Rose ${i}`, a, b: N[(i + 1) % 8], year: String(1800 + i * 7), cousins: ''})), pour = nb => dessin('vhronds', {rows, mariages, o: {nb, fin: ''}}), six = await pour(6), huit = await pour(8);
        assert.equal(cles(six.svg, 'pierre').length, 6); assert.equal(cles(huit.svg, 'pierre').length, 8); assert.equal(cles(huit.svg, 'mariage').length, 8); assert.match(JSON.stringify(six.foot), /famille/); const gen = (await dessin('vhronds')).svg, dix = (await dessin('vhronds', {o: {pas: 'dix'}})).svg; assert.notEqual(gen, dix); assert.ok(dix.length > gen.length, 'plus de ronds');
        const avant = await dessin('vhronds', {o: {__year: 1800}}); assert.equal(cles(avant.svg, 'mariage').length, 0, 'en 1800, aucun mariage encore');
    });

    await calcul('vhronds', 'le bruit de l’eau (un faux haut-parleur) : seulement si la case est cochée, sur l’eau, quand les années défilent ; un « ploc » à chaque mariage', () => {
        const w = M.sb.window, avant = w.MutationObserver, sons = [], g = () => ({value: 0, setTargetAtTime() {}, setValueAtTime() {}, exponentialRampToValueAtTime() {}}), noeud = nom => ({gain: g(), frequency: g(), Q: g(), connect() {}, start() { if (nom) sons.push(nom); }, stop() {}}); let rappel = null, an = 1800, n = 3, o = {son: true};
        w.MutationObserver = class { constructor(f) { rappel = f; } observe() {} }; w.AudioContext = class { constructor() { this.sampleRate = 50; this.currentTime = 0; this.state = 'running'; } createBuffer(c, k) { return {getChannelData: () => new Float32Array(k)}; } createBufferSource() { return noeud('eau'); } createBiquadFilter() { return noeud(''); } createGain() { return noeud(''); } createOscillator() { return noeud('ploc'); } };
        const film = (reglages, annees) => { sons.length = 0; o = reglages; M.K.vhronds.afterDraw({querySelector: () => ({textContent: String(an)}), querySelectorAll: () => ({length: n})}, {spec: () => ({kind: 'vhronds', o})}); annees.forEach(([a, b]) => { an = a; n = b; rappel(); }); return sons.join(' '); };
        try { assert.equal(film({son: true}, [[1800, 3], [1805, 3], [1812, 3]]), 'eau'); assert.equal(film({son: true}, [[1815, 3], [1820, 3], [1822, 4]]), 'eau ploc'); assert.equal(film({son: false}, [[1815, 3], [1820, 4]]), ''); assert.equal(film({son: true, matiere: 'sable'}, [[1815, 3], [1820, 4]]), '', 'le sable ne fait pas de bruit d’eau'); assert.equal(film({son: true}, [[1700, 3], [1900, 4]]), '', 'un saut dans le temps n’est pas un film'); } finally { w.MutationObserver = avant; delete w.AudioContext; }
    });

    /* ═════════ 🌾 Le cercle dans les blés ═════════ */
    const contour = c => X.Bles.contour(c, 0);
    await calcul('fan@bles', 'la roue : une couronne par génération, partagée en parts égales, le père à gauche', () => {
        const Q = X.Bles.cases('', 6, 500, 500, 400), r0 = 400 * .17, w = (400 - r0) / 5; assert.equal(Q.length, 63); for (const c of Q.slice(1)) { const n = 2 ** c.g, r = r0 + (c.g - 1) * w, vrai = PI * ((r + w) ** 2 - r * r) / n; pres(aire(contour(c)) / vrai, 1, .012, `la part de ${c.s}`); const [x] = c.F(.5, .5); assert.equal(x < 500, c.s < n * 1.5, `${c.s} du bon côté`); }
        for (const c of Q.slice(1, 31)) { const [x, y] = c.F(.5, .5), a = Math.atan2(y - 500, x - 500), E = [2 * c.s, 2 * c.s + 1].map(s => Q.find(k => k.s === s).F(.5, .5)).map(p => Math.atan2(p[1] - 500, p[0] - 500)), m = Math.atan2(sin(E[0]) + sin(E[1]), cos(E[0]) + cos(E[1])); pres(cos(a - m), 1, 1e-9, `les parents de ${c.s} sont juste derrière lui`); }
    });
    await calcul('fan@bles', 'éventail, spirale, blason et les 26 lettres : une case par ancêtre, dans l’image, sans se chevaucher', () => {
        let n = 0; const dedans = (d, gens, l) => { const Q = X.Bles.cases(d, gens, 500, 500, 400, l), quoi = `${d} ${l || ''} ${gens}`; assert.equal(Q.length, 2 ** gens - 1, quoi); assert.equal(new Set(Q.map(c => c.s)).size, Q.length, quoi); const P = Q.map(contour); Q.forEach((c, i) => { assert.ok(aire(P[i]) > 20, `${quoi} : la case ${c.s} existe`); P[i].forEach(([x, y]) => assert.ok(x > 60 && x < 940 && y > 60 && y < 940, `${quoi} : ${c.s} sort (${x}, ${y})`)); const m = c.disque ? [c.x, c.y] : c.F(.5, .5); Q.forEach((z, j) => assert.ok(j === i || !D.dedans(P[j], m[0], m[1]), `${quoi} : ${c.s} sur ${z.s}`)); }); n++; };
        for (const g of [3, 5, 7]) for (const d of ['eventail', 'spirale', 'blason']) dedans(d, g); for (const l of Object.keys(X.LETTRES)) dedans('lettre', 5, l); return `${n} dessins`;
    });
    await calcul('fan@bles', 'un ancêtre inconnu reste debout : rien n’est couché pour lui ; la lettre est celle du nom', async () => {
        const s = M.spec('fan@bles'), connus = s.rows.filter(r => Number(r.sosa) <= 31 && r.name).map(r => Number(r.sosa)), a = await dessin('fan@bles'); assert.deepEqual(cles(a.svg, 'couche').map(k => Number(k.split('sosa-')[1])).sort((x, y) => x - y), connus.sort((x, y) => x - y)); assert.ok(connus.length < 31); assert.match(JSON.stringify(a.foot), /inconnu reste debout, en épis/);
        const l = async o => H.nu((await dessin('fan@bles', {o: {bDessin: 'lettre', ...o}})).svg); assert.equal(await l({}), await l({bLettre: 'm'}), 'Jacques MARTIN : un M'); assert.notEqual(await l({}), await l({bLettre: 'A'})); assert.equal(X.lettreDe('Élise'), 'E');
    });

    /* ═════════ 🌕 La Lune ═════════ */
    const L = X.Lune;
    await calcul('vhlune', 'la phase à des dates connues (almanach) : nouvelle, premier quartier, pleine, dernier quartier, éclipse, Apollo 11', () => {
        const j = d => L.jour(d), de = (d, k, tol, croit, nom) => { const x = j(d); pres(x.k, k, tol, `part éclairée le ${d}`); if (croit !== null) assert.equal(x.E < 180, croit, `le ${d}, elle ${croit ? 'grossit' : 'diminue'}`); if (nom) assert.equal(x.nom, nom, d); pres((1 - cos(x.E * PI / 180)) / 2, x.k, 1e-9, 'l’angle dessiné donne la part éclairée'); };
        de('06/01/2000', .001, .004, null, 'nouvelle lune'); de('14/01/2000', .53, .03, true, 'premier quartier'); de('21/01/2000', .995, .006, null, 'pleine lune'); de('28/01/2000', .45, .03, false, 'dernier quartier'); de('11 août 1999', .002, .004, null, 'nouvelle lune'); de('20/07/1969', .33, .02, true, 'premier croissant'); de('29 mars 2006', .001, .004, null); assert.equal(j('n’importe quoi'), null); assert.equal(j('1969'), null);
    });
    await calcul('vhlune', 'le bon côté est éclairé : à droite quand elle grossit, à gauche quand elle diminue, l’inverse dans l’hémisphère sud', async () => {
        for (const [E, x] of [[45, 1], [90, 1], [135, 1], [225, -1], [270, -1], [315, -1]]) { assert.equal(Math.sign(L.eclairage(E).S[0]), x, `${E}°`); assert.equal(Math.sign(L.eclairage(E, {sud: true}).S[0]), -x, `${E}° au sud`); } const S = L.eclairage(90).S; pres(S[2], 0, 1e-9, 'au premier quartier, le Soleil est sur le côté');
        // sur le dessin : la bande la plus sombre est du côté sans Soleil
        const cote = async o => { const {svg} = await dessin('vhlune', {o}), o0 = svg.split('data-pc="ombre"')[1].split('</g>')[0], P = [...(o0.match(/ d="([^"]+)"/g) || [])].map(d => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])])), d = P.sort((a, b) => aire(a) - aire(b))[0]; return D.centre(d)[0] < 450 ? 'sombre à gauche' : 'sombre à droite'; };
        assert.equal(await cote({phase: 'quartier'}), 'sombre à gauche'); assert.equal(await cote({phase: 'quartier', cote: 'sud'}), 'sombre à droite'); assert.equal(await cote({phase: 'date', jour: '28/01/2000'}), 'sombre à droite');
    });
    await calcul('vhlune', 'la surface éclairée est exactement la part éclairée, pour toutes les phases', () => {
        let n = 0; for (let E = 5; E < 360; E += 7) { const e = L.eclairage(E, {sud: E % 2 === 0}), {P, trou} = L.nuit(e.S, 0, 160); pres((aire(P) - (trou ? aire(trou) : 0)) / PI, 1 - e.k, .002, `nuit à ${E}°`); n++; } const {P} = L.nuit([0, 0, -1], 0, 160); pres(aire(P) / PI, 1, .001, 'nouvelle Lune : tout est sombre'); const plein = L.nuit([0, 0, 1], 0, 160); pres(aire(plein.P) - aire(plein.trou || []), 0, .001, 'pleine Lune : rien n’est sombre');
        const h = L.nuit(L.eclairage(120).S, .5, 160).P; pres(h.slice(3, 150).reduce((m, [x, y]) => { const z = Math.sqrt(Math.max(0, 1 - x * x - y * y)), S = L.eclairage(120).S; return Math.max(m, Math.abs(x * S[0] + y * S[1] + z * S[2] - .5)); }, 0), 0, 1e-6, 'le Soleil y est bien à 30° de haut'); return `${n} phases`;
    });
    await calcul('vhlune', 'les mers sont à leur vraie place : Crises en haut à droite, Pluies en haut à gauche, rien autour de Tycho', () => {
        const [bord] = L.mers(), sur = (lat, lon) => { const [x, y] = L.point(lat, lon); return bord.filter(P => D.dedans(P, x, y)).length % 2 === 1; }; for (const [nom, a, o] of [['Pluies', 32.8, -15.6], ['Sérénité', 28, 17.5], ['Tranquillité', 8.5, 31.4], ['Crises', 17, 59.1], ['Fécondité', -7.8, 51.3], ['Nuées', -21.3, -16.6], ['Humeurs', -24.4, -38.6], ['Froid', 57, 0]]) assert.ok(sur(a, o), `mer : ${nom}`);
        for (const [nom, a, o] of [['Tycho', -43.3, -11.4], ['le pôle Sud', -80, 0], ['le pôle Nord', 80, 0], ['Clavius', -58.4, -14.4], ['Apennins (terres du sud-est)', -45, 40]]) assert.ok(!sur(a, o), `pas de mer : ${nom}`); const p = L.point(17, 59.1); assert.ok(p[0] > .7 && p[1] < 0);
    });
    await calcul('vhlune', 'plus la vie fut longue, plus le cratère est grand ; deux cratères ne se touchent jamais ; leur place ne dépend pas de la phase', async () => {
        const C = Array.from({length: 120}, (_, i) => ({r: .15 - i * .0011, w: i < 12 ? .3 : 0, h: i < 12 ? .05 : 0})), P = L.poser(C, hasard(3)).filter(c => c.n); assert.ok(P.length > 60, `${P.length} posés`); for (let i = 0; i < P.length; i++) for (let j = 0; j < i; j++) { const a = P[i], b = P[j], d = Math.acos(Math.min(1, a.n[0] * b.n[0] + a.n[1] * b.n[1] + a.n[2] * b.n[2])); assert.ok(d >= a.r + b.r, `${i} et ${j}`); }
        const boites = async o => { const svg = await M.dessine(M.spec('vhlune', {o: {noms: 'aucun', ...o}}), 900); return new Map(M.RC.pieces(svg, M.K.vhlune.pieces, {tout: true}).filter(p => p.role === 'cratere').map(p => [p.key, p.box])); }, A = await boites({phase: 'pleine'}), B = await boites({phase: 'croissant'}); assert.equal(A.size, 24); assert.deepEqual([...A.keys()].sort(), [...B.keys()].sort());
        const {svg} = await dessin('vhlune'), ordre = cles(svg, 'cratere'); assert.match(ordre[0], /anne-valombre/i, 'le plus grand d’abord : Anne VALOMBRE, 91 ans'); assert.match((await dessin('vhlune')).desc, /Anne VALOMBRE, 91 ans/); assert.match((await dessin('vhlune', {o: {mesure: 'enfants'}})).desc, /Pierre DURAND, 9 enfants/); assert.match((await dessin('vhlune', {o: {mesure: 'desc'}})).desc, /61 descendants/);
        const combien = async o => cles((await dessin('vhlune', {o})).svg, 'cratere').length; assert.equal(await combien({qui: '60'}), 12); assert.equal(await combien({qui: '80'}), 4); assert.equal(await combien({qui: 'dix'}), 10);
    });

    /* ═════════ Le poids, et la place des noms ═════════ */
    for (const [id, o] of [['vhjardin', {gens: 7, vh: {d: 2}}], ['vhdelta', {gens: 8, vh: {sol: 'foret', d: 2}}], ['vhlabyrinthe', {forme: 'rond', taille: 36, haie: 100}], ['fan@bles', {gens: 7, labels: 'both', vh: {h: 23, d: 2, g: 1}}], ['vhlune', {petits: 200, vh: {d: 2}}]])
        await calcul(id, 'le plus chargé de ses dessins reste sous 250 Ko', async () => { const ko = []; for (const W of [900, 390]) ko.push(Math.round((await dessin(id, {o}, W)).svg.length / 1024)); assert.ok(Math.max(...ko) <= 250, `${ko.join(' et ')} Ko`); return `${ko.join(' et ')} Ko`; });
    await calcul('vhronds', 'sur un téléphone, les quatre mariages de l’exemple gardent leur nom ; avec 200 mariages, les familles restent nommées et ce qui manque est dit', async () => {
        assert.equal(cles((await dessin('vhronds', {}, 390)).svg, 'maries').length, 4); const F = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE', 'ROCHE', 'PETIT'], h = hasard(5), x = {rows: F.map((name, i) => ({name, year: String(1690 + i * 11)})), mariages: Array.from({length: 200}, (_, i) => { const a = Math.floor(h() * 6), b = (a + 1 + Math.floor(h() * 5)) % 6; return {who: `Jean et Marie ${i}`, a: F[a], b: F[b], year: String(1775 + Math.floor(h() * 120))}; })};
        const {svg, foot} = await dessin('vhronds', x); assert.deepEqual(cles(svg, 'famille').length, 6); assert.equal(cles(svg, 'mariage').length, 200); const n = Number(JSON.stringify(foot).match(/(\d+) mariages sont marqués sans leur nom/)[1]); assert.equal(n + cles(svg, 'maries').length, 200, 'nommés + sans nom = tous');
    });

    /* ═════════ « Partir des données » ═════════ */
    const base = H.J(H.BASE); base.people.find(p => p.id === 21).dy = 1981; // Berthe, morte en 1981 : 1980 est l'année (secrète) d'un vivant
    const quoi = q => (q === 'diagram_nouveaux2' ? {rows: [{gen: 4, reason: 'Aucun parent connu', n: 2, ids: '10,11'}, {gen: 5, reason: 'Aucun parent connu', n: 1, ids: '14'}, {gen: 4, reason: 'Aucun acte', n: 1, ids: '9'}], gens: [], root_name: ''} : undefined), siennes = SORTES.filter(k => k !== 'fan@bles');
    if (siennes.length) {
        const B = await H.donnees(t0, FILES, siennes, {base, quoi, permis: {'vhdelta couple': 'le couple de départ est vide dans l’exemple'}}), rempli = (id, src, o = {}) => B.K[id].app.fill(B.spec(id, {o}), src);
        await calcul('vhlune', 'mes données : les plus longues vies, comptées à la main ; les vivants ne sont pas comptés', async () => {
            const a = (await rempli('vhlune', 'all')).rows; assert.deepEqual(a.slice(0, 3).map(r => [r.name, r.age]), [['Berthe MAZAUD', '87'], ['Rose VALOMBRE', '81'], ['Eva DURAND', '80']]); const louis = a.find(r => r.name === 'Louis MAZAUD'); assert.deepEqual([louis.age, louis.kids, louis.desc], ['70', '4', '5'], 'Louis : 4 enfants ; 5 descendants morts (son arrière-petit-fils vivant n’est pas compté)');
            const k = (await rempli('vhlune', 'kids')).rows; assert.equal(k[0].name, 'Louis MAZAUD'); const jean = k.find(r => r.name === 'Jean MAZAUD'); assert.equal(jean, undefined, 'Jean n’a que des enfants vivants : il n’est pas dans la liste');
        });
        await calcul('vhdelta', 'mes données : les descendants du plus ancien, sans un vivant ; un couple écrit à la main', async () => { const s = await rempli('vhdelta', 'vieux'); assert.match(s.rows[0].name, /Pierre MAZAUD/); assert.equal(X.calculDelta(s.rows).root.d, 6, 'Louis, Paul, Émile, Berthe, Ivan, Jean'); const c = await rempli('vhdelta', 'couple', {couple: 'Paul Mazaud et Anne Lacombe'}); assert.deepEqual(liste(c.rows.map(r => r.name)), ['Paul MAZAUD et Anne LACOMBE', 'Jean MAZAUD']); });
        await calcul('vhronds', 'mes données : quatre mariages datés entre morts, aucun autre', async () => { const s = await rempli('vhronds', 'all'); assert.deepEqual(s.mariages.map(m => [m.year, [m.a, m.b].sort().join(' ')]), [['1893', 'DURAND LACOMBE'], ['1908', 'DURAND VALOMBRE'], ['1919', 'LACOMBE MAZAUD'], ['1940', 'DURAND VALOMBRE']]); });
        await calcul('vhjardin', 'mes données : mes ancêtres par numéro ; une personne vivante n’est ni nommée ni datée', async () => { const s = await rempli('vhjardin', 'tree'), r = Object.fromEntries(s.rows.map(x => [x.sosa, [x.name, x.year]])); assert.deepEqual(r[2], ['Jean MAZAUD', '1920']); assert.deepEqual(r[3], ['Personne vivante', '']); assert.deepEqual(r[4], ['Paul MAZAUD', '1890']); assert.deepEqual(r[16], ['Pierre MAZAUD', '1828']); assert.equal(r[9], undefined, 'la fiche confidentielle n’y est pas'); });
        await calcul('vhlabyrinthe', 'mes données : les mêmes ancêtres bloqués que « Tes impasses »', async () => { const s = await rempli('vhlabyrinthe', 'all'); assert.deepEqual(liste(s.rows.map(r => r.name)).sort(), ['Eva DURAND', 'Marc LACOMBE', 'Pierre MAZAUD']); assert.ok(B.appels.some(a => a[0] === 'diagram_nouveaux2'), 'la source de « Tes impasses » est demandée'); });
    }
    t0.fin();
})().catch(e => { console.error(e); process.exit(1); });
