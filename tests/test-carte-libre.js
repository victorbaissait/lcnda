'use strict';
/**
 * 🖌 Carte à dessiner (assets/js/heritage-carte-libre.js, assets/css/carte-libre.css) :
 *     node tests/test-carte-libre.js
 * 1. Sans navigateur : les registres (sources, outils, exports, placer), la Spec, la projection et l'échelle graphique juste
 *    (1 km mesuré sur la carte = la barre), les calques (contours, lignes, surfaces, points par événement / proportionnels /
 *    par catégorie / par tranches calculées et modifiables, chaleur, hexagones, texte libre et nom qui suit une courbe,
 *    annotation à flèche courbée, image), titre / légende / échelle / nord déplaçables, styles tout faits, ombres, fusion,
 *    données figées (rien n'est relu), source « lieux de ma famille » (filtres, consultation, placer), type des Diagrammes.
 * 2. Navigateur (Playwright, sinon partie sautée), base neuve aux familles fictives (MAZAUD, LACOMBE, DURAND, VALOMBRE) :
 *    ouvrir depuis 📈 Diagrammes (galerie), depuis 🛠️ Outils de modification, depuis « 🖌 Dessiner cette carte » de la Carte,
 *    d'une petite carte et d'une carte des diagrammes ; calques (👁 🔒 opacité ▲▼), styles tout faits, texte libre écrit au
 *    double-clic, annotation, légende glissée, ↶ ↷, enregistrer et rouvrir, export SVG / PNG ; 390 px sombre ; aucune erreur.
 * Captures (×2) : $CL_SHOTS ou le dossier « carte-libre/coeur » du brouillon de la session.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const SHOTS = process.env.CL_SHOTS || '';
let failed = 0, n = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

/* ── 1. Bac à sable ── */
const apiCalls = [];
const FAKE_MAP = [ // ce que rend api('map') : des événements fictifs
    {id: 1, is_private: 0, year: 1880, date_text: '1880', type_label: 'Naissance', gedcom_tag: 'BIRT', person_id: 11, first_name: 'Jean', last_name: 'MAZAUD', place_id: 1, name: 'Valombre', latitude: 45.83, longitude: 1.26},
    {id: 2, is_private: 0, year: 1905, date_text: '1905', type_label: 'Mariage', gedcom_tag: 'MARR', person_id: 11, first_name: 'Jean', last_name: 'MAZAUD', place_id: 1, name: 'Valombre', latitude: 45.83, longitude: 1.26},
    {id: 3, is_private: 0, year: 1930, date_text: '1930', type_label: 'Décès', gedcom_tag: 'DEAT', person_id: 12, first_name: 'Rose', last_name: 'LACOMBE', place_id: 2, name: 'Saint-Lacombe', latitude: 45.9, longitude: 1.4, precise_lat: 45.901, precise_lon: 1.401},
    {id: 4, is_private: 1, year: 1990, date_text: '1990', type_label: 'Naissance', gedcom_tag: 'BIRT', person_id: 13, first_name: 'Léa', last_name: 'DURAND', place_id: 2, name: 'Saint-Lacombe', latitude: 45.9, longitude: 1.4}];
const sb = {window: {}, console, setTimeout, clearTimeout, Intl, Math, JSON, Date, Promise};
sb.window.LCNDA_APP = {api: async (action, q) => { apiCalls.push([action, q]); if (action === 'map') return {points: q.tag === 'CENS' ? [{id: 5, is_private: 0, year: 1906, gedcom_tag: 'CENS', type_label: 'Recensement', person_id: 14, first_name: 'Paul', last_name: 'VALOMBRE', place_id: 1, name: 'Valombre', latitude: 45.83, longitude: 1.26}] : FAKE_MAP}; return {}; }};
// une source arrivée avant le moteur (comme heritage-carte-libre-sources.js) : elle attend dans carteLibrePending
sb.window.LCNDA_EXT = {carteLibrePending: [['essai_avant', {label: 'Avant', group: 'Essais', load: async () => ({type: 'FeatureCollection', features: []})}]]};
sb.window.LCNDA_I18N = require('../assets/js/app-i18n.js'); // les phrases passent par le moteur de l'app (« 1 événement », « 2 événements »)
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-carte-libre.js']) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sb, {filename: f});
const ext = sb.window.LCNDA_EXT, C = ext.carteLibre, R = ext.diagramRender;
const J = v => JSON.parse(JSON.stringify(v));
const layerSvg = (svg, id) => { const i = svg.indexOf(`<g data-cl-layer="${id}"`); assert.ok(i >= 0, `calque ${id} dessiné`); let d = 0, k = i; const re = /<g\b|<\/g>/g; re.lastIndex = i; let m; while ((m = re.exec(svg))) { d += m[0] === '</g>' ? -1 : 1; if (!d) { k = m.index + 4; break; } } return svg.slice(i, k); };

