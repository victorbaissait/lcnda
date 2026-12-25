'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🗺️ Sept cartes de plus (vague 7) : assets/js/heritage-diagram-cartes-plus7.js, lib/cartes_plus7.php.
 *     node tests/test-diagramme-cartes-plus7.js        (captures : SHOTS=dossier node tests/test-diagramme-cartes-plus7.js)
 *  1. Bac à sable (Node) : les 7 sortes rangées dans « Cartes », chaque exemple dessiné (SVG bien formé), et les calculs :
 *     ⁘ points par zone = round(nombre / N), tous DANS le tracé, toujours le même tirage ; ◎ courbes fermées, niveaux rangés ;
 *     🌡 l'inverse de la distance redonne la valeur au point mesuré et reste entre le min et le max ; ▦ sommes des petits
 *     graphiques, boîtes sans chevauchement, laissées de côté comptées ; △ une zone toute « A » a la couleur de A ;
 *     ⬡ chaque cellule contient son lieu, aucune ne chevauche une autre ; ⚑ observé / attendu, écart de Poisson, voisins, sur
 *     un jeu construit ; le 🗺 fond de ⚙️ Personnaliser ; textes piégés échappés ; 7 langues ; « Graphique » ; journal ; index.php.
 *  2. Serveur (base neuve, familles inventées MAZAUD, LACOMBE, DURAND, BESSE) : cartes_plus7 events (nom, côté) et attr
 *     (âge au mariage, enfants par couple) — jamais un vivant ni une fiche confidentielle.
 *  3. Navigateur (Playwright ; sinon sauté) à 1440 px clair et 390 px sombre : les 7 vignettes dans la galerie « Cartes »,
 *     au moins 2 choix « Graphique », chaque carte prise « Depuis l'app », sans défilement de côté ; SVG d'export valides ;
 *     aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS || '';
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const KINDS = ['dotdensity', 'contourmap', 'surfacemap', 'minichartmap', 'ternarymap', 'voronoimap', 'hotspotmap'];

/* ═════ 1. Bac à sable ═════ */
const readGeo = url => fs.readFileSync(path.join(appRoot, String(url).split('?')[0]));
const sandbox = {window: {}, console, setTimeout, clearTimeout, performance, Intl, TextDecoder, Response, Blob, DecompressionStream, MutationObserver: class { observe() {} },
    document: {documentElement: {}, querySelectorAll: () => [], addEventListener() {}},
    fetch: async url => { const b = readGeo(url); return {ok: true, json: async () => JSON.parse(b.toString('utf8')), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)}; }};
