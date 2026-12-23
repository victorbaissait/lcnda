'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🗺️ Six cartes de plus, vague 8 (assets/js/heritage-diagram-cartes-plus8.js, lib/cartes_plus8.php) :
 *     node tests/test-diagramme-cartes-plus8.js        (captures : SHOTS=dossier node tests/test-diagramme-cartes-plus8.js)
 *  1. Bac à sable (vm) : les six sortes rangées dans Cartes (exemple, réglages, « Depuis l'app », ≥ 2 points de départ « Graphique ») ;
 *     le fond de ⚙️ Personnaliser passe par drawBase ; textes échappés ; 🎯 symboles et comptes par précision, liste « à préciser »
 *     (les plus utilisés d'abord) ; 🔤 une couleur par forme, camemberts, siècle par siècle ; 🏛 couleurs par état, « inconnu » ;
 *     🖼 regroupements (« +N »), vignettes data: seulement ; 🧊 blocs du fond vers l'avant, hauteur ∝ nombre, côtés cachés ;
 *     ✨ billes ∝ nombre, bouts des traits, aucune bille dans l'image fixe ; textes traduits ; rien d'écrit, rien en ligne ;
 *  2. serveur (base neuve, familles inventées MAZAUD, LACOMBE, DURAND) : cartes_plus8 (précision, noms, variantes, archives
 *     d'après le pack « Registres en ligne », médias et leurs lieux, zones, flux) ; jamais un vivant ni une fiche confidentielle ;
 *  3. navigateur (Playwright ; sinon sauté) à 1440 px, 390 px et en sombre : les six vignettes dans la galerie (Cartes), chaque carte
 *     dessinée depuis l'exemple puis « Depuis l'app », menu « Graphique », export SVG valide ; billes animées et ⏯ ; GIF et WebM
 *     (en-têtes) ; liens ↗ des archives ; clic → visionneuse ; mode consultation ; pas de défilement de côté ; aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS || '';
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const FILE = 'assets/js/heritage-diagram-cartes-plus8.js';
const KINDS = ['precisionmap', 'variantsmap', 'archivesmap', 'mediamap', 'map3d', 'flowanim'];
const LABELS = {precisionmap: 'Précision des lieux', variantsmap: 'Variantes d’un nom sur la carte', archivesmap: 'Archives disponibles', mediamap: 'Documents et photos sur la carte', map3d: 'Carte en 3D', flowanim: 'Flux animés'};
const SECRET = /Claire MAZAUD|Paul DURAND|Anne LACOMBE|Lieu secret/;
const J = x => JSON.parse(JSON.stringify(x)), deq = (a, b, m) => assert.deepEqual(J(a), J(b), m);
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg} : ${a} ≠ ${b}`);

/* ═════ 1. Bac à sable ═════ */
const readF = url => fs.readFileSync(path.join(appRoot, String(url).split('?')[0]));
const sb = {window: {}, console, setTimeout, clearTimeout, performance, TextDecoder, Response, Blob, DecompressionStream, Intl, Math, JSON,
    fetch: async url => { const b = readF(url); return {ok: true, json: async () => JSON.parse(b.toString('utf8')), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)}; }};
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-cartes-plus2.js', 'heritage-diagram-fond-carte.js', 'heritage-diagram-cartes-plus4.js', 'heritage-diagram-cartes-plus8.js']) vm.runInContext(src('assets/js/' + f), sb, {filename: f});
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, X8 = ext.diagramCartesPlus8, P8 = X8.P8, K = R.KINDS;
const PL = {Tulle: [45.2694, 1.768], Naves: [45.3118, 1.7521], Brive: [45.159, 1.533], Paris: [48.8566, 2.3522], Seilhac: [45.3667, 1.7167], Limoges: [45.8336, 1.2611], Lyon: [45.764, 4.8357], Ussel: [45.548, 2.31]};
const at = n => `${n} ${PL[n][0]}, ${PL[n][1]}`;
const draw = async (kind, spec, W = 900) => R.svg(await K[kind].resolve({kind, ...spec}), W);
const attrs = (svg, re) => [...svg.matchAll(re)].map(m => m[1]);

const sandbox = async () => {
    await t('les six sortes sont rangées dans Graphiques → Cartes (exemple, réglages, « Depuis l’app », source, ≥ 2 points de départ)', () => {
        for (const k of KINDS) {
            const kind = K[k]; assert.ok(kind, k); assert.equal(kind.group, 'Cartes', k); assert.ok(kind.icon && kind.label && typeof kind.render === 'function', k);
            assert.ok(kind.label.startsWith(LABELS[k]), `${k} : ${kind.label}`);
            assert.ok(kind.options.length >= 6 && kind.options[0].k === 'rec', k + ' : réglages, l’option conseillée en tête');
            assert.ok(kind.fromApp?.html && kind.fromApp?.bind, k + ' : Depuis l’app'); assert.ok(kind.logExport, k + ' : export noté dans « Qui a vu quoi »');
            const s = kind.sample(); assert.ok(s.rows.length >= 8, k + ' : exemple'); assert.match(s.o.source, /Exemple inventé/);
            assert.doesNotMatch(JSON.stringify(s), /\b(?!MAZAUD|LACOMBE|DURAND)[A-Z]{4,}\b(?=")/, k + ' : seulement les familles inventées');
            assert.ok(X8.PRESETS[k].length >= 2, k + ' : au moins deux points de départ « Graphique »');
        }
        deq(X8.KINDS, KINDS);
    });
    await t('chaque carte passe par drawBase : le fond de ⚙️ Personnaliser (aucun fond) s’applique ; la projection choisie aussi ; SVG sans attente', async () => {
        for (const k of KINDS) {
            const s0 = K[k].sample(), svg = await draw(k, {...s0, o: {...s0.o, mapBg: 'none'}});
            assert.match(svg, /data-geo-map/, k); assert.match(svg, /data-map-bg="none"/, k + ' : fond « aucun »');
            assert.doesNotMatch(svg, /data-geo-wait/, k + ' : rien en attente'); assert.doesNotMatch(svg, /<script|javascript:/i, k);
            const merc = await draw(k, {...s0, o: {...s0.o, proj: 'merc'}}), laea = await draw(k, {...s0, o: {...s0.o, proj: 'laea'}});
            assert.notEqual(merc, laea, k + ' : la projection (spec.o.proj) change le dessin');
        }
    });
    await t('les textes venus des données sont échappés ; une vignette ou un lien qui n’est pas sûr est refusé', async () => {
        const svg = await draw('precisionmap', {o: {map: 'fr'}, rows: [{label: '<b>Tulle</b> 45.27, 1.77', level: 'exact', n: '3'}, {label: '"><script>x</script>', level: 'dep', dep: '19', n: '2'}]});
        assert.doesNotMatch(svg, /<b>Tulle|<script>x/); assert.match(svg, /&lt;b&gt;Tulle/);
        const m = await draw('mediamap', {o: {map: 'fr'}, rows: [{label: at('Tulle'), kind: 'photo', title: 'a', thumb: 'javascript:alert(1)'}, {label: at('Naves'), kind: 'photo', title: 'b', thumb: 'http://x.test/a.jpg'}, {label: at('Brive'), kind: 'photo', title: 'c', thumb: 'data:image/jpeg;base64,QUJD'}]});
        assert.doesNotMatch(m, /javascript:|x\.test/); assert.equal(attrs(m, /<image href="([^"]+)"/g).length, 1); assert.match(m, /<image href="data:image\/jpeg;base64,QUJD"/, 'une vignette data: est gardée (l’export la garde)');
    });

    await t('🎯 un symbole et une couleur par précision, comptes dans la légende, liste « à préciser » (les plus utilisés d’abord)', async () => {
        const rows = [{label: at('Tulle'), level: 'exact', n: '12', id: 1}, {label: at('Naves'), level: 'exact', n: '3', id: 2}, {label: at('Seilhac'), level: 'commune', n: '4', id: 3},
            {label: 'Corrèze', level: 'dep', dep: '19', n: '9', id: 4}, {label: 'Cantal', level: 'dep', county: 'Cantal', n: '1', id: 5}, {label: 'Nouvelle-Aquitaine', level: 'region', state: 'Nouvelle-Aquitaine', n: '2', id: 6},
            {label: 'France', level: 'country', country: 'France', n: '5', id: 7}, {label: '—', level: 'none', n: '1', id: 8}];
        const S = P8.precisionStats({rows, o: {noPlace: 6}});
        deq(S.places, {exact: 2, commune: 1, dep: 2, region: 1, country: 1, none: 1}); deq(S.events, {exact: 15, commune: 4, dep: 10, region: 2, country: 5, none: 7}, 'pas de lieu : 1 + 6 événements sans lieu');
        deq(S.todo.map(x => x.r.id), [4, 7, 3, 6, 8, 5], 'à préciser : le plus utilisé d’abord (à égalité : le moins précis), jamais un lieu exact');
        const svg = await draw('precisionmap', {o: {map: 'fr', noPlace: 6}, rows});
        const lv = attrs(svg, /data-p8-level="(\w+)"/g); deq([...lv].sort(), ['commune', 'country', 'dep', 'dep', 'exact', 'exact', 'region'], 'un symbole par lieu placé (sans lieu : aucun)');
        assert.match(svg, /data-p8-level="dep" data-n="9"[^>]*>[\s\S]*?<rect [^>]*fill="#e6a700"/, 'département : un carré jaune');
        assert.match(svg, /data-p8-level="exact" data-n="12"[^>]*>[\s\S]*?<circle [^>]*fill="#1a7f37"/, 'exact : un rond vert');
        assert.match(svg, /data-p8-level="country"[^>]*>[\s\S]*?<path d="M[^"]+Z" fill="#c92a2a"/, 'pays : un triangle rouge');
        assert.match(svg, /Coordonnées exactes · 2 lieux/); assert.match(svg, /Seulement le département · 2 lieux/); assert.match(svg, /Pas de lieu · 7 événements/);
        const list = attrs(svg, />›\s*(.+?) — /g).map(s => s.trim()); deq(list, ['Corrèze', 'France', 'Seilhac', 'Nouvelle-Aquitaine', '—', 'Cantal'], 'la liste sous la carte, dans l’ordre');
        assert.match(svg, /data-cq-i="3" role="button"/, 'un clic sur Corrèze ouvre le lieu');
        assert.match(svg, /25 % des lieux ont leurs coordonnées exactes/, "2 lieux exacts sur 8");
    });

    await t('🔤 une couleur par forme (la plus fréquente d’abord), camembert là où plusieurs se croisent, siècle par siècle', async () => {
        const rows = [['Tulle', 'Lacombe', 1710], ['Tulle', 'Lacombe', 1820], ['Tulle', 'Lacoumbe', 1730], ['Naves', 'Lacombe', 1750], ['Naves', 'Lacombe', 1850], ['Brive', 'La Combe', 1690], ['Brive', 'Lacombes', 1810], ['Ussel', 'Lacome', 1702]]
            .map(([p, form, y]) => ({label: at(p), form, date: String(y)}));
        const V = P8.variantColors(rows); deq(V.order.map(x => [x.form, x.n]), [['Lacombe', 4], ['La Combe', 1], ['Lacombes', 1], ['Lacome', 1], ['Lacoumbe', 1]]);
        assert.equal(V.colorOf('Lacombe'), '#1f6fd1'); assert.equal(V.colorOf('lacombe'), '#1f6fd1', 'la même forme, écrite autrement'); assert.notEqual(V.colorOf('La Combe'), V.colorOf('Lacombes'));
        const svg = await draw('variantsmap', {o: {map: 'fr', name: 'LACOMBE'}, rows});
        const pts = [...svg.matchAll(/class="p8-vpt" data-place="([^"]+)" data-n="(\d+)" data-forms="(\d+)"/g)].map(m => [m[1], Number(m[2]), Number(m[3])]).sort();
        deq(pts, [['Brive', 2, 2], ['Naves', 2, 1], ['Tulle', 3, 2], ['Ussel', 1, 1]], 'Tulle et Brive : deux formes → camembert');
        const tulle = svg.match(/data-place="Tulle"[\s\S]*?<\/g>/)[0]; assert.equal((tulle.match(/<path data-p8-form=/g) || []).length, 2, 'deux parts');
        assert.match(tulle, /data-p8-form="Lacombe" d="[^"]+" fill="#1f6fd1"/);
        assert.match(svg, /Lacombe · 4/); assert.match(svg, /8 événements du nom LACOMBE, 5 formes/);
        const c18 = R.svg(K.variantsmap.time.at({kind: 'variantsmap', o: {map: 'fr'}, rows}, 1700), 900);
        assert.equal(Number(c18.match(/data-c2-total="(\d+)"/)[1]), 4, '▶ le 18e siècle seulement'); assert.match(c18, /18e siècle/);
        deq(J(K.variantsmap.time.range({rows})), [1600, 1800]);
    });

    await t('🏛 une couleur par état (en ligne, en partie, pas en ligne, inconnu), comptes, département d’après ses communes', async () => {
        const rows = [['Tulle', 'online', 8, '19'], ['Naves', 'partial', 5, '19'], ['Seilhac', 'offline', 2, '19'], ['Brive', 'unknown', 3, '19'], ['Limoges', '', 1, '87'], ['Paris', 'bizarre', 1, '75']]
            .map(([p, status, n, dep]) => ({label: at(p), status, n: String(n), dep, online: status === 'partial' ? '1793–1872' : '', missing: status === 'partial' ? '1873–1902' : ''}));
        const svg = await draw('archivesmap', {o: {map: 'fr'}, rows});
        const st = Object.fromEntries([...svg.matchAll(/class="p8-apt" data-p8-status="(\w+)" data-place="([^"]+)"/g)].map(m => [m[2], m[1]]));
        deq(st, {Tulle: 'online', Naves: 'partial', Seilhac: 'offline', Brive: 'unknown', Limoges: 'unknown', Paris: 'unknown'}, 'un état inconnu ou bizarre reste « inconnu »');
        assert.match(svg, /data-p8-status="online" data-place="Tulle"[^>]*>[\s\S]*?fill="#1a7f37"/); assert.match(svg, /data-p8-status="unknown" data-place="Brive"[^>]*>[\s\S]*?fill="#9e9e9e"/);
        assert.match(svg, /Inconnu · 3 communes/); assert.match(svg, /En ligne · 1 commune/); assert.match(svg, /manque : 1873–1902/); assert.match(svg, /rien n’est deviné/);
        assert.equal(P8.depStatus(['online', 'online']), 'online'); assert.equal(P8.depStatus(['online', 'offline']), 'partial'); assert.equal(P8.depStatus(['unknown', 'unknown']), 'unknown');
        assert.equal(P8.depStatus(['offline', 'unknown']), 'unknown', 'pas en ligne pour une, inconnu pour l’autre : on ne sait pas'); assert.equal(P8.depStatus(['offline']), 'offline');
        const dep = await draw('archivesmap', {o: {map: 'fr', level: 'dep'}, rows}); deq(attrs(dep, /class="p8-adep" data-p8-status="(\w+)" data-dep="19"/g), ['partial'], 'Corrèze : en partie');
        const none = await draw('archivesmap', {o: {map: 'fr', pack: false}, rows: rows.map(r => ({...r, status: 'unknown'}))}); assert.match(none, /pack « Registres en ligne »/);
    });

    await t('🖼 vignettes regroupées quand elles se chevauchent (« +N »), chaque média compté une fois', async () => {
        const C = P8.clusters([{x: 0, y: 0, place: 'A', items: [1, 2]}, {x: 10, y: 0, place: 'B', items: [3]}, {x: 100, y: 0, place: 'C', items: [4]}, {x: 108, y: 5, place: 'D', items: [5, 6, 7]}], 30);
        deq(C.map(c => [c.items.length, c.places]), [[4, ['D', 'C']], [3, ['A', 'B']]]);
        const rows = [['Tulle', 'photo'], ['Tulle', 'act'], ['Tulle', 'postcard'], ['Naves', 'photo'], ['Paris', 'doc'], ['Lyon', 'photo'], ['Lyon', 'photo']].map(([p, kind], i) => ({label: at(p), kind, title: 'Média ' + i, mid: String(i + 1), file: `m${i}.jpg`}));
        const svg = await draw('mediamap', {o: {map: 'fr', thumb: 40}, rows});
        const ns = attrs(svg, /class="p8-mc" data-cq-i="\d+" data-p8-n="(\d+)"/g).map(Number); assert.equal(ns.reduce((a, b) => a + b, 0), 7, 'chaque média une fois');
        deq(ns.sort(), [1, 2, 4], 'Tulle et Naves se chevauchent : 4 ; Lyon : 2 ; Paris : 1');
        deq(attrs(svg, />\+(\d+)</g).map(Number).sort(), [1, 3], 'badges +3 et +1');
        assert.match(svg, /data-p8-ids="[\d,]+"/); assert.match(svg, /7 médias sur la carte/);
        const only = await draw('mediamap', {o: {map: 'fr', kinds: 'photo'}, rows}); assert.equal(Number(only.match(/data-c2-total="(\d+)"/)[1]), 4, 'seulement les photos');
    });

    await t('🧊 blocs dessinés du fond vers l’avant, hauteur proportionnelle au nombre, côtés tournés vers le fond cachés', async () => {
        const rows = [['19', 40], ['87', 20], ['15', 10], ['75', 30], ['63', 5], ['33', 0]].map(([zone, n]) => ({zone, n: String(n)}));
        const svg = await draw('map3d', {o: {map: 'fr', level: 'dep'}, rows});
        const P = [...svg.matchAll(/data-p8-prism="([^"]+)" data-v="([\d.]+)" data-h="([\d.]+)" data-y="([-\d.]+)"/g)].map(m => ({id: m[1], v: Number(m[2]), h: Number(m[3]), y: Number(m[4])}));
        deq(P.map(p => p.id).sort(), ['15', '19', '63', '75', '87'], 'un bloc par zone qui a un nombre (0 : aucun)');
        for (let i = 1; i < P.length; i++) assert.ok(P[i].y >= P[i - 1].y, 'du fond vers l’avant : ' + P.map(p => p.id + '@' + p.y).join(' '));
        assert.equal(P[0].id, '75', 'Paris (au nord) dessiné en premier');
        const k = P[0].h / P[0].v; P.forEach(p => near(p.h / p.v, k, .02, 'hauteur ∝ nombre (' + p.id + ')'));
        assert.match(svg, /Échelle des hauteurs/); assert.match(svg, /data-p8-tick="40"/); const tk = svg.match(/data-p8-tick="40"[^>]*height="([\d.]+)"/); near(Number(tk[1]), 40 * k, .05, 'la barre d’échelle à la vraie hauteur');
        assert.match(svg, /class="p8-flat" transform="matrix\(/, 'le fond couché dans la même vue');
        const big = await draw('map3d', {o: {map: 'fr', level: 'dep', hScale: 2}, rows}); near(Number(big.match(/data-p8-prism="19" data-v="40" data-h="([\d.]+)"/)[1]) / Number(svg.match(/data-p8-prism="19" data-v="40" data-h="([\d.]+)"/)[1]), 2, .02, 'hauteur des blocs × 2');
        const flat = await draw('map3d', {o: {map: 'fr', level: 'dep', tilt: 20}, rows}); assert.ok(Number(flat.match(/viewBox="0 0 [\d.]+ ([\d.]+)"/)[1]) < Number(svg.match(/viewBox="0 0 [\d.]+ ([\d.]+)"/)[1]), 'vu plus bas : la carte se tasse');
        // un carré : deux côtés vus (en bas), deux cachés
        const F = P8.prismFaces([[0, 0], [10, 0], [10, 10], [0, 10]], 5); assert.equal(F.walls.length, 1, 'seul le côté de devant'); deq(F.walls[0].p.concat(F.walls[0].q).sort(), [0, 10, 10, 10].sort());
        deq(F.top, [[0, -5], [10, -5], [10, 5], [0, 5]], 'le dessus monté de la hauteur');
        const reg = await draw('map3d', {o: {map: 'fr', level: 'reg'}, rows: [{label: at('Tulle'), n: '3'}, {label: at('Limoges'), n: '2'}, {label: at('Lyon'), n: '4'}]});
        deq(attrs(reg, /data-p8-prism="([^"]+)" data-v="([\d.]+)"/g).length, 2, 'par région : Nouvelle-Aquitaine (5) et Auvergne-Rhône-Alpes (4)'); assert.match(reg, /data-v="5"/);
    });

    await t('✨ billes : plus nombreuses et plus rapides quand il y a plus de monde ; bouts des traits ; image fixe sans bille', async () => {
        const a = P8.particleSpec(10, 10), b = P8.particleSpec(1, 10), c = P8.particleSpec(10, 10, 2);
        deq([a.k, a.c, b.k, b.c, c.k], [10, 3, 2, 1, 20]); assert.ok(a.k > b.k && a.c > b.c);
        const q = [0, 0, 50, 50, 100, 0]; deq(P8.bez(q, 0), [0, 0]); deq(P8.bez(q, 1), [100, 0]); deq(P8.bez(q, .5), [50, 25]);
        deq(P8.partsAt(q, 4, 1, 0).map(p => p.map(v => Math.round(v))), [[0, 0], [25, 19], [50, 25], [75, 19]]); deq(P8.partsAt(q, 4, 1, .25).map(p => p.map(v => Math.round(v)))[0], [25, 19], 'un quart de tour plus tard');
        const s0 = K.flowanim.sample(), spec = {kind: 'flowanim', ...s0, o: {...s0.o, level: 'place'}};
        const fixed = await draw('flowanim', spec); assert.doesNotMatch(fixed, /class="p8-part"/, 'l’image fixe : pas de bille'); assert.match(fixed, /marker-end="url\(#p8f\d+m\)"/, 'des flèches');
        const flows = [...fixed.matchAll(/data-n="(\d+)" data-p8-fq="([^"]+)" data-p8-k="(\d+)" data-p8-c="(\d+)" data-p8-end="([^"]+)"/g)].map(m => ({n: Number(m[1]), q: m[2].split(' ').map(Number), k: Number(m[3]), c: Number(m[4]), end: m[5].split(' ').map(Number)}));
        assert.equal(flows.length, 11); const maxN = Math.max(...flows.map(f => f.n));
        flows.forEach(f => { const ps = P8.particleSpec(f.n, maxN); assert.equal(f.k, ps.k); assert.equal(f.c, ps.c); });
        // les bouts : le départ et l'arrivée sont les points des lieux (le trait s'arrête un peu avant, pour la flèche)
        const nodes = [...fixed.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="3.4"/g)].map(m => [Number(m[1]), Number(m[2])]);
        flows.forEach(f => { assert.ok(nodes.some(n => Math.hypot(n[0] - f.q[0], n[1] - f.q[1]) < .2), 'départ sur un lieu'); assert.ok(nodes.some(n => Math.hypot(n[0] - f.end[0], n[1] - f.end[1]) < .2), 'arrivée sur un lieu');
            assert.ok(Math.hypot(f.q[4] - f.end[0], f.q[5] - f.end[1]) <= 6 + 14 + .5, 'le trait s’arrête juste avant l’arrivée'); });
        const frame = R.svg(await K.flowanim.resolve({...J(spec), o: {...spec.o, __t: .3}}), 900);
        assert.equal((frame.match(/class="p8-part"/g) || []).length, flows.reduce((s, f) => s + f.k, 0), 'une image de l’animation : toutes les billes');
        assert.equal(Number(frame.match(/data-p8-parts="(\d+)"/)[1]), flows.reduce((s, f) => s + f.k, 0));
        await K.flowanim.resolve(spec); const fr = P8.flowFrames(spec, 400, 6); assert.equal(fr.length, 6); assert.equal(new Set(fr.map(f => f.match(/viewBox="([^"]+)"/)[1])).size, 1, 'toutes les images à la même taille');
        assert.notEqual(fr[0], fr[3], 'les billes bougent');
        assert.match(src(FILE), /ext\.animExport|E\.gif/, 'le GIF : l’encodeur de l’app'); assert.match(src(FILE), /MediaRecorder/);
        const dep = await draw('flowanim', {...s0}); assert.ok(attrs(dep, /data-p8-flow="([^"]+)"/g).every(f => /^d\S+→d\S+$/.test(f)), 'par département (outils de ➰ flowsmap)');
    });

    await t('rien n’est écrit, rien ne part en ligne (lecture seule, mode consultation compris) ; liens seulement http(s)', () => {
        const js = src(FILE); assert.doesNotMatch(js, /method:\s*['"]POST|_write'|fetch\(|XMLHttpRequest|https?:\/\/(?!creativecommons|www\.w3\.org)[a-z0-9]/);
        const php = src('lib/cartes_plus8.php'); assert.doesNotMatch(php, /INSERT |UPDATE |DELETE |curl_|file_get_contents\(\s*['"]https?:|fopen\(\s*['"]https?:/);
        assert.match(php, /cp_hidden\(/); assert.match(php, /cp8_media_hidden/);
    });

    await t('textes traduits dans les 7 premières langues (i18n-extract)', () => {
        const Xt = require('../scripts/i18n-extract.js'), B = require('../scripts/i18n-build.js');
        const LEAD = /^[\s\p{Extended_Pictographic}\p{So}\p{Sm}️‍⃣·•]+/u, TRAIL = /[\s…:▾▸→↗]+$/u;
        const has = (dict, s0) => { const s = String(s0); if (dict[s] != null) return true; const lead = (s.match(LEAD) || [''])[0], rest = s.slice(lead.length), trail = (rest.match(TRAIL) || [''])[0], core = rest.slice(0, rest.length - trail.length); return dict[rest] != null || dict[core] != null || dict[lead + core] != null; };
        for (const l of B.CORE) {
            const dict = Xt.loadDict(l), miss = [];
            Xt.tCalls(path.join(appRoot, FILE)).forEach(x => { if (!/^[a-z_0-9.]+$/.test(x.text) && dict[x.text] == null) miss.push(`${x.line} ${x.text}`); });
            Xt.textsOfFile(path.join(appRoot, FILE)).forEach(x => { if (!has(dict, x.text)) miss.push(`${x.line} « ${x.text} »`); });
            deq([...new Set(miss)], [], `${l} :\n${[...new Set(miss)].slice(0, 30).join('\n')}`);
        }
        const tsv = src('assets/i18n/src/diagramme-cartes-plus8.tsv').split('\n'); assert.equal(tsv[0].trim(), 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        tsv.slice(1).filter(l => l.trim() && !l.startsWith('#')).forEach(l => assert.equal(l.split(' ¦ ').length, 8, 'huit colonnes : ' + l.slice(0, 60)));
    });
    await t('chargé par l’app (index.php après les autres vagues, ?v=), données par api.php, exports notés', () => {
        const idx = src('index.php'); assert.match(idx, /heritage-diagram-cartes-plus8\.js\?v=\d+/);
        for (const w of ['2', '4', '5', '6']) assert.ok(idx.indexOf('heritage-diagram-cartes-plus8.js') > idx.indexOf(`heritage-diagram-cartes-plus${w}.js`), 'après la vague ' + w + ' (outils de la vague 2, flux de la vague 4)');
        assert.match(src('api.php'), /'cartes_plus8' =>/);
        for (const k of KINDS) { assert.match(src('lib/verrou.php'), new RegExp(`'${k}'`)); assert.match(src('assets/js/app-verrou.js'), new RegExp(`map_${k}:`)); }
    });
};

/* ═════ 2 et 3. Serveur, navigateur ═════ */
const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'});
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
const SEED = String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(id,name,county,state,country,latitude,longitude,admin2_code,admin4_code) VALUES
 (1,'Naves','Corrèze','Nouvelle-Aquitaine','France',45.3118,1.7521,'19','19146'),(2,'Tulle','Corrèze','Nouvelle-Aquitaine','France',45.2694,1.7680,'19','19272'),
 (3,'Seilhac','Corrèze','','France',NULL,NULL,'19','19258'),(4,'Corrèze','Corrèze','','France',NULL,NULL,'19',''),(5,'','','Limousin','France',NULL,NULL,'',''),
 (6,'France','','','France',NULL,NULL,'',''),(7,'','','','',NULL,NULL,'',''),(8,'Lamballe','Côtes-d''Armor','Bretagne','France',48.4686,-2.5172,'22','22093'),
 (9,'Digne-les-Bains','Alpes-de-Haute-Provence','','France',44.0925,6.2356,'04','04070'),(10,'Lourdes','Hautes-Pyrénées','','France',43.0947,-0.0458,'65','65286'),
 (11,'Saint-Brieuc','Côtes-d''Armor','Bretagne','France',48.5136,-2.7653,'22','22278'),(12,'Paris','Paris','','France',48.8566,2.3522,'75','75056'),(13,'Lieu secret','','','France',47.1,3.2,'58','58001')");
$pdo->exec("INSERT INTO surname_groups(id,name) VALUES(1,'MAZAUD')");
$P = [[1,'Jean','MAZAUD','male','deceased',1,0,1],[2,'Pierre','MAZAUD','male','deceased',0,0,1],[3,'Marie','LACOMBE','female','deceased',0,0,null],[4,'Antoine','DURAND','male','deceased',0,0,null],
  [5,'Rose','LACOMBES','female','deceased',0,0,null],[20,'Claire','MAZAUD','female','living',0,0,1],[21,'Paul','DURAND','male','deceased',0,1,null],[22,'Anne','LACOMBE','female','living',0,0,null]];
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private,surname_group_id) VALUES(?,?,?,?,?,?,?,?)');
foreach ($P as $r) { $ins->execute($r); }
$pdo->exec("INSERT INTO name_variants(person_id,last_name,from_year,to_year) VALUES(3,'LACOUMBE',1840,1850)");
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,2,3),(3,21,22)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,1)");
$ev = $pdo->prepare('INSERT INTO events(id,scope,person_id,family_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?,?,?)');
$E = [[1,'person',1,null,'BIRT','1890',1890,2],[2,'person',1,null,'DEAT','1960',1960,12],[3,'person',2,null,'BIRT','1860',1860,1],[4,'person',2,null,'RESI','1884',1884,3],[5,'person',2,null,'DEAT','1930',1930,2],
  [6,'person',3,null,'BIRT','1845',1845,8],[7,'family',null,1,'MARR','1866',1866,9],[8,'person',3,null,'DEAT','1935',1935,4],[9,'person',4,null,'BIRT','1850',1850,10],[10,'person',4,null,'DEAT','1890',1890,5],
  [11,'person',5,null,'BIRT','1855',1855,11],[12,'person',5,null,'DEAT','1920',1920,6],[13,'person',5,null,'RESI','1900',1900,7],[14,'person',4,null,'CENS','1880',1880,null],
  [15,'person',20,null,'BIRT','1990',1990,13],[16,'person',21,null,'BIRT','1850',1850,13],[17,'person',22,null,'BIRT','1991',1991,2],[18,'family',null,3,'MARR','2015',2015,1]];
foreach ($E as $r) { $r[4] = $t($r[4]); $ev->execute($r); }
// les médias : une vraie photo (vignette), un acte relié à un événement, une photo reliée à une fiche, une photo d'une vivante, une photo où une vivante est repérée
$im = imagecreatetruecolor(320, 200); imagefill($im, 0, 0, imagecolorallocate($im, 40, 120, 200)); imagefilledellipse($im, 160, 100, 120, 120, imagecolorallocate($im, 250, 200, 60)); imagejpeg($im, MEDIA_DIR.'/p1.jpg', 85); imagedestroy($im);
copy(MEDIA_DIR.'/p1.jpg', MEDIA_DIR.'/p8.jpg');
$pdo->exec("INSERT INTO media(id,title,media_type,filename,date_text,place_id,postcard_group) VALUES
 (1,'La ferme des MAZAUD','image','p1.jpg','1925',1,''),(2,'Acte de naissance de Marie','document','acte2.pdf','1845',NULL,''),(3,'Pierre au régiment','image','p3.jpg','1880',NULL,''),
 (4,'Claire en 1995','image','p4.jpg','1995',NULL,''),(5,'Jean et une amie','image','p5.jpg','1950',NULL,''),(6,'Papier sans lieu','document','p6.pdf','',NULL,''),
 (7,'Tulle, le pont','image','p7.jpg','1910',2,'g1'),(8,'Tulle, la cathédrale','image','p8.jpg','1912',2,'')");
$pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(2,'event',6),(3,'person',2),(4,'person',20),(5,'person',1),(8,'person',1)");
$pdo->exec("INSERT INTO media_tags(media_id,person_id) VALUES(5,20)");
$pdo->exec("INSERT INTO archive_services(name,kind,city,website_url) VALUES('Archives municipales de Lamballe','am','Lamballe','https://archives.lamballe.test/'),('Archives de Digne','am','Digne-les-Bains','javascript:alert(1)')");
// le pack « Registres en ligne » (comme Réglages → 🗂 Données l'installe)
@mkdir(SHARED_DATA_DIR.'/telech-n', 0775, true);
$pack = ['kind' => 'tn-registres', 'deps' => ['04', '22', '65'], 'fields' => ['insee', 'dep', 'commune', 'acte', 'from', 'to', 'online', 'src'], 'sources' => [],
  'rows' => [['22093','22','Lamballe','BMS',1620,1792,1,0],['22093','22','Lamballe','N',1793,1902,1,0],['04070','04','Digne-les-Bains','N',1793,1802,1,0],['04070','04','Digne-les-Bains','D',1903,1912,0,0],['65286','65','Lourdes','EC',1893,1922,0,0]]];
file_put_contents(SHARED_DATA_DIR.'/telech-n/tn-registres.json.gz', gzencode(json_encode($pack)));
echo 'ok';`;

const live = async () => {
    if (!php) { console.log('… pas de PHP : serveur et navigateur sautés'); return; }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-cp8-')); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const seed = spawnSync(php, ['-r', SEED], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    let cookie = ''; await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r.text(); });
    const get = async q => (await fetch(`${base}api.php?action=cartes_plus8&${new URLSearchParams(q)}`, {headers: {Cookie: cookie}})).json();
    try {
        await t('serveur 🎯 précision : chaque lieu classé d’après la table des lieux ; événements sans lieu comptés ; jamais un vivant', async () => {
            const r = await get({what: 'precision'}), lv = Object.fromEntries(r.rows.map(x => [x[0], x[1]]));
            deq(lv, {1: 'exact', 2: 'exact', 3: 'commune', 4: 'dep', 5: 'region', 6: 'country', 7: 'none', 8: 'exact', 9: 'exact', 10: 'exact', 11: 'exact', 12: 'exact'}, JSON.stringify(r.rows));
            assert.equal(lv[13], undefined, 'un lieu d’une vivante ou d’une fiche confidentielle : jamais');
            assert.equal(r.no_place, 1, 'le recensement sans lieu'); deq(r.counts.places, {exact: 7, commune: 1, dep: 1, region: 1, country: 1, none: 1});
            assert.equal(r.counts.events.none, 2, 'pas de lieu : le lieu vide + l’événement sans lieu');
            assert.equal(r.rows.find(x => x[0] === 2)[2], 2, 'Tulle : 2 événements (la naissance d’Anne, vivante, pas comptée)');
            assert.equal(r.rows.find(x => x[0] === 1)[2], 1, 'Naves : seulement la naissance de Pierre (le mariage de Paul et Anne : non)');
            assert.equal(r.rows.find(x => x[0] === 4)[8], '19'); assert.doesNotMatch(JSON.stringify(r), SECRET);
            const anc = await get({what: 'precision', pop: 'anc', root: 1}); assert.ok(anc.rows.every(x => [1, 2, 3, 4, 8, 9, 12].includes(x[0])), 'mes ancêtres : ' + JSON.stringify(anc.rows.map(x => x[0])));
            assert.equal((await get({what: 'nope'})).error, 'Demande inconnue.');
        });
        await t('serveur 🔤 noms et variantes : groupe, même nom, variantes notées à leur époque, même son en option ; jamais un vivant', async () => {
            const n = await get({what: 'names'}); deq(n.groups.map(g => [g.id, g.name, g.n]), [[1, 'MAZAUD', 2]], 'Claire (vivante) pas comptée'); assert.ok(n.names.some(x => x.name === 'LACOMBE' && x.n === 1));
            const g = await get({what: 'variants', group: 1}); deq([...new Set(g.rows.map(x => x[0]))].sort(), [1, 2]); assert.ok(g.rows.every(x => x[3] === 'MAZAUD')); assert.equal(g.name, 'MAZAUD');
            const v = await get({what: 'variants', name: 'Lacombe'}), form = id => v.rows.find(x => x[1] === id)?.[3];
            assert.equal(form(8), 'LACOUMBE', 'en 1845 : la variante notée (1840-1850)'); assert.equal(form(9), 'LACOMBE', 'en 1866 : le nom de la fiche'); assert.equal(form(4), 'LACOMBE');
            assert.ok(!v.rows.some(x => x[0] === 22 || x[0] === 5), 'ni Anne (vivante) ni Rose (autre orthographe) sans l’option'); assert.equal(v.persons, 1);
            const ph = await get({what: 'variants', name: 'Lacombe', phon: '1'}); assert.ok(ph.rows.some(x => x[0] === 5 && x[3] === 'LACOMBES'), 'même son : LACOMBES ajouté'); assert.ok(!ph.rows.some(x => x[0] === 22));
            assert.doesNotMatch(JSON.stringify([g, v, ph]), SECRET);
            assert.match((await get({what: 'variants'})).error, /Choisis un groupe de noms/);
        });
        await t('serveur 🏛 archives : en ligne, en partie, pas en ligne d’après le pack ; sinon « inconnu » ; liens AD, municipales (http seulement), FranceArchives', async () => {
            const r = await get({what: 'archives'}), by = id => r.rows.find(x => x.id === id);
            assert.equal(r.pack.registres, true); deq(r.pack.deps, ['04', '22', '65']);
            assert.equal(by(8).status, 'online'); deq(by(8).online, [[1620, 1902]]); deq(by(8).missing, []);
            assert.equal(by(9).status, 'partial'); deq(by(9).online, [[1793, 1802]]); deq(by(9).missing, [[1903, 1912]]);
            assert.equal(by(10).status, 'offline'); deq(by(10).missing, [[1893, 1922]]);
            assert.equal(by(11).status, 'unknown', 'Saint-Brieuc : département couvert, commune absente de la liste → inconnu'); assert.equal(by(12).status, 'unknown', 'Paris : pas dans le pack → inconnu');
            assert.equal(by(2).status, 'unknown'); assert.equal(r.counts.online, 1); assert.equal(r.counts.partial, 1); assert.equal(r.counts.offline, 1);
            assert.match(by(12).ad.name, /Paris/); assert.match(by(12).ad.url, /^https:\/\//, 'AD : la page de l’app (lien seulement)');
            deq(by(8).am, {name: 'Archives municipales de Lamballe', url: 'https://archives.lamballe.test/'}); assert.equal(by(9).am.url, '', 'un lien javascript: est refusé');
            assert.equal(by(8).fa, 'https://francearchives.gouv.fr/fr/search?q=Lamballe');
            assert.ok(!r.rows.some(x => x.id === 13), 'le lieu d’une vivante : jamais'); assert.doesNotMatch(JSON.stringify(r), SECRET);
            fs.renameSync(path.join(dir, 'telech-n', 'tn-registres.json.gz'), path.join(dir, 'telech-n', 'x.gz'));
            try { const n = await get({what: 'archives'}); assert.equal(n.pack.registres, false); assert.ok(n.rows.every(x => x.status === 'unknown'), 'sans le pack : tout reste inconnu'); }
            finally { fs.renameSync(path.join(dir, 'telech-n', 'x.gz'), path.join(dir, 'telech-n', 'tn-registres.json.gz')); }
        });
        await t('serveur 🖼 médias : à leur lieu (le sien, l’événement, la personne) ; vignette data: ; un média d’une vivante jamais montré', async () => {
            const r = await get({what: 'media'}), by = id => r.rows.find(x => x[0] === id);
            deq(by(1).slice(1, 4), [1, 'media', 'photo'], 'le lieu du média'); deq(by(2).slice(1, 4), [8, 'event', 'act'], 'le lieu de l’événement relié ; « Acte de naissance » : un acte');
            deq(by(3).slice(1, 3), [1, 'person'], 'le lieu de naissance de la personne reliée'); deq(by(7).slice(1, 4), [2, 'media', 'postcard']);
            assert.equal(by(4), undefined, 'photo d’une vivante'); assert.equal(by(5), undefined, 'une vivante repérée sur la photo'); assert.equal(r.hidden_media, 2);
            assert.equal(by(6), undefined); assert.equal(r.no_place, 1, 'le papier sans lieu');
            assert.match(by(1)[8], /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/, 'la vignette mise dans la réponse'); assert.ok(by(1)[8].length < 13000);
            assert.equal(by(3)[8], '', 'pas de fichier : pas de vignette'); assert.doesNotMatch(JSON.stringify(r), SECRET);
            const ph = await get({what: 'media', kinds: 'photo'}); assert.ok(ph.rows.every(x => x[3] === 'photo'));
        });
        await t('serveur 🧊 zones et ✨ flux : sans vivant', async () => {
            const z = await get({what: 'zones'}); assert.ok(z.rows.length >= 6); assert.ok(!z.rows.some(x => x[0] === 13)); assert.equal(z.rows.find(x => x[0] === 2)[1], 2);
            const f = await get({what: 'flows'}); deq(f.rows.find(x => x[0] === 1).slice(1, 3), [2, 12]); assert.ok(!f.rows.some(x => [20, 21, 22].includes(x[0]))); assert.doesNotMatch(JSON.stringify([z, f]), SECRET);
        });

        let chromium = null; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) {} }
        if (!chromium) { console.log('… pas de Playwright : navigateur sauté'); return; }
        const browser = await chromium.launch();
        const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, name + '.png')}); } };
        const closeAll = p => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); }));
        const EXPECT = {precisionmap: 'À préciser', variantsmap: 'MAZAUD', archivesmap: 'Inconnu', mediamap: 'médias sur la carte', map3d: 'Échelle des hauteurs', flowanim: 'flux dessiné'}; // « 1 flux dessiné » ou « 3 flux dessinés »
        try {
            for (const [label, opts, dark] of [['1440 px, clair', {viewport: {width: 1440, height: 900}}, false], ['390 px, clair', {viewport: {width: 390, height: 844}}, false], ['1440 px, sombre', {viewport: {width: 1440, height: 900}, colorScheme: 'dark'}, true]]) {
                const ctx = await browser.newContext({...opts, acceptDownloads: true}), p = await ctx.newPage(), tag = label.replace(/\W+/g, '-'), errors = [], posts = [], outside = [];
                p.on('pageerror', e => errors.push(e.message));
                p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
                p.on('request', rq => { if (rq.method() === 'POST') posts.push(rq.url()); });
                await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => { outside.push(r.request().url()); return r.abort(); }); // rien d'Internet
                await p.goto(base);
                await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramCartesPlus8 && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramGraphique, null, {timeout: 30000});
                if (dark) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
                const noSide = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté');

                await t(`galerie « Nouveau diagramme » : les six cartes dans Cartes, vignettes dessinées (${label})`, async () => {
                    await p.evaluate(() => { window.LCNDA_EXT.diagramsInternals.chooseType(); });
                    await p.waitForSelector('dialog.h-dg-gallery[open] .h-dg-tile');
                    await p.waitForSelector('.h-dg-gallery[data-dg-ready]', { state: 'attached', timeout: 30000 }); // ⚡ toutes les vignettes dessinées (elles arrivent après l’ouverture : heritage-diagrams.js)
                    await p.waitForFunction(() => !document.querySelector('dialog.h-dg-gallery [data-geo-wait]'), null, {timeout: 30000});
                    const tiles = await p.$$eval('dialog.h-dg-gallery .h-dg-tile', els => els.map(e => ({text: e.textContent, map: !!e.querySelector('svg [data-geo-map]'), group: e.closest('.h-dg-tiles')?.previousElementSibling?.textContent})));
                    for (const k of KINDS) { const tl = tiles.find(x => x.text.includes(LABELS[k])); assert.ok(tl, k + ' dans la galerie'); assert.ok(tl.map, k + ' : vignette dessinée'); assert.equal(tl.group, 'Cartes', k); }
                    await noSide();
                    if (SHOTS) { await p.evaluate(() => [...document.querySelectorAll('dialog.h-dg-gallery .h-dg-tile')].find(x => x.textContent.includes('Précision des lieux'))?.scrollIntoView()); await shot(p, `galerie-${tag}`); }
                    await closeAll(p);
                });
                for (const k of KINDS) {
                    await t(`${k} : exemple, « Depuis l’app » (Graphique ≥ 2 choix), sans vivant (${label})`, async () => {
                        await closeAll(p); await p.evaluate(kind => { window.LCNDA_EXT.openDiagramEditor(null, {kind}); }, k);
                        await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg [data-geo-map]', {timeout: 30000});
                        await noSide(); await shot(p, `${k}-exemple-${tag}`);
                        await p.click('[data-dg-tab="app"]'); await p.waitForSelector('[data-cq-go]');
                        assert.ok(await p.$$eval('[data-dgg] option', x => x.length) >= 3, '« Graphique » : au moins deux départs');
                        if (k === 'variantsmap') await p.waitForFunction(() => [...document.querySelectorAll('[data-cq="name"] option')].some(o => o.value === 'g1'), null, {timeout: 10000});
                        await p.click('[data-cq-go]');
                        await p.waitForFunction(() => !document.querySelector('[data-cq-msg]') || /✓|⚠️/.test(document.querySelector('[data-cq-msg]').textContent), null, {timeout: 20000});
                        const msg = await p.evaluate(() => document.querySelector('[data-cq-msg]')?.textContent || '✓ onglet Données'); assert.match(msg, /^✓/, msg);
                        await p.waitForFunction(w => (document.querySelector('[data-dg-preview]')?.innerHTML || '').includes(w) && document.querySelector('[data-dg-preview] svg [data-geo-map]'), EXPECT[k], {timeout: 20000})
                            .catch(async () => { throw new Error('attendu « ' + EXPECT[k] + ' » : ' + (await p.$eval('[data-dg-preview]', e => e.textContent.slice(0, 400)))); });
                        // le dessin des données prises (et plus l'exemple, qui a aussi des noms) : une ligne de la base dans le dessin
                        if (k === 'mediamap') await p.waitForFunction(() => /La ferme des MAZAUD/.test(document.querySelector('[data-dg-preview]')?.innerHTML || ''), null, {timeout: 20000});
                        if (k === 'archivesmap') await p.waitForFunction(() => document.querySelectorAll('.p8-arch-list a').length >= 3, null, {timeout: 20000}).catch(() => {});
                        const svg = await p.$eval('[data-dg-preview]', e => e.innerHTML); assert.doesNotMatch(svg, SECRET, 'ni vivant ni fiche confidentielle');
                        if (k === 'mediamap') assert.match(svg, /<image href="data:image\/jpeg;base64,/, 'la vraie vignette dans le dessin');
                        if (k === 'archivesmap') {
                            const links = await p.$$eval('.p8-arch-list a', as => as.map(a => [a.getAttribute('href'), a.target, a.rel]));
                            assert.ok(links.length >= 3, JSON.stringify(links)); assert.ok(links.every(([h, tg, rel]) => /^https?:\/\//.test(h) && tg === '_blank' && /noopener/.test(rel)), 'liens ↗ http(s), dans le navigateur');
                            assert.ok(links.some(([h]) => h === 'https://archives.lamballe.test/')); assert.ok(!links.some(([h]) => /javascript:/i.test(h)));
                            assert.match(await p.$eval('.p8-arch-list', e => e.textContent), /Lamballe — En ligne/);
                        }
                        await noSide(); await shot(p, `${k}-app-${tag}`);
                        await p.click('[data-dg-tab="opts"]'); await p.waitForSelector('[data-opt]');
                        const sels = await p.$$eval('select[data-opt]', x => { const mk = new Set((window.LCNDA_EXT.diagramCartes.mapOpts?.() || []).map(o => o.k)); return x.filter(s => !mk.has(s.dataset.opt)).map(s => [s.dataset.opt, s.options[0]?.value, s.value]); });
                        for (const [o, first, v] of sels) if (!['placeLabels', 'legend', 'level', 'kinds'].includes(o)) assert.equal(v, first, `${o} : l’option conseillée réglée au départ`);
                        await closeAll(p);
                    });
                }
                await t(`les six cartes : SVG valides qui s’ouvrent comme une image (export) (${label})`, async () => {
                    const bad = await p.evaluate(async kinds => { const R0 = window.LCNDA_EXT.diagramRender, out = [];
                        for (const k of kinds) { const sp = {kind: k, ...R0.KINDS[k].sample()}, svg = R0.svg(await R0.KINDS[k].resolve(sp), 900);
                            if (!/data-geo-map/.test(svg)) out.push(k + ' : pas de carte'); if (/data-geo-wait/.test(svg)) out.push(k + ' : en attente');
                            if (new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('parsererror')) out.push(k + ' : XML');
                            if (!await new Promise(ok => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = URL.createObjectURL(new Blob([svg], {type: 'image/svg+xml'})); })) out.push(k + ' : image'); }
                        return out; }, KINDS);
                    deq(bad, []);
                });
                if (label.startsWith('1440 px, clair')) {
                    await t(`✨ l’aperçu s’anime (billes qui bougent, ⏯ arrête), l’export fixe n’a pas de bille (${label})`, async () => {
                        await closeAll(p); await p.evaluate(() => { window.LCNDA_EXT.openDiagramEditor(null, {kind: 'flowanim'}); });
                        await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg [data-geo-map]', {timeout: 30000});
                        await p.waitForSelector('dialog.h-dg-dlg[open] .p8-live circle', {timeout: 10000});
                        const n = await p.evaluate(() => ({live: document.querySelectorAll('[data-dg-preview] .p8-live circle').length, want: [...document.querySelectorAll('[data-dg-preview] [data-p8-k]')].reduce((s, e) => s + Number(e.getAttribute('data-p8-k')), 0)}));
                        assert.equal(n.live, n.want, 'une bille par place prévue');
                        const pos = () => p.$eval('[data-dg-preview] .p8-live circle', c => c.getAttribute('cx') + ',' + c.getAttribute('cy'));
                        const a = await pos(); await p.waitForTimeout(400); const b = await pos(); assert.notEqual(a, b, 'les billes bougent');
                        await p.click('dialog.h-dg-dlg[open] [data-p8-play]'); const c0 = await pos(); await p.waitForTimeout(300); assert.equal(await pos(), c0, '⏸ : arrêtées');
                        assert.equal(await p.$eval('[data-p8-play]', e => e.getAttribute('aria-pressed')), 'false');
                        const fixed = await p.evaluate(async () => { const R0 = window.LCNDA_EXT.diagramRender, s = {kind: 'flowanim', ...R0.KINDS.flowanim.sample()}; return R0.svg(await R0.KINDS.flowanim.resolve(s), 900); });
                        assert.doesNotMatch(fixed, /class="p8-part"|p8-live/); assert.match(fixed, /data-p8-parts="0"/); assert.match(fixed, /marker-end/);
                        const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 60000}), p.click('dialog.h-dg-dlg[open] [data-p8-gif]')]);
                        const buf = fs.readFileSync(await dl.path()); assert.equal(buf.slice(0, 6).toString(), 'GIF89a'); assert.match(dl.suggestedFilename(), /\.gif$/);
                        await closeAll(p);
                    });
                    await t(`✨ GIF et vidéo WebM fabriqués dans le navigateur (en-têtes, nombre d’images) (${label})`, async () => {
                        const r = await p.evaluate(async () => { const R0 = window.LCNDA_EXT.diagramRender, P = window.LCNDA_EXT.diagramCartesPlus8.P8;
                            const s = await R0.KINDS.flowanim.resolve({kind: 'flowanim', ...R0.KINDS.flowanim.sample()});
                            const gif = new Uint8Array(await (await P.flowGif(s, {width: 320, n: 6})).arrayBuffer());
                            let gce = 0; for (let i = 0; i + 3 < gif.length; i++) if (gif[i] === 0x21 && gif[i + 1] === 0xF9 && gif[i + 2] === 4) gce++;
                            const v = await P.flowVideo(s, {width: 320, n: 6, turns: 1}), vb = new Uint8Array(await v.blob.arrayBuffer());
                            return {head: String.fromCharCode(...gif.slice(0, 6)), last: gif[gif.length - 1], w: gif[6] | (gif[7] << 8), gce, vext: v.ext, vhead: [...vb.slice(0, 4)], vsize: vb.length}; });
                        assert.equal(r.head, 'GIF89a'); assert.equal(r.last, 0x3B, 'fin du GIF'); assert.equal(r.w, 320); assert.ok(r.gce >= 6, 'au moins 6 images : ' + r.gce);
                        assert.equal(r.vext, 'webm'); deq(r.vhead, [0x1A, 0x45, 0xDF, 0xA3], 'en-tête WebM (EBML)'); assert.ok(r.vsize > 1000, 'vidéo : ' + r.vsize);
                    });
                    await t(`🖼 un clic sur une vignette ouvre la visionneuse ; 🎯 un clic sur un lieu « à préciser » l’ouvre (${label})`, async () => {
                        await closeAll(p); await p.evaluate(() => { const s = window.LCNDA_EXT.diagramRender.KINDS.mediamap.sample(); s.rows = [{label: 'Naves 45.3118, 1.7521', kind: 'photo', title: 'La ferme', mid: '1', file: 'p1.jpg', type: 'image'}]; window.LCNDA_EXT.openDiagramEditor(null, {spec: {kind: 'mediamap', ...s}}); });
                        await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] .p8-mc', {timeout: 30000});
                        await p.waitForTimeout(800); // l'aperçu se redessine une fois les fonds chargés
                        await p.click('dialog.h-dg-dlg[open] [data-dg-preview] .p8-mc');
                        await p.waitForFunction(() => document.getElementById('lightbox')?.open || (window.LCNDA_APP.state.lightboxMedia || []).some(m => m.filename === 'p1.jpg'), null, {timeout: 10000});
                        await closeAll(p);
                        await p.evaluate(() => { window.LCNDA_EXT.openDiagramEditor(null, {spec: {kind: 'precisionmap', o: {map: 'fr'}, rows: [{label: 'Corrèze', level: 'dep', dep: '19', n: '3', id: 4}]}}); });
                        await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] [data-cq-i]', {timeout: 30000});
                        await p.waitForTimeout(800);
                        await p.click('dialog.h-dg-dlg[open] [data-dg-preview] g[data-cq-d] > g[data-cq-i]');
                        await p.waitForFunction(() => window.LCNDA_APP.state.graphMode === 'place_monograph' && Number(window.LCNDA_APP.state.graphPlaceMonograph?.id) === 4, null, {timeout: 10000});
                        await closeAll(p); await p.goto(base); // de retour sur la page de départ
                        await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramCartesPlus8 && window.LCNDA_EXT?.openDiagramEditor, null, {timeout: 30000});
                    });
                    await t(`mode consultation : les cartes se dessinent, rien n’est écrit (${label})`, async () => {
                        await p.evaluate(() => document.body.classList.add('is-kiosk')); posts.length = 0;
                        for (const k of ['archivesmap', 'mediamap']) {
                            await closeAll(p); await p.evaluate(kind => { window.LCNDA_EXT.openDiagramEditor(null, {kind}); }, k);
                            await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg [data-geo-map]', {timeout: 30000});
                            await p.click('dialog.h-dg-dlg[open] [data-dg-tab="app"]'); await p.waitForSelector('dialog.h-dg-dlg[open] [data-cq-go]'); await p.click('dialog.h-dg-dlg[open] [data-cq-go]');
                            await p.waitForFunction(() => /✓|⚠️/.test(document.querySelector('[data-cq-msg]')?.textContent || '✓'), null, {timeout: 20000});
                        }
                        deq(posts.filter(u => !/access_note|kiosk|ping|heartbeat|log_js/.test(u)), [], 'aucune écriture');
                        await closeAll(p); await p.evaluate(() => document.body.classList.remove('is-kiosk'));
                    });
                }
                await t(`aucune erreur JavaScript, aucun appel hors de l’ordinateur (${label})`, () => { deq(errors, []); deq(outside.filter(u => /cartes|francearchives|archives/.test(u)), [], 'rien vers les sites d’archives'); });
                await ctx.close();
            }
        } finally { await browser.close(); }
    } finally { proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};

(async () => {
    await sandbox();
    if (!process.env.P8_NOLIVE) try { await live(); } catch (e) { failed++; console.error('✗ serveur / navigateur', e); }
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ Cartes vague 8 : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
