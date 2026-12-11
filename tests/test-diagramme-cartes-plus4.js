'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🗺️ Six cartes de plus, vague 4 (assets/js/heritage-diagram-cartes-plus4.js, lib/cartes_plus4.php) :
 *     node tests/test-diagramme-cartes-plus4.js        (captures : SHOTS=dossier node tests/test-diagramme-cartes-plus4.js)
 *  1. Bac à sable (vm) : les six sortes rangées dans Cartes ; 💍 un trait par couple qui a ses deux lieux, distance médiane par siècle ;
 *     ⏱ anneaux proportionnels à la vitesse (à pied, à cheval, diligence selon l'époque, pas de train avant 1842), rayon dessiné
 *     ∝ distance, routes de poste de 1810 (Dijkstra) ; 🏛 un lieu dans le bon pays selon l'année (Savoie 1860, Alsace-Moselle
 *     1871-1918), carte ancienne avant 1816, rien d'inventé hors des années couvertes ; 🛡 couleurs et comptes par niveau, lieux
 *     fragiles ; ➰ flux additionnés zone à zone, épaisseur ∝ nombre, le reste compté ; 🎞 images année par année ; le fond de
 *     ⚙️ Personnaliser passe par drawBase ; textes traduits (en, es, de, it, pt, pl, nl) ; rien d'écrit, rien en ligne ;
 *  2. serveur (base neuve, familles inventées MAZAUD, LACOMBE, DURAND) : cartes_plus4 (mariages, lieux, événements, solidité, flux),
 *     jamais un vivant ni une fiche confidentielle ;
 *  3. navigateur (Playwright ; sinon sauté) à 1440 px, 390 px et en sombre : les six vignettes dans la galerie (Cartes), chaque carte
 *     dessinée depuis l'exemple puis « Depuis l'app », menu « Graphique », export SVG valide ; GIF animé et vidéo WebM (en-têtes) ;
 *     mode consultation ; pas de défilement de côté ; aucune erreur JavaScript.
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
const FILE = 'assets/js/heritage-diagram-cartes-plus4.js';
const KINDS = ['marriagemap', 'traveltime', 'bordermap', 'certaintymap', 'flowsmap', 'animmap'];
const LABELS = {marriagemap: 'Carte des mariages', traveltime: 'Temps de trajet de l’époque', bordermap: 'Avec les frontières de l’époque', certaintymap: 'Carte de la certitude', flowsmap: 'Flux regroupés', animmap: 'Carte animée'};
const SECRET = /Claire MAZAUD|Paul DURAND|Anne VIALLE/;
const J = x => JSON.parse(JSON.stringify(x)), deq = (a, b, m) => assert.deepEqual(J(a), J(b), m); // les valeurs du bac à sable viennent d’un autre « monde » JavaScript
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg} : ${a} ≠ ${b}`);

/* ═════ 1. Bac à sable ═════ */
const readF = url => fs.readFileSync(path.join(appRoot, String(url).split('?')[0]));
const sb = {window: {}, console, setTimeout, clearTimeout, performance, TextDecoder, Response, Blob, DecompressionStream, Intl, Math, JSON,
    fetch: async url => { const b = readF(url); return {ok: true, json: async () => JSON.parse(b.toString('utf8')), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)}; }};
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-cartes-plus2.js', 'heritage-diagram-fond-carte.js', 'heritage-diagram-cartes-plus4.js']) vm.runInContext(src('assets/js/' + f), sb, {filename: f});
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, P4 = ext.diagramCartesPlus4, K = R.KINDS;
const gz = f => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(appRoot, f))));
const MC = require('../assets/js/heritage-monde-contexte.js'), CT = require('../assets/js/heritage-chateaux-territoires.js');
ext.mondeContexte = {...MC, load: async () => MC.prepare(gz('assets/data/monde-frontieres.json.gz'))};
ext.chateauxTerritoires = {...CT, loadMaps: async () => CT.prepareMaps(gz('assets/data/territoires/territoires-cartes.json.gz'))};
ext.lotOCore = require('../assets/js/app-lot-o-core.js');
ext.lotOPoste = {load: async () => gz('assets/data/lo-poste.json.gz')};
const PL = {Tulle: [45.2694, 1.768], Naves: [45.3118, 1.7521], Brive: [45.159, 1.533], Paris: [48.8566, 2.3522], 'Chambéry': [45.5646, 5.9178], Nice: [43.7102, 7.262], Strasbourg: [48.5734, 7.7521], Metz: [49.1193, 6.1757], Seilhac: [45.3667, 1.7167], Limoges: [45.8336, 1.2611], Lyon: [45.764, 4.8357]};
const at = n => `${n} ${PL[n][0]}, ${PL[n][1]}`;
const KMf = (a, b) => { const [la1, lo1] = PL[a], [la2, lo2] = PL[b], R0 = 6371, d1 = (la2 - la1) * Math.PI / 180, d2 = (lo2 - lo1) * Math.PI / 180; const x = Math.sin(d1 / 2) ** 2 + Math.cos(la1 * Math.PI / 180) * Math.cos(la2 * Math.PI / 180) * Math.sin(d2 / 2) ** 2; return 2 * R0 * Math.asin(Math.min(1, Math.sqrt(x))); };
const draw = async (kind, spec, W = 900) => R.svg(await K[kind].resolve({kind, ...spec}), W);
const attrs = (svg, re) => [...svg.matchAll(re)].map(m => m[1]);

const sandbox = async () => {
    await t('les six sortes sont rangées dans Graphiques → Cartes (exemple, réglages, « Depuis l’app », source)', () => {
        for (const k of KINDS) {
            const kind = K[k]; assert.ok(kind, k); assert.equal(kind.group, 'Cartes', k); assert.ok(kind.icon && kind.label && typeof kind.render === 'function', k);
            assert.ok(kind.label.startsWith(LABELS[k]), `${k} : ${kind.label}`);
            assert.ok(kind.options.length >= 8 && kind.options[0].k === 'rec', k + ' : réglages, l’option conseillée en tête');
            assert.ok(kind.fromApp?.html && kind.fromApp?.bind, k + ' : Depuis l’app'); assert.ok(kind.logExport, k + ' : export noté dans « Qui a vu quoi »');
            const s = kind.sample(); assert.ok(s.rows.length >= 10, k + ' : exemple'); assert.match(s.o.source, /Exemple inventé/);
            assert.doesNotMatch(JSON.stringify(s), /\b(?!MAZAUD|LACOMBE|DURAND)[A-Z]{4,}\b(?=")/, k + ' : seulement les familles inventées');
            assert.ok(P4.PRESETS[k].length >= 2, k + ' : au moins deux points de départ « Graphique »');
        }
    });
    await t('chaque carte passe par drawBase : le fond de ⚙️ Personnaliser (aucun fond) s’applique, SVG sans attente', async () => {
        for (const k of KINDS) {
            const s0 = K[k].sample(), svg = await draw(k, {...s0, o: {...s0.o, mapBg: 'none'}});
            assert.match(svg, /data-geo-map/, k); assert.match(svg, /data-map-bg="none"/, k + ' : fond « aucun »');
            assert.doesNotMatch(svg, /data-geo-wait|data-p4-wait/, k + ' : rien en attente');
            assert.doesNotMatch(svg, /<script|javascript:/i, k);
        }
    });
    await t('les textes venus des données sont échappés', async () => {
        const svg = await draw('certaintymap', {o: {map: 'fr'}, rows: [{label: '<b>Tulle</b> 45.27, 1.77', level: 'proved', what: '"><script>x</script>'}, {label: 'Tulle 45.27, 1.77', level: 'unsourced'}]});
        assert.doesNotMatch(svg, /<b>Tulle|<script>x/); assert.match(svg, /&lt;b&gt;Tulle/);
    });

    await t('💍 un trait par couple qui a ses deux lieux, couleur par siècle, distance médiane par siècle', async () => {
        const rows = [['Tulle', 'Naves', 1712], ['Tulle', 'Tulle', 1745], ['Tulle', 'Brive', 1760], ['Naves', 'Paris', 1815], ['Brive', 'Limoges', 1830], ['Seilhac', '', 1840], ['Paris', 'Lyon', 1905]]
            .map(([a, b, y], i) => ({from: a ? at(a) : '', to: b ? at(b) : '', date: String(y), husband: 'Jean MAZAUD ' + i, wife: 'Marie LACOMBE ' + i}));
        const svg = await draw('marriagemap', {o: {map: 'fr'}, rows});
        const couples = attrs(svg, /data-p4-couple="(\d+)"/g); deq(couples.map(Number).sort((a, b) => a - b), [0, 1, 2, 3, 4, 6], 'un trait (ou un anneau) par couple avec ses deux lieux');
        assert.match(svg, /<circle data-p4-couple="1" data-km="0"/, 'même village : un anneau');
        const cents = attrs(svg, /data-p4-couple="\d+" [^>]*data-c="(\d+)"/g); deq([...new Set(cents)].sort(), ['1700', '1800', '1900']);
        const colors = attrs(svg, /<path data-p4-couple="\d+" [^>]*data-c="1700" d="[^"]*" fill="none" stroke="(#[0-9a-f]{6})"/g); assert.equal(new Set(colors).size, 1, 'une couleur par siècle');
        const S = P4.marriageStats(P4.couplesOf({rows}, l => (l ? (() => { const m = l.match(/(-?[\d.]+), (-?[\d.]+)$/); return m ? [Number(m[2]), Number(m[1]), l] : null; })() : null)));
        deq(S.map(s => [s.c, s.n, s.same]), [[1700, 3, 1], [1800, 2, 0], [1900, 1, 0]]);
        near(S[0].median, KMf('Tulle', 'Naves'), .01, 'XVIIIe : la médiane de 0, Tulle–Naves, Tulle–Brive'); near(S[1].median, (KMf('Naves', 'Paris') + KMf('Brive', 'Limoges')) / 2, .01, 'XIXe : deux couples');
        assert.match(svg, /Jusqu’où on allait chercher son conjoint/); assert.ok(svg.includes(`18e siècle : ${String(Math.round(KMf('Tulle', 'Naves') * 10) / 10).replace('.', ',')} km · 3 couples · 33 % dans le même village`), 'le résumé du XVIIIe siècle');
        assert.match(svg, /1 couple sans les deux lieux : pas dessinés/);
        const one = R.svg(K.marriagemap.time.at({kind: 'marriagemap', o: {map: 'fr'}, rows}, 1820), 900);
        deq(attrs(one, /data-p4-couple="(\d+)"/g).map(Number).sort(), [3, 4], '▶ un siècle à la fois');
        const hide = await draw('marriagemap', {o: {map: 'fr', same: 'hide'}, rows}); assert.ok(!attrs(hide, /data-p4-couple="(\d+)"/g).includes('1'), 'même village caché (gardé dans le résumé)'); assert.match(hide, /33 % dans le même village/);
    });

    await t('⏱ anneaux : distance = vitesse × temps, à pied, à cheval, diligence selon l’époque, pas de train avant 1842', async () => {
        const walk = P4.ringsOf({mode: 'walk', year: 1800}), horse = P4.ringsOf({mode: 'horse', year: 1800});
        deq(walk.rings.map(r => r.h), [1, 5, 10, 20, 40], '1 h, ½ journée, 1 journée, 2 jours, 4 jours');
        deq(walk.rings.map(r => r.km), [4.5, 22.5, 45, 90, 180]);
        horse.rings.forEach((r, i) => near(r.km / walk.rings[i].km, 8 / 4.5, 1e-9, 'à cheval : ∝ vitesse'));
        assert.equal(P4.ringsOf({mode: 'coach', year: 1700}).speed, 5); assert.equal(P4.ringsOf({mode: 'coach', year: 1830}).speed, 9.5);
        const tr = P4.ringsOf({mode: 'train', year: 1830}); assert.equal(tr.fallback, 'coach', 'pas de train en 1830 : la diligence'); assert.equal(P4.ringsOf({mode: 'train', year: 1880}).speed, 45);
        assert.equal(P4.ringsOf({mode: 'walk', year: 1800, dayHours: 8}).rings[2].km, 36, 'une journée de 8 h');
        const s0 = K.traveltime.sample(), svgW = await draw('traveltime', {...s0, o: {...s0.o, mode: 'walk'}}), svgH = await draw('traveltime', {...s0, o: {...s0.o, mode: 'horse'}});
        deq(attrs(svgW, /data-p4-ring="\d" data-km="([\d.]+)"/g).map(Number).sort((a, b) => a - b), [4.5, 22.5, 45, 90, 180]);
        deq(attrs(svgH, /data-p4-ring="\d" data-km="([\d.]+)"/g).map(Number).sort((a, b) => a - b), [8, 40, 80, 160, 320]);
        // le rayon dessiné : proportionnel à la distance (même carte)
        const radius = (svg, i) => { const d = svg.match(new RegExp(`data-p4-ring="${i}"[^>]*d="([^"]+)"`))[1], P = [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])]); const cx = P.reduce((s, p) => s + p[0], 0) / P.length, cy = P.reduce((s, p) => s + p[1], 0) / P.length; return P.reduce((s, p) => s + Math.hypot(p[0] - cx, p[1] - cy), 0) / P.length; };
        near(radius(svgW, 2) / radius(svgW, 1), 2, .05, '1 journée = 2 × ½ journée'); near(radius(svgW, 3) / radius(svgW, 2), 2, .05, '2 jours = 2 × 1 journée');
        assert.match(svgW, /À vol d’oiseau, approximatif : 4,5 km\/h/); assert.match(svgW, /Départ : Tulle/);
        const naves = svgW.match(/<circle class="p4-tt" data-h="([\d.]+)"[^>]*><title>Naves/); near(Number(naves[1]), KMf('Tulle', 'Naves') / 4.5, .02, 'Naves : km / vitesse');
        const train = await draw('traveltime', {...s0, o: {...s0.o, mode: 'train', year: 1830}}); assert.match(train, /Pas de train en 1830/);
    });
    await t('⏱ par les relais de poste (1810) : les routes de l’année et le plus court chemin ; rien après 1850', async () => {
        const s0 = K.traveltime.sample(), rows = [...s0.rows, {label: at('Paris'), n: '1'}];
        const svg = await draw('traveltime', {...s0, rows, o: {...s0.o, mode: 'poste', year: 1810}});
        assert.match(svg, /data-p4-road="\d"/, 'routes de poste dessinées'); assert.match(svg, /Par les routes de poste de 1810/); assert.match(svg, /ODbL/);
        const paris = Number(svg.match(/<circle class="p4-tt" data-h="([\d.]+)"[^>]*><title>Paris/)[1]); assert.ok(paris > 20 && paris < 70, 'Tulle → Paris en poste : ' + paris + ' h');
        assert.ok(paris < KMf('Tulle', 'Paris') / 4.5, 'plus vite qu’à pied : ' + paris);
        const late = await draw('traveltime', {...s0, o: {...s0.o, mode: 'poste', year: 1900}}); assert.match(late, /Pas de routes de poste connues en 1900/); assert.doesNotMatch(late, /data-p4-road/);
    });

    await t('🏛 le bon pays selon l’année : Savoie et Nice sardes avant 1860, Alsace-Moselle allemande de 1871 à 1918', async () => {
        await P4.loadBorders();
        const terr = (n, y) => P4.territoryOf(PL[n][1], PL[n][0], y)?.name || null;
        assert.match(terr('Chambéry', 1850), /Sardaigne/); assert.equal(terr('Chambéry', 1870), 'France');
        assert.match(terr('Nice', 1855), /Sardaigne/); assert.equal(terr('Nice', 1865), 'France');
        assert.equal(terr('Strasbourg', 1869), 'France'); assert.match(terr('Strasbourg', 1880), /Empire allemand/); assert.equal(terr('Strasbourg', 1925), 'France'); assert.match(terr('Metz', 1900), /Empire allemand/);
        assert.equal(terr('Tulle', 1820), 'France');
        const old = P4.territoryOf(PL['Chambéry'][1], PL['Chambéry'][0], 1710); assert.equal(old.src, 'maps'); assert.equal(old.year, 1700, 'la carte ancienne la plus proche avant'); assert.match(old.name, /Sardinia|Savoy/);
        assert.equal(P4.territoryOf(1.77, 45.27, 2100), null, 'après 2019 : rien'); assert.equal(P4.territoryOf(1.77, 45.27, -50), null, 'avant l’an 1 : rien');
        const rows = [['Chambéry', 1850], ['Nice', 1855], ['Tulle', 1852], ['Strasbourg', 1880]].map(([p, y]) => ({label: at(p), date: String(y), what: 'naissance'}));
        const s1850 = await draw('bordermap', {o: {map: 'eu', year: 1850, window: 'all'}, rows});
        deq(attrs(s1850, /class="p4-bev" data-terr="([^"]*)"/g).sort(), ['France', 'France', 'Royaume de Sardaigne (Piémont)', 'Royaume de Sardaigne (Piémont)']);
        assert.match(s1850, /data-p4-terr="c\d+"/, 'les frontières de 1850 dessinées'); assert.match(s1850, /CShapes/);
        const s1880 = R.svg(K.bordermap.time.at({kind: 'bordermap', o: {map: 'eu', window: 'all'}, rows}, 1880), 900);
        deq(attrs(s1880, /class="p4-bev" data-terr="([^"]*)"/g).sort(), ['Empire allemand', 'France', 'France', 'France'], '▶ 1880 : la Savoie française, l’Alsace allemande');
        const win = await draw('bordermap', {o: {map: 'eu', year: 1850}, rows}); assert.equal(attrs(win, /class="p4-bev"/g).length, 3, 'à 25 ans près : pas 1880');
        const s1700 = await draw('bordermap', {o: {map: 'eu', year: 1700, window: 'all'}, rows}); assert.match(s1700, /historical-basemaps/); assert.match(s1700, /carte ancienne de 1700/);
        const none = await draw('bordermap', {o: {map: 'eu', year: 2100, window: 'all'}, rows}); assert.match(none, /Pas de frontières connues pour 2100/); assert.match(none, /Rien n’est inventé/); assert.doesNotMatch(none, /data-p4-terr/);
        deq(K.bordermap.time.range({rows}), [1850, 1880]);
    });

    await t('🛡 couleur par niveau, comptes dans la légende, lieux fragiles', async () => {
        const rows = [...['proved', 'proved', 'proved', 'probable'].map(l => ({label: at('Tulle'), level: l})), ...['unsourced', 'supposed', 'proved'].map(l => ({label: at('Naves'), level: l})),
            {label: at('Brive'), level: 'Réfuté'}, {label: at('Brive'), level: 'sans source'}, {label: at('Seilhac'), level: 'Prouvé'}];
        const svg = await draw('certaintymap', {o: {map: 'fr', draw: 'main'}, rows});
        const fill = n => svg.match(new RegExp(`data-place="${n}"[^>]*>[\\s\\S]*?<circle [^>]*fill="(#[0-9a-f]{6})"`))[1];
        assert.equal(fill('Tulle'), '#1a9850', 'surtout prouvé : vert'); assert.equal(fill('Seilhac'), '#1a9850');
        const S = P4.certaintyStats({rows}, l => { const m = l.match(/^(.+) (-?[\d.]+), (-?[\d.]+)$/); return [Number(m[3]), Number(m[2]), m[1]]; });
        deq(S.counts, {proved: 5, probable: 1, supposed: 1, unsourced: 2, refuted: 1});
        deq(S.fragile.map(x => x.p[2]), ['Naves', 'Brive'], 'au moins la moitié non prouvée (et 2 événements)');
        assert.match(svg, /Prouvé · 5/); assert.match(svg, /Sans source · 2/); assert.match(svg, /Réfuté · 1/);
        assert.match(svg, /Où l’arbre est fragile : Naves \(2\/3\), Brive \(2\/2\)/); assert.match(svg, /50 % des événements placés sont prouvés/);
        const weak = await draw('certaintymap', {o: {map: 'fr', draw: 'weak'}, rows}); assert.equal(weak.match(/data-place="Naves"[^>]*>[\s\S]*?<circle [^>]*fill="(#[0-9a-f]{6})"/)[1], '#9e9e9e', 'le plus faible : sans source');
        const pie = await draw('certaintymap', {o: {map: 'fr'}, rows}); assert.ok((pie.match(/data-place="Tulle"[^>]*>[\s\S]*?<\/g>/)[0].match(/<path /g) || []).length === 2, 'camembert : prouvé + probable');
        assert.equal(P4.levelOf('Supposé'), 'supposed'); assert.equal(P4.levelOf(''), 'unsourced');
    });

    await t('➰ flux additionnés zone à zone, triés, les N plus forts dessinés, le reste compté ; épaisseur ∝ nombre', async () => {
        const Z = {a: {id: 'A', name: 'Zone A'}, b: {id: 'B', name: 'Zone B'}, c: {id: 'C', name: 'Zone C'}};
        const list = [['a', 'b', 3], ['a', 'b', 2], ['b', 'c', 4], ['c', 'a', 1], ['a', 'a', 7], ['a', 'c', 1]].map(([x, y, n]) => ({a: [0, 0, x], b: [0, 0, y], n}));
        const A0 = P4.flowsAgg(list, p => Z[p[2]], 2);
        deq(A0.all.map(e => [e.from.id, e.to.id, e.n]), [['A', 'B', 5], ['B', 'C', 4], ['A', 'C', 1], ['C', 'A', 1]]);
        deq(A0.shown.map(e => e.n), [5, 4]); deq(A0.rest, {k: 2, n: 2}); assert.equal(A0.inside, 7, 'restés dans la même zone');
        const s0 = K.flowsmap.sample(), svg = await draw('flowsmap', s0);
        const flows = attrs(svg, /data-p4-flow="([^"]+)" data-n="\d+"/g), ns = attrs(svg, /data-p4-flow="[^"]+" data-n="(\d+)"/g).map(Number), ws = attrs(svg, /data-p4-flow="[^"]+" data-n="\d+" d="[^"]+" fill="none" stroke="#[0-9a-f]{6}" stroke-width="([\d.]+)"/g).map(Number);
        const k1975 = flows.indexOf('d19→d75'); assert.ok(k1975 >= 0, 'Corrèze → Paris : ' + flows.join(' '));
        assert.equal(ns[k1975], 14, 'Tulle, Brive et Argentat vers Paris : 7 + 5 + 2');
        assert.ok(!flows.some(f => f === 'd19→d19'), 'dans la même zone : pas de trait');
        const order = ns.map((n, i) => [n, ws[i]]).sort((a, b) => a[0] - b[0]); for (let i = 1; i < order.length; i++) assert.ok(order[i][1] >= order[i - 1][1], 'plus de personnes, trait plus épais');
        const maxW = Math.max(...ws); ns.forEach((n, i) => { if (ws[i] > 1.01) near(ws[i] / maxW, n / 14, .02, 'épaisseur proportionnelle'); });
        assert.match(svg, /marker-end="url\(#p4f[a-z0-9]+m0\)"/, 'flèches'); assert.match(svg, /flux dessinés sur \d+\. Sans changer de zone : \d+ personnes/);
        const top3 = await draw('flowsmap', {...s0, o: {...s0.o, top: '3'}}); assert.equal(attrs(top3, /data-p4-flow="([^"]+)"/g).length, 3); assert.match(top3, /\+ \d+ autres flux, pas dessinés · \d+ personnes/);
        const pays = await draw('flowsmap', {...s0, o: {...s0.o, level: 'pays'}}); assert.match(pays, /Aucun déplacement d’une zone à une autre/, 'tout en France : rien entre pays');
        const reg = await draw('flowsmap', {...s0, o: {...s0.o, level: 'reg'}}); assert.ok(attrs(reg, /data-p4-flow="([^"]+)"/g).every(f => /^r\S+→r\S+$/.test(f)), 'par région');
    });

    await t('🎞 carte animée : une image par année, les événements apparaissent, l’export fixe montre l’état final et les années', async () => {
        const rows = [['Naves', 1700], ['Tulle', 1725], ['Brive', 1750], ['Paris', 1790], ['Lyon', 1800]].map(([p, y], i) => ({label: at(p), date: String(y), what: ['naissance', 'mariage', 'décès', 'domicile', 'naissance'][i]}));
        const spec = {kind: 'animmap', o: {map: 'fr', time: {step: 25}}, rows};
        deq(P4.animYears(spec), [1700, 1725, 1750, 1775, 1800]);
        const auto = J(P4.animYears({...spec, o: {map: 'fr'}})); assert.equal(auto.length, 51, 'pas rond : 2 ans pour un siècle (au plus 60 images)'); assert.equal(auto[1] - auto[0], 2); assert.equal(auto.at(-1), 1800);
        await K.animmap.resolve(spec);
        const frames = P4.animFrames(spec, 600); assert.equal(frames.length, 6, '5 années + l’état final');
        const total = svg => Number(svg.match(/data-c2-total="(\d+)"/)[1]);
        deq(frames.map(total), [1, 2, 3, 3, 5, 5], 'les événements arrivent année après année');
        assert.match(frames[2], />1750</); assert.match(frames[5], />1700 – 1800</, 'l’état final : les années couvertes');
        assert.match(frames[5], /État final : 5 événements, de 1700 à 1800/);
        assert.equal(new Set(frames.map(f => f.match(/viewBox="([^"]+)"/)[1])).size, 1, 'toutes les images à la même taille');
        assert.equal(K.animmap.time.range(spec).join(), '1700,1800');
        assert.match(src(FILE), /ext\.animExport|E\.gif/, 'le GIF : l’encodeur de l’app'); assert.match(src(FILE), /MediaRecorder/);
    });

    await t('rien n’est écrit, rien ne part en ligne (lecture seule, mode consultation compris)', () => {
        const js = src(FILE); assert.doesNotMatch(js, /method:\s*['"]POST|_write'|fetch\(\s*['"`]https?:|https?:\/\/(?!creativecommons)/);
        assert.doesNotMatch(src('lib/cartes_plus4.php'), /INSERT|UPDATE |DELETE |file_get_contents\(\s*['"]https?:|curl_/);
    });

    await t('textes traduits dans les 7 premières langues (i18n-extract)', () => {
        const X = require('../scripts/i18n-extract.js'), B = require('../scripts/i18n-build.js');
        const LEAD = /^[\s\p{Extended_Pictographic}\p{So}\p{Sm}️‍⃣·•]+/u, TRAIL = /[\s…:▾▸→↗]+$/u;
        const has = (dict, s0) => { const s = String(s0); if (dict[s] != null) return true; const lead = (s.match(LEAD) || [''])[0], rest = s.slice(lead.length), trail = (rest.match(TRAIL) || [''])[0], core = rest.slice(0, rest.length - trail.length); return dict[rest] != null || dict[core] != null || dict[lead + core] != null; };
        for (const l of B.CORE) {
            const dict = X.loadDict(l), miss = [];
            X.tCalls(path.join(appRoot, FILE)).forEach(x => { if (!/^[a-z_0-9.]+$/.test(x.text) && dict[x.text] == null) miss.push(`${x.line} ${x.text}`); });
            X.textsOfFile(path.join(appRoot, FILE)).forEach(x => { if (!has(dict, x.text)) miss.push(`${x.line} « ${x.text} »`); });
            deq([...new Set(miss)], [], `${l} :\n${[...new Set(miss)].slice(0, 30).join('\n')}`);
        }
        const tsv = src('assets/i18n/src/diagramme-cartes-plus4.tsv').split('\n'); assert.equal(tsv[0].trim(), 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        tsv.slice(1).filter(l => l.trim() && !l.startsWith('#')).forEach(l => assert.equal(l.split(' ¦ ').length, 8, 'huit colonnes : ' + l.slice(0, 60)));
    });
    await t('chargé par l’app (index.php après la vague 3, ?v=), données par api.php', () => {
        const idx = src('index.php'); assert.match(idx, /heritage-diagram-cartes-plus4\.js\?v=\d+/);
        assert.ok(idx.indexOf('heritage-diagram-cartes-plus4.js') > idx.indexOf('heritage-diagram-cartes-plus2.js'));
        if (idx.includes('heritage-diagram-cartes-plus3.js')) assert.ok(idx.indexOf('heritage-diagram-cartes-plus4.js') > idx.indexOf('heritage-diagram-cartes-plus3.js'));
        assert.match(src('api.php'), /'cartes_plus4' =>/); assert.match(src('lib/verrou.php'), /'animmap'/);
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
$pdo->exec("INSERT INTO places(id,name,county,country,latitude,longitude,admin2_code,admin4_code) VALUES
 (1,'Naves','Corrèze','France',45.3118,1.7521,'19','19146'),(2,'Tulle','Corrèze','France',45.2694,1.7680,'19','19272'),(3,'Seilhac','Corrèze','France',45.3667,1.7167,'19','19258'),
 (4,'Brive-la-Gaillarde','Corrèze','France',45.159,1.533,'19','19031'),(5,'Paris','Paris','France',48.8566,2.3522,'75','75056'),(6,'Chambéry','Savoie','France',45.5646,5.9178,'73','73065'),
 (7,'Strasbourg','Bas-Rhin','France',48.5734,7.7521,'67','67482'),(8,'Limoges','Haute-Vienne','France',45.8336,1.2611,'87','87085'),(9,'Le Puy perdu','','France',NULL,NULL,'','')");
$P = [[1,'Jean','MAZAUD','male','deceased',1,0],[2,'Pierre','MAZAUD','male','deceased',0,0],[3,'Marie','LACOMBE','female','deceased',0,0],[4,'Antoine','DURAND','male','deceased',0,0],
  [5,'Rose','LACOMBE','female','deceased',0,0],[20,'Claire','MAZAUD','female','living',0,0],[21,'Paul','DURAND','male','deceased',0,1],[22,'Anne','VIALLE','female','living',0,0]];
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)');
foreach ($P as $r) { $ins->execute($r); }
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,2,3),(2,5,4),(3,21,22),(4,1,20)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,1)");
$ev = $pdo->prepare('INSERT INTO events(id,scope,person_id,family_id,event_type_id,date_text,year,place_id,fact_confidence) VALUES(?,?,?,?,?,?,?,?,?)');
$E = [[1,'person',1,null,'BIRT','1890',1890,2,'unknown'],[2,'person',1,null,'DEAT','1960',1960,5,'doubt'],[3,'person',2,null,'BIRT','1860',1860,1,'unknown'],[4,'person',2,null,'RESI','1884',1884,3,'unknown'],
  [5,'person',2,null,'DEAT','1930',1930,2,'estimated'],[6,'person',3,null,'BIRT','1865',1865,4,'unknown'],[7,'person',3,null,'DEAT','1935',1935,2,'unknown'],[8,'family',null,1,'MARR','1886',1886,2,'unknown'],
  [9,'person',4,null,'BIRT','1850',1850,6,'unknown'],[10,'person',4,null,'DEAT','1890',1890,7,'unknown'],[11,'person',5,null,'BIRT','1855',1855,8,'certain'],[12,'family',null,2,'MARR','1878',1878,8,'unknown'],
  [13,'person',20,null,'BIRT','1990',1990,5,'certain'],[14,'person',21,null,'BIRT','1850',1850,2,'unknown'],[15,'person',21,null,'DEAT','1920',1920,5,'unknown'],[16,'family',null,3,'MARR','1875',1875,1,'unknown'],
  [17,'family',null,4,'MARR','2015',2015,5,'unknown'],[18,'person',22,null,'BIRT','1855',1855,1,'unknown'],[19,'person',3,null,'RESI','1880',1880,9,'unknown']];
foreach ($E as $r) { $r[4] = $t($r[4]); $ev->execute($r); }
$pdo->exec("INSERT INTO sources(id,title) VALUES(1,'Registres de Tulle')");
$pdo->exec("INSERT INTO source_links(entity_type,entity_id,source_record_id,quality) VALUES('event',1,1,'3'),('event',3,1,'2'),('event',6,1,'1'),('event',8,1,''),('event',2,1,'3'),('event',13,1,'3')");
$pdo->exec("CREATE TABLE IF NOT EXISTS proof_cases (id INTEGER PRIMARY KEY AUTOINCREMENT, subject TEXT NOT NULL DEFAULT 'parent', person_id INTEGER NOT NULL, related_id INTEGER, event_id INTEGER, question TEXT NOT NULL DEFAULT '', conclusion TEXT NOT NULL DEFAULT '', certainty TEXT NOT NULL DEFAULT 'tocheck', deleted_at TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
$pdo->exec("INSERT INTO proof_cases(subject,person_id,event_id,certainty) VALUES('place',4,10,'refuted')");
echo 'ok';`;

const live = async () => {
    if (!php) { console.log('… pas de PHP : serveur et navigateur sautés'); return; }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-cp4-')); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const seed = spawnSync(php, ['-r', SEED], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) throw new Error(seed.stderr || seed.stdout);
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    let cookie = ''; await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r.text(); });
    const get = async q => (await fetch(`${base}api.php?action=cartes_plus4&${new URLSearchParams(q)}`, {headers: {Cookie: cookie}})).json();
    try {
        await t('serveur 💍 mariages : l’époux d’abord, naissance et domicile avant le mariage ; un couple avec un vivant ou une fiche confidentielle jamais montré', async () => {
            const r = await get({what: 'marriages'}); assert.equal(r.rows.length, 2, JSON.stringify(r).slice(0, 300));
            const f1 = r.rows.find(x => x[0] === 1); deq(f1.slice(1), [1886, 2, 2, 1, 3, 3, 4, 9], 'Pierre né à Naves, domicilié à Seilhac en 1884 ; Marie née à Brive, domiciliée en 1880 dans un lieu sans position');
            assert.equal(r.unplaced.count, 1, 'le lieu sans position signalé');
            const f2 = r.rows.find(x => x[0] === 2); assert.equal(f2[3], 4, 'l’époux d’abord même s’il est écrit en second'); assert.equal(f2[4], 6); assert.equal(f2[7], 8);
            assert.equal(r.hidden_couples, 2); assert.doesNotMatch(JSON.stringify(r), SECRET);
            assert.equal((await get({what: 'nope'})).error, 'Demande inconnue.');
        });
        await t('serveur ⏱ lieux : comptes, années, départ = naissance de la personne de départ ; 🎞 événements sans vivant', async () => {
            const r = await get({what: 'places', root: 1}); assert.equal(r.origin, 2, 'Jean né à Tulle');
            const tulle = r.rows.find(x => x[0] === 2); assert.ok(tulle && tulle[1] >= 4, JSON.stringify(r.rows)); assert.doesNotMatch(JSON.stringify(r), SECRET);
            assert.equal(r.unplaced.count, 1, 'Le Puy perdu, sans position');
            const e = await get({what: 'events'}); assert.ok(e.rows.length >= 10); assert.ok(!e.rows.some(x => [20, 21, 22].includes(x[0])), 'ni vivante ni fiche confidentielle'); assert.doesNotMatch(JSON.stringify(e), SECRET);
            const b = await get({what: 'events', ev: 'births'}); assert.ok(b.rows.every(x => ['BIRT', 'CHR', 'BAPM'].includes(x[3])));
            assert.ok(!e.rows.some(x => x[2] === 2015 || x[2] === 1875), 'un mariage avec un vivant ou une fiche confidentielle : jamais, même sous le nom de l’autre');
            const anc = await get({what: 'events', pop: 'anc', root: 1}); assert.ok(anc.rows.every(x => [1, 2, 3].includes(x[0])), 'mes ancêtres');
        });
        await t('serveur 🛡 solidité : dossier de preuve, qualité des citations, fiabilité notée, « doute »', async () => {
            const r = await get({what: 'certainty'}), lv = id => r.rows.find(x => x[0] === id)?.[4];
            assert.equal(lv(1), 'proved', 'citation de qualité 3'); assert.equal(lv(3), 'probable', 'qualité 2'); assert.equal(lv(6), 'supposed', 'qualité 1');
            assert.equal(lv(8), 'proved', 'citation sans note : l’acte'); assert.equal(lv(2), 'supposed', '« doute » : au mieux supposé'); assert.equal(lv(5), 'supposed', 'date estimée');
            assert.equal(lv(9), 'unsourced'); assert.equal(lv(10), 'refuted', 'dossier de preuve « réfuté »'); assert.equal(lv(11), 'probable', 'fiabilité « certain » sans citation');
            for (const id of [13, 14, 15, 16, 17, 18]) assert.equal(lv(id), undefined, 'événement d’un vivant ou d’une fiche confidentielle : ' + id);
            assert.equal(r.counts.refuted, 1); assert.doesNotMatch(JSON.stringify(r), SECRET);
        });
        await t('serveur ➰ flux : naissance → décès (sinon dernier domicile), sans vivant', async () => {
            const r = await get({what: 'flows'}), by = pid => r.rows.find(x => x[0] === pid);
            deq(by(1).slice(1, 3), [2, 5]); deq(by(2).slice(1, 3), [1, 2]); deq(by(4).slice(1, 3), [6, 7]); assert.equal(by(5), undefined, 'sans arrivée');
            assert.ok(!r.rows.some(x => [20, 21, 22].includes(x[0]))); assert.doesNotMatch(JSON.stringify(r), SECRET);
            const last = await get({what: 'flows', to: 'last'}); deq(last.rows.find(x => x[0] === 2).slice(1, 3), [1, 3], 'le dernier domicile : Seilhac');
        });

        let chromium = null; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) {} }
        if (!chromium) { console.log('… pas de Playwright : navigateur sauté'); return; }
        const browser = await chromium.launch();
        const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, name + '.png')}); } };
        const closeAll = p => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); }));
        const EXPECT = {marriagemap: 'Jusqu’où on allait chercher son conjoint', traveltime: 'Départ : Tulle', bordermap: 'Empire allemand', certaintymap: 'Où l’arbre est fragile', flowsmap: 'Corrèze', animmap: '1850 – 1960'};
        try {
            for (const [label, opts, dark] of [['1440 px, clair', {viewport: {width: 1440, height: 900}}, false], ['390 px, clair', {viewport: {width: 390, height: 844}}, false], ['1440 px, sombre', {viewport: {width: 1440, height: 900}, colorScheme: 'dark'}, true]]) {
                const ctx = await browser.newContext({...opts, acceptDownloads: true}), p = await ctx.newPage(), tag = label.replace(/\W+/g, '-'), errors = [], posts = [];
                p.on('pageerror', e => errors.push(e.message));
                p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
                p.on('request', rq => { if (rq.method() === 'POST') posts.push(rq.url()); });
                await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); // rien d'Internet
                await p.goto(base);
                await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramCartesPlus4 && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramGraphique, null, {timeout: 30000});
                if (dark) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
                const noSide = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté');

                await t(`galerie « Nouveau diagramme » : les six cartes dans Cartes, vignettes dessinées (${label})`, async () => {
                    await p.evaluate(() => { window.LCNDA_EXT.diagramsInternals.chooseType(); });
                    await p.waitForSelector('dialog.h-dg-gallery[open] .h-dg-tile');
                    await p.waitForSelector('.h-dg-gallery[data-dg-ready]', { state: 'attached', timeout: 30000 }); // ⚡ toutes les vignettes dessinées (elles arrivent après l’ouverture : heritage-diagrams.js)
                    await p.waitForFunction(() => !document.querySelector('dialog.h-dg-gallery [data-geo-wait], dialog.h-dg-gallery [data-p4-wait]'), null, {timeout: 30000});
                    const tiles = await p.$$eval('dialog.h-dg-gallery .h-dg-tile', els => els.map(e => ({text: e.textContent, map: !!e.querySelector('svg [data-geo-map]'), group: e.closest('.h-dg-tiles')?.previousElementSibling?.textContent})));
                    for (const k of KINDS) { const tl = tiles.find(x => x.text.includes(LABELS[k])); assert.ok(tl, k + ' dans la galerie'); assert.ok(tl.map, k + ' : vignette dessinée'); assert.equal(tl.group, 'Cartes', k); }
                    await noSide();
                    if (SHOTS) { await p.evaluate(() => [...document.querySelectorAll('dialog.h-dg-gallery .h-dg-tile')].find(x => x.textContent.includes('Carte des mariages'))?.scrollIntoView()); await shot(p, `galerie-${tag}`); }
                    await closeAll(p);
                });
                for (const k of KINDS) {
                    await t(`${k} : exemple, réglages, « Depuis l’app » (Graphique), sans vivant (${label})`, async () => {
                        await closeAll(p); await p.evaluate(kind => { window.LCNDA_EXT.openDiagramEditor(null, {kind}); }, k);
                        await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg [data-geo-map]', {timeout: 30000});
                        await noSide(); await shot(p, `${k}-exemple-${tag}`);
                        await p.click('[data-dg-tab="app"]'); await p.waitForSelector('[data-cq-go]');
                        assert.ok(await p.$$eval('[data-dgg] option', x => x.length) >= 3, '« Graphique » : au moins deux départs');
                        await p.click('[data-cq-go]');
                        await p.waitForFunction(() => !document.querySelector('[data-cq-msg]') || /✓|⚠️/.test(document.querySelector('[data-cq-msg]').textContent), null, {timeout: 20000});
                        const msg = await p.evaluate(() => document.querySelector('[data-cq-msg]')?.textContent || '✓ onglet Données'); assert.match(msg, /^✓/, msg); // les données prises : l'éditeur peut passer à l'onglet Données
                        await p.waitForFunction(w => (document.querySelector('[data-dg-preview]')?.innerHTML || '').includes(w) && document.querySelector('[data-dg-preview] svg [data-geo-map]') && !document.querySelector('[data-dg-preview] [data-p4-wait]'), EXPECT[k], {timeout: 20000})
                            .catch(async () => { throw new Error('attendu « ' + EXPECT[k] + ' » : ' + (await p.$eval('[data-dg-preview]', e => e.textContent.slice(0, 400)))); });
                        const svg = await p.$eval('[data-dg-preview]', e => e.innerHTML); assert.doesNotMatch(svg, SECRET, 'ni vivant ni fiche confidentielle');
                        await noSide(); await shot(p, `${k}-app-${tag}`);
                        await p.click('[data-dg-tab="opts"]'); await p.waitForSelector('[data-opt]');
                        const sels = await p.$$eval('select[data-opt]', x => { const mk = new Set((window.LCNDA_EXT.diagramCartes.mapOpts?.() || []).map(o => o.k)); return x.filter(s => !mk.has(s.dataset.opt)).map(s => [s.dataset.opt, s.options[0]?.value, s.value]); });
                        for (const [o, first, v] of sels) if (!['placeLabels', 'legend', 'mode', 'level'].includes(o)) assert.equal(v, first, `${o} : l’option conseillée réglée au départ`);
                        await closeAll(p);
                    });
                }
                await t(`les six cartes : SVG valides qui s’ouvrent comme une image (export) (${label})`, async () => {
                    const bad = await p.evaluate(async kinds => { const R = window.LCNDA_EXT.diagramRender, out = [];
                        for (const k of kinds) { const sp = {kind: k, ...R.KINDS[k].sample()}, svg = R.svg(await R.KINDS[k].resolve(sp), 900);
                            if (!/data-geo-map/.test(svg)) out.push(k + ' : pas de carte'); if (/data-geo-wait|data-p4-wait/.test(svg)) out.push(k + ' : en attente');
                            if (new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('parsererror')) out.push(k + ' : XML');
                            if (!await new Promise(ok => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = URL.createObjectURL(new Blob([svg], {type: 'image/svg+xml'})); })) out.push(k + ' : image'); }
                        return out; }, KINDS);
                    deq(bad, []);
                });
                if (label.startsWith('1440 px, clair')) {
                    await t(`🎞 GIF animé et vidéo WebM fabriqués dans le navigateur (en-têtes, nombre d’images) (${label})`, async () => {
                        const r = await p.evaluate(async () => { const R = window.LCNDA_EXT.diagramRender, P4 = window.LCNDA_EXT.diagramCartesPlus4;
                            const s = await R.KINDS.animmap.resolve({kind: 'animmap', ...R.KINDS.animmap.sample()}); s.o.time = {step: 50};
                            const n = P4.animFrames(s, 320).length, gif = new Uint8Array(await (await P4.animGif(s, {width: 320, per: 100})).arrayBuffer());
                            let gce = 0; for (let i = 0; i + 3 < gif.length; i++) if (gif[i] === 0x21 && gif[i + 1] === 0xF9 && gif[i + 2] === 4) gce++;
                            const v = await P4.animVideo(s, {width: 320, per: 80, hold: 300}), vb = new Uint8Array(await v.blob.arrayBuffer());
                            return {n, years: P4.animYears(s).length, head: String.fromCharCode(...gif.slice(0, 6)), last: gif[gif.length - 1], w: gif[6] | (gif[7] << 8), gce, size: gif.length, vext: v.ext, vhead: [...vb.slice(0, 4)], vsize: vb.length}; });
                        assert.equal(r.head, 'GIF89a'); assert.equal(r.last, 0x3B, 'fin du GIF'); assert.equal(r.w, 320); assert.equal(r.n, r.years + 1, 'une image par année + l’état final');
                        assert.ok(r.gce >= r.n + 2, `au moins ${r.n + 2} images dans le GIF : ${r.gce}`); assert.ok(r.size > 5000);
                        assert.equal(r.vext, 'webm'); deq(r.vhead, [0x1A, 0x45, 0xDF, 0xA3], 'en-tête WebM (EBML)'); assert.ok(r.vsize > 1000, 'vidéo : ' + r.vsize);
                    });
                    await t(`🎞 sous l’aperçu : ▶ des années et les boutons GIF / WebM ; le téléchargement est un GIF (${label})`, async () => {
                        await closeAll(p); await p.evaluate(() => { window.LCNDA_EXT.openDiagramEditor(null, {kind: 'animmap'}); });
                        await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg [data-geo-map]', {timeout: 30000});
                        await p.waitForSelector('dialog.h-dg-dlg[open] .h-dgp-play input[type=range]', {timeout: 10000});
                        await p.$eval('dialog.h-dg-dlg[open] .h-dgp-play input[type=range]', e => { e.value = '0'; e.dispatchEvent(new Event('input', {bubbles: true})); });
                        const first = await p.$eval('[data-dg-preview] svg', s => Number(s.querySelector('[data-c2-total]').getAttribute('data-c2-total'))); assert.ok(first <= 2, 'au début : presque rien (' + first + ')');
                        const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 60000}), p.click('dialog.h-dg-dlg[open] [data-p4-gif]')]);
                        const buf = fs.readFileSync(await dl.path()); assert.equal(buf.slice(0, 6).toString(), 'GIF89a'); assert.match(dl.suggestedFilename(), /\.gif$/);
                        await closeAll(p);
                    });
                    await t(`mode consultation : les cartes se dessinent, rien n’est écrit (${label})`, async () => {
                        await p.evaluate(() => document.body.classList.add('is-kiosk')); posts.length = 0;
                        await p.evaluate(() => { window.LCNDA_EXT.openDiagramEditor(null, {kind: 'certaintymap'}); });
                        await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg [data-geo-map]', {timeout: 30000});
                        deq(posts.filter(u => !/access_note|kiosk|ping|heartbeat|log_js/.test(u)), [], 'aucune écriture');
                        await closeAll(p); await p.evaluate(() => document.body.classList.remove('is-kiosk'));
                    });
                }
                await t(`aucune erreur JavaScript (${label})`, () => { deq(errors, []); });
                await ctx.close();
            }
        } finally { await browser.close(); }
    } finally { proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};

(async () => {
    await sandbox();
    if (!process.env.P4_NOLIVE) try { await live(); } catch (e) { failed++; console.error('✗ serveur / navigateur', e); }
    console.log(failed ? `✗ ${failed} échec(s), ${passed} réussi(s)` : `✓ Cartes vague 4 : ${passed} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
