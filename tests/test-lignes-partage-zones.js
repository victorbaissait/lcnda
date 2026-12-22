'use strict';
/**
 * ➗ Lignes de partage (allure), 👨‍👩 frontière entre les deux côtés, ⭕ cercle de la moitié, 🌍 où vit l'humanité, 🌍 Zone… sur toutes les cartes
 * (maquette docs/design/lignes-de-partage.html) :   node tests/test-lignes-partage-zones.js
 *  1. Bac à sable (vm) : les nouvelles allures des lignes de partage (deux couleurs, pourcentages, repères nommés, lumières de nuit), un
 *     diagramme enregistré sans ces réglages dessiné comme avant ; la frontière (balayage des angles : une séparation nette retrouvée, la
 *     phrase) ; le cercle (la moitié des événements dedans, le rayon, la phrase) ; où vit l'humanité (fichier absent : message honnête ;
 *     fichier de démonstration fabriqué dans un dossier temporaire : lignes, année, ligne de la famille, source écrite) ; 🌍 Zone… (50 zones
 *     toutes faites au moins, marge, cadrage des petites cartes, « box: » du Studio) ; textes traduits, index.php, registre des exports,
 *     ni confirm/prompt/alert ni adresse en ligne appelée.
 *  Aucun serveur ni navigateur ici (essai court à part, voir le rapport).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');

const appRoot = path.resolve(__dirname, '..');
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg} : ${a} ≠ ${b}`);
const has = (svg, re, msg) => assert.ok(re.test(svg), (msg || '') + ' — attendu ' + re);
const all = (svg, re) => [...svg.matchAll(re)];
const attr = (svg, a) => (svg.match(new RegExp(`${a}="([^"]*)"`)) || [])[1];
const phraseOf = svg => all(svg, /<g class="hb-phrase">([^]*?)<\/g>/g).map(m => m[1].replace(/<[^>]+>/g, '')).join(' ');

/* le fichier de la population : absent d'abord, puis un petit fichier inventé (jamais dans assets/) */
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-popmonde-'));
let popFile = null;
const readF = url => { const u = decodeURIComponent(String(url).split('?')[0]); if (u === 'assets/data/geo/population-monde.json.gz') { if (!popFile) throw new Error('absent'); return fs.readFileSync(popFile); } return fs.readFileSync(path.join(appRoot, u)); };
const sb = {window: {}, console, setTimeout, clearTimeout, setInterval, clearInterval, performance, TextDecoder, TextEncoder, Response, Blob, DecompressionStream, Intl, Math, JSON, DataView, Uint8Array,
    localStorage: (() => { const m = new Map(); return {getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k)}; })(),
    fetch: async url => { try { const b = readF(url); return {ok: true, json: async () => JSON.parse(b.toString('utf8')), text: async () => b.toString('utf8'), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)}; } catch (_) { return {ok: false, status: 404}; } }};
sb.window.localStorage = sb.localStorage;
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-cartes2.js', 'heritage-diagram-cartes-plus2.js', 'heritage-diagram-fond-carte.js', 'heritage-diagram-habillage.js', 'heritage-diagram-loin-de.js', 'heritage-diagram-cartes-plus10.js', 'heritage-diagram-cartes-plus11.js', 'heritage-diagram-cartes-plus12.js', 'heritage-zone-carte.js'])
    vm.runInContext(src('assets/js/' + f), sb, {filename: f});
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, K = R.KINDS, C12 = ext.diagramCartesPlus12, ZC = ext.zoneCarte;
const draw = async (kind, spec, W = 900) => R.svg(await K[kind].resolve({kind, ...spec}), W);
let a0 = 29; const rnd = () => (a0 = (a0 * 9301 + 49297) % 233280) / 233280;
const gauss = () => { let s = 0; for (let i = 0; i < 6; i++) s += rnd(); return (s - 3) / Math.sqrt(.5); };
const FAM = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'];
/** des événements inventés : le côté père au nord-est, le côté mère au sud-ouest (séparés par une droite penchée) */
const sideRows = (n = 160, mix = 0) => Array.from({length: n}, (_, i) => { const p = i % 2 === 0, lon = 2 + gauss() * 1.2, lat = 46 + gauss() * .9, d = (lon - 2) + (lat - 46);
    const side = rnd() < mix ? (p ? 'm' : 'p') : (d > 0 ? 'p' : 'm'); void p; return {name: `Bourg ${i % 23}`, lat: String(Math.round(lat * 1000) / 1000), lon: String(Math.round(lon * 1000) / 1000), year: String(1700 + (i % 200)), surname: FAM[i % 4], side}; });