const sandbox = async () => {
    await t('l’API : open, render, registerSource / Tool / Exporter, registres lisibles, placer, sources en attente reprises', () => {
        for (const k of ['open', 'render', 'renderSync', 'registerSource', 'registerTool', 'registerExporter', 'registerPlacer', 'collect', 'exportAs', 'newSpec', 'sample', 'fromMap', 'fromMiniMap', 'fromDiagram']) assert.equal(typeof C[k], 'function', k);
        for (const k of ['sources', 'tools', 'exporters']) assert.equal(typeof C[k], 'object', k);
        assert.deepEqual(Object.keys(C.exporters).sort(), ['pdf', 'png', 'svg']);
        for (const k of ['famille', 'inline', 'demo', 'demo-lieux', 'communes-fr', 'departements-fr']) assert.ok(C.sources[k], k);
        assert.ok(C.sources.essai_avant, 'la source en attente a été enregistrée'); assert.equal(ext.carteLibrePending.length, 0);
        assert.throws(() => C.registerSource('x', {}), /load/); assert.throws(() => C.registerTool('x', {}), /run/); assert.throws(() => C.registerExporter('x', {}), /run/);
        C.registerTool('vide', {label: 'Vider', icon: '🧹', run: s => ({...s, layers: []})}); assert.equal(C.tools.vide.run({layers: [1]}).layers.length, 0);
        assert.equal(Object.keys(C.PRESETS).length, 10); for (const k of ['creme', 'encre', 'nuit', 'pastel']) assert.ok(C.PRESETS[k], k);
        assert.equal(C.PRESETS.creme.label, 'Papier crème et rouge');
        const js = fs.readFileSync(path.join(appRoot, 'assets/js/heritage-carte-libre.js'), 'utf8'); assert.doesNotMatch(js, /fetch\(\s*['"`]https?:/, 'rien sur le réseau');
    });
    await t('la Spec d’exemple : v1, carte-libre, calques du fond vers le dessus, rendu sans NaN, toutes les données sans attendre', async () => {
        const s = C.sample(); assert.equal(s.v, 1); assert.equal(s.kind, 'carte-libre'); assert.equal(s.linked, true);
        assert.ok(s.layers.length >= 6 && s.layers.every(L => L.id && L.visible === true && L.locked === false && L.opacity === 1 && L.blend === 'normal'));
        const svg = C.renderSync(s); assert.match(svg, /^<svg[^>]+viewBox="0 0 900 620"/); assert.doesNotMatch(svg, /NaN|Infinity|undefined|data-cl-pending/);
        const ids = [...svg.matchAll(/data-cl-layer="([^"]+)"/g)].map(m => m[1]); assert.deepEqual(ids, s.layers.map(L => L.id), 'dessinés dans l’ordre de la liste');
        for (const k of ['legend', 'scale', 'north', 'title']) assert.match(svg, new RegExp(`data-cl-drag="${k}"`), k);
        const r = await C.render(s, {width: 450}); assert.equal(r.width, 450); assert.equal(r.height, 310); assert.match(r.svg, /width="450" height="310"/);
    });
    await t('projection et échelle graphique : 1 km sur le terrain = la longueur de la barre (équirectangulaire et Mercator)', () => {
        for (const [proj, bbox] of [['auto', [1.5, 45.15, 1.7, 45.25]], ['mercator', [1.5, 45.15, 1.7, 45.25]], ['auto', [-1, 43, 6, 49]]]) {
            const pr = C.project(bbox, 900, 620, proj), lat = (bbox[1] + bbox[3]) / 2, lon = (bbox[0] + bbox[2]) / 2;
            const dLon = 1000 / (111320 * Math.cos(lat * Math.PI / 180)), a = pr.p(lon, lat), b = pr.p(lon + dLon, lat), dLat = 1000 / 111320, c = pr.p(lon, lat + dLat);
            const px = Math.hypot(b[0] - a[0], b[1] - a[1]), py = Math.hypot(c[0] - a[0], c[1] - a[1]);
            assert.ok(Math.abs(px * pr.mpp - 1000) < 15, `${proj} : est-ouest ${px * pr.mpp} m`); assert.ok(Math.abs(py * pr.mpp - 1000) < 15, `${proj} : nord-sud ${py * pr.mpp} m`);
            const sb2 = C.scaleBar(pr.mpp, 900); assert.ok(Math.abs(sb2.px * pr.mpp - sb2.m) < 1e-6); assert.ok(sb2.px > 900 / 12 && sb2.px <= 900 / 5 + 1, `barre de ${sb2.px} px`);
            assert.ok([1, 2, 5].includes(sb2.m / 10 ** Math.floor(Math.log10(sb2.m))), 'une longueur ronde');
            const back = pr.inv(...pr.p(lon + .01, lat - .01)); assert.ok(Math.abs(back[0] - lon - .01) < 1e-9 && Math.abs(back[1] - lat + .01) < 1e-9, 'aller-retour');
        }
        const svg = C.renderSync(C.sample()), m = svg.match(/data-cl-scale="(\d+)"[^>]*>.*?<text x="([\d.]+)" y="18" text-anchor="middle"[^>]*>([^<]+)</);
        assert.ok(m, 'barre dessinée'); assert.equal(m[1], '1000'); assert.equal(m[3], '1 km');
    });
    await t('calques : contours, surfaces, lignes nommées le long de la courbe, points (4 manières), chaleur, hexagones, image, texte courbe, annotation', () => {
        const s = C.sample(), P = s.layers.find(L => L.type === 'points');
        let svg = C.renderSync(s);
        assert.match(svg, /<textPath href="#[^"]+" startOffset="50%" text-anchor="middle">la Ruisse<\/textPath>/, 'le nom de la rivière suit la ligne');
        assert.match(svg, /stroke-dasharray="[\d.]+ [\d.]+"/, 'contour en tirets');
        const cat = layerSvg(svg, P.id); assert.ok((cat.match(/<path|<circle|<rect/g) || []).length >= 10);
        assert.match(svg, />Naissance<\/text>/); assert.match(svg, />Mariage<\/text>/); assert.match(svg, />Décès<\/text>/);
        P.style.mode = 'prop'; svg = C.renderSync(s); assert.match(svg, />4 événements<\/text>/, 'légende des tailles');
        P.style.mode = 'points'; svg = C.renderSync(s); assert.equal((layerSvg(svg, P.id).match(/<circle/g) || []).length, 32, 'un point par événement (les 32 événements fictifs)');
        P.style.mode = 'tranches'; svg = C.renderSync(s); const auto = [...svg.matchAll(/>(\d+(?: à \d+| et plus)?)<\/text>/g)].map(m => m[1]); assert.ok(auto.length >= 2, auto.join('|'));
        P.style.breaks = '1, 3'; svg = C.renderSync(s); assert.match(svg, />1<\/text>/); assert.match(svg, />2 et plus<\/text>/, 'tranches modifiées');
        assert.deepEqual(J(C.breaks([1, 1, 2, 3, 4, 5, 8, 13, 40], 5)), [1, 3, 5, 10, 40]);
        const hs = {...J(s), layers: [...J(s.layers), {id: 'h1', type: 'heat', source: 'demo-lieux', style: {radius: 30}}, {id: 'x1', type: 'hex', source: 'demo-lieux', style: {hexSize: 20}},
            {id: 'im', type: 'image', style: {href: 'media/vieux-plan.jpg', bbox: [1.58, 45.19, 1.62, 45.21]}}, {id: 't1', type: 'text', style: {text: 'Faubourg VALOMBRE', x: 300, y: 200, curve: 40, size: 20, caps: true, ls: 2, font: 'garamond', halo: 'contour'}},
            {id: 'a1', type: 'annotation', style: {text: 'Ici', x: 80, y: 80, tgt: [1.6, 45.2], bend: 40}}]};
        svg = C.renderSync(hs);
        assert.match(layerSvg(svg, 'h1'), /fill="url\(#[^"]+hg/); assert.match(svg, /<radialGradient/);
        assert.ok((layerSvg(svg, 'x1').match(/<path d="M[^"]+Z"/g) || []).length >= 4, 'hexagones');
        assert.match(layerSvg(svg, 'im'), /<image href="media\/vieux-plan.jpg" x="[\d.-]+" y="[\d.-]+" width="[\d.]+" height="[\d.]+"/);
        const tx = layerSvg(svg, 't1'); assert.match(tx, /<textPath[^>]*>FAUBOURG VALOMBRE<\/textPath>/); assert.match(tx, /letter-spacing="2"/); assert.match(tx, /Garamond/); assert.match(tx, /stroke="#000"/);
        const an = layerSvg(svg, 'a1'); assert.match(an, /<path d="M[\d. ]+Q[\d. ]+ [\d.]+ [\d.]+"[^>]*marker-end="url\(#/, 'flèche courbée'); assert.match(an, />Ici</);
        assert.doesNotMatch(svg, /NaN/);
    });
    await t('styles tout faits, couleurs du style (null = rôle), fond papier / quadrillé, ombres, opacité, fusion, calque caché', () => {
        const s = C.sample(); const bgOf = svg => svg.match(/<g data-cl-fond="1"><rect width="900" height="620" fill="([^"]+)"/)[1];
        assert.equal(bgOf(C.renderSync(s)), '#f6efe1'); assert.match(C.renderSync(s), /feTurbulence/);
        for (const [k, p] of Object.entries(C.PRESETS)) { const s2 = {...J(s), preset: k, theme: null}; const svg = C.renderSync(s2); assert.equal(bgOf(svg), p.bg, k); assert.doesNotMatch(svg, /NaN/); }
        const pa = C.renderSync({...J(s), preset: 'pastel', theme: null}); assert.match(pa, /<rect width="900" height="620" fill="url\(#[^"]+-grid\)"/);
        const L = s.layers.find(x => x.type === 'points'); L.style.mode = 'points'; L.style.color = '#123456';
        assert.match(C.renderSync(s), /fill="#123456"/); delete L.style.color; assert.match(layerSvg(C.renderSync({...J(s), preset: 'nuit', theme: null}), L.id), /fill="#ffc94a"/, 'couleur du style');
        L.style.shadow = 'douce'; assert.match(layerSvg(C.renderSync(s), L.id), /filter="url\(#[^"]+-soft\)"/);
        L.style.shadow = 'decalee'; assert.match(layerSvg(C.renderSync(s), L.id), /transform="translate\(3 3\)"/);
        L.style.shadow = 'points'; assert.match(layerSvg(C.renderSync(s), L.id), /-shc" transform="translate\(4 4\)"/);
        L.opacity = .4; L.blend = 'multiply'; assert.match(C.renderSync(s), new RegExp(`data-cl-layer="${L.id}" data-cl-type="points" opacity="0.4" style="mix-blend-mode:multiply"`));
        L.visible = false; assert.doesNotMatch(C.renderSync(s), new RegExp(`data-cl-layer="${L.id}"`));
        s.deco.legend = {show: true, x: 40, y: 50, title: 'Légende'}; s.deco.north.x = 100; s.deco.north.y = 120; const svg = C.renderSync(s);
        assert.match(svg, /data-cl-drag="legend" transform="translate\(40 50\)"/); assert.match(svg, /data-cl-drag="north" transform="translate\(100 120\)"/);
        s.deco.visible = false; assert.doesNotMatch(C.renderSync(s), /data-cl-drag="legend"/);
    });
    await t('données figées : elles servent telles quelles (la source n’est pas lue) ; collect() rend les données de chaque calque', async () => {
        let loads = 0; C.registerSource('compteur', {label: 'Compteur', group: 'Essais', bbox: false, kind: 'points', load: async () => { loads++; return {type: 'FeatureCollection', features: [{type: 'Feature', geometry: {type: 'Point', coordinates: [1.6, 45.2]}, properties: {place: 'Vivant'}}]}; }});
        const s = C.sample(); s.layers = [{id: 'p', type: 'points', source: 'compteur', style: {mode: 'prop'}}];
        const data = await C.collect(s); assert.equal(loads, 1); assert.equal(data.p.features.length, 1);
        s.frozen = {at: '2026-12-03', data: {p: {type: 'FeatureCollection', features: [{type: 'Feature', geometry: {type: 'Point', coordinates: [1.61, 45.21]}, properties: {place: 'Figé'}}]}}};
        C.registerSource('compteur', {...C.sources.compteur}); // vide la mémoire
        const r = await C.render(s); assert.equal(loads, 1, 'rien relu'); assert.match(r.svg, /<title>Figé : 1 événement<\/title>/); assert.doesNotMatch(r.svg, /Vivant/);
    });
    await t('« lieux de ma famille » : filtres famille, sortes, période, recensements, adresse précise ; le placer à l’adresse est appelé', async () => {
        const pts = async p => J((await C.familyPoints(p)).features.map(f => f.properties));
        let all = await pts({}); assert.equal(all.length, 5); assert.ok(all.some(p => p.tag === 'CENS' && p.cat === 'dom'));
        assert.deepEqual((await pts({families: ['mazaud']})).map(p => p.id), [1, 2]);
        assert.deepEqual((await pts({cats: ['dec']})).map(p => p.id), [3]);
        assert.deepEqual((await pts({yearFrom: 1900, yearTo: 1935})).map(p => p.id).sort(), [2, 3, 5]);
        assert.deepEqual(J((await C.familyPoints({locationMode: 'combined'})).features.find(f => f.properties.id === 3).geometry.coordinates), [1.401, 45.901], 'l’adresse précise');
        assert.deepEqual(J((await C.familyPoints({locationMode: 'city'})).features.find(f => f.properties.id === 3).geometry.coordinates), [1.4, 45.9], 'la commune seulement');
        let seen = null; const off = C.registerPlacer(async (f, ctx) => { seen = ctx.params; return f.map(x => ({...x, properties: {...x.properties, approx: true}})); });
        all = await pts({atAddress: true}); assert.ok(seen && seen.atAddress); assert.ok(all.every(p => p.approx)); off();
        assert.match(C.renderSync({...C.sample(), layers: [{id: 'f', type: 'points', source: 'inline', params: {points: [{lat: 45.2, lon: 1.6}]}}]}), /data-cl-layer="f"/);
    });
    await t('type des Diagrammes « Carte à dessiner » : groupe à part (pas « Cartes »), exemple, rendu synchrone dans la galerie, outil plein écran', async () => {
        const K = R.KINDS.cartelibre; assert.ok(K); assert.equal(K.group, 'Cartes à dessiner'); assert.equal(typeof K.openTool, 'function');
        const spec = {kind: 'cartelibre', ...J(K.sample())}; assert.equal(spec.kind, 'cartelibre');
        const out = K.render(spec, 600, 12); assert.match(out.svg, /^<svg/); assert.equal(out.h, Math.round(600 * 620 / 900));
        const svg = R.svg(spec, 480); assert.match(svg, /data-carte-libre="1"/); assert.doesNotMatch(svg, /NaN/);
        assert.equal(spec.layers.length, 0, 'un nouveau diagramme « Carte à dessiner » est vierge');
        const res = await K.resolve({...spec, ...J(C.sample())}); assert.ok(res.__cl && Object.keys(res.__cl).length >= 5);
    });
    await t('pré-remplir : une petite carte (cadre et points) et une carte des diagrammes (ronds placés)', () => {
        const s = C.fromMiniMap({bounds: () => ({west: 1.2, south: 45.8, east: 1.5, north: 46}), points: [{lat: 45.83, lon: 1.26, label: 'Valombre'}, {lat: 45.9, lon: 1.4, label: 'Saint-Lacombe'}], w: 600, h: 400});
        assert.deepEqual(J(s.view.bbox), [1.2, 45.8, 1.5, 46]); const P = s.layers.find(L => L.type === 'points'); assert.equal(P.source, 'inline'); assert.equal(P.params.points.length, 2);
        const d = C.fromDiagram({kind: 'bubblemap', o: {}, rows: [{label: 'Valombre 45.83, 1.26', s0: 4}, {label: 'Saint-Lacombe', lat: 45.9, lon: 1.4, s0: 2}]}, 'Ronds');
        assert.equal(d.title, 'Ronds'); assert.equal(d.layers.find(L => L.type === 'points').params.points.length >= 1, true);
    });
};

/* ── 2. Navigateur ── */
const php = (() => { const r = spawnSync('php', ['-v'], {encoding: 'utf8'}); return r.status === 0 ? 'php' : null; })();
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'});
const freePort = () => new Promise(res => { const s = require('node:net').createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
const SEED = `require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; $pdo = db();
$tag = function ($t) use ($pdo) { $s = $pdo->prepare("SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1"); $s->execute([$t]); return (int) $s->fetchColumn(); };
$pl = []; foreach ([["Valombre", 45.83, 1.26], ["Saint-Lacombe", 45.9, 1.4], ["Mazaud-le-Bas", 45.78, 1.33]] as [$n, $la, $lo]) { $pdo->prepare("INSERT INTO places(name,county,state,country,latitude,longitude) VALUES(?,'Haute-Vienne','Nouvelle-Aquitaine','France',?,?)")->execute([$n, $la, $lo]); $pl[] = (int) $pdo->lastInsertId(); }
$k = 0; foreach ([["Jean", "MAZAUD"], ["Marie", "LACOMBE"], ["Louis", "DURAND"], ["Rose", "VALOMBRE"], ["Paul", "MAZAUD"], ["Anne", "DURAND"]] as [$f, $l]) {
  $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,'deceased')")->execute([$f, $l, $k % 2 ? "female" : "male"]); $p = (int) $pdo->lastInsertId();
  foreach ([["BIRT", 1860 + $k * 7], ["DEAT", 1920 + $k * 3], ["RESI", 1890 + $k * 4]] as $j => [$t, $y]) $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES('person',?,?,?,?,?,?)")->execute([$p, $tag($t), (string) $y, $y, "$y-01-01", $pl[($k + $j) % 3]]);
  $k++; }
echo "ok";`;

const browserPart = async () => {
    if (!php) { console.log('… pas de PHP : partie navigateur sautée'); return; }
    let chromium; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { console.log('… pas de Playwright : partie navigateur sautée'); return; } }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-cl-'));
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(php, ['-r', SEED], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (r.status !== 0 || !/ok$/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch();
    const errors = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|tile|ERR_FAILED/i.test(m.text())) errors.push('console : ' + m.text()); }); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const newCtx = async o => { const c = await browser.newContext({deviceScaleFactor: 2, acceptDownloads: true, ...o}); await c.route(u => !String(u).startsWith(base), rt => rt.abort()); return c; };
    const ready = async p => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.carteLibre && window.LCNDA_EXT?.diagramsInternals && window.LCNDA_EXT?.diagrammesOnglet && window.LCNDA_EXT?.diagramRender?.KINDS?.cartelibre && window.LCNDA_EXT?.miniMap, null, {timeout: 40000}); await p.waitForTimeout(300); };
    const until = (p, fn, arg, what, timeout = 20000) => p.waitForFunction(fn, arg, {timeout}).catch(() => { throw new Error('attente : ' + what); });
    const shot = async (p, name) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, name + '.png')}); };
    const toolOpen = p => p.waitForSelector('dialog.cl-tool[open] [data-cl-map] svg', {timeout: 20000});
    const toolSpec = p => p.evaluate(() => window.LCNDA_EXT.carteLibre.current()?.spec());
    const closeTool = p => p.evaluate(() => window.LCNDA_EXT.carteLibre.current()?.close({silent: true}));
    const loaded = p => until(p, () => { const s = document.querySelector('dialog.cl-tool [data-cl-map] svg'); return s && !s.getAttribute('data-cl-pending'); }, null, 'données chargées');
    try {
        const ctx = await newCtx({viewport: {width: 1440, height: 950}}), p = await ctx.newPage(); watch(p); await ready(p);
        let savedId = 0;
        await t('navigateur : ouvrir depuis 📈 Diagrammes (galerie → « Carte à dessiner ») : calques, carte, style, en plein écran', async () => {
            await p.evaluate(() => { location.hash = '#diagrammes/nouveau/dessin'; });
            const tile = p.locator('.h-dg-tile', {hasText: 'Carte à dessiner'}).first(); await tile.waitFor({timeout: 60000});
            await p.waitForSelector('.h-dg-gallery[data-dg-ready]', {state: 'attached', timeout: 30000}); // ⚡ toutes les vignettes dessinées (elles arrivent après l’ouverture : heritage-diagrams.js, 930f72e)
            assert.match(await tile.innerHTML(), /data-carte-libre="1"/, 'aperçu dans la galerie');
            await tile.click(); await toolOpen(p); await loaded(p);
            // une carte neuve est vierge : par où commencer (données, fond, Dessin vectoriel, l'exemple)
            assert.equal((await toolSpec(p)).layers.length, 0, 'carte vierge'); await p.waitForSelector('.cl-tool [data-cl-empty]');
            for (const c of ['clo-add', 'addlayer', 'tovector', 'example']) assert.equal(await p.locator(`.cl-tool [data-cl-empty] [data-cl-cmd="${c}"]`).count(), 1, c);
            assert.equal(await p.locator('.cl-tool header [data-cl-cmd="tovector"]').count(), 1, '✏ Dessin vectoriel dans la barre');
            await p.click('.cl-tool [data-cl-empty] [data-cl-cmd="example"]'); await until(p, () => window.LCNDA_EXT.carteLibre.current().spec().layers.length === 7, null, 'l’exemple'); await loaded(p);
            assert.equal(await p.locator('.cl-tool [data-cl-empty]').count(), 0, 'plus de message une fois commencée');
            const info = await p.evaluate(() => ({rows: document.querySelectorAll('.cl-tool [data-cl-li]').length, secs: [...document.querySelectorAll('.cl-tool [data-cl-sec]')].map(d => d.dataset.clSec), presets: document.querySelectorAll('.cl-tool [data-cl-preset]').length, modal: document.querySelector('dialog.cl-tool').matches(':modal')}));
            assert.equal(info.rows, 7 + 2, 'les calques + « Titre, légende… » + « Fond »'); assert.ok(info.presets >= 10); assert.ok(info.modal);
            for (const k of ['presets', 'texte', 'couleurs', 'effets', 'sources']) assert.ok(info.secs.includes(k), k);
            await shot(p, '01-diagrammes-outil');
        });
        await t('navigateur : calques 👁 🔒 opacité ▲▼, verrou qui empêche de déplacer, style tout fait « Nuit », police et couleur', async () => {
            const s0 = await toolSpec(p), rues = s0.layers.find(L => L.name === 'Rues'), pts = s0.layers.find(L => L.type === 'points');
            const li = id => `.cl-tool [data-cl-li="${id}"]`;
            await p.click(`${li(rues.id)} [data-cl-eye]`); await until(p, id => !document.querySelector(`.cl-tool svg [data-cl-layer="${id}"]`), rues.id, 'Rues cachées');
            await p.click(`${li(rues.id)} [data-cl-eye]`); await until(p, id => !!document.querySelector(`.cl-tool svg [data-cl-layer="${id}"]`), rues.id, 'Rues revenues');
            await p.click(`${li(pts.id)} [data-cl-pick]`); await p.$eval(`${li(pts.id)} [data-cl-op]`, e => { e.value = '50'; e.dispatchEvent(new Event('input', {bubbles: true})); });
            await until(p, id => document.querySelector(`.cl-tool svg [data-cl-layer="${id}"]`)?.getAttribute('opacity') === '0.5', pts.id, 'opacité 50 %');
            const before = (await toolSpec(p)).layers.map(L => L.id); await p.click(`${li(pts.id)} [data-cl-dn]`);
            const after = (await toolSpec(p)).layers.map(L => L.id); const i = before.indexOf(pts.id); assert.equal(after.indexOf(pts.id), i - 1, '▼ descend d’un cran');
            // verrou : la légende (déco) verrouillée ne bouge plus
            await p.click(`${li('_deco')} [data-cl-lock]`); assert.equal((await toolSpec(p)).deco.locked, true);
            const box = await p.locator('.cl-tool svg [data-cl-drag="north"]').boundingBox();
            await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.down(); await p.mouse.move(box.x - 80, box.y + 60, {steps: 5}); await p.mouse.up();
            assert.equal((await toolSpec(p)).deco.north.x, undefined, 'le nord verrouillé n’a pas bougé');
            await p.click(`${li('_deco')} [data-cl-lock]`);
            await p.click('.cl-tool [data-cl-preset="nuit"]'); await until(p, () => document.querySelector('.cl-tool svg [data-cl-fond] rect')?.getAttribute('fill') === '#0f1626', null, 'style Nuit');
            await p.click(`${li('_fond')} [data-cl-pick]`); await p.selectOption('.cl-tool select[data-cl-k="theme.font"]', 'courier');
            await until(p, () => /Courier/.test(document.querySelector('.cl-tool svg [data-cl-drag="title"] text')?.getAttribute('font-family') || ''), null, 'police du titre');
            await p.click('.cl-tool [data-cl-sw="#2a9d8f"]'); assert.equal((await toolSpec(p)).theme.acc, '#2a9d8f');
            assert.match(await p.textContent('.cl-tool [data-cl-style]'), /« Nuit » modifié/);
            await shot(p, '02-nuit');
            await p.click('.cl-tool [data-cl-preset="creme"]');
        });
        await t('navigateur : texte libre écrit au double-clic, annotation à flèche, légende glissée, ↶ ↷', async () => {
            await p.click('.cl-tool [data-cl-cmd="addtext"]'); const tl = (await toolSpec(p)).layers.at(-1); assert.equal(tl.type, 'text');
            await p.locator(`.cl-tool svg [data-cl-text="${tl.id}"] text`).dblclick(); await p.waitForSelector('.cl-tool textarea.cl-edit');
            await p.fill('.cl-tool textarea.cl-edit', 'Chez les LACOMBE'); await p.press('.cl-tool textarea.cl-edit', 'Enter');
            await until(p, () => /Chez les LACOMBE/.test(document.querySelector('.cl-tool [data-cl-map] svg')?.outerHTML || ''), null, 'texte écrit');
            await p.click('.cl-tool [data-cl-cmd="addnote"]'); const an = (await toolSpec(p)).layers.at(-1); assert.equal(an.type, 'annotation');
            assert.match(await p.$eval(`.cl-tool svg [data-cl-ann="${an.id}"]`, g => g.innerHTML), /marker-end/);
            const box = await p.locator('.cl-tool svg [data-cl-drag="legend"]').boundingBox();
            await p.mouse.move(box.x + 10, box.y + 10); await p.mouse.down(); await p.mouse.move(box.x - 300, box.y - 200, {steps: 6}); await p.mouse.up();
            const lg = (await toolSpec(p)).deco.legend; assert.ok(Number.isFinite(lg.x) && Number.isFinite(lg.y), 'légende déplacée');
            await p.click('.cl-tool [data-cl-cmd="undo"]'); assert.equal((await toolSpec(p)).deco.legend.x, undefined, '↶ remet la légende');
            await p.click('.cl-tool [data-cl-cmd="undo"]'); assert.ok(!(await toolSpec(p)).layers.some(L => L.id === an.id), '↶ retire l’annotation');
            await p.click('.cl-tool [data-cl-cmd="redo"]'); assert.ok((await toolSpec(p)).layers.some(L => L.id === an.id), '↷ la remet');
            await p.keyboard.press('Control+z'); assert.ok(!(await toolSpec(p)).layers.some(L => L.id === an.id), '⌘Z');
            await shot(p, '03-texte-annotation');
        });
        await t('navigateur : enregistrer (diagramme « cartelibre »), fermer, rouvrir depuis l’onglet avec le même contenu', async () => {
            await p.fill('.cl-tool [data-cl-name]', 'Les MAZAUD à Valmont'); await p.click('.cl-tool [data-cl-cmd="save"]');
            await until(p, () => window.LCNDA_EXT.carteLibre.current()?.id() > 0, null, 'enregistrée');
            savedId = await p.evaluate(() => window.LCNDA_EXT.carteLibre.current().id());
            await until(p, id => location.hash === `#diagrammes/${id}`, savedId, 'adresse de l’onglet');
            await p.click('.cl-tool [data-cl-cmd="close"]'); await until(p, () => !document.querySelector('dialog.cl-tool'), null, 'fermée');
            const d = await p.evaluate(async id => (await window.LCNDA_APP.api('diagrams')).diagrams.find(x => Number(x.id) === id), savedId);
            assert.equal(d.kind, 'cartelibre'); assert.equal(d.name, 'Les MAZAUD à Valmont'); assert.ok(d.spec.layers.some(L => L.style?.text === 'Chez les LACOMBE'));
            await p.evaluate(id => window.LCNDA_EXT.diagrammesOnglet.edit(id), savedId); await toolOpen(p);
            assert.equal(await p.inputValue('.cl-tool [data-cl-name]'), 'Les MAZAUD à Valmont'); assert.match(await p.$eval('.cl-tool [data-cl-map] svg', s => s.outerHTML), /Chez les LACOMBE/);
        });
        await t('navigateur : exporter SVG et PNG (menu ⤓ Exporter) ; PDF par le fabricant de l’app', async () => {
            await p.click('.cl-tool [data-cl-cmd="export"]'); const dl = p.waitForEvent('download'); await p.getByText('Dessin SVG', {exact: false}).first().click();
            const f = await (await dl).path(), svg = fs.readFileSync(f, 'utf8'); assert.match(svg, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/); assert.match(svg, /Chez les LACOMBE/); assert.doesNotMatch(svg, /NaN/);
            assert.match((await (await dl).suggestedFilename()), /\.svg$/);
            await p.click('.cl-tool [data-cl-cmd="export"]'); const dl2 = p.waitForEvent('download'); await p.getByText('Image PNG', {exact: false}).first().click();
            const png = fs.readFileSync(await (await dl2).path()); assert.equal(png.slice(1, 4).toString(), 'PNG'); assert.equal(png.readUInt32BE(16), 1800, 'deux fois la largeur');
            const pdf = await p.evaluate(async () => { const b = await window.LCNDA_EXT.carteLibre.exportAs('pdf', window.LCNDA_EXT.carteLibre.current().spec(), {download: false}); return [b.type, (await b.slice(0, 5).text())]; });
            assert.equal(pdf[1], '%PDF-');
            await closeTool(p);
        });
        await t('navigateur : ouvrir depuis Listes → 🛠️ Outils de modification (la carte enregistrée y est ; « ＋ Nouvelle carte »)', async () => {
            await p.evaluate(() => window.LCNDA_EXT.openEditToolTab('cartelibre'));
            await p.waitForSelector(`[data-et-open="${savedId}"]`, {timeout: 20000});
            await p.click('[data-et-new]'); await toolOpen(p); assert.equal(await p.evaluate(() => window.LCNDA_EXT.carteLibre.current().id()), 0); await closeTool(p);
            await p.click(`[data-et-open="${savedId}"]`); await toolOpen(p); assert.equal(await p.inputValue('.cl-tool [data-cl-name]'), 'Les MAZAUD à Valmont'); await closeTool(p);
        });
        await t('navigateur : « 🖌 Dessiner cette carte » sur la Carte : même cadre, mêmes points (lieux de ma famille)', async () => {
            await p.evaluate(() => window.LCNDA_APP.setModule('carte')); const b = p.locator('[data-cl-draw="map"]'); await b.waitFor({timeout: 20000});
            await until(p, () => (window.LCNDA_APP.state.mapPoints || []).length > 0, null, 'points de la Carte');
            await b.click(); await toolOpen(p); await loaded(p);
            const s = await toolSpec(p), P = s.layers.find(L => L.type === 'points'); assert.equal(P.source, 'famille');
            const n2 = await p.$$eval(`.cl-tool svg [data-cl-layer="${P.id}"] g`, l => l.length); assert.ok(n2 >= 3, `${n2} points`);
            const [w, so, e, no] = s.view.bbox; assert.ok(w < 1.26 && e > 1.4 && so < 45.78 && no > 45.9, `cadre ${s.view.bbox}`);
            await shot(p, '04-depuis-carte'); await closeTool(p);
        });
        await t('navigateur : « 🖌 » d’une petite carte, et d’une carte des diagrammes (ronds)', async () => {
            await p.evaluate(() => { const d = document.createElement('div'); d.id = 'mm-test'; d.style.cssText = 'position:fixed;left:20px;top:20px;z-index:99;width:600px;background:#fff'; d.innerHTML = window.LCNDA_EXT.miniMap([{lat: 45.83, lon: 1.26, label: 'Valombre'}, {lat: 45.9, lon: 1.4, label: 'Saint-Lacombe'}], [], {height: 300}); document.body.appendChild(d); });
            await p.waitForSelector('#mm-test [data-mm-ready] [data-cl-draw="minimap"]'); await p.click('#mm-test [data-cl-draw="minimap"]'); await toolOpen(p);
            const s = await toolSpec(p); assert.equal(s.layers.find(L => L.type === 'points').params.points.length, 2); await closeTool(p);
            await p.evaluate(() => document.getElementById('mm-test').remove());
            await p.evaluate(() => { const R = window.LCNDA_EXT.diagramRender; window.LCNDA_EXT.openDiagramEditor(null, {spec: {kind: 'bubblemap', ...JSON.parse(JSON.stringify(R.KINDS.bubblemap.sample()))}, name: 'Ronds', onClose: () => {}}); });
            await p.waitForSelector('.h-dg-dlg [data-dg-draw]:not([hidden])'); await p.click('.h-dg-dlg [data-dg-draw]'); await toolOpen(p);
            assert.ok(await p.evaluate(() => document.querySelector('dialog.cl-tool').matches(':modal')), 'au-dessus de l’éditeur');
            const s2 = await toolSpec(p); assert.ok(s2.layers.find(L => L.type === 'points').params.points.length >= 2); await closeTool(p);
            await p.evaluate(() => document.querySelectorAll('.h-dg-dlg').forEach(d => { try { d.close(); } catch (_) {} d.remove(); }));
        });
        await ctx.close();
        const c2 = await newCtx({viewport: {width: 390, height: 844}, colorScheme: 'dark'}); await c2.addInitScript(() => { try { localStorage.setItem('genealogie-design', JSON.stringify({preset: 'dark'})); } catch (_) {} }); // le vrai thème sombre de l'app
        const q = await c2.newPage(); watch(q); await ready(q);
        await t('navigateur : 390 px sombre : rien ne déborde, ▲▼ visibles, panneaux lisibles', async () => {
            assert.equal(await q.evaluate(() => document.documentElement.dataset.theme), 'dark'); await q.evaluate(() => { window.LCNDA_EXT.carteLibre.open(); }); await toolOpen(q); await loaded(q);
            const o = await q.evaluate(() => { const d = document.querySelector('dialog.cl-tool'), body = d.querySelector('.cl-body'); return {dw: d.scrollWidth - d.clientWidth, bw: body.scrollWidth - body.clientWidth, top: d.querySelector('.cl-top').scrollWidth - d.querySelector('.cl-top').clientWidth, bg: getComputedStyle(d.querySelector('.cl-layers')).backgroundColor, li: getComputedStyle(d.querySelector('.cl-lay li[draggable]')).backgroundColor, cv: getComputedStyle(d.querySelector('.cl-canvas')).backgroundColor}; });
            assert.ok(o.dw <= 1 && o.bw <= 1 && o.top <= 1, JSON.stringify(o)); for (const k of ['bg', 'li', 'cv']) assert.notEqual(o[k], 'rgb(255, 255, 255)', 'thème sombre : ' + k);
            const [fg, bg] = await q.$eval('.cl-tool .cl-lay li[draggable] .cl-nm', e => [getComputedStyle(e).color, getComputedStyle(e.closest('li')).backgroundColor]);
            const lum = c => { const m = c.match(/\d+(\.\d+)?/g).map(Number), f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(m[0]) + .7152 * f(m[1]) + .0722 * f(m[2]); };
            const L1 = lum(fg), L2 = lum(bg); assert.ok((Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05) >= 4.5, `contraste ${fg} sur ${bg}`);
            const ud = await q.locator('.cl-tool [data-cl-up]').first().boundingBox(); assert.ok(ud && ud.x + ud.width <= 390);
            for (const sel of ['[data-cl-cmd="save"]', '[data-cl-cmd="close"]', '[data-cl-map]']) { const b = await q.locator('.cl-tool ' + sel).boundingBox(); assert.ok(b && b.x >= 0 && b.x + b.width <= 391, sel); }
            await shot(q, '05-390-sombre');
            await q.locator('.cl-tool [data-cl-style]').scrollIntoViewIfNeeded(); await shot(q, '06-390-style');
        });
        await c2.close();
        await t('navigateur : aucune erreur JavaScript', () => { assert.deepEqual(errors, []); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};

(async () => {
    await sandbox();
    if (!process.env.CL_NOBROWSER) await browserPart();
    console.log(failed ? `${failed} essai(s) en échec sur ${n + failed}` : `🖌 Carte à dessiner : ${n} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