sandbox.window.LCNDA_APP = {state: {}};
vm.createContext(sandbox);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-fond-carte.js', 'heritage-diagram-cartes-plus2.js', 'heritage-diagram-cartes-plus7.js']) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sandbox, {filename: f});
const ext = sandbox.window.LCNDA_EXT, R = ext.diagramRender, GC = ext.diagramCartes, X = ext.diagramCartesPlus7, P7 = X.P7;
const J = v => JSON.parse(JSON.stringify(v));
const draw = async (spec, W = 900) => { let s = J(spec); s = await R.KINDS[s.kind].resolve(s); let svg = R.svg(s, W); for (let i = 0; i < 30 && /data-geo-wait/.test(svg); i++) { await new Promise(r => setTimeout(r, 100)); s = await R.KINDS[s.kind].resolve(J(spec)); svg = R.svg(s, W); } return svg; };
const attrs = (svg, cls) => [...svg.matchAll(new RegExp(`<[a-z]+ class="${cls}"([^>]*)>`, 'g'))].map(m => Object.fromEntries([...m[1].matchAll(/([\w-]+)="([^"]*)"/g)].map(x => [x[1], x[2]])));
const at = (n, la, lo) => `${n} ${la}, ${lo}`;
const TULLE = at('Tulle', 45.2694, 1.768), NAVES = at('Naves', 45.3118, 1.7521), SEILHAC = at('Seilhac', 45.3667, 1.7167), MEYMAC = at('Meymac', 45.5361, 2.1464), LIMOGES = at('Limoges', 45.8336, 1.2611), BRIVE = at('Brive', 45.159, 1.533), AURILLAC = at('Aurillac', 44.9264, 2.4397);
const TRAP = '<img src=x onerror=alert(1)>"\'&';
const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const area = P => Math.abs(P.reduce((s, [x, y], k) => { const [x2, y2] = P[(k + 1) % P.length]; return s + x * y2 - x2 * y; }, 0) / 2);
const many = (label, n, extra = {}) => Array.from({length: n}, (_, i) => ({label, date: String(1820 + i), tag: 'BIRT', ...extra}));

const sandboxPart = async () => {
    await t('les 7 sortes au catalogue, groupe « Cartes » : icône, nom, tableau, réglages, exemple, « Depuis l’app »', () => {
        assert.deepEqual(J(X.KINDS), KINDS);
        for (const k of KINDS) { const K = R.KINDS[k]; assert.ok(K, k); assert.equal(K.group, 'Cartes', k);
            assert.ok(K.icon && K.label && typeof K.render === 'function' && typeof K.sample === 'function' && K.grids.length && K.options.length >= 5, k);
            assert.ok(K.fromApp && typeof K.fromApp.html === 'function' && typeof K.fromApp.bind === 'function', k + ' : Depuis l’app'); assert.equal(typeof K.resolve, 'function'); assert.equal(K.logExport, true); }
        const labels = KINDS.map(k => R.KINDS[k].label); assert.equal(new Set(labels).size, 7);
        const others = Object.entries(R.KINDS).filter(([k, K]) => K.group === 'Cartes' && !KINDS.includes(k)).map(([, K]) => K.label);
        for (const l of labels) assert.ok(!others.includes(l), 'pas un doublon : ' + l);
    });
    await X.loadPop(); // ⚑ les chiffres de population (le fichier livré avec l'app)
    await t('chaque exemple se dessine (fond chargé), SVG bien formé, sans erreur ; familles inventées MAZAUD, LACOMBE, DURAND', async () => {
        for (const k of KINDS) { const svg = await draw({kind: k, ...R.KINDS[k].sample()});
            assert.match(svg, /^<svg[^>]+viewBox="0 0 900 \d+/, k); assert.doesNotMatch(svg, /Dessin impossible|data-geo-wait|NaN|undefined/, k); assert.match(svg, /data-geo-map=/, k);
            for (const [, name, a] of svg.matchAll(/<([a-zA-Z][\w:-]*)((?:\s+[^\s=>\/]+(?:="[^"]*")?)*)\s*\/?>/g)) assert.equal(a.replace(/\s+[^\s=>\/]+="[^"]*"/g, '').trim(), '', `${k} : <${name}>`);
            const open = (svg.match(/<g[\s>]/g) || []).length, close = (svg.match(/<\/g>/g) || []).length; assert.equal(open, close, k + ' : <g> fermés'); }
        const all = JSON.stringify(KINDS.map(k => R.KINDS[k].sample())); assert.match(all, /MAZAUD/); assert.match(all, /LACOMBE/); assert.match(all, /DURAND/);
    });
    await t('⁘ semis de points : par zone round(nombre / N) points, tous DANS le tracé de la zone, toujours le même tirage', async () => {
        assert.equal(P7.autoUnit(500, 800), 1); assert.equal(P7.autoUnit(1700, 800), 5); assert.equal(P7.autoUnit(9000, 800), 20); assert.equal(P7.autoUnit(80000, 800), 100);
        const a = P7.allocate({b: 7, m: 2, d: 4}, 3); assert.equal(a.total, 4); assert.equal(Object.values(a.by).reduce((x, y) => x + y, 0), 4, 'les sortes font le total');
        assert.equal(P7.allocate({b: 1}, 3).total, 0, 'round(1 / 3) = 0');
        await GC.load('fr-departements'); const deps = GC.loaded('fr-departements'), z19 = deps.zones.find(z => z.id === '19'), z87 = deps.zones.find(z => z.id === '87');
        const D = P7.dotsIn(z19, 250, 'x'); assert.equal(D.length, 250); for (const [lo, la] of D) assert.ok(GC.inZone(z19, lo, la), 'dedans');
        assert.deepEqual(J(P7.dotsIn(z19, 20, 's')), J(P7.dotsIn(z19, 20, 's')), 'même graine, mêmes points'); assert.notDeepEqual(J(P7.dotsIn(z19, 20, 's')), J(P7.dotsIn(z19, 20, 't')));
        for (const [lo, la] of P7.dotsIn(z87, 80, 'y')) assert.ok(GC.inZone(z87, lo, la));
        const rows = [...many(TULLE, 17), ...many(NAVES, 5, {tag: 'DEAT'}), ...many(LIMOGES, 8, {tag: 'MARR'}), ...many(AURILLAC, 1)].map(r => ({...r, zone: r.label === LIMOGES ? '87' : r.label === AURILLAC ? '15' : '19'}));
        const spec = {kind: 'dotdensity', o: {map: 'fr', unit: 3}, rows}, svg = await draw(spec), Z = attrs(svg, 'p7-dots'), by = id => Z.find(x => x['data-p7-zone'] === id);
        assert.equal(by('19')['data-p7-dots'], String(Math.round(22 / 3))); assert.equal(by('87')['data-p7-dots'], String(Math.round(8 / 3))); assert.equal(by('15')['data-p7-dots'], '0');
        const g19 = svg.slice(svg.indexOf('data-p7-zone="19"')), nCirc = (g19.slice(0, g19.indexOf('</g>')).match(/<circle /g) || []).length; assert.equal(nCirc, 7, 'autant de ronds que de points');
        assert.match(svg, /1 point = 3 événements/);
        const dotsOf = v => [...v.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="[\d.]+" fill="(#\w+)"/g)].map(m => m.slice(1).join(' ')); assert.deepEqual(dotsOf(await draw(spec)), dotsOf(svg), 'le même tirage à chaque fois');
        const auto = await draw({kind: 'dotdensity', o: {map: 'fr', target: 50}, rows: many(TULLE, 400).map(r => ({...r, zone: '19'}))}); assert.match(auto, /data-p7-unit="10"/); assert.equal(attrs(auto, 'p7-dots')[0]['data-p7-dots'], '40');
        const reg = await draw({kind: 'dotdensity', o: {map: 'fr', zoneLevel: 'reg', unit: 1}, rows: many(TULLE, 4)}); assert.equal(attrs(reg, 'p7-dots').length, 1, 'zones : les régions'); assert.match(reg, /Nouvelle-Aquitaine/);
    });
    await t('◎ courbes de niveau : densité, courbes toutes fermées et dans la grille, niveaux rangés, la courbe entoure le pic', async () => {
        const nx = 60, ny = 50, g = 4, G = P7.kde([{x: 80, y: 90, w: 10}, {x: 150, y: 110, w: 4}, {x: 60, y: 140, w: 1}], nx, ny, g, -8, -8, 14);
        for (let i = 0; i < nx; i++) assert.ok(G[i] === 0 && G[(ny - 1) * nx + i] === 0, 'le tour reste à 0');
        const dens = [...Array(10).fill(P7.at(G, nx, ny, g, -8, -8, 80, 90)), ...Array(4).fill(P7.at(G, nx, ny, g, -8, -8, 150, 110)), P7.at(G, nx, ny, g, -8, -8, 60, 140)];
        const L = P7.levels(dens, [25, 50, 75, 90]); assert.ok(L.length >= 2);
        for (let i = 1; i < L.length; i++) { assert.ok(L[i].v > L[i - 1].v, 'niveaux croissants'); assert.ok(L[i].p < L[i - 1].p, '% décroissants'); }
        for (const l of L) { const rings = P7.contours(G, nx, ny, l.v); assert.ok(rings.length >= 1);
            for (const r of rings) { assert.equal(r.closed, true, 'fermée'); assert.ok(r.pts.length >= 3); for (const [i, j] of r.pts) assert.ok(Number.isFinite(i) && Number.isFinite(j) && i >= 0 && i <= nx - 1 && j >= 0 && j <= ny - 1); }
            let top = 0; for (let k = 1; k < G.length; k++) if (G[k] > G[top]) top = k;
            assert.ok(rings.some(r => inPoly(top % nx, Math.floor(top / nx), r.pts)), 'le sommet de la densité est dedans'); }
        const hi = P7.contours(G, nx, ny, L[L.length - 1].v), lo = P7.contours(G, nx, ny, L[0].v);
        assert.ok(hi.reduce((s, r) => s + area(r.pts), 0) < lo.reduce((s, r) => s + area(r.pts), 0), 'plus haut niveau, plus petite surface');
        const svg = await draw({kind: 'contourmap', o: {map: 'fr'}, rows: [...many(TULLE, 30), ...many(NAVES, 12), ...many(LIMOGES, 6), ...many(MEYMAC, 3), ...many(AURILLAC, 2)]});
        const lv = attrs(svg, 'p7-level'); assert.ok(lv.length >= 3); const ps = lv.map(x => Number(x['data-p7-p'])); assert.equal(ps[0], 90); ps.forEach((x, i) => { assert.ok([90, 75, 50, 25].includes(x)); if (i) assert.ok(x < ps[i - 1], '% rangés'); });
        for (const x of lv) assert.equal(x['data-p7-closed'], '1'); for (let i = 1; i < lv.length; i++) assert.ok(Number(lv[i]['data-p7-v']) > Number(lv[i - 1]['data-p7-v']));
        assert.match(svg, /fill-rule="evenodd"/); assert.match(svg, />50 %<\/text>/, 'écrit sur la courbe');
        assert.doesNotMatch(await draw({kind: 'contourmap', o: {map: 'fr', bands: false}, rows: many(TULLE, 10).concat(many(LIMOGES, 5))}), /fill-rule="evenodd"/, 'sans bandes');
    });
    await t('🌡 surface lissée : au point mesuré, sa valeur ; ailleurs entre le min et le max ; masquée hors des terres ; « une estimation »', async () => {
        const S = [{x: 10, y: 10, v: 50}, {x: 90, y: 20, v: 80}, {x: 40, y: 70, v: 62}, {x: 120, y: 90, v: 71}];
        for (const p of [1, 2, 3.5]) { for (const s of S) assert.equal(P7.idw(S, s.x, s.y, p), s.v);
            for (let i = 0; i < 300; i++) { const v = P7.idw(S, (i * 37) % 140, (i * 53) % 110, p); assert.ok(v >= 50 - 1e-9 && v <= 80 + 1e-9, String(v)); } }
        assert.ok(Math.abs(P7.idw([{x: 0, y: 0, v: 10}, {x: 10, y: 0, v: 20}], 5, 0) - 15) < 1e-9, 'à mi-chemin : la moyenne');
        const rows = [{label: TULLE, value: 60}, {label: TULLE, value: 70}, {label: NAVES, value: 80}, {label: LIMOGES, value: 50}, {label: MEYMAC, value: 72}, {label: BRIVE, value: 58}];
        const svg = await draw({kind: 'surfacemap', o: {map: 'fr', attr: 'death'}, rows}), smp = attrs(svg, 'p7-sample');
        assert.equal(smp.length, 5); assert.ok(smp.some(x => x['data-p7-v'] === '65'), 'Tulle : moyenne 65'); assert.match(svg, /data-p7-lo="50" data-p7-hi="80"/);
        assert.match(svg, /class="p7-surface" clip-path="url\(#cq7\w+L\)"/, 'coupée au bord des terres'); assert.match(svg, /C’est une estimation/); assert.match(svg, /Âge au décès : de 50 ans à 80 ans/);
        const far0 = await draw({kind: 'surfacemap', o: {map: 'fr', far: 0}, rows}), far5 = await draw({kind: 'surfacemap', o: {map: 'fr', far: 5}, rows});
        assert.ok((far5.match(/<rect x=/g) || []).length < (far0.match(/<rect x=/g) || []).length, 'loin des lieux : rien');
    });
    await t('▦ petits graphiques : sommes justes, même taille, sans chevauchement, les laissés de côté comptés', async () => {
        const L = [{date: '1801'}, {date: '1805'}, {date: '1823'}, {date: '1899'}, {date: '1903'}, {date: ''}].map(r => ({r, y: r.date ? Number(r.date) : null}));
        const sp = P7.series(L, 'spark', 1801, 1903); assert.equal(sp.length, 11); assert.equal(sp.reduce((a, x) => a + x[1], 0), 5); assert.equal(sp[0][1], 2);
        const bars = P7.series(L, 'bars', 1801, 1903); assert.deepEqual(J(bars), [[1800, 4], [1900, 1]]);
        const pie = P7.series([{tag: 'BIRT'}, {tag: 'BIRT'}, {tag: 'DEAT'}, {tag: 'MARR'}, {tag: 'X'}].map(r => ({r})), 'pie'); assert.deepEqual(J(pie), [['b', 2], ['m', 1], ['d', 1], ['o', 1]]);
        const B = P7.placeBoxes(Array.from({length: 40}, (_, i) => ({x: 50 + (i % 3), y: 50, bw: 30, bh: 20})), 200, 160);
        assert.equal(B.placed.length + B.skipped.length, 40); assert.ok(B.skipped.length > 0);
        for (let i = 0; i < B.placed.length; i++) for (let j = i + 1; j < B.placed.length; j++) { const a = B.placed[i], b = B.placed[j]; assert.ok(a.X + a.bw <= b.X || b.X + b.bw <= a.X || a.Y + a.bh <= b.Y || b.Y + b.bh <= a.Y, 'pas de chevauchement'); }
        const rows = [...many(TULLE, 12), ...many(NAVES, 6), ...many(SEILHAC, 4), ...many(LIMOGES, 3), ...many(MEYMAC, 3)];
        for (const chart of ['', 'bars', 'pie']) { const svg = await draw({kind: 'minichartmap', o: {map: 'fr', chart, minN: 1}, rows}), M = attrs(svg, 'p7-mini');
            for (const m of M) { assert.equal(m['data-p7-sum'], m['data-p7-n'], chart + ' : ' + m['data-p7-place']); assert.equal(m['data-p7-vals'].split(',').map(Number).reduce((a, b) => a + b, 0), Number(m['data-p7-n'])); }
            const skipped = Number(attrs(svg, '')[0]?.['data-p7-skipped'] ?? svg.match(/data-p7-skipped="(\d+)"/)[1]); assert.equal(M.length + skipped, 5, chart); }
        const pieSvg = await draw({kind: 'minichartmap', o: {map: 'fr', chart: 'pie', minN: 1}, rows: [...many(TULLE, 3), ...many(TULLE, 2, {tag: 'DEAT'})]});
        assert.deepEqual([...pieSvg.matchAll(/class="p7-part" data-p7-c="(\w)" data-p7-v="(\d+)"/g)].map(m => [m[1], +m[2]]), [['b', 3], ['d', 2]]);
        const sizes = [...(await draw({kind: 'minichartmap', o: {map: 'fr', minN: 1}, rows})).matchAll(/<rect x="[\d.]+" y="[\d.]+" width="([\d.]+)" height="([\d.]+)" rx="3"/g)].map(m => m[1] + 'x' + m[2]);
        assert.ok(sizes.length >= 3); assert.equal(new Set(sizes).size, 1, 'tous à la même taille');
        const crowded = await draw({kind: 'minichartmap', o: {map: 'fr', minN: 1, size: 2.5, cluster: 'never'}, rows: Array.from({length: 30}, (_, i) => many(at('P' + i, 45.27 + (i % 6) * .01, 1.76 + Math.floor(i / 6) * .01), 2)).flat()});
        const sk = Number(crowded.match(/data-p7-skipped="(\d+)"/)[1]); assert.ok(sk > 0); assert.match(crowded, new RegExp(`${sk} sans place sur la carte \\(trop serrés\\)`));
    });
    // « Mes propres données » : la carte « How old is your city's skyline » (une barre par décennie, en part du total de chaque ville)
    const DEC = ['1950s and before', '1960s', '1970s', '1980s', '1990s', '2000s', '2010s', '2020s'];
    const NA = (n, seed = 7) => { let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
        return ['city;lat;lon;population;' + DEC.join(';'), ...Array.from({length: n}, (_, i) => [`City ${i}`, (30 + rnd() * 20).toFixed(3), (-122 + rnd() * 50).toFixed(3), Math.round(rnd() * 1e6), ...DEC.map(() => Math.round(rnd() * 40))].join(';'))].join('\n'); };
    const naSpec = (P, o = {}) => ({kind: 'minichartmap', o: {map: 'monde', frame: 'amnord', proj: 'albers', data: 'mine', chart: 'bars', values: 'share', ...o}, mine: P.rows, cats: P.cats.map(c => ({cat: c, color: ''}))});
    await t('▦ mes propres données : CSV / TSV large et long, lat / lon / taille reconnues, virgule décimale, lignes vides ignorées', () => {
        const W1 = P7.parseMine('Ville,Latitude,Longitude,Population,"1950s and before",1960s\n"Toronto, ON",43.65,-79.38,2794356,120,40\nMontréal,45.5,-73.57,,"3,5",\n\n,1,2,3,4,5');
        assert.equal(W1.format, 'wide'); assert.deepEqual(J(W1.cats), ['1950s and before', '1960s']); assert.equal(W1.rows.length, 3); assert.equal(W1.skipped, 1);
        assert.deepEqual(J(W1.rows[0]), {label: 'Toronto, ON', lat: 43.65, lon: -79.38, group: '', size: 2794356, cat: '1950s and before', value: 120});
        assert.equal(W1.rows[2].value, 3.5, 'virgule décimale'); assert.equal(W1.rows[2].size, '');
        const L1 = P7.parseMine('lieu\tcatégorie\tvaleur\tgroupe\nTulle\tNaissances\t12\tCorrèze\nTulle\tDécès\t4\tCorrèze\nNaves\tNaissances\tx\tCorrèze\nNaves\tMariages\t2\t');
        assert.equal(L1.format, 'long'); assert.deepEqual(J(L1.cats), ['Naissances', 'Décès', 'Mariages']); assert.equal(L1.rows.length, 3); assert.equal(L1.skipped, 1); assert.equal(L1.rows[0].group, 'Corrèze');
        assert.equal(P7.parseMine(NA(20)).rows.length, 160);
    });
    await t('▦ parts : 100 % par lieu ; échelle commune ou propre à chaque lieu ; petite échelle « 5 % … 50 % »', async () => {
        const svg = await draw(naSpec(P7.parseMine(NA(30)), {cluster: 'never'}), 1200), M = attrs(svg, 'p7-mini'); assert.ok(M.length >= 10);
        for (const m of M) { const sh = m['data-p7-shares'].split(',').map(Number); assert.ok(Math.abs(sh.reduce((a, b) => a + b, 0) - 100) < .1, m['data-p7-place']); }
        const two = {kind: 'minichartmap', o: {map: 'fr', data: 'mine', chart: 'bars'}, mine: [{label: TULLE, cat: 'a', value: 10}, {label: TULLE, cat: 'b', value: 0}, {label: LIMOGES, cat: 'a', value: 5}, {label: LIMOGES, cat: 'b', value: 0}]};
        const hOf = v => Object.fromEntries([...v.matchAll(/data-p7-place="(\w+)"[^]*?class="p7-bar" data-p7-v="[\d.]+" data-p7-h="([\d.]+)"/g)].map(m => [m[1], Number(m[2])]));
        const c = hOf(await draw(two)), own = hOf(await draw({...two, o: {...two.o, scale: 'own'}}));
        assert.ok(Math.abs(c.Limoges * 2 - c.Tulle) < .05, `commune : ${JSON.stringify(c)}`); assert.ok(Math.abs(own.Limoges - own.Tulle) < .05, 'propre : même hauteur');
        assert.deepEqual(J(P7.ladder(50)), [5, 10, 20, 50]); assert.deepEqual(J(P7.ladder(25)), [2, 5, 10, 20]);
        const lad = await draw(two); assert.match(lad, /class="p7-ladder" data-p7-ticks="1,2,5,10"/); const t10 = lad.match(/class="p7-tick" data-p7-t="10" data-p7-h="([\d.]+)"/)[1]; assert.ok(Math.abs(Number(t10) - c.Tulle) < .05, 'le repère 10 = la barre de 10');
        assert.doesNotMatch(await draw({...two, o: {...two.o, scale: 'own'}}), /p7-ladder/);
        const pct = await draw({...two, o: {...two.o, chart: 'pct'}}); assert.ok([...pct.matchAll(/class="p7-seg"/g)].length === 2);
        const stack = await draw({...two, o: {...two.o, chart: 'stack'}}); assert.match(stack, /class="p7-seg"/); for (const ch of ['pie', 'donut', 'hist', '']) assert.match(await draw({...two, o: {...two.o, chart: ch}}), /class="p7-mini"/, ch);
    });
    await t('▦ catégories : l’ordre et les couleurs du tableau « Catégories », dégradé chronologique, noms penchés', async () => {
        const spec = {kind: 'minichartmap', o: {map: 'fr', data: 'mine', chart: 'bars', scale: 'own'}, mine: [{label: TULLE, cat: 'b', value: 3}, {label: TULLE, cat: 'a', value: 2}, {label: TULLE, cat: 'c', value: 1}], cats: [{cat: 'c', color: '#112233'}, {cat: 'a', color: '#445566'}]};
        const svg = await draw(spec), fills = [...svg.matchAll(/class="p7-bar" data-p7-v="([\d.]+)"[^>]*fill="(#\w+)"/g)].map(m => [m[1], m[2]]);
        assert.deepEqual(fills.map(f => f[0]), ['1', '2', '3'], 'c, a, puis b'); assert.equal(fills[0][1], '#112233'); assert.equal(fills[1][1], '#445566');
        const C = P7.catList({cats: []}, DEC, ''); assert.equal(C.cats[0].color, '#5c0a0a', 'des décennies : dégradé chronologique, rouge foncé d’abord'); assert.equal(C.cats[7].color, '#5a189a', '… violet à la fin');
        const rot = await draw({...spec, o: {...spec.o, legendStyle: 'rot'}}); assert.match(rot, /class="p7-rotleg"[^]*rotate\(-40/);
    });
    await t('▦ déplacé à la main : le décalage gardé (spec.o.mcOff) place le graphique, un trait le relie au ◆ du vrai lieu ; introuvables listés', async () => {
        const base = {kind: 'minichartmap', o: {map: 'fr', data: 'mine', chart: 'bars'}, mine: [{label: TULLE, cat: 'a', value: 3}, {label: LIMOGES, cat: 'a', value: 2}, {label: 'Nowhereville', cat: 'a', value: 9}, {label: TRAP, cat: TRAP, value: 1}]};
        const a0 = await draw(base, 900), m0 = attrs(a0, 'p7-mini').find(x => x['data-p7-place'] === 'Tulle'), key = m0['data-p7-key'].replace(/&#39;/g, "'").replace(/&amp;/g, '&');
        assert.doesNotMatch(a0.slice(a0.indexOf('data-p7-place="Tulle"')).split('</g>')[0], /p7-lead/);
        const moved = await draw({...base, o: {...base.o, mcOff: {[key]: [.1, -.05]}}}, 900), m1 = attrs(moved, 'p7-mini').find(x => x['data-p7-place'] === 'Tulle'), mw = Number(m1['data-p7-mw']);
        assert.ok(Math.abs(Number(m1['data-p7-ox']) - .1 * mw) < .2 && Math.abs(Number(m1['data-p7-oy']) + .05 * mw) < .2, 'au décalage gardé');
        const g = moved.slice(moved.indexOf('data-p7-place="Tulle"')).split('</g>')[0]; assert.match(g, /class="p7-lead"/); assert.match(g, /<path class="p7-mark" d="M[\d.]+ [\d.]+l3 3-3 3-3-3z"/, '◆ au vrai lieu');
        const ld = g.match(/class="p7-lead" x1="([\d.]+)" y1="([\d.]+)"/), mk = g.match(/class="p7-mark" d="M([\d.]+) ([\d.]+)/); assert.equal(ld[1], mk[1]); assert.ok(Math.abs(Number(ld[2]) - (Number(mk[2]) + 3)) < .2, 'le trait part du vrai lieu');
        assert.match(a0, /class="p7-unknown" data-p7-unknown="Nowhereville\|&lt;img[^"]*"/); assert.match(a0, /Lieux introuvables \(2\) : Nowhereville, &lt;img/); assert.doesNotMatch(a0, /<img|onerror=alert\(1\)>/);
        // l'aperçu : glisser stocke le décalage (sans navigateur : les écouteurs de miniAfterDraw sur un faux aperçu)
        const L = {}, set = []; const g0 = {dataset: {p7Key: key, p7Mw: '868', p7Ox: '0', p7Oy: '0'}, ownerSVGElement: {getBoundingClientRect: () => ({width: 450}), viewBox: {baseVal: {width: 900}}}, setAttribute() {}, removeAttribute() {}, closest: q => (q.includes('h-dg-mini') ? null : g0)};
        const prev = {addEventListener: (k, f) => { L[k] = f; }, setPointerCapture() {}, querySelector: () => null, querySelectorAll: () => [], parentElement: null, nextElementSibling: null};
        sandbox.document.body = {classList: {contains: () => false}};
        R.KINDS.minichartmap.afterDraw(prev, {spec: () => ({o: {}}), set: p => set.push(p)});
        const ev = (x, y) => ({target: {closest: q => (q.includes('p7-mini') ? g0 : null)}, button: 0, clientX: x, clientY: y, pointerId: 1, stopImmediatePropagation() {}, preventDefault() {}});
        L.pointerdown(ev(100, 100)); L.pointermove(ev(143.4, 91.32)); L.pointerup(ev(143.4, 91.32));
        assert.deepEqual(J(set[0].mcOff[key]), [.1, -.02], 'décalage en part de la largeur : 43,4 px × 2 = 86,8 / 868');
        sandbox.document.body = {classList: {contains: c => c === 'is-kiosk'}}; set.length = 0; L.pointerdown(ev(100, 100)); L.pointermove(ev(150, 100)); L.pointerup(ev(150, 100)); assert.equal(set.length, 0, 'consultation : rien ne bouge');
        delete sandbox.document.body;
    });
    await t('▦ beaucoup de lieux : regroupés, au plus N, les autres en points ; vite (200 < 1 s, 1 000 < 2 s, 5 000 < 6 s)', async () => {
        const time = async (n, lim) => { const spec = naSpec(P7.parseMine(NA(n))), s = await R.KINDS.minichartmap.resolve(J(spec)); await draw(spec, 1200);
            let best = Infinity, out = null; for (let i = 0; i < 3; i++) { const t0 = performance.now(); out = R.KINDS.minichartmap.render(J(s), 1168, 14); best = Math.min(best, performance.now() - t0); }
            const svg = R.svg(s, 1200); console.log(`    ${n} lieux : ${Math.round(best)} ms (meilleur de 3), SVG ${Math.round(svg.length / 1024)} Ko`);
            assert.ok(best < lim, `${n} lieux : ${Math.round(best)} ms`); assert.doesNotMatch(svg, /NaN|undefined/); return svg; };
        await time(200, 1000); await time(1000, 2000); const big = await time(5000, 6000);
        assert.ok(big.length < 3e6, 'export raisonnable'); const st = big.match(/data-p7-skipped="(\d+)" data-p7-clustered="(\d+)" data-p7-extra="(\d+)"/).slice(1).map(Number); assert.ok(st[1] > 1000, 'regroupés'); assert.match(big, /class="p7-glyphs"/);
        assert.ok(Number((big.match(/data-p7-cluster="(\d+)"/) || [])[1]) > 1); assert.ok(attrs(big, 'p7-mini').length < 400);
        const P = P7.parseMine(NA(300)), never = await draw(naSpec(P, {cluster: 'never', max: 50}), 1200), stN = never.match(/data-p7-skipped="(\d+)" data-p7-clustered="(\d+)" data-p7-extra="(\d+)"/).slice(1).map(Number);
        assert.equal(stN[1], 0); assert.equal(stN[2], 250, 'au-delà des 50 plus grands'); assert.equal(attrs(never, 'p7-mini').length + stN[0], 50); assert.match(never, /250 autres lieux en petits points \(au-delà des 50 plus grands\)/);
        const always = await draw(naSpec(P7.parseMine(NA(40)), {cluster: 'always', clusterPx: 200}), 1200); assert.ok(attrs(always, 'p7-mini').length < 40);
        const t0 = performance.now(), P20 = P7.parseMine(NA(2500)); assert.equal(P20.rows.length, 20000); assert.ok(performance.now() - t0 < 1500, '20 000 lignes lues vite');
    });
    await t('△ trois chiffres : une zone toute « A » a la couleur de A ; le mélange pèse chaque part ; triangle en légende', async () => {
        const cols = ['#d9480f', '#1864ab', '#2b8a3e'];
        assert.equal(P7.mix([5, 0, 0], cols), '#d9480f'); assert.equal(P7.mix([0, 3, 0], cols), '#1864ab'); assert.equal(P7.mix([0, 0, 1], cols), '#2b8a3e');
        assert.equal(P7.mix([1, 1, 0], ['#000000', '#ffffff', '#ff0000']), '#808080');
        const rows = [...many(LIMOGES, 4).map(r => ({...r, zone: '87'})), ...many(TULLE, 3).map(r => ({...r, zone: '19'})), ...many(NAVES, 3, {tag: 'DEAT', zone: '19'}), ...many(BRIVE, 3, {tag: 'MARR', zone: '19'}), ...many(AURILLAC, 1, {tag: 'DEAT', zone: '15'})];
        const svg = await draw({kind: 'ternarymap', o: {map: 'fr'}, rows}), Z = attrs(svg, 'p7-tern'), by = n => Z.find(x => x['data-p7-zone'] === n);
        assert.equal(by('Haute-Vienne')['data-p7-fill'], '#d9480f', 'toute naissances'); assert.equal(by('Corrèze')['data-p7-c'], '3,3,3'); assert.equal(by('Corrèze')['data-p7-fill'], P7.mix([1, 1, 1], cols)); assert.equal(by('Cantal')['data-p7-fill'], 'few');
        assert.match(svg, /class="p7-tri"/); assert.match(svg, /<path class="dgm-z" d="[^"]+" fill="#d9480f">/, 'la Haute-Vienne coloriée');
        const side = await draw({kind: 'ternarymap', o: {map: 'fr', mode: 'side', zoneLevel: 'place'}, rows: [...many(TULLE, 4, {side: 'm'}), ...many(NAVES, 3, {side: 'p'})]});
        assert.equal(attrs(side, 'p7-tern').find(x => x['data-p7-zone'] === 'Tulle')['data-p7-fill'], '#d9480f', 'côté mère (2e couleur du mode côté)'); assert.match(side, />Côté père</);
    });
    await t('⬡ zones d’influence : chaque cellule contient son lieu, aucune ne chevauche une autre, coupées au bord des terres', async () => {
        const w = 300, h = 220, pts = Array.from({length: 40}, (_, i) => ({x: (i * 97 + 13) % w, y: (i * 61 + 29) % h})), cells = P7.voronoi(pts, w, h);
        cells.forEach((c, i) => { assert.ok(c.length >= 3); assert.ok(inPoly(pts[i].x, pts[i].y, c), 'le lieu est dans sa cellule ' + i); });
        const tot = cells.reduce((s, c) => s + area(c), 0); assert.ok(Math.abs(tot - (w + 4) * (h + 4)) < 1, `les cellules pavent le cadre (${tot})`);
        for (let x = 1.3; x < w; x += 7.1) for (let y = 1.7; y < h; y += 6.3) assert.ok(cells.filter(c => inPoly(x, y, c)).length <= 1, `(${x}, ${y}) dans une seule cellule`);
        const rows = [...many(TULLE, 3, {surname: 'MAZAUD'}), ...many(NAVES, 2, {surname: 'LACOMBE'}), {label: NAVES, surname: 'MAZAUD'}, ...many(LIMOGES, 2, {surname: 'DURAND'}), ...many(MEYMAC, 1, {surname: 'MAZAUD'})];
        const svg = await draw({kind: 'voronoimap', o: {map: 'fr'}, rows}), C = attrs(svg, 'p7-cell');
        assert.equal(C.length, 4); assert.equal(C.find(x => x['data-p7-place'] === 'Naves')['data-p7-top'], 'LACOMBE');
        for (const c of C) { const [sx, sy] = c['data-p7-site'].split(',').map(Number), poly = c['data-p7-poly'].split(';').map(s => s.split(' ').map(Number)); assert.ok(inPoly(sx, sy, poly), c['data-p7-place']); }
        assert.match(svg, /<g clip-path="url\(#cq7\w+L\)"[^>]*><path class="p7-cell"/, 'coupées au bord des terres'); assert.match(svg, />MAZAUD · 2 lieu/);
        const side = await draw({kind: 'voronoimap', o: {map: 'fr', colorBy: 'side'}, rows: rows.map((r, i) => ({...r, side: i % 2 ? 'p' : 'm'}))}); assert.match(side, /Côté (père|mère) · /);
    });
    await t('⚑ plus présent qu’attendu : observé / attendu, écart de Poisson, voisins, classes ; France 1801-1921 seulement', async () => {
        const PY = {units: [{n: 'A', pop: 100000, deps: ['19']}, {n: 'B', pop: 300000, deps: ['87']}, {n: 'C', pop: 600000, deps: ['33', '40']}]};
        const r = P7.hotspots(new Map([['19', 30], ['87', 10], ['33', 6], ['40', 4]]), PY), u = n => r.units.find(x => x.n === n);
        assert.equal(r.total, 50); assert.equal(u('A').E, 5); assert.equal(u('B').E, 15); assert.equal(u('C').E, 30); assert.equal(u('C').O, 10, 'un département d’alors = deux d’aujourd’hui');
        assert.equal(u('A').ratio, 6); assert.ok(Math.abs(u('B').ratio - 2 / 3) < 1e-12); assert.ok(Math.abs(u('C').ratio - 1 / 3) < 1e-12);
        assert.ok(Math.abs(u('A').z - 25 / Math.sqrt(5)) < 1e-9); assert.deepEqual(r.units.map(x => x.cls), [1, 0, -1]);
        const centers = new Map([['A', [1.8, 45.3]], ['B', [1.3, 45.8]], ['C', [-.6, 44.8]]]), N = P7.hotspots(new Map([['19', 30], ['87', 10], ['33', 6], ['40', 4]]), PY, {neigh: true, centers});
        assert.ok(Math.abs(N.units[0].z - 20 / Math.sqrt(20)) < 1e-9, 'A avec B (voisin) : (40 − 20) / √20');
        const rows = [...many(TULLE, 40).map(r => ({...r, zone: '19'})), ...many(LIMOGES, 2).map(r => ({...r, zone: '87'})), {label: TULLE, date: '1750', tag: 'BIRT', zone: '19'}, {label: TULLE, date: '1950', tag: 'BIRT', zone: '19'}, {label: at('Londres', 51.5, -.12), date: '1850', tag: 'BIRT'}];
        const svg = await draw({kind: 'hotspotmap', o: {map: 'fr', census: '1851'}, rows}), H = attrs(svg, 'p7-hot'), c19 = H.find(x => x['data-p7-dep'] === '19');
        assert.match(svg, /data-p7-census="1851"/); assert.equal(c19['data-p7-o'], '40'); assert.equal(c19['data-p7-cls'], '1'); assert.ok(Number(c19['data-p7-z']) > 2);
        const PY51 = X.popFor(await X.loadPop(), 1851), U19 = PY51.byDep.get('19'), popT = PY51.units.reduce((a, x) => a + x.pop, 0); assert.ok(Math.abs(Number(c19['data-p7-e']) - 42 * U19.pop / popT) < .01, 'attendu = total × part de la population');
        assert.match(svg, /2 événements hors de ces années et 1 hors de France ne sont pas comptés/); assert.match(svg, /Seulement la France, de 1801 à 1921/);
        assert.match(svg, /<pattern id="p7x\w+"/); assert.match(svg, /pas de chiffre de population/); assert.match(svg, /Comment lire/);
        assert.match(svg, /href="https:\/\/www\.insee\.fr\/[^"]+" target="_blank" rel="noopener noreferrer"><title>https:\/\/www\.insee\.fr\/[^<]+<\/title><text class="p7-popsrc"[^>]*>↗ Population : Insee/, 'la source, avec ↗ devant et l’adresse en bulle');
    });
    await t('🗺 le fond de ⚙️ Personnaliser marche sur les 7 cartes (couleur unie, aucun fond) ; la projection choisie (spec.o.proj) aussi', async () => {
        for (const k of KINDS) { const s0 = R.KINDS[k].sample();
            assert.match(await draw({kind: k, ...s0, o: {...s0.o, mapBg: 'color', mapBgColor: '#123456'}}), /data-map-bg="color"[^>]*>[^]*?fill="#123456"/, k);
            assert.match(await draw({kind: k, ...s0, o: {...s0.o, mapBg: 'none'}}), /data-map-bg="none"/, k);
            const a = await draw({kind: k, ...s0}), b = await draw({kind: k, ...s0, o: {...s0.o, proj: 'mercator'}}); assert.notEqual(a, b, k + ' : projection'); assert.doesNotMatch(b, /NaN/, k); }
    });
    await t('textes piégés échappés, nombres absurdes bornés', async () => {
        for (const k of KINDS) { const s = {kind: k, o: {map: 'fr', title: TRAP, height: '1e9', unit: '-4', target: 'x', bw: 'NaN', far: '1e99', minN: '-1', size: 'x', classes: '99', census: TRAP, zoneLevel: TRAP, chart: TRAP, colorBy: TRAP, mode: TRAP, what: TRAP, attr: TRAP},
            rows: Array.from({length: 14}, (_, i) => ({label: i % 2 ? TULLE : TRAP, date: i % 3 ? String(1850 + i) : TRAP, tag: TRAP, surname: TRAP, side: TRAP, name: TRAP, value: i % 2 ? '60' : TRAP, zone: TRAP}))};
            const svg = await draw(s); assert.doesNotMatch(svg, /<img|onerror=alert\(1\)>|NaN/, k); assert.match(svg, /&lt;img/, k + ' : échappé'); }
    });
    await t('textes visibles traduits dans les 7 premières langues (en, es, de, it, pt, pl, nl)', () => {
        const XT = require('../scripts/i18n-extract.js'), file = path.join(appRoot, 'assets/js/heritage-diagram-cartes-plus7.js');
        const LEAD = /^[\s\p{Extended_Pictographic}\p{So}\p{Sm}️‍⃣·•]+/u, TRAIL = /[\s…:▾▸→↗]+$/u;
        const has = (dict, s) => { if (dict[s] != null) return true; const lead = (s.match(LEAD) || [''])[0], rest = s.slice(lead.length), trail = (rest.match(TRAIL) || [''])[0], core = rest.slice(0, rest.length - trail.length); return dict[rest] != null || dict[core] != null || dict[lead + core] != null; };
        const names = ['Carte en semis de points', 'Carte en courbes de niveau', 'Carte en surface lissée', 'Petits graphiques sur la carte', 'Carte à trois chiffres', 'Carte des zones d’influence', 'Carte « plus présent qu’attendu »'];
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) { const dict = XT.loadDict(l), miss = new Set();
            XT.tCalls(file).forEach(x => { if (/^[a-z_0-9.]+$/.test(x.text)) return; if (!((x.ctx && dict[`${x.ctx}|${x.text}`] != null) || dict[x.text] != null)) miss.add(x.text); });
            XT.textsOfFile(file).forEach(x => { if (!has(dict, x.text)) miss.add(x.text); }); names.forEach(x => { if (dict[x] == null) miss.add(x); });
            assert.deepEqual([...miss], [], l); }
        assert.match(src('assets/i18n/src/diagramme-cartes-plus7.tsv').split('\n')[0], /^fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl$/);
    });
    await t('« Graphique » : au moins deux points de départ pour chacune des 7 cartes, sur les champs de leur panneau', () => {
        const G = {PANELS: {}}; ext.diagramGraphique = G; X.presets();
        for (const k of KINDS) { const list = G.PANELS[k]; assert.ok(list && list.length >= 2, k);
            const html = R.KINDS[k].fromApp.html({o: {}}); for (const [, set] of list) for (const sel of Object.keys(set)) assert.ok(html.includes(sel.replace(/^\[|\]$/g, '')), `${k} : ${sel} absent du panneau`); }
        delete ext.diagramGraphique;
    });
    await t('exports journalisés : chaque sorte autorisée par lib/verrou.php et nommée dans assets/js/app-verrou.js', () => {
        const v = src('lib/verrou.php'), j = src('assets/js/app-verrou.js'), line = v.split('\n').find(l => l.includes("'ridgemap'") && l.includes('Demande inconnue'));
        for (const k of KINDS) { assert.ok(line.includes(`'${k}'`), 'verrou.php : ' + k); assert.match(j, new RegExp(`\\bmap_${k}: '[^']+'`), 'app-verrou.js : map_' + k); }
    });
    await t('chargé par l’app (index.php après les vagues 2 à 6, ?v=) ; api.php ; lecture seule, aucun appel en ligne', () => {
        const idx = src('index.php'), a = idx.indexOf('heritage-diagram-cartes-plus7.js?v='), b = idx.indexOf('heritage-diagram-cartes-plus6.js'), c = idx.indexOf('heritage-diagram-cartes-plus2.js');
        assert.ok(a > b && b > c, 'après la vague 6 (et donc après la vague 2)');
        assert.ok(a > idx.indexOf('heritage-diagram-cartes.js?v=') && a > idx.indexOf('heritage-diagram-cartes-plus5.js'), 'après les cartes de Graphiques et la vague 5');
        assert.match(src('api.php'), /'cartes_plus7' => \(static function \(\) use \(\$pdo\) \{ require_once __DIR__ \. '\/lib\/cartes_plus7\.php'; try \{ json_response\(cp7_data\(\$pdo, \$_GET\)\)/);
        const js = src('assets/js/heritage-diagram-cartes-plus7.js'), php = src('lib/cartes_plus7.php');
        assert.doesNotMatch(js, /fetch\(\s*['"`]https?:|XMLHttpRequest|localStorage/); assert.doesNotMatch(php, /\b(INSERT|UPDATE|DELETE|CREATE|DROP|ALTER)\b|curl_|file_get_contents\(\s*['"]https?:/);
        assert.match(php, /cp_hidden\(\$pdo\)/); assert.match(js, /GC\.projOf/); assert.match(js, /GC\.drawBase/);
    });
};

/* ═════ 2. Serveur, 3. Navigateur ═════ */
const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
const serverPart = async () => {
    if (!php) { console.log('— PHP absent : serveur et navigateur sautés'); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-cartes7-')), dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', LCNDA_FRONTIERES_DIR: path.join(tmp, 'frontieres'), PHP_CLI_SERVER_WORKERS: '4'});
    const seed = spawnSync(php, ['-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(id,name,county,country,latitude,longitude,admin2_code,admin4_code) VALUES
 (1,'Naves','Corrèze','France',45.3118,1.7521,'19','19146'),(2,'Tulle','Corrèze','France',45.2694,1.7680,'19','19272'),(3,'Seilhac','Corrèze','France',45.3667,1.7167,'19','19258'),
 (4,'Laguenne','Corrèze','France',45.2420,1.7810,'19','19101'),(5,'Saint-Bonnet-Avalouze','Corrèze','France',45.2549,1.8344,'19','19185'),(6,'Limoges','Haute-Vienne','France',45.8336,1.2611,'87','87085'),
 (7,'Meymac','Corrèze','France',45.5361,2.1464,'19','19136'),(8,'Verdun','Meuse','France',49.1598,5.3844,'55','55545')");
$P = [[1,'Jean','MAZAUD','male','deceased',1,0],[2,'Pierre','MAZAUD','male','deceased',0,0],[3,'Marie','LACOMBE','female','deceased',0,0],[4,'Antoine','MAZAUD','male','deceased',0,0],[5,'Jeanne','DURAND','female','deceased',0,0],
  [6,'Louis','LACOMBE','male','deceased',0,0],[7,'Anne','VIALLE','female','deceased',0,0],[8,'Jacques','MAZAUD','male','deceased',0,0],[12,'Martin','LACOMBE','male','deceased',0,0],
  [10,'Paul','MAZAUD','male','deceased',0,0],[11,'Rose','MAZAUD','female','deceased',0,0],[20,'Claire','MAZAUD','female','living',0,0],[21,'Luc','DURAND','male','deceased',0,1],
  [40,'Jean','BESSE','male','deceased',0,0],[41,'Jean Baptiste','BESSE','male','deceased',0,0],[42,'Pierre','BESSE','male','deceased',0,0]];
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)');
foreach ($P as $r) { $ins->execute($r); }
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,2,3),(2,4,5),(3,6,7),(4,8,NULL),(5,12,NULL),(6,1,NULL),(7,21,11)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,1),(1,10),(1,11),(1,20),(2,2),(3,3),(4,4),(5,6),(6,20)");
$ev = $pdo->prepare('INSERT INTO events(id,scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,title,cause) VALUES(?,?,?,?,?,?,?,?,?,?,?)');
$E = [[1,'person',1,null,'BIRT','4 mars 1900',1900,'1900-03-04',2,'',''],[2,'person',1,null,'DEAT','1970',1970,'1970-00-00',2,'',''],
  [3,'person',2,null,'BIRT','1er mai 1870',1870,'1870-05-01',1,'',''],[4,'person',2,null,'DEAT','1er février 1940',1940,'1940-02-01',2,'',''],[5,'person',2,null,'BURI','1940',1940,'1940-02-03',1,'',''],
  [6,'person',3,null,'BIRT','1875',1875,'1875-00-00',4,'',''],[7,'person',3,null,'DEAT','1950',1950,'1950-07-01',2,'',''],[8,'person',3,null,'BURI','1950',1950,'1950-07-03',2,'',''],
  [9,'person',4,null,'BIRT','1840',1840,'1840-01-15',1,'',''],[10,'person',4,null,'DEAT','1910',1910,'1910-12-01',1,'',''],[11,'person',5,null,'BIRT','1845',1845,'1845-06-01',3,'',''],
  [12,'person',6,null,'BIRT','1845',1845,'1845-02-01',5,'',''],[13,'person',7,null,'BIRT','1850',1850,'1850-03-01',7,'',''],[14,'person',8,null,'BIRT','1810',1810,'1810-00-00',1,'',''],[15,'person',12,null,'BIRT','1815',1815,'1815-00-00',4,'',''],
  [16,'family',null,1,'MARR','12 juin 1898',1898,'1898-06-12',2,'',''],[17,'family',null,2,'MARR','1868',1868,'1868-00-00',1,'',''],[35,'family',null,7,'MARR','1925',1925,'1925-05-05',6,'',''],
  [18,'person',10,null,'BIRT','1902',1902,'1902-04-04',2,'',''],[21,'person',10,null,'DEAT','10 juin 1944',1944,'1944-06-10',8,'',''],[22,'person',11,null,'BIRT','1905',1905,'1905-08-09',2,'',''],[23,'person',11,null,'RESI','1930',1930,'1930-00-00',6,'',''],[24,'person',11,null,'DEAT','1980',1980,'1980-01-01',6,'',''],
  [25,'person',20,null,'BIRT','1990',1990,'1990-05-05',2,'',''],[26,'person',21,null,'BIRT','1850',1850,'1850-01-01',2,'',''],[27,'person',21,null,'DEAT','1920',1920,'1920-01-01',2,'',''],
  [29,'person',40,null,'BIRT','1800',1800,'1800-02-02',1,'',''],[30,'person',40,null,'DEAT','1870',1870,'1870-02-02',1,'',''],[31,'person',41,null,'BIRT','1805',1805,'1805-03-03',1,'',''],[32,'person',41,null,'DEAT','1865',1865,'1865-03-03',1,'',''],
  [33,'person',42,null,'BIRT','1810',1810,'1810-04-04',1,'',''],[34,'person',42,null,'DEAT','1890',1890,'1890-04-04',1,'','']];
foreach ($E as $r) { $r[4] = $t($r[4]); $ev->execute($r); }
$pdo->exec("UPDATE events SET signed1=1, signed2=0 WHERE id=16");
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) { console.error(seed.stderr || seed.stdout); failed++; return; }
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    let cookie = '';
    await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r.text(); });
    const raw = async q => fetch(`${base}api.php?action=cartes_plus7&${new URLSearchParams(q)}`, {headers: {Cookie: cookie}});
    const get = async q => (await raw(q)).json();
    const noSecret = r => assert.doesNotMatch(JSON.stringify(r), /Claire|Luc DURAND/);
    const noPid = (rows, col = 0) => assert.ok(!rows.some(x => [20, 21].includes(x[col])), 'ni vivante ni fiche confidentielle');
    try {
        await t('serveur ⁘◎▦△⬡⚑ événements : nom de famille, côté père / mère d’après la personne de départ — jamais un vivant ni une fiche confidentielle', async () => {
            const r = await get({what: 'events', root: 1}); noSecret(r); noPid(r.rows); assert.ok(r.rows.length >= 20);
            const side = pid => [...new Set(r.rows.filter(x => x[0] === pid).map(x => x[5]))];
            assert.deepEqual(side(2), ['p']); assert.deepEqual(side(4), ['p']); assert.deepEqual(side(5), ['p']); assert.deepEqual(side(3), ['m']); assert.deepEqual(side(6), ['m']); assert.deepEqual(side(1), [''], 'la personne de départ : aucun côté');
            assert.deepEqual([...new Set(r.rows.filter(x => x[0] === 3).map(x => x[4]))], ['LACOMBE']); assert.equal(r.places[2][0], 'Tulle'); assert.equal(r.places[2][1], '19');
            const b = await get({what: 'events', ev: 'births', root: 1}); assert.ok(b.rows.length && b.rows.every(x => ['BIRT', 'CHR', 'BAPM'].includes(x[3])));
            const pat = await get({what: 'events', pop: 'pat', root: 1}); assert.deepEqual([...new Set(pat.rows.map(x => x[0]))].sort((a, c) => a - c), [2, 4, 5, 8]);
        });
        await t('serveur 🌡 âge au mariage : chaque époux né daté, au lieu du mariage', async () => {
            const r = await get({what: 'attr', attr: 'marriage'}); noSecret(r); noPid(r.rows);
            const row = pid => r.rows.find(x => x[0] === pid);
            assert.deepEqual(row(2), [2, 2, 1898, 28]); assert.deepEqual(row(3), [3, 2, 1898, 23]); assert.deepEqual(row(4), [4, 1, 1868, 28]); assert.deepEqual(row(5), [5, 1, 1868, 23]);
            assert.deepEqual(row(11), [11, 6, 1925, 19], 'mariée à une fiche confidentielle : elle oui, lui jamais'); assert.equal(row(21), undefined);
        });
        await t('serveur 🌡 enfants par couple : un enfant vivant n’est pas compté ; sans mariage situé, la 1re naissance', async () => {
            const r = await get({what: 'attr', attr: 'children'}); noSecret(r); noPid(r.rows);
            const fam = pid => r.rows.find(x => x[0] === pid);
            assert.deepEqual(fam(2), [2, 2, 1898, 3], 'Jean, Paul, Rose — pas Claire (vivante)'); assert.deepEqual(fam(4), [4, 1, 1868, 1]); assert.deepEqual(fam(6), [6, 4, 1875, 1], 'pas de mariage : la naissance de Marie à Laguenne');
            assert.equal(fam(1), undefined, 'son seul enfant est vivant : pas de lieu'); assert.ok(!r.rows.some(x => x[0] === 11), 'couple avec une fiche confidentielle : pas montré');
            assert.equal((await raw({what: 'nimporte'})).status, 422);
        });
        await browserPart(base);
    } finally { proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
};

const EXPECT = {dotdensity: 'p7-dots', contourmap: 'p7-level', surfacemap: 'p7-sample', minichartmap: 'p7-mini', ternarymap: 'p7-tern', voronoimap: 'p7-cell', hotspotmap: 'p7-hot'};
async function browserPart(base) {
    let chromium = null; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) {} }
    if (!chromium) { console.log('— Playwright absent : navigateur sauté'); return; }
    const browser = await chromium.launch();
    const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, name + '.png')}); } };
    const closeAll = p => p.evaluate(() => document.querySelectorAll('dialog[open], .h-dg-dlg').forEach(d => { try { d.close(); } catch (_) {} d.remove(); }));
    try {
        for (const [label, opts] of [['1440 px, clair', {viewport: {width: 1440, height: 900}}], ['390 px, sombre', {viewport: {width: 390, height: 844}, colorScheme: 'dark'}]]) {
            const ctx = await browser.newContext(opts), p = await ctx.newPage(), narrow = opts.viewport.width < 500, tag = narrow ? '390-sombre' : '1440', errors = [];
            p.on('pageerror', e => errors.push(e.message));
            p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
            await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); // rien d'Internet
            await p.goto(base);
            await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramCartesPlus7 && window.LCNDA_EXT?.diagramsInternals, null, {timeout: 30000});
            if (narrow) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            await p.evaluate(() => window.LCNDA_EXT.diagramCartesPlus7.loadPop());
            const noSide = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté');
            await t(`galerie « Nouveau diagramme » : les 7 vignettes dans « Cartes », dessinées (${label})`, async () => {
                await p.evaluate(() => { window.__chose = window.LCNDA_EXT.diagramsInternals.chooseType(); });
                await p.waitForSelector('dialog.h-dg-gallery[open] .h-dg-tile');
                await p.waitForSelector('.h-dg-gallery[data-dg-ready]', { state: 'attached', timeout: 30000 }); // ⚡ toutes les vignettes dessinées (elles arrivent après l’ouverture : heritage-diagrams.js)
                await p.waitForFunction(() => !document.querySelector('dialog.h-dg-gallery [data-geo-wait]'), null, {timeout: 20000});
                const tiles = await p.$$eval('dialog.h-dg-gallery .h-dg-tile', els => els.map(e => ({text: e.textContent, map: !!e.querySelector('svg [data-geo-map]'), group: e.closest('.h-dg-tiles')?.previousElementSibling?.textContent})));
                const labels = await p.evaluate(ks => ks.map(k => window.LCNDA_EXT.diagramRender.KINDS[k].label), KINDS);
                for (const l of labels) { const tl = tiles.find(x => x.text.includes(l)); assert.ok(tl, l); assert.ok(tl.map, l + ' : vignette'); assert.equal(tl.group, 'Cartes', l); }
                await noSide(); await shot(p, `galerie-${tag}`);
                await p.click('dialog.h-dg-gallery [data-close]');
            });
            for (const kind of KINDS) {
                await t(`${kind} : exemple, ≥ 2 choix « Graphique », « Depuis l’app », sans vivant ni fiche confidentielle (${label})`, async () => {
                    await closeAll(p); await p.evaluate(k => { window.LCNDA_EXT.openDiagramEditor(null, {kind: k}); }, kind);
                    await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg [data-geo-map]', {timeout: 20000});
                    await p.click('[data-dg-tab="app"]'); await p.waitForSelector('[data-cq-go]');
                    await p.waitForSelector('dialog[open] .h-dg-side [data-dgg]', {timeout: 8000});
                    const g = await p.$$eval('dialog[open] .h-dg-side [data-dgg] option', os => os.filter(o => o.value && !o.disabled).map(o => o.textContent));
                    assert.ok(g.length >= 2, `${kind} : ${g.length} choix « Graphique »`);
                    if (kind === 'ternarymap') { await p.selectOption('dialog[open] [data-dgg]', '1'); await p.waitForFunction(() => document.querySelector('[data-cq="mode"]')?.value === 'side', null, {timeout: 8000}); }
                    await p.click('[data-cq-go]');
                    await p.waitForFunction(() => !document.querySelector('[data-cq-msg]') || /✓|⚠️/.test(document.querySelector('[data-cq-msg]').textContent), null, {timeout: 20000});
                    const msg = await p.evaluate(() => document.querySelector('[data-cq-msg]')?.textContent || '✓ onglet Données'); assert.match(msg, /^✓/, msg);
                    await p.waitForFunction(w => (document.querySelector('[data-dg-preview]')?.innerHTML || '').includes(w) && document.querySelector('[data-dg-preview] svg [data-geo-map]') && !document.querySelector('[data-dg-preview] [data-geo-wait]'), EXPECT[kind], {timeout: 20000});
                    const svg = await p.$eval('[data-dg-preview]', e => e.innerHTML); assert.doesNotMatch(svg, /Claire MAZAUD|Luc DURAND/);
                    await noSide(); await shot(p, `${kind}-${tag}`);
                    await p.click('[data-dg-tab="opts"]'); await p.waitForSelector('[data-opt]'); await noSide();
                    await closeAll(p);
                });
            }
            await t(`▦ mes propres données : coller un tableau, lieux retrouvés dans l’app, introuvables listés ; glisser un graphique (${label})`, async () => {
                await closeAll(p); await p.evaluate(() => { window.LCNDA_EXT.openDiagramEditor(null, {kind: 'minichartmap'}); });
                await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg [data-geo-map]', {timeout: 20000});
                await p.click('[data-dg-tab="app"]'); await p.waitForSelector('[data-p7-paste]');
                await p.fill('[data-p7-paste]', 'lieu;1950s;1960s;1970s\nTulle;12;5;8\nLimoges;3;9;1\nZzzville;1;1;1\nNaves 45.31, 1.75;2;2;6');
                await p.click('[data-p7-import]'); await p.waitForFunction(() => /^✓|⚠️/.test(document.querySelector('[data-p7-msg]')?.textContent || ''), null, {timeout: 20000});
                const msg = await p.textContent('[data-p7-msg]'); assert.match(msg, /^✓ 12 valeurs, 3 catégories \(format large\)/, msg); assert.match(msg, /1 lieux? introuvables?/, msg);
                // (l'exemple a déjà plus de trois petits graphiques : c'est la carte redessinée avec MES lieux qu'on attend)
                await p.waitForFunction(() => { const v = document.querySelector('[data-dg-preview]'); return v.querySelectorAll('.p7-mini').length >= 3 && v.innerHTML.includes('Zzzville'); }, null, {timeout: 20000}).catch(() => {});
                assert.ok(await p.$$eval('[data-dg-preview] .p7-mini', l => l.length) >= 3);
                assert.match(await p.$eval('[data-dg-preview]', e => e.innerHTML), /Lieux introuvables \(1\) : Zzzville/);
                if (!narrow) { // glisser à la souris : à 390 px, l’aperçu est sous le panneau (le même code est essayé sans navigateur plus haut)
                // le graphique sous la souris (deux villages voisins peuvent se toucher : on suit celui qu'on attrape vraiment)
                const box = await p.$eval('[data-dg-preview] .p7-mini[data-p7-place="Limoges"] rect', e => { e.scrollIntoView({block: 'center', inline: 'center'}); const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, g = document.elementFromPoint(x, y)?.closest('.p7-mini'); return {x, y, key: g?.getAttribute('data-p7-key'), ox: g?.getAttribute('data-p7-ox')}; });
                assert.ok(box.key, 'un graphique sous la souris');
                const sel = `[data-dg-preview] .p7-mini[data-p7-key="${box.key.replace(/"/g, '\\"')}"]`;
                await p.mouse.move(box.x, box.y); await p.mouse.down(); await p.mouse.move(box.x + 40, box.y + 30, {steps: 6}); await p.mouse.up();
                await p.waitForFunction(([q, ox]) => { const g = document.querySelector(q); return g && g.getAttribute('data-p7-ox') !== ox && g.querySelector('.p7-lead'); }, [sel, box.ox], {timeout: 8000});
                assert.ok(await p.evaluate(() => !document.querySelector('[data-p7-reset]').hidden), '↺ visible');
                await p.click('[data-p7-reset]'); await p.waitForFunction(([q, ox]) => document.querySelector(q)?.getAttribute('data-p7-ox') === ox, [sel, box.ox], {timeout: 8000});
                }
                await noSide(); await shot(p, `mine-${tag}`); await closeAll(p);
            });
            await t(`les 7 cartes : SVG d’export valides qui s’ouvrent comme une image (${label})`, async () => {
                const bad = await p.evaluate(async ks => { const R = window.LCNDA_EXT.diagramRender, out = [];
                    for (const k of ks) { const s0 = R.KINDS[k].sample(); let svg = ''; for (let i = 0; i < 30; i++) { svg = R.svg(await R.KINDS[k].resolve({kind: k, ...s0}), 900); if (!/data-geo-wait|data-cq7-popwait/.test(svg)) break; await new Promise(r => setTimeout(r, 150)); }
                        if (!/data-geo-map/.test(svg) || /data-geo-wait/.test(svg)) out.push(k + ' : pas de carte');
                        if (new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('parsererror')) out.push(k + ' : XML');
                        if (!await new Promise(ok => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = URL.createObjectURL(new Blob([svg], {type: 'image/svg+xml'})); })) out.push(k + ' : image'); }
                    return out; }, KINDS);
                assert.deepEqual(bad, []);
            });
            await t(`aucune erreur JavaScript (${label})`, () => { assert.deepEqual(errors, []); });
            await ctx.close();
        }
    } finally { await browser.close(); }
}

(async () => {
    await sandboxPart();
    await serverPart();
    console.log(failed ? `✗ ${failed} échec(s) sur ${passed + failed}` : `✓ 🗺️ Cartes, vague 7 : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