const main = async () => {
    await t('➗ un diagramme enregistré sans les nouveaux réglages : rien de nouveau dessiné (pas de nuit, pas de repères, pas de % au bout)', async () => {
        const s = K.splitlines.sample(), o = {...s.o}; delete o.twoCol; delete o.pctEnds;
        const svg = await draw('splitlines', {...s, o});
        assert.doesNotMatch(svg, /cx11-night|cx11-refs|cx11-ends|cx11-glow|data-cx-two=/);
    });
    await t('➗ deux couleurs, pourcentages au bout, repères nommés (équateur… méridien de Paris), lumières de nuit', async () => {
        const s = K.splitlines.sample();
        const svg = await draw('splitlines', {...s, o: {...s.o, map: 'monde', frame: 'custom', view: '-30, -70, 40, 75', twoCol: true, pctEnds: true, refs: true, refEq: true, refTrop: true, refPol: true, refGreen: true, refParis: true}});
        has(svg, /data-cx-two="(lat|lon)"/, 'deux couleurs'); has(svg, /data-cx-part="0"/); has(svg, /data-cx-part="1"/);
        has(svg, /class="cx11-ends"/); const sh = all(svg, /data-cx-end="lat"[^>]*data-cx-share="([\d.]+)"/g).map(m => Number(m[1]));
        if (sh.length >= 2) near(sh[0] + sh[1], 100, .6, 'nord + sud = 100 %');
        has(svg, /class="cx11-refs"/); ['Méridien de Greenwich', 'Méridien de Paris \\(avant 1911\\)'].forEach(n => has(svg, new RegExp(n), n));
        const night = await draw('splitlines', {...s, o: {...s.o, night: true}}); has(night, /data-cx-night="1"/); has(night, /class="cx11-night"/); has(night, /class="cx11-glow"/);
        assert.doesNotMatch(svg + night, /NaN|undefined/);
    });
    await t('➗ les nouveaux réglages : ✓ / ✗, dans les réglages d’allure gardés (STYLE_KEYS), éteints par défaut', () => {
        const kit = ext.diagramCartesPlus11.kit; ['twoCol', 'pctEnds', 'refs', 'night', 'colAxis', 'pc1'].forEach(k => assert.ok(kit.STYLE_KEYS.includes(k), k));
        const opts = K.splitlines.options || []; ['twoCol', 'pctEnds', 'refs', 'night'].forEach(k => { const o = opts.find(x => x.k === k); assert.ok(o, k); assert.notEqual(o.def, true, k + ' éteint par défaut'); });
    });
    await t('👨‍👩 balayage des angles : une séparation nette (droite penchée) est retrouvée, presque tout bien classé', () => {
        const G = sideRows(240).map(r => ({lon: Number(r.lon), lat: Number(r.lat), a: r.side === 'p' ? 1 : 0, b: r.side === 'm' ? 1 : 0}));
        const B = C12.core.bestLine(G); assert.ok(B.acc > .97, 'bien classés : ' + B.acc);
        assert.ok([1, 2].includes(C12.core.dir8(B)) || C12.core.dir8(B) === 1, 'côté père vers le nord-est : ' + C12.core.dir8(B));
        const ok = G.filter(g => C12.core.sideOf(B, g.lon, g.lat) === (g.a ? 1 : 0)).length / G.length; near(ok, B.acc, .02, 'sideOf d’accord');
        assert.equal(C12.core.bestLine(G.map(g => ({...g, a: 1, b: 0}))), null, 'un seul côté : rien');
    });
    await t('👨‍👩 sur la carte : la ligne, les deux côtés, la phrase « vivait surtout au … d’une ligne … ; … % des lieux sont du bon côté »', async () => {
        const svg = await draw('sidesline', {rows: sideRows(160), o: {}});
        has(svg, /data-cx-kind="sidesline"/); has(svg, /class="cx12-line"/); has(svg, /data-cx-side="p"/); has(svg, /data-cx-side="m"/);
        assert.ok(Number(attr(svg, 'data-cx-acc')) > 90, 'précision');
        has(phraseOf(svg), /Le côté paternel vivait surtout (au|à l’)[^;]+ d’une ligne [^;]+ ; \d+ % des lieux sont du bon côté\./);
        const mixed = await draw('sidesline', {rows: sideRows(160).map((r, i) => ({...r, side: i % 2 ? 'p' : 'm'})), o: {}}); has(phraseOf(mixed), /très mêlés/);
        const by = await draw('sidesline', {rows: sideRows(160), o: {bySiecle: true}}); has(by, /data-cx-at="\d+"/); has(by, /class="cx12-ghost"/);
        const empty = await draw('sidesline', {rows: sideRows(20).map(r => ({...r, side: 'p'})), o: {}}, 390); has(empty, /data-cx-empty="1"/);
        assert.doesNotMatch(svg + by, /NaN|undefined|#\d+\)/);
    });
    await t('⭕ le cercle contient la moitié des événements ; rayon, centre, phrase « La moitié de la famille vivait à moins de … »', async () => {
        const rows = Array.from({length: 200}, (_, i) => ({name: `Hameau ${i % 17}`, lat: String(45.8 + gauss() * .4), lon: String(1.9 + gauss() * .5), year: String(1650 + i), surname: FAM[i % 4], side: i % 2 ? 'p' : 'm'}));
        const P = rows.map(r => ({lon: Number(r.lon), lat: Number(r.lat), w: 1})), H = C12.core.halfCircle(P);
        const inside = P.filter(p => ext.diagramLoinDe.core.hav(H.lon, H.lat, p.lon, p.lat) <= H.r + 1e-9).length / P.length; near(inside, .5, .02, 'moitié dedans');
        const svg = await draw('halfcircle', {rows, o: {}}); has(svg, /class="cx12-circle"/); near(Number(attr(svg, 'data-cx-r')), H.r, .2, 'rayon');
        has(phraseOf(svg), /La moitié de la famille vivait à moins de [\d  ,.]+ km d(e |’)\S/);
        const q = await draw('halfcircle', {rows, o: {share: 75}}); assert.ok(Number(attr(q, 'data-cx-r')) > H.r, '75 % : plus grand');
        const by = await draw('halfcircle', {rows, o: {bySiecle: true}}); has(by, /class="cx12-ghost"/); has(phraseOf(by), /le cercle est passé de/);
        const ring = C12.core.ring(2, 46, 100); near(ext.diagramLoinDe.core.hav(2, 46, ring[10][0], ring[10][1]), 100, .5, 'cercle sur la sphère');
    });
    await t('🌍 où vit l’humanité : fichier absent → message honnête (et rien d’inventé)', async () => {
        const svg = await draw('humanline', {rows: [], o: {}}, 390); has(svg, /data-cx-empty="1"/); has(svg, /pas encore installée/);
    });
    await t('🌍 où vit l’humanité : avec un petit fichier inventé (dossier temporaire) — lignes, année, ligne de la famille, source sous la carte', async () => {
        // le même format que scripts/population-monde/build.py : deux foyers, l'un au nord (Europe), l'autre plus peuplé au sud (Inde)
        const res = .5, cells = [], p1975 = [], p2030 = [];
        const add = (lon, lat, a, b) => { cells.push(Math.floor((lon + 180) / res), Math.floor((lat + 90) / res)); p1975.push(a); p2030.push(b); };
        for (let i = 0; i < 40; i++) { add(2 + (i % 8) * .5, 46 + Math.floor(i / 8) * .5, 1e6, 1e6); add(76 + (i % 8) * .5, 20 + Math.floor(i / 8) * .5, 1e6, 3e6); }
        popFile = path.join(TMP, 'population-monde.json.gz');
        fs.writeFileSync(popFile, zlib.gzipSync(JSON.stringify({format: 1, res, epochs: [1975, 2030], cells, pop: {1975: p1975, 2030: p2030}, attr: 'Fichier de démonstration', licence: 'CC BY 4.0', url: 'https://human-settlement.emergency.copernicus.eu/ghs_pop2023.php', demo: true})));
        await C12.loadPop(true);
        const rows = sideRows(60).map(r => ({...r, lat: String(Number(r.lat) + 2)}));
        const svg = await draw('humanline', {rows, o: {year: 2030, cut: 'ns', fam: true}});
        has(svg, /data-cx-year="2030"/); const lat = Number(attr(svg, 'data-cx-lat')); assert.ok(lat > 20 && lat < 46, 'la ligne entre les deux foyers : ' + lat);
        has(svg, /class="cx12-fam"/); has(phraseOf(svg), /Ta famille vivait [\d,]+° plus au nord que l’humanité\./); has(phraseOf(svg), /En 2030, la moitié de l’humanité vivait au nord de/);
        has(svg, /class="cx12-src"/); has(svg, /Source :/); has(svg, /↗/);
        const s75 = await draw('humanline', {rows: [], o: {year: 1975, cut: 'both', parts: 'quart'}}); assert.equal(attr(s75, 'data-cx-lat').split(',').length, 3); assert.equal(attr(s75, 'data-cx-lon').split(',').length, 3);
        assert.ok(Number(attr(s75, 'data-cx-lat').split(',')[1]) > lat - 1e-9, '1975 : l’Europe pèse plus, la ligne du milieu est plus au nord');
        const n = await draw('humanline', {rows: [], o: {year: 2030, night: true, twoCol: true, pctEnds: true, refs: true}}); has(n, /data-cx-night="1"/); ['Équateur', 'Tropique du Cancer', 'Cercle polaire arctique'].forEach(x => has(n, new RegExp(x), x + ' (monde)')); has(n, /class="cx11-ends"/);
        assert.doesNotMatch(svg + s75 + n, /NaN|undefined/);
        assert.equal(C12.checkPop({epochs: [2000], cells: [1, 2], pop: {2000: [1, 2]}}), null, 'un fichier mal formé est refusé');
    });
    await t('🌍 Zone… : au moins 50 zones toutes faites, sans doublon ; marge ; cadrage des petites cartes ; « box: » du Studio', () => {
        const Z = ZC.presets(); assert.ok(Z.length >= 50, 'zones : ' + Z.length); assert.equal(new Set(Z.map(z => z.key)).size, Z.length, 'sans doublon');
        Z.forEach(z => assert.ok(ZC.okBox(z.box), z.name));
        const b = ZC.withMargin([0, 40, 10, 50], 10); near(b[0], -1, 1e-9, 'ouest'); near(b[3], 51, 1e-9, 'nord');
        const v = ZC.miniView([-5, 41, 10, 51.5], 1000, 800); near(v.lat, 46.5, 1.2, 'centre'); assert.ok(v.zoom >= 4 && v.zoom <= 7, 'zoom ' + v.zoom);
        assert.equal(JSON.stringify(ZC.parseBoxView('box:-5,41,10,51.5|La France')), JSON.stringify({box: [-5, 41, 10, 51.5], name: 'La France'}));
        assert.equal(ZC.parseBoxView('france'), null);
    });
    await t('🌍 Zone… : ⭐ mes zones gardées (clé genealogie-mes-zones), retirées avec ↶ Annuler', () => {
        assert.ok(ZC.addMine('Le Berry des MAZAUD', [1.5, 46.3, 2.9, 47.6])); assert.equal(ZC.mine()[0].name, 'Le Berry des MAZAUD');
        assert.match(sb.localStorage.getItem('genealogie-mes-zones'), /Berry/);
        assert.match(src('assets/js/app.js'), /'genealogie-mes-zones'/); assert.match(src('api.php'), /'genealogie-mes-zones'/);
    });
    await t('textes traduits (8 colonnes) ; index.php ; registre des exports ; ni confirm/prompt/alert ni adresse en ligne appelée', () => {
        const tsv = src('assets/i18n/src/lignes-partage-zones.tsv').split('\n').filter(l => l.trim() && !l.startsWith('#'));
        assert.equal(tsv[0], 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl'); tsv.forEach(l => assert.equal(l.split(' ¦ ').length, 8, l));
        const keys = new Set(tsv.map(l => l.split(' ¦ ')[0])); ['Choisir la zone', 'Où vit l’humanité', 'Le cercle de la moitié', 'La frontière entre les deux côtés', '🌃 Allure « lumières de nuit »'].forEach(k => assert.ok(keys.has(k), k));
        for (const f of ['assets/js/heritage-diagram-cartes-plus12.js', 'assets/js/heritage-zone-carte.js']) { const s = src(f); assert.doesNotMatch(s, /\b(confirm|prompt|alert)\(/, f); assert.doesNotMatch(s, /fetch\(\s*['"`]https?:/, f); assert.doesNotMatch(s, /\son[a-z]+=/, f + ' : pas d’attribut on…='); }
        const idx = src('index.php'); assert.match(idx, /heritage-diagram-cartes-plus12\.js\?v=\d+/); assert.ok(idx.indexOf('heritage-diagram-cartes-plus12.js') > idx.indexOf('heritage-diagram-cartes-plus11.js'));
        assert.match(idx, /heritage-zone-carte\.js\?v=\d+/); assert.match(idx, /zone-carte\.css\?v=\d+/);
        ['sidesline', 'halfcircle', 'humanline'].forEach(k => { assert.match(src('lib/verrou.php'), new RegExp(`'${k}'`)); assert.match(src('assets/js/app-verrou.js'), new RegExp(`map_${k}:`)); });
        assert.match(src('.github/workflows/population-monde.yml'), /workflow_dispatch/); assert.doesNotMatch(src('.github/workflows/population-monde.yml'), /^\s+schedule:/m);
        assert.match(src('scripts/population-monde/build.py'), /CC BY 4\.0/);
    });
    fs.rmSync(TMP, {recursive: true, force: true});
    console.log(`\n${passed} réussis, ${failed} ratés`); process.exitCode = failed ? 1 : 0;
};
main();
