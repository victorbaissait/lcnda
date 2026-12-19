'use strict';
/**
 * 🖌 Carte à dessiner — vague 3 « façon QGIS » (assets/js/heritage-carte-libre-sig.js, heritage-carte-libre-sig-ui.js) et le moteur :
 *     node tests/test-carte-libre-sig.js        (CL_NOBROWSER=1 : sans la partie navigateur)
 * 1. Sans navigateur : questions (analyseur à la main, refus des entrées malveillantes), calage affine, point dans une zone et comptes,
 *    le plus proche, longueurs et surfaces géodésiques, Voronoï, enveloppe et centres, grilles ASCII / GeoTIFF, relief ombré, courbes,
 *    exports relus (GeoJSON, KML, GPX, CSV, GeoPackage relu par SQLite de PHP), style par règles, zoom, grille, étendue des calques.
 * 2. Navigateur (Playwright) : la carte se cadre sur chaque calque ajouté (arrondissements, communes, départements, ville d'exemple,
 *    points de la famille, chaleur, hexagones…), ⤢ Tout voir, 🔒 Bloquer la vue ; chaque outil (dessin + aimantation, règle, calage,
 *    table, question, analyses, relief, cadastre, rideau, vues, export, règles, zoom, étiquettes, groupes, modèles, grille et
 *    projection) ; ↶ ; consultation ; 390 px clair et sombre ; aucune erreur JavaScript.
 * Serveur PHP de l'essai : port 20915 (aucun autre essai ne le prend).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const PORT = 20915;
let failed = 0, n = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const near = (a, b, eps, m) => assert.ok(Math.abs(a - b) <= eps, `${m || ''} : ${a} ≠ ${b} (± ${eps})`);
const J = v => JSON.parse(JSON.stringify(v));

/* ── 1. Bac à sable ── */
const sb = {window: {}, console, setTimeout, clearTimeout, setInterval, clearInterval, Intl, Math, JSON, Date, Promise, TextDecoder, TextEncoder, Blob, Response, DecompressionStream, CompressionStream};
sb.window.LCNDA_APP = {api: async () => ({points: []})};
sb.window.LCNDA_EXT = {};
sb.window.LCNDA_SHEET = require(path.join(appRoot, 'assets/js/app-tableur-engine.js'));
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-carte-libre.js', 'heritage-carte-libre-outils.js', 'heritage-carte-libre-sig.js']) {
    try { vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sb, {filename: f}); } catch (e) { if (f !== 'heritage-diagram-cartes.js') throw e; }
}
const ext = sb.window.LCNDA_EXT, C = ext.carteLibre, O = ext.carteLibreOutils, S = ext.carteLibreSig;
const F = (geometry, properties = {}) => ({type: 'Feature', geometry, properties});
const FCx = features => ({type: 'FeatureCollection', features});
const sq = (x0, y0, x1, y1, p = {}) => F({type: 'Polygon', coordinates: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]]}, p);
const pt = (x, y, p = {}) => F({type: 'Point', coordinates: [x, y]}, p);

const sandbox = async () => {
    await t('❓ questions : français, accents, guillemets ou pas, fonctions ; refus clair de ce qui n’est pas permis (rien n’est exécuté)', () => {
        const f = pt(1.26, 45.83, {'métier': 'Tisserand', year: 1790, name: 'Jean MAZAUD', famille: 'MAZAUD', n: 3});
        const ok = (q, v) => assert.deepEqual(S.compile(q).value(f, 0), v, q);
        ok("métier = 'tisserand' et année < 1800", true); ok('métier = tisserand et année < 1800', true); ok("nom contient 'maz'", true); ok("nom commence par 'Jean'", true);
        ok('année entre 1780 et 1800', true); ok('non (année < 1800)', false); ok('famille est vide', false); ok('1900 - année', 110); ok('majuscules(nom)', 'JEAN MAZAUD');
        ok("si(année < 1800, 'ancien', 'récent')", 'ancien'); ok('arrondi($lat)', 46); ok('$n', 3);
        for (const bad of ['constructor', '__proto__.x', 'alert(1)', 'x = 1; y', 'nom = "a', 'année < (1 + ', 'process.exit()', "fetch('http://x')", 'a'.repeat(600), '('.repeat(60) + '1' + ')'.repeat(60)]) {
            assert.throws(() => S.compile(bad), e => e.expr === true || /interdit|inconnue|compris|fermé|long|profond|attendu|manque|parenth/i.test(e.message), 'refusé : ' + bad.slice(0, 40)); assert.ok(S.checkExpr(bad), 'message : ' + bad.slice(0, 30));
        }
        assert.equal(Object.prototype.polluted, undefined); assert.equal(S.checkExpr('année < 1800'), '');
        const src = fs.readFileSync(path.join(appRoot, 'assets/js/heritage-carte-libre-sig.js'), 'utf8') + fs.readFileSync(path.join(appRoot, 'assets/js/heritage-carte-libre-sig-ui.js'), 'utf8');
        assert.ok(!/\beval\s*\(|new Function\s*\(|\bFunction\s*\(/.test(src), 'ni eval ni Function');
    });
    await t('📏 longueurs et surfaces sur la sphère ; 🧮 points dans les zones ; 🎯 le plus proche ; ⬡ Voronoï ; ◯ enveloppe et centres', () => {
        near(S.lineKm([[2.3522, 48.8566], [5.3698, 43.2965]]), 660.5, 2.5, 'Paris → Marseille'); near(S.kmBetween([0, 0], [1, 0]), 111.19, .1, '1° à l’équateur');
        near(S.geomAreaKm2({type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]]}), 12364, 30, '1°×1° à l’équateur');
        near(S.geomAreaKm2({type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]], [[.25, .25], [.75, .25], [.75, .75], [.25, .75], [.25, .25]]]}), 12364 * .75, 40, 'avec un trou');
        assert.equal(S.fmtLen(.85), '850 m'); assert.match(S.fmtArea(.35), /35 ha/); assert.match(S.fmtLen(12.4), /12,4 km/);
        const zones = FCx([sq(0, 0, 1, 1, {name: 'A'}), sq(1, 0, 2, 1, {name: 'B'})]), pts = FCx([pt(.5, .5, {v: 2, m: 'x'}), pt(.6, .4, {v: 4, m: 'x'}), pt(1.5, .5, {v: 10, m: 'y'}), pt(5, 5)]);
        const c = S.pointsInZones(zones, pts, {field: 'v', cat: 'm'}); assert.deepEqual(c.map(r => r.n), [2, 1]); assert.equal(c[0].sum, 6); assert.equal(c[0].mean, 3); assert.equal(c[0].top[0][0], 'x');
        const nn = S.nearest(FCx([pt(0, 0)]), FCx([pt(1, 0, {name: 'a'}), pt(0, .5, {name: 'b'})])); assert.equal(nn[0].j, 1); near(nn[0].km, 55.6, .2);
        assert.equal(S.nearest(FCx([pt(.5, .5)]), zones)[0].km, 0, 'dans la zone : 0 km');
        const v = S.voronoi(FCx([pt(0, 0), pt(2, 0), pt(1, 2)]), [-1, -1, 3, 3]); assert.equal(v.features.length, 3);
        const tot = v.features.reduce((s, f) => s + S.geomAreaKm2(f.geometry), 0); near(tot, S.geomAreaKm2(sq(-1, -1, 3, 3).geometry), tot * .01, 'les zones pavent le cadre');
        v.features.forEach((f, i) => assert.ok(S.inGeom([[0, 0], [2, 0], [1, 2]][i], f.geometry), 'chaque point dans sa zone'));
        const hc = S.hullsAndCentres(FCx([pt(0, 0), pt(2, 0), pt(1, 2), pt(1, .5)])); assert.equal(hc.hulls.features.length, 1); assert.equal(hc.hulls.features[0].geometry.coordinates[0].length, 4, 'le point du milieu n’est pas sur l’enveloppe');
        assert.deepEqual(J(hc.centres.features.find(f => f.properties.kind === 'centre_moyen').geometry.coordinates), [1, .625]);
        assert.deepEqual(J(S.convexHull([[0, 0], [1, 1], [2, 2]])).length >= 3, true);
    });
    await t('🗺 calage affine : 3 ou 4 repères → la transformation, l’écart moyen ; repères alignés refusés', () => {
        const r = S.affineFit([{px: 0, py: 0, lon: 1, lat: 46}, {px: 100, py: 0, lon: 2, lat: 46}, {px: 0, py: 100, lon: 1, lat: 45}, {px: 100, py: 100, lon: 2, lat: 45}]);
        near(r.rms, 0, 1e-6); assert.deepEqual(J(S.applyAffine(r.m, 50, 50)).map(v => Math.round(v * 1e6) / 1e6), [1.5, 45.5]);
        const r2 = S.affineFit([{px: 0, py: 0, lon: 1, lat: 46}, {px: 100, py: 0, lon: 2, lat: 46}, {px: 0, py: 100, lon: 1, lat: 45}, {px: 100, py: 100, lon: 2.01, lat: 45}]); assert.ok(r2.rms > 100 && r2.rms < 1000, 'un repère un peu faux : écart en mètres ' + r2.rms);
        assert.throws(() => S.affineFit([{px: 0, py: 0, lon: 1, lat: 1}, {px: 1, py: 1, lon: 2, lat: 2}, {px: 2, py: 2, lon: 3, lat: 3}]), /align/);
        assert.throws(() => S.affineFit([{px: 0, py: 0, lon: 1, lat: 1}]), /3 points/);
        assert.deepEqual(J(S.georefBox({w: 100, h: 100, m: r.m})).map(v => Math.round(v * 1e6) / 1e6), [1, 45, 2, 46]);
    });
    await t('⛰ grille ASCII → relief ombré (RGBA), courbes de niveau, transformation ; GeoTIFF simple', async () => {
        const g = S.parseASC('ncols 4\nnrows 3\nxllcorner 1\nyllcorner 45\ncellsize 0.01\nNODATA_value -9999\n1 2 3 4\n2 3 4 5\n3 4 5 -9999\n');
        assert.equal(g.w, 4); assert.equal(g.h, 3); near(g.y1, 45.03, 1e-9); assert.ok(Number.isNaN(g.z[11]), 'trou');
        assert.equal(S.hillshade(g, {crs: 'wgs84'}).length, 48); const cs = S.contours(g, 1); assert.deepEqual(J(cs.map(c => c.level)), [2, 3, 4, 5]);
        const gr = S.gridGeoref(g, 'wgs84'); near(S.applyAffine(gr.m, 0, 0)[0], 1, 1e-9); near(S.applyAffine(gr.m, 0, 0)[1], 45.03, 1e-9);
        assert.throws(() => S.parseASC('ncols 99999\nnrows 99999\nxllcorner 0\nyllcorner 0\ncellsize 1\n1'), /grand|trop|illisible|manque/i);
        // un GeoTIFF minimal (8 bits, une bande, sans compression, ModelPixelScale + ModelTiepoint, EPSG:4326)
        const w = 3, h = 2, px = [10, 20, 30, 40, 50, 60], ent = [[256, 3, 1, w], [257, 3, 1, h], [258, 3, 1, 8], [259, 3, 1, 1], [262, 3, 1, 1], [273, 4, 1, 0], [277, 3, 1, 1], [278, 3, 1, h], [279, 4, 1, w * h], [339, 3, 1, 1], [33550, 12, 3, 'scale'], [33922, 12, 6, 'tie'], [34735, 3, 8, 'geo']];
        const dbl = {scale: [.01, .01, 0], tie: [0, 0, 0, 1, 45.02, 0]}, sh = {geo: [1, 1, 0, 1, 2048, 0, 1, 4326]};
        const ifd = 8, extra = ifd + 2 + ent.length * 12 + 4; let off = extra; const blobs = [];
        ent.forEach(e => { if (typeof e[3] === 'string') { const b = e[1] === 12 ? Buffer.alloc(8 * e[2]) : Buffer.alloc(2 * e[2]); (e[1] === 12 ? dbl : sh)[e[3]].forEach((v, i) => (e[1] === 12 ? b.writeDoubleLE(v, i * 8) : b.writeUInt16LE(v, i * 2))); blobs.push(b); e.push(off); off += b.length; } });
        const dataOff = off, buf = Buffer.alloc(dataOff + w * h); buf.write('II', 0); buf.writeUInt16LE(42, 2); buf.writeUInt32LE(ifd, 4); buf.writeUInt16LE(ent.length, ifd);
        ent.forEach((e, i) => { const o = ifd + 2 + i * 12; buf.writeUInt16LE(e[0], o); buf.writeUInt16LE(e[1], o + 2); buf.writeUInt32LE(e[2], o + 4); const v = e[0] === 273 ? dataOff : typeof e[3] === 'string' ? e[4] : e[3]; if (e[1] === 3 && e[2] === 1) buf.writeUInt16LE(v, o + 8); else buf.writeUInt32LE(v, o + 8); });
        let q = extra; blobs.forEach(b => { b.copy(buf, q); q += b.length; }); px.forEach((v, i) => { buf[dataOff + i] = v; });
        const tg = await S.parseGeoTIFF(new Uint8Array(buf)); assert.equal(tg.w, 3); assert.equal(tg.h, 2); assert.deepEqual(J([...tg.z]), px); assert.equal(tg.crs, 'wgs84'); near(tg.x0, 1, 1e-9); near(tg.y1, 45.02, 1e-9);
    });
    await t('⤓ exports relus : GeoJSON, KML, GPX, CSV (sans formule), GeoPackage (relu par SQLite de PHP : intégrité, tables, géométries)', () => {
        const fc = FCx([pt(1.26, 45.83, {name: 'Moulin & cie', 'année': 1820}), F({type: 'LineString', coordinates: [[1, 45], [1.1, 45.1]]}, {name: 'Chemin'}), sq(1, 45, 1.1, 45.1, {name: '=HYPERLINK("x")'})]);
        const gj = S.toGeoJSON([{name: 'Lieux', fc}]); assert.equal(JSON.parse(gj).features.length, 3, 'GeoJSON relu');
        const kml = S.toKML([{name: 'Lieux', fc}], 'Ma carte'), back = O.parseKML(kml).fc; assert.equal(back.features.length, 3, 'KML relu'); assert.ok(kml.includes('Moulin &amp; cie'));
        const gpx = S.toGPX([{name: 'Lieux', fc}]), gb = O.parseGPX(gpx).fc; assert.ok(gb.features.some(f => f.geometry.type === 'Point') && gb.features.some(f => /LineString/.test(f.geometry.type)), 'GPX relu : points et traces');
        const csv = S.toCSV([{name: 'Lieux', fc}]); assert.ok(csv.startsWith('﻿')); assert.ok(!/;=HYPERLINK/.test(csv) && /'=HYPERLINK/.test(csv), 'formule neutralisée'); assert.equal(csv.trim().split('\n').length, 4);
        const gp = S.toGPKG([{name: 'Lieux de la famille', fc}, {name: 'Vide', fc: FCx([])}]); assert.equal(Buffer.from(gp.slice(0, 15)).toString(), 'SQLite format 3');
        const php = spawnSync('php', ['-m'], {encoding: 'utf8'}); if (php.status !== 0 || !/pdo_sqlite/i.test(php.stdout)) return;
        const f = path.join(os.tmpdir(), `lcnda-sig-${process.pid}.gpkg`); fs.writeFileSync(f, gp);
        const r = spawnSync('php', ['-r', `$p = new PDO('sqlite:' . $argv[1]); $o = ['ic' => $p->query('PRAGMA integrity_check')->fetchColumn(), 'app' => (int) $p->query('PRAGMA application_id')->fetchColumn(),
            'contents' => $p->query('SELECT table_name, data_type, srs_id FROM gpkg_contents ORDER BY table_name')->fetchAll(PDO::FETCH_NUM), 'geomcols' => $p->query('SELECT table_name, column_name, geometry_type_name FROM gpkg_geometry_columns ORDER BY table_name')->fetchAll(PDO::FETCH_NUM)];
            $t = $o['contents'][0][0]; $o['rows'] = $p->query('SELECT name, substr(hex(geom), 1, 4) FROM "' . $t . '" ORDER BY fid')->fetchAll(PDO::FETCH_NUM); echo json_encode($o);`, f], {encoding: 'utf8'});
        fs.rmSync(f, {force: true}); const o = JSON.parse(r.stdout || '{}');
        assert.equal(o.ic, 'ok', 'intégrité SQLite : ' + r.stderr); assert.equal(o.app, 0x47504B47); assert.deepEqual(o.contents.map(c => c[1]), ['features', 'features']); assert.equal(o.contents[0][2], 4326);
        assert.equal(o.rows.length, 3); assert.deepEqual(o.rows.map(x => x[1]), ['4750', '4750', '4750'], 'en-tête « GP » de chaque géométrie'); assert.equal(o.rows[0][0], 'Moulin & cie');
    });
    await t('🎨 style par règles, 🔍 zoom, ⌗ grille : la règle colore, « cacher » enlève, hors zoom le calque disparaît, la grille se dessine', () => {
        const L = {id: 'r', type: 'source', name: 'Lieux', style: {rules: [{when: 'année < 1800', color: '#123456'}, {when: "nom = 'Caché'", hide: true}]}};
        const fc = FCx([pt(1, 45, {'année': 1700, name: 'A'}), pt(1, 45, {'année': 1900, name: 'B'}), pt(1, 45, {name: 'Caché'})]);
        const sty = S.rulesStyler(L, fc.features, {spec: {theme: {}}}); assert.equal(sty.fill(fc.features[0]), '#123456'); assert.equal(sty.fill(fc.features[1]), null);
        assert.equal(S.rulesFilter(fc, L).features.length, 2);
        const spec = {view: {bbox: [2.2, 48.8, 2.5, 48.95], width: 900, height: 620}}; const z = S.zoomOf(spec); assert.ok(z > 11 && z < 13, 'zoom ' + z);
        assert.equal(S.zoomHidden({style: {minZoom: 14}}, spec), true); assert.equal(S.zoomHidden({style: {minZoom: 10, maxZoom: 14}}, spec), false); assert.equal(S.zoomHidden({style: {maxZoom: 8}}, spec), true);
        const sp = C.normalize({view: {bbox: [0, 44, 3, 47]}, layers: [], sig: {grid: {on: true, step: 1}}}), svg = C.renderSync(sp);
        assert.ok(/data-sig-grid="1"/.test(svg), 'grille de 1°'); assert.ok(/45°/.test(svg), 'degrés écrits');
    });
    await t('🏙 serveur : extra=rail|building|poi → une requête Overpass à part (le cadre seul), gares en points, voies en traits ; le reste laissé', () => {
        const r = spawnSync('php', ['-r', `function i18n_t($s, $v = []) { return $s; } require 'lib/carte_libre.php';
            $j = ['elements' => [['type' => 'node', 'id' => 1, 'lat' => 45.8, 'lon' => 1.2, 'tags' => ['railway' => 'station', 'name' => 'Gare']], ['type' => 'way', 'id' => 2, 'tags' => ['railway' => 'rail'], 'geometry' => [['lat' => 45, 'lon' => 1], ['lat' => 45.1, 'lon' => 1.1]]], ['type' => 'way', 'id' => 3, 'tags' => ['highway' => 'primary'], 'geometry' => [['lat' => 45, 'lon' => 1], ['lat' => 45.1, 'lon' => 1.1]]],
              ['type' => 'way', 'id' => 4, 'tags' => ['amenity' => 'place_of_worship', 'name' => 'Église'], 'geometry' => [['lat' => 45, 'lon' => 1], ['lat' => 45, 'lon' => 1.01], ['lat' => 45.01, 'lon' => 1.01], ['lat' => 45, 'lon' => 1]]]]];
            echo json_encode(['rail' => cl_osm_features($j, 'rail'), 'poi' => cl_osm_features($j, 'poi'), 'base' => cl_osm_features($j), 'ql' => cl_overpass_ql([1, 45, 1.1, 45.1], '75056', 'building'), 'ql0' => cl_overpass_ql([1, 45, 1.1, 45.1], '')]);`], {cwd: appRoot, encoding: 'utf8'});
        if (r.status !== 0 && /not found|ENOENT/.test(String(r.error || ''))) return;
        const o = JSON.parse(r.stdout);
        assert.deepEqual(o.rail[0].map(f => [f.geometry.type, f.properties.layer, f.properties.k]), [['Point', 'rail', 'station'], ['LineString', 'rail', 'rail']]);
        assert.deepEqual(o.poi[0].map(f => [f.geometry.type, f.properties.k]), [['Polygon', 'culte']]);
        assert.deepEqual(o.base[0].map(f => f.properties.layer), ['street'], 'sans extra : comme avant (les rues)');
        assert.ok(/way\["building"\]/.test(o.ql) && !/highway|INSEE/.test(o.ql), 'bâtiments seuls, sans le code INSEE : ' + o.ql);
        assert.ok(!/railway|building|amenity/.test(o.ql0), 'la requête des rues ne change pas');
    });
    await t('✂ extrait : clipRect garde ce qui touche le cadre, coupe les zones et les traits au bord (ou les garde entiers)', () => {
        const fc = FCx([sq(0, 0, 4, 4, {a: 1}), F({type: 'LineString', coordinates: [[-1, 1], [3, 1], [3, 5]]}), pt(9, 9), pt(1.5, 1.5)]);
        const c = S.clipRect(fc, [1, -1, 2, 2]); assert.equal(c.features.length, 3, 'zone, trait, point dedans ; le point loin est laissé');
        assert.deepEqual(J(c.features[0].geometry.coordinates[0]), [[1, 0], [2, 0], [2, 2], [1, 2], [1, 0]]); assert.deepEqual(J(c.features[1].geometry.coordinates), [[1, 1], [2, 1]]);
        assert.equal(c.features[0].properties.a, 1, 'les champs suivent');
        const w = S.clipRect(fc, [1, -1, 2, 2], {cut: false}); assert.deepEqual(J(w.features[0].geometry), J(fc.features[0].geometry), 'entières');
        assert.equal(S.clipRect(fc, [10, 10, 11, 11]).features.length, 0);
    });
    await t('enregistrement : crochets du moteur (styler en tête, filter, hide, overlay, panel)', () => {
        assert.equal(C.hooks.styler[0], S.rulesStyler); for (const k of ['filter', 'hide', 'overlay', 'panel']) assert.ok(C.hooks[k].length >= 1, k);
        const js = ['heritage-carte-libre-sig.js', 'heritage-carte-libre-sig-ui.js'].map(f => fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8')).join('\n');
        assert.doesNotMatch(js, /\beval\(|new Function\(|setTimeout\(\s*['"`]/, 'pas d’eval');
        assert.doesNotMatch(js, /fetch\(\s*['"`]https?:/, 'rien n’est lu sur Internet');
    });
    await t('étendue d’un calque : données, fc.bbox, source coupée au cadre (seulement si tout tient dedans), image calée', () => {
        const L = {id: 'a', type: 'source', data: FCx([pt(2.3, 48.8), pt(2.4, 48.9)])};
        assert.deepEqual(J(C.layerExtent(L, L.data)), [2.3, 48.8, 2.4, 48.9]);
        assert.deepEqual(J(C.layerExtent(L, {...L.data, bbox: [1, 2, 3, 4]})), [1, 2, 3, 4]);
        C.registerSource('essai_cadre', {label: 'cadre', bbox: true, loadSync: () => FCx([])});
        const B = {id: 'b', type: 'source', source: 'essai_cadre'}, fc = FCx([sq(2, 46, 3, 47)]);
        assert.deepEqual(J(C.layerExtent(B, fc, [-5, 41, 10, 52])), [2, 46, 3, 47], 'tout tient dans le cadre : étendue');
        assert.equal(C.layerExtent(B, fc, [2.4, 46.4, 2.6, 46.6]), null, 'coupée au cadre : pas d’étendue propre');
        assert.equal(C.layerExtent({type: 'text'}, FCx([])), null);
        const fb = C.fitBox([2, 48, 2.2, 48.1]); assert.ok(fb[0] < 2 && fb[2] > 2.2 && fb[1] < 48 && fb[3] > 48.1);
    });
    await t('traductions : chaque T(« … ») des fichiers « façon QGIS » et chaque libellé d’outil est traduit (en, es, de, it, pt, pl, nl)', () => {
        const js = ['heritage-carte-libre-sig.js', 'heritage-carte-libre-sig-ui.js'].map(f => fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8')).join('\n');
        const keys = new Set(); for (const m of js.matchAll(/\bT\(\s*'((?:[^'\\]|\\.)*)'/g)) keys.add(m[1].replace(/\\'/g, '\''));
        for (const m of js.matchAll(/\['sig-[a-z]+', '[^']*', '([^']+)', '([^']+)'/g)) { keys.add(m[1]); keys.add(m[2]); }
        assert.ok(keys.size > 250, 'textes trouvés : ' + keys.size);
        for (const lang of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) {
            const d = JSON.parse(fs.readFileSync(path.join(appRoot, 'assets/i18n', lang + '.json'), 'utf8'));
            const miss = [...keys].filter(k => !(k in d)); assert.deepEqual(miss, [], lang + ' : textes sans traduction');
        }
    });
};

/* ── 2. Navigateur ── */
const php = (() => { const r = spawnSync('php', ['-v'], {encoding: 'utf8'}); return r.status === 0 ? 'php' : null; })();
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1', LCNDA_TEST_CL_DIR: path.join(d, 'site')});
/** les réponses d'Overpass de l'essai (rien ne part sur Internet) : rues, eau, parc à Limoges ; voies ferrées et gare (extra=rail) */
const W = (id, tags, pts) => ({type: 'way', id, tags, geometry: pts.map(([lon, lat]) => ({lat, lon}))});
const OVERPASS = {elements: [W(1, {highway: 'primary', name: 'Avenue du Général-Valombre'}, [[1.22, 45.83], [1.28, 45.84]]), W(2, {highway: 'residential', name: 'Rue des Mazaud'}, [[1.25, 45.82], [1.26, 45.85]]),
    W(3, {waterway: 'river', name: 'Vienne'}, [[1.19, 45.82], [1.3, 45.81]]), W(4, {leisure: 'park', name: 'Jardin Lacombe'}, [[1.25, 45.83], [1.26, 45.83], [1.26, 45.84], [1.25, 45.84], [1.25, 45.83]])]};
const OVERPASS_RAIL = {elements: [W(10, {railway: 'rail'}, [[1.2, 45.80], [1.27, 45.84], [1.32, 45.86]]), {type: 'node', id: 11, lat: 45.836, lon: 1.268, tags: {railway: 'station', name: 'Gare des Bénédictins'}}]};
const SEED = `require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; $pdo = db();
$tag = function ($t) use ($pdo) { $s = $pdo->prepare("SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1"); $s->execute([$t]); return (int) $s->fetchColumn(); };
$pl = []; foreach ([["Valombre", 45.83, 1.26], ["Saint-Lacombe", 45.9, 1.4], ["Mazaud-le-Bas", 45.78, 1.33]] as [$n, $la, $lo]) { $pdo->prepare("INSERT INTO places(name,county,state,country,latitude,longitude) VALUES(?,'Haute-Vienne','Nouvelle-Aquitaine','France',?,?)")->execute([$n, $la, $lo]); $pl[] = (int) $pdo->lastInsertId(); }
$k = 0; foreach ([["Jean", "MAZAUD"], ["Marie", "LACOMBE"], ["Louis", "DURAND"], ["Rose", "VALOMBRE"], ["Paul", "MAZAUD"], ["Anne", "DURAND"]] as [$f, $l]) {
  $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,'deceased')")->execute([$f, $l, $k % 2 ? "female" : "male"]); $p = (int) $pdo->lastInsertId();
  foreach ([["BIRT", 1760 + $k * 17], ["DEAT", 1820 + $k * 13], ["RESI", 1790 + $k * 14]] as $j => [$t, $y]) $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES('person',?,?,?,?,?,?)")->execute([$p, $tag($t), (string) $y, $y, "$y-01-01", $pl[($k + $j) % 3]]);
  $k++; }
echo "ok";`;

const browserPart = async () => {
    if (!php) { console.log('… pas de PHP : partie navigateur sautée'); return; }
    let chromium; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { console.log('… pas de Playwright : partie navigateur sautée'); return; } }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-sig-'));
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(php, ['-r', SEED], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (r.status !== 0 || !/ok$/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
    const files = path.join(dir, 'fichiers'); fs.mkdirSync(files);
    const site = path.join(dir, 'site'); fs.mkdirSync(site); fs.writeFileSync(path.join(site, 'overpass.json'), JSON.stringify(OVERPASS)); fs.writeFileSync(path.join(site, 'overpass-rail.json'), JSON.stringify(OVERPASS_RAIL));
    const base = `http://127.0.0.1:${PORT}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${PORT}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch();
    const errors = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|tile|ERR_FAILED/i.test(m.text())) errors.push('console : ' + m.text()); }); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const newCtx = async o => { const c = await browser.newContext({acceptDownloads: true, ...o}); await c.route(u => !String(u).startsWith(base), rt => rt.abort()); return c; };
    const ready = async p => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.carteLibre && window.LCNDA_EXT?.carteLibreSig && window.LCNDA_EXT?.diagramRender?.KINDS?.cartelibre, null, {timeout: 40000}); await p.waitForTimeout(300); };
    const until = (p, fn, arg, what, timeout = 20000) => p.waitForFunction(fn, arg, {timeout}).catch(() => { throw new Error('attente : ' + what); });
    const toolOpen = p => p.waitForSelector('dialog.cl-tool[open] [data-cl-map] svg', {timeout: 20000});
    const toolSpec = p => p.evaluate(() => window.LCNDA_EXT.carteLibre.current()?.spec());
    const loaded = p => until(p, () => { const s = document.querySelector('dialog.cl-tool [data-cl-map] svg'); return s && !s.getAttribute('data-cl-pending'); }, null, 'données chargées', 40000);
    /** la part du cadre couverte par un calque dessiné (largeur, hauteur) */
    const cover = (p, lid) => p.evaluate(id => { const svg = document.querySelector('dialog.cl-tool [data-cl-map] svg'), g = svg.querySelector(`[data-cl-layer="${id}"]`); if (!g) return null; const b = g.getBBox(), vb = svg.viewBox.baseVal;
        const x0 = Math.max(0, b.x), y0 = Math.max(0, b.y), x1 = Math.min(vb.width, b.x + b.width), y1 = Math.min(vb.height, b.y + b.height); return {w: (x1 - x0) / vb.width, h: (y1 - y0) / vb.height, scale: svg.querySelector('[data-cl-scale]')?.getAttribute('data-cl-scale')}; }, lid);
    try {
        const ctx = await newCtx({viewport: {width: 1440, height: 950}}), p = await ctx.newPage(); watch(p); await ready(p);
        await t('navigateur : une carte vierge, « ＋ Calque ▾ » → Arrondissements de Paris : la carte se cadre sur Paris (échelle en km, pas 200 km), ↶ remet le cadre', async () => {
            await p.evaluate(() => { window.LCNDA_EXT.carteLibre.open(window.LCNDA_EXT.carteLibre.normalize({title: '', view: {bbox: [-5.2, 41.3, 9.6, 51.2]}, layers: []})); }); await toolOpen(p);
            const bb0 = (await toolSpec(p)).view.bbox;
            await p.click('.cl-tool .cl-top [data-cl-cmd="addlayer"]'); await p.getByText('Arrondissements de Paris', {exact: true}).first().click();
            await until(p, b => JSON.stringify(window.LCNDA_EXT.carteLibre.current().spec().view.bbox) !== JSON.stringify(b), bb0, 'cadrée sur Paris', 30000); await loaded(p);
            const s = await toolSpec(p), L = s.layers[s.layers.length - 1], c = await cover(p, L.id);
            assert.ok(c && (c.w > .4 || c.h > .4), 'Paris remplit la carte : ' + JSON.stringify(c)); assert.ok(Number(c.scale) <= 5000, 'barre d’échelle en mètres / quelques km : ' + c.scale);
            await p.click('.cl-tool [data-cl-cmd="undo"]'); await until(p, () => !window.LCNDA_EXT.carteLibre.current().spec().layers.length, null, '↶ retire le calque');
            assert.deepEqual((await toolSpec(p)).view.bbox, bb0, '↶ remet le cadre d’avant');
        });
        await t('navigateur : chaque source ajoutée à une carte vierge se cadre sur son étendue (> 40 % de la largeur ou de la hauteur) et l’échelle suit', async () => {
            const cases = [['arr_lyon', 'source'], ['arr_marseille', 'source'], ['arr_plm', 'source'], ['communes-fr', 'source'], ['departements-fr', 'source'], ['demo', 'source'], ['famille', 'points'], ['famille', 'heat'], ['famille', 'hex'], ['demo-lieux', 'points'], ['clo-genea', 'points']];
            for (const [src, type] of cases) {
                const has = await p.evaluate(k => !!window.LCNDA_EXT.carteLibre.sources[k], src); if (!has) continue;
                const start = /fr$/.test(src) ? [-5.2, 41.3, 9.6, 51.2] : [-30, 20, 40, 65]; // les fonds de France : depuis la carte vierge (la France)
                await p.evaluate(b => { const T = window.LCNDA_EXT.carteLibre.current(); T.set({...T.spec(), view: {...T.spec().view, bbox: b}, layers: []}); }, start);
                const lid = await p.evaluate(([k, ty]) => { const T = window.LCNDA_EXT.carteLibre.current(), s = T.spec(), id = 'essai_' + k.replace(/\W/g, '') + ty; s.layers.push({id, type: ty, source: k, params: {}, visible: true, style: ty === 'source' ? {role: 'land'} : {}}); T.set(s); return id; }, [src, type]);
                await until(p, b0 => JSON.stringify(window.LCNDA_EXT.carteLibre.current().spec().view.bbox) !== JSON.stringify(b0), start, `cadrée : ${src} (${type})`, 40000); await loaded(p);
                const c = await cover(p, lid); assert.ok(c && (c.w > .4 || c.h > .4), `${src} (${type}) remplit la carte : ${JSON.stringify(c)}`);
                const s = await toolSpec(p), span = s.view.bbox[3] - s.view.bbox[1], m = Number(c.scale);
                assert.ok(m < span * 111000, `${src} : la barre d’échelle (${m} m) est plus petite que la carte (${Math.round(span * 111)} km)`);
                if (src === 'communes-fr' || src === 'departements-fr') assert.ok(c.h > .7 || c.w > .7, `${src} : la France remplit la carte ${JSON.stringify(c)}`);
            }
        });
        await t('navigateur : ⤢ Tout voir prend l’étendue de tous les calques visibles (pas seulement les points)', async () => {
            await p.evaluate(() => { const T = window.LCNDA_EXT.carteLibre.current(); T.set({...T.spec(), view: {...T.spec().view, bbox: [1.2, 45.7, 1.5, 45.95]}, layers: [
                {id: 'pp', type: 'source', name: 'Moulin', data: {type: 'FeatureCollection', features: [{type: 'Feature', geometry: {type: 'Point', coordinates: [1.26, 45.83]}, properties: {}}]}, style: {}, visible: true},
                {id: 'zz', type: 'source', name: 'Zone', data: {type: 'FeatureCollection', features: [{type: 'Feature', geometry: {type: 'Polygon', coordinates: [[[4, 44], [5, 44], [5, 45], [4, 45], [4, 44]]]}, properties: {}}]}, style: {}, visible: true}]}); });
            await p.click('.cl-tool [data-cl-cmd="fit"]'); const b = (await toolSpec(p)).view.bbox;
            assert.ok(b[0] < 1.26 && b[2] > 5 && b[1] < 44 && b[3] > 45.83, 'les deux calques : ' + JSON.stringify(b));
        });
        await t('navigateur : des points seuls sur une carte vierge (27 régions de vendanges) → un fond « départements » dessous, la vue sur les points, ↶ enlève les deux', async () => {
            const start = [-30, 20, 40, 65];
            await p.evaluate(b => { const T = window.LCNDA_EXT.carteLibre.current(); T.set({...T.spec(), view: {...T.spec().view, bbox: b}, layers: []}); }, start);
            const nBefore = await p.evaluate(() => window.LCNDA_EXT.carteLibre.current().spec().layers.length);
            await p.evaluate(() => { const T = window.LCNDA_EXT.carteLibre.current(), s = T.spec(), fs = [];
                for (let i = 0; i < 27; i++) fs.push({type: 'Feature', geometry: {type: 'Point', coordinates: [-1.2 + (i % 9) * 0.9, 43.4 + Math.floor(i / 9) * 2.4]}, properties: {name: 'Région ' + (i + 1)}});
                s.layers.push({id: 'vend', type: 'points', name: 'Dates des vendanges', data: {type: 'FeatureCollection', features: fs}, visible: true, style: {size: 4}}); T.set(s); });
            await until(p, () => window.LCNDA_EXT.carteLibre.current().spec().layers.length === 2, null, 'fond ajouté sous les points', 30000); await loaded(p);
            const s = await toolSpec(p), base = s.layers[0];
            assert.equal(base.source, 'departements-fr', 'fond des départements : ' + JSON.stringify(base)); assert.equal(s.layers[1].id, 'vend', 'le fond est dessous');
            assert.ok(await p.locator(`dialog.cl-tool [data-cl-layer="${base.id}"] path`).count() > 20, 'contours des départements dessinés');
            const b = s.view.bbox; assert.ok(b[0] < -1.2 && b[2] > 6 && b[1] < 43.4 && b[3] > 48.2 && b[2] - b[0] < 12, 'vue sur les points (pas sur tout le fond) : ' + JSON.stringify(b));
            await p.click('.cl-tool [data-cl-cmd="undo"]'); await until(p, n => window.LCNDA_EXT.carteLibre.current().spec().layers.length === n, nBefore, '↶ enlève points et fond');
            assert.deepEqual((await toolSpec(p)).view.bbox, start, '↶ remet le cadre');
            // quelques km : les communes autour
            await p.evaluate(() => { const T = window.LCNDA_EXT.carteLibre.current(), s = T.spec(); s.layers.push({id: 'pres', type: 'points', name: 'Adresses', data: {type: 'FeatureCollection', features: [[1.26, 45.83], [1.30, 45.85]].map(c => ({type: 'Feature', geometry: {type: 'Point', coordinates: c}, properties: {}}))}, visible: true, style: {}}); T.set(s); });
            await until(p, () => window.LCNDA_EXT.carteLibre.current().spec().layers.length === 2, null, 'fond des communes', 30000);
            assert.equal((await toolSpec(p)).layers[0].source, 'communes-fr', 'quelques km : les communes');
            // la carte vide propose « ＋ Un fond de carte ▾ » et le Fond se dit « papier »
            await p.evaluate(() => { const T = window.LCNDA_EXT.carteLibre.current(); T.set({...T.spec(), layers: []}); });
            await p.click('.cl-tool [data-cl-empty] [data-cl-base]'); await p.getByText('Départements de France', {exact: true}).first().click();
            await until(p, () => window.LCNDA_EXT.carteLibre.current().spec().layers[0]?.source === 'departements-fr', null, 'fond choisi');
        });
        await t('navigateur : 🏙 Une ville, ce que je veux (Limoges) : limite, rues, eau, parcs, voies ferrées, lieux de la famille ; cadrée ; seul le cadre part ; ↶ enlève tout', async () => {
            await p.evaluate(() => { const T = window.LCNDA_EXT.carteLibre.current(); T.set({...T.spec(), view: {...T.spec().view, bbox: [-5.2, 41.3, 9.6, 51.2], lock: false}, layers: []}); });
            const n0 = await p.evaluate(() => window.LCNDA_EXT.carteLibre.current().spec().layers.length), b0 = (await toolSpec(p)).view.bbox;
            await p.click('.cl-tool .cl-top [data-cl-cmd="addlayer"]'); await p.getByText('Une ville, ce que je veux…', {exact: true}).first().click();
            await p.waitForSelector('dialog.clo-dlg[open] [data-sig-city]');
            assert.equal(await p.locator('dialog.clo-dlg[open] [data-sig-net]').count(), 1, 'la fenêtre dit que ça vient d’Internet');
            const lab = await p.evaluate(async () => (await window.LCNDA_EXT.carteLibreSigUi.places()).find(x => x.kind === 'com' && x.name === 'Limoges').label);
            await p.fill('dialog.clo-dlg[open] [data-sig-city]', lab); await p.dispatchEvent('dialog.clo-dlg[open] [data-sig-city]', 'change');
            await p.check('dialog.clo-dlg[open] [name="w_rail"]');
            await p.click('dialog.clo-dlg[open] [data-clo-ok]'); await until(p, () => !document.querySelector('dialog.clo-dlg[open]'), null, 'fenêtre fermée');
            await until(p, () => window.LCNDA_EXT.carteLibre.current().spec().layers.length >= 6, null, 'calques de la ville'); await loaded(p);
            const s = await toolSpec(p), srcs = s.layers.map(L => L.source || (L.data ? 'data' : ''));
            for (const k of ['osm_parks', 'osm_water', 'osm_rail', 'osm_streets', 'data', 'clo-genea']) assert.ok(srcs.includes(k), `calque ${k} : ${srcs}`);
            assert.ok(s.layers.every(L => /Limoges/.test(L.name)), 'chaque calque nommé : ' + s.layers.map(L => L.name));
            const b = s.view.bbox; assert.ok(b[2] - b[0] < .4 && b[0] < 1.27 && b[2] > 1.25 && b[1] < 45.84 && b[3] > 45.83, 'cadrée sur Limoges : ' + JSON.stringify(b));
            const rail = s.layers.find(L => L.source === 'osm_rail'); await until(p, id => document.querySelectorAll(`dialog.cl-tool [data-cl-layer="${id}"] path`).length > 0, rail.id, 'voies ferrées dessinées', 30000);
            const log = fs.readFileSync(path.join(site, 'calls.log'), 'utf8');
            assert.ok(/railway/.test(log) && /overpass-rail\.json/.test(log), 'requête des voies ferrées : ' + log);
            assert.ok(!/MAZAUD|LACOMBE|DURAND|VALOMBRE|Valombre/i.test(log), 'rien de la famille n’est envoyé');
            await p.click('.cl-tool [data-cl-cmd="undo"]'); await until(p, n => window.LCNDA_EXT.carteLibre.current().spec().layers.length === n, n0, '↶ enlève les calques de la ville');
            assert.deepEqual((await toolSpec(p)).view.bbox, b0, '↶ remet le cadre');
        });
        await t('navigateur : 🗺 Contours de communes : deux choisies → un calque ; une de plus ajoutée au même calque ; « tout le cadre » compte ; autour d’une ville de départ (voisines, rayon) ; ↶', async () => {
            const n0 = await p.evaluate(() => window.LCNDA_EXT.carteLibre.current().spec().layers.length);
            const labs = await p.evaluate(async () => { const P = await window.LCNDA_EXT.carteLibreSigUi.places(); return ['Limoges', 'Isle', 'Panazol'].map(n => P.find(x => x.kind === 'com' && x.name === n)?.label); });
            assert.ok(labs.every(Boolean), 'communes connues : ' + labs);
            const pick = async lab => { await p.fill('dialog.clo-dlg[open] [data-sig-cplace]', lab); await p.dispatchEvent('dialog.clo-dlg[open] [data-sig-cplace]', 'change'); };
            await p.click('.cl-tool .cl-top [data-cl-cmd="addlayer"]'); await p.getByText('Contours de communes…', {exact: true}).first().click();
            await p.waitForSelector('dialog.clo-dlg[open] [data-sig-cplace]');
            await pick(labs[0]); await pick(labs[1]);
            assert.equal(await p.locator('dialog.clo-dlg[open] [data-sig-cdel]').count(), 2, 'deux communes choisies');
            // « tous ceux du cadre » : un nombre s'affiche
            await p.check('dialog.clo-dlg[open] input[name="how"][value="view"]');
            await until(p, () => /\d/.test(document.querySelector('dialog.clo-dlg[open] [data-sig-cview]')?.textContent || ''), null, 'compte du cadre');
            await p.check('dialog.clo-dlg[open] input[name="how"][value="pick"]');
            await p.click('dialog.clo-dlg[open] [data-clo-ok]'); await until(p, () => !document.querySelector('dialog.clo-dlg[open]'), null, 'fenêtre fermée');
            await until(p, n => window.LCNDA_EXT.carteLibre.current().spec().layers.length === n + 1, n0, 'calque des contours');
            let s = await toolSpec(p); const L = s.layers[s.layers.length - 1];
            assert.equal(L.meta?.contours?.kind, 'com'); assert.equal(L.data.features.length, 2, 'deux contours');
            assert.ok(L.data.features.every(f => /Polygon$/.test(f.geometry.type) && f.properties.name), 'des zones nommées');
            // une de plus, dans le même calque
            await p.click('.cl-tool .cl-top [data-cl-cmd="addlayer"]'); await p.getByText('Contours de communes…', {exact: true}).first().click();
            await p.waitForSelector('dialog.clo-dlg[open] [data-sig-cplace]');
            await p.selectOption('dialog.clo-dlg[open] select[name="target"]', L.id);
            await pick(labs[2]); await pick(labs[0]);
            await p.click('dialog.clo-dlg[open] [data-clo-ok]'); await until(p, () => !document.querySelector('dialog.clo-dlg[open]'), null, 'fenêtre fermée');
            await until(p, id => window.LCNDA_EXT.carteLibre.current().spec().layers.find(x => x.id === id).data.features.length === 3, L.id, 'trois contours, sans doublon');
            assert.equal((await toolSpec(p)).layers.length, n0 + 1, 'pas de nouveau calque');
            await p.click('.cl-tool [data-cl-cmd="undo"]'); await until(p, id => window.LCNDA_EXT.carteLibre.current().spec().layers.find(x => x.id === id)?.data.features.length === 2, L.id, '↶ retire la dernière');
            await p.click('.cl-tool [data-cl-cmd="undo"]'); await until(p, n => window.LCNDA_EXT.carteLibre.current().spec().layers.length === n, n0, '↶ retire le calque');
            // autour d'une ville de départ : ses voisines (qui la touchent), puis un rayon en km
            await p.click('.cl-tool .cl-top [data-cl-cmd="addlayer"]'); await p.getByText('Contours de communes…', {exact: true}).first().click();
            await p.waitForSelector('dialog.clo-dlg[open] [data-sig-cplace]');
            await p.check('dialog.clo-dlg[open] input[name="how"][value="around"]');
            await p.fill('dialog.clo-dlg[open] [data-sig-cstart]', labs[0]); await p.dispatchEvent('dialog.clo-dlg[open] [data-sig-cstart]', 'change');
            await p.selectOption('dialog.clo-dlg[open] [data-sig-cmode]', 'ring1');
            await until(p, () => /Limoges/.test(document.querySelector('dialog.clo-dlg[open] [data-sig-carinfo]')?.textContent || ''), null, 'compte autour de Limoges');
            await p.click('dialog.clo-dlg[open] [data-clo-ok]'); await until(p, () => !document.querySelector('dialog.clo-dlg[open]'), null, 'fenêtre fermée');
            await until(p, n => window.LCNDA_EXT.carteLibre.current().spec().layers.length === n + 1, n0, 'calque autour de Limoges');
            s = await toolSpec(p); const R = s.layers[s.layers.length - 1], names = R.data.features.map(f => f.properties.name);
            assert.ok(/autour de Limoges/.test(R.name), R.name);
            assert.ok(names.includes('Limoges') && names.includes('Isle') && names.includes('Panazol'), 'Limoges et ses voisines : ' + names);
            assert.ok(names.length < 30, 'seulement les voisines : ' + names.length);
            await p.click('.cl-tool [data-cl-cmd="undo"]'); await until(p, n => window.LCNDA_EXT.carteLibre.current().spec().layers.length === n, n0, '↶');
            await p.click('.cl-tool .cl-top [data-cl-cmd="addlayer"]'); await p.getByText('Contours de communes…', {exact: true}).first().click();
            await p.waitForSelector('dialog.clo-dlg[open] [data-sig-cplace]');
            await p.check('dialog.clo-dlg[open] input[name="how"][value="around"]');
            await p.fill('dialog.clo-dlg[open] [data-sig-cstart]', labs[0]); await p.dispatchEvent('dialog.clo-dlg[open] [data-sig-cstart]', 'change');
            await p.fill('dialog.clo-dlg[open] [data-sig-ckm]', '20'); await p.dispatchEvent('dialog.clo-dlg[open] [data-sig-ckm]', 'change');
            await p.click('dialog.clo-dlg[open] [data-clo-ok]'); await until(p, () => !document.querySelector('dialog.clo-dlg[open]'), null, 'fenêtre fermée');
            await until(p, n => window.LCNDA_EXT.carteLibre.current().spec().layers.length === n + 1, n0, 'calque du rayon');
            s = await toolSpec(p); const K = s.layers[s.layers.length - 1];
            assert.ok(K.data.features.length > names.length, `20 km : plus que les voisines (${K.data.features.length} > ${names.length})`);
            await p.click('.cl-tool [data-cl-cmd="undo"]'); await until(p, n => window.LCNDA_EXT.carteLibre.current().spec().layers.length === n, n0, '↶');
        });
        await t('navigateur : ✂ Extrait d’une carte : départements, un lieu (Haute-Vienne) ou un rectangle tracé sur la petite carte → un calque coupé au cadre ; ↶', async () => {
            await p.click('.cl-tool .cl-top [data-cl-cmd="addlayer"]'); await p.getByText('Extrait d’une carte…', {exact: true}).first().click();
            await p.waitForSelector('dialog.clo-dlg[open] [data-sig-xsrc]'); await p.selectOption('dialog.clo-dlg[open] [data-sig-xsrc]', 'departements-fr');
            const lab = await p.evaluate(async () => (await window.LCNDA_EXT.carteLibreSigUi.places()).find(x => x.kind === 'dep' && x.name === 'Haute-Vienne').label);
            await p.fill('dialog.clo-dlg[open] [data-sig-xplace]', lab); await p.dispatchEvent('dialog.clo-dlg[open] [data-sig-xplace]', 'change');
            await until(p, () => /Cadre/.test(document.querySelector('dialog.clo-dlg[open] [data-sig-xbox]')?.textContent || ''), null, 'cadre du lieu');
            await p.click('dialog.clo-dlg[open] [data-clo-ok]'); await until(p, () => !document.querySelector('dialog.clo-dlg[open]'), null, 'extrait ajouté', 30000);
            let s = await toolSpec(p); const L = s.layers[s.layers.length - 1];
            assert.ok(/Extrait/.test(L.name) && /Haute-Vienne/.test(L.name), L.name); assert.ok(L.data.features.length >= 4, 'la Haute-Vienne et ses voisins : ' + L.data.features.length);
            const r = L.meta.extract.bbox;
            for (const f of L.data.features) { const b = S.boxOf(f.geometry); assert.ok(b[0] >= r[0] - 1e-6 && b[2] <= r[2] + 1e-6 && b[1] >= r[1] - 1e-6 && b[3] <= r[3] + 1e-6, 'coupé au cadre'); }
            assert.ok(s.view.bbox[2] - s.view.bbox[0] < 4, 'cadrée sur l’extrait : ' + JSON.stringify(s.view.bbox));
            await p.click('.cl-tool [data-cl-cmd="undo"]'); await until(p, id => !window.LCNDA_EXT.carteLibre.current().spec().layers.some(x => x.id === id), L.id, '↶ enlève l’extrait');
            // le rectangle tracé sur la petite carte
            await p.click('.cl-tool .cl-top [data-cl-cmd="addlayer"]'); await p.getByText('Extrait d’une carte…', {exact: true}).first().click();
            await p.waitForSelector('dialog.clo-dlg[open] .sig-ov path'); const ob = await p.locator('dialog.clo-dlg[open] .sig-ov').boundingBox();
            await p.mouse.move(ob.x + ob.width * .4, ob.y + ob.height * .4); await p.mouse.down(); await p.mouse.move(ob.x + ob.width * .6, ob.y + ob.height * .6, {steps: 6}); await p.mouse.up();
            await until(p, () => /Cadre/.test(document.querySelector('dialog.clo-dlg[open] [data-sig-xbox]')?.textContent || ''), null, 'cadre tracé');
            await p.click('dialog.clo-dlg[open] [data-clo-ok]'); await until(p, () => !document.querySelector('dialog.clo-dlg[open]'), null, 'extrait tracé ajouté', 30000).catch(async e => { throw new Error(e.message + ' : ' + await p.evaluate(() => document.querySelector('dialog.clo-dlg[open] [data-clo-msg]')?.textContent + ' | ' + document.querySelector('dialog.clo-dlg[open] [data-sig-xbox]')?.textContent)); });
            s = await toolSpec(p); assert.ok(/cadre tracé/.test(s.layers[s.layers.length - 1].name), s.layers[s.layers.length - 1].name);
            await p.click('.cl-tool [data-cl-cmd="undo"]');
        });
        /* ── les outils, un par un, sur une petite carte : deux zones (Valombre, Lacombe) et des lieux ── */
        const BASE = {view: {bbox: [1.18, 45.76, 1.42, 45.92], width: 900, height: 620, lock: false}, layers: [
            {id: 'zz', type: 'source', name: 'Paroisses', data: {type: 'FeatureCollection', features: [
                {type: 'Feature', geometry: {type: 'Polygon', coordinates: [[[1.2, 45.78], [1.3, 45.78], [1.3, 45.9], [1.2, 45.9], [1.2, 45.78]]]}, properties: {name: 'Valombre'}},
                {type: 'Feature', geometry: {type: 'Polygon', coordinates: [[[1.3, 45.78], [1.4, 45.78], [1.4, 45.9], [1.3, 45.9], [1.3, 45.78]]]}, properties: {name: 'Lacombe'}}]}, style: {role: 'land', labels: true}, visible: true},
            {id: 'pp', type: 'source', name: 'Actes', data: {type: 'FeatureCollection', features: [
                ['Jean MAZAUD', 'tisserand', 1770, 1.24, 45.82], ['Marie LACOMBE', 'tisserand', 1810, 1.27, 45.85], ['Louis DURAND', 'meunier', 1790, 1.33, 45.84], ['Rose VALOMBRE', 'tisserand', 1795, 1.36, 45.80], ['Paul MAZAUD', 'laboureur', 1830, 1.25, 45.88]]
                .map(([name, m, y, lon, lat]) => ({type: 'Feature', geometry: {type: 'Point', coordinates: [lon, lat]}, properties: {name, 'métier': m, 'année': y, famille: name.split(' ')[1]}}))}, style: {role: 'land', pointSize: 5, labels: true}, visible: true}]};
        const setBase = (p, extra = {}) => p.evaluate(([b, x]) => { const T = window.LCNDA_EXT.carteLibre.current(); T.set({...T.spec(), ...b, ...x, view: {...T.spec().view, ...b.view}}); T.select('pp'); }, [BASE, extra]);
        /** l'endroit [lon, lat] de la carte → l'écran */
        const scr = (p, ll) => p.evaluate(([lon, lat]) => { const C = window.LCNDA_EXT.carteLibre, s = C.current().spec(), q = C.project(s.view.bbox, s.view.width, s.view.height, s.view.projection).p(lon, lat), svg = document.querySelector('dialog.cl-tool [data-cl-map] svg'), m = svg.getScreenCTM(), r = new DOMPoint(q[0], q[1]).matrixTransform(m); return [r.x, r.y]; }, ll);
        /** comme quelqu’un qui fait défiler pour voir la carte : un panneau ouvert dessous (table…) peut l’avoir poussée hors de la vue */
        const seeMap = (p, ll) => scr(p, ll).then(([x, y]) => p.evaluate(([x, y]) => { const m = document.querySelector('dialog.cl-tool main.cl-canvas'); if (!m) return; const b = m.getBoundingClientRect(); if (y < b.top + 8 || y > b.bottom - 8) m.scrollTop += y - (b.top + b.height / 2); }, [x, y]));
        const clickMap = async (p, ll, o) => { await seeMap(p, ll); const [x, y] = await scr(p, ll); await p.mouse.click(x, y, o); };
        const tool = async (p, label) => { await p.click('.cl-tool [data-cl-cmd="tools"]'); await p.getByText(label, {exact: true}).first().click(); };
        const sec = async (p, key) => { const d = `.cl-tool details[data-cl-sec="${key}"]`; await p.waitForSelector(d); if (await p.getAttribute(d, 'open') === null) await p.click(d + ' > summary'); };
        const nLayers = p => p.evaluate(() => window.LCNDA_EXT.carteLibre.current().spec().layers.length);
        const undo = async (p, n) => { await p.click('.cl-tool [data-cl-cmd="undo"]'); await until(p, k => window.LCNDA_EXT.carteLibre.current().spec().layers.length === k, n, '↶ revient à ' + n + ' calques'); };
        const okDlg = async p => { await p.click('dialog.clo-dlg[open] [data-clo-ok]'); await until(p, () => !document.querySelector('dialog.clo-dlg[open]'), null, 'fenêtre fermée', 30000).catch(async e => { throw new Error(e.message + ' : ' + await p.evaluate(() => document.querySelector('dialog.clo-dlg[open] [data-clo-msg]')?.textContent)); }); };
        await t('navigateur : ✏ dessiner une zone (3 clics + Entrée), un point aimanté sur un sommet ; « Mes dessins » ; ↶', async () => {
            await p.evaluate(() => { document.querySelector('dialog.cl-tool')?.scrollTo?.(0, 0); }); await setBase(p); await p.setViewportSize({width: 1440, height: 1200});
            await tool(p, 'Dessiner à la main…'); await p.waitForSelector('.cl-tool .sig-dock');
            const n0 = await nLayers(p);
            await p.click('.sig-dock [data-sig-geom="zone"]'); await p.fill('.sig-dock [data-sig-dname]', 'Pré des LACOMBE'); await p.fill('.sig-dock [data-sig-dfields]', 'année = 1820\n__proto__ = x');
            for (const ll of [[1.22, 45.8], [1.26, 45.8], [1.24, 45.84]]) await clickMap(p, ll);
            assert.equal(await p.locator('.cl-tool .sig-over .sig-vx').count(), 3, 'sommets montrés'); await p.keyboard.press('Enter');
            await until(p, n => window.LCNDA_EXT.carteLibre.current().spec().layers.length === n + 1, n0, 'calque « Mes dessins »');
            let L = (await toolSpec(p)).layers.find(x => x.meta?.drawn); assert.equal(L.data.features[0].geometry.type, 'Polygon'); assert.equal(L.data.features[0].properties.name, 'Pré des LACOMBE'); assert.equal(L.data.features[0].properties['année'], 1820);
            assert.deepEqual(Object.keys(L.data.features[0].properties), ['name', 'année'], 'le champ « __proto__ » est laissé de côté');
            await p.click('.sig-dock [data-sig-geom="point"]'); const [x, y] = await scr(p, [1.24, 45.82]); await p.mouse.click(x + 4, y + 3); // 5 px à côté du lieu de Jean MAZAUD
            await until(p, () => window.LCNDA_EXT.carteLibre.current().spec().layers.find(x => x.meta?.drawn).data.features.length === 2, null, 'point ajouté');
            L = (await toolSpec(p)).layers.find(x => x.meta?.drawn); assert.deepEqual(L.data.features[1].geometry.coordinates, [1.24, 45.82], 'aimanté au sommet');
            await p.click('.cl-tool [data-cl-cmd="undo"]'); await until(p, () => window.LCNDA_EXT.carteLibre.current().spec().layers.find(x => x.meta?.drawn).data.features.length === 1, null, '↶ retire le point');
            await undo(p, n0); await p.click('.sig-dock [data-sig-close]');
        });
        await t('navigateur : 📏 règle (longueur sur la sphère) et surface en zone fermée', async () => {
            await tool(p, 'Règle et surface…'); await p.waitForSelector('.sig-dock [data-sig-mres]');
            await clickMap(p, [1.2, 45.8]); await clickMap(p, [1.3, 45.8]);
            const want = await p.evaluate(() => window.LCNDA_EXT.carteLibreSig.kmBetween([1.2, 45.8], [1.3, 45.8]));
            const txt = await p.textContent('.sig-dock [data-sig-mres]'), km = Number((txt.match(/Longueur : ([\d  ,]+) km/) || [])[1]?.replace(/[  ]/g, '').replace(',', '.')); near(km, want, .05, 'longueur ' + txt);
            await clickMap(p, [1.3, 45.88]); await p.check('.sig-dock [data-sig-mclose]'); assert.match(await p.textContent('.sig-dock [data-sig-mres]'), /Surface : .*(ha|km²)/);
            const n0 = await nLayers(p); await p.click('.sig-dock [data-sig-mkeep]'); await until(p, n => window.LCNDA_EXT.carteLibre.current().spec().layers.length === n + 1, n0, 'mesure gardée'); await undo(p, n0);
            await p.click('.sig-dock [data-sig-close]');
        });
        await t('navigateur : 🧾 table : tri, ❓ question (sans guillemets), sélection ↔ carte, nouveau calque, colonne calculée ; question malveillante refusée', async () => {
            await setBase(p); await tool(p, 'Table des entités…'); await p.waitForSelector('.sig-dock .sig-table');
            assert.equal(await p.locator('.sig-dock tbody tr').count(), 5);
            await p.click('.sig-dock [data-sig-sort="année"]'); assert.equal(await p.textContent('.sig-dock tbody tr:first-child td:nth-child(2)'), 'Jean MAZAUD');
            await p.click('.sig-dock [data-sig-sort="année"]'); assert.equal(await p.textContent('.sig-dock tbody tr:first-child td:nth-child(2)'), 'Paul MAZAUD', 'tri inverse');
            await p.fill('.sig-dock [data-sig-tq]', 'métier = tisserand et année < 1800'); await p.click('.sig-dock [data-sig-tqgo]');
            assert.equal(await p.locator('.sig-dock tbody tr.is-sel').count(), 2, 'Jean MAZAUD et Rose VALOMBRE'); assert.equal(await p.locator('.cl-tool .sig-over .sig-hl').count(), 2, 'surlignés sur la carte');
            await p.fill('.sig-dock [data-sig-tq]', "constructor.constructor('alert(1)')()"); await p.click('.sig-dock [data-sig-tqgo]'); assert.ok(await p.isVisible('.sig-dock [data-sig-tqerr]'), 'refusée avec un message');
            await p.click('.sig-dock [data-sig-tqnone]'); await clickMap(p, [1.33, 45.84]); await until(p, () => document.querySelectorAll('.sig-dock tbody tr.is-sel').length === 1, null, 'clic sur la carte → ligne');
            assert.match(await p.textContent('.sig-dock tbody tr.is-sel'), /Louis DURAND/);
            const n0 = await nLayers(p); await p.click('.sig-dock [data-sig-tnew]'); await until(p, n => window.LCNDA_EXT.carteLibre.current().spec().layers.length === n + 1, n0, 'sélection en calque');
            assert.equal((await toolSpec(p)).layers.at(-1).data.features.length, 1); await undo(p, n0);
            await p.evaluate(() => window.LCNDA_EXT.carteLibre.current().select('pp')); await tool(p, 'Table des entités…'); await p.waitForSelector('.sig-dock .sig-table');
            await p.click('.sig-dock .sig-calc summary'); await p.fill('.sig-dock [data-sig-cname]', 'siecle'); await p.fill('.sig-dock [data-sig-cexpr]', 'arrondi(année / 100 + 0.5, 0)'); await p.click('.sig-dock [data-sig-cadd]');
            await until(p, () => !!document.querySelector('.sig-dock [data-sig-sort="siecle"]'), null, 'colonne calculée');
            assert.deepEqual((await toolSpec(p)).layers.find(x => x.id === 'pp').calc, [{name: 'siecle', expr: 'arrondi(année / 100 + 0.5, 0)'}]);
            assert.equal(await p.textContent('.sig-dock tbody tr:first-child td:last-child'), '18');
            await p.click('.sig-dock [data-sig-close]');
        });
        await t('navigateur : 🧮 compter dans les zones, 🎯 le plus proche, ⬡ Voronoï, ◯ enveloppe et centre : un calque résultat chacun, ↶', async () => {
            await setBase(p); const n0 = await nLayers(p);
            await tool(p, 'Compter les points dans chaque zone…'); await p.selectOption('dialog.clo-dlg[open] [name="a"]', 'zz'); await p.selectOption('dialog.clo-dlg[open] [name="b"]', 'pp'); await p.fill('dialog.clo-dlg[open] [name="field"]', 'année'); await okDlg(p);
            let L = (await toolSpec(p)).layers.at(-1); assert.deepEqual(L.data.features.map(f => [f.properties.name, f.properties.n]), [['Valombre', 3], ['Lacombe', 2]]); assert.equal(L.data.features[0].properties.somme, 1770 + 1810 + 1830);
            assert.ok(L.style.rules.length >= 2, 'couleurs par classes');
            await tool(p, 'Le plus proche…'); await p.selectOption('dialog.clo-dlg[open] [name="a"]', 'pp'); await p.selectOption('dialog.clo-dlg[open] [name="b"]', 'pp'); await okDlg(p);
            L = (await toolSpec(p)).layers.at(-1); assert.equal(L.data.features.length, 5); assert.ok(L.data.features.every(f => f.properties.km > 0 && f.properties.de !== f.properties.vers));
            await tool(p, 'Zones d’influence (Voronoï)…'); await p.selectOption('dialog.clo-dlg[open] [name="a"]', 'pp'); await p.selectOption('dialog.clo-dlg[open] [name="b"]', 'zz'); await okDlg(p);
            L = (await toolSpec(p)).layers.at(-1); assert.equal(L.data.features.length, 5); L.data.features.forEach(f => { const b = S.boxOf(f.geometry); assert.ok(b[0] >= 1.2 - 1e-6 && b[2] <= 1.4 + 1e-6 && b[1] >= 45.78 - 1e-6 && b[3] <= 45.9 + 1e-6, 'coupé aux paroisses ' + JSON.stringify(b)); });
            await tool(p, 'Enveloppe et centre…'); await p.selectOption('dialog.clo-dlg[open] [name="a"]', 'pp'); await p.fill('dialog.clo-dlg[open] [name="by"]', 'métier'); await okDlg(p);
            const s = await toolSpec(p); assert.equal(s.layers.length, n0 + 5); assert.ok(s.layers.at(-2).data.features.some(f => f.properties.name === 'tisserand'), 'enveloppe des tisserands');
            for (let k = 4; k >= 1; k--) await undo(p, n0 + k - 1);
        });
        await t('navigateur : 🗺 caler une vieille carte : 3 repères image ↔ carte → l’image est posée au bon endroit, ↶', async () => {
            await setBase(p);
            const href = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 200; c.height = 100; const g = c.getContext('2d'); g.fillStyle = '#c9b98f'; g.fillRect(0, 0, 200, 100); g.fillStyle = '#000'; g.fillRect(95, 45, 10, 10); return c.toDataURL('image/png'); });
            await p.evaluate(h => { const T = window.LCNDA_EXT.carteLibre.current(), s = T.spec(); s.layers.unshift({id: 'img', type: 'image', name: 'Plan de 1820', style: {href: h, fit: 'fill'}, opacity: .7, visible: true}); T.set(s); T.select('img'); }, href);
            await tool(p, 'Caler une vieille carte scannée…'); await p.waitForSelector('.sig-dock [data-sig-gimg]');
            for (const [[fx, fy], ll] of [[[0, 0], [1.2, 45.9]], [[1, 0], [1.4, 45.9]], [[0, 1], [1.2, 45.78]], [[1, 1], [1.4, 45.78]]]) {
                await p.locator('.sig-dock [data-sig-gimg]').scrollIntoViewIfNeeded(); const ib = await p.locator('.sig-dock [data-sig-gimg]').boundingBox(); await p.mouse.click(ib.x + fx * (ib.width - 1), ib.y + fy * (ib.height - 1));
                await p.locator('.cl-tool [data-cl-map]').scrollIntoViewIfNeeded(); await clickMap(p, ll); }
            await until(p, () => !document.querySelector('.sig-dock [data-sig-gok]').disabled, null, 'calage possible').catch(async e => { throw new Error(e.message + ' : ' + await p.evaluate(() => document.querySelector('.sig-dock [data-sig-ginfo]').textContent + ' | ' + document.querySelector('.sig-dock [data-sig-gpairs]').textContent)); });
            assert.match(await p.textContent('.sig-dock [data-sig-ginfo]'), /Écart moyen/);
            await p.click('.sig-dock [data-sig-gok]'); const L = (await toolSpec(p)).layers.find(x => x.id === 'img'); assert.equal(L.style.georef.pts.length, 4); assert.ok(L.style.georef.rms < 500, 'écart ' + L.style.georef.rms);
            const b = await p.evaluate(() => window.LCNDA_EXT.carteLibreSig.georefBox(window.LCNDA_EXT.carteLibre.current().spec().layers.find(x => x.id === 'img').style.georef));
            near(b[0], 1.2, .01); near(b[2], 1.4, .01); near(b[1], 45.78, .01); near(b[3], 45.9, .01);
            assert.ok(/matrix\(/.test(await p.getAttribute('.cl-tool [data-cl-layer="img"] image', 'transform') || ''), 'image transformée');
            await p.click('.cl-tool [data-cl-cmd="undo"]'); await until(p, () => !window.LCNDA_EXT.carteLibre.current().spec().layers.find(x => x.id === 'img').style.georef, null, '↶ décale');
        });
        await t('navigateur : ⛰ relief : un fichier ASC → relief ombré (image calée) et courbes de niveau ; ↗ sources d’altitude avec leur licence', async () => {
            await setBase(p); const n0 = await nLayers(p);
            await tool(p, 'Relief ombré et courbes de niveau…'); await p.waitForSelector('dialog.clo-dlg[open] [data-sig-rfile]', {state: 'attached'});
            const links = await p.$$eval('dialog.clo-dlg[open] .sig-links a', as => as.map(a => [a.textContent, a.target, a.href])); assert.ok(links.length >= 2 && links.every(l => l[0].startsWith('↗') && l[1] === '_blank'));
            assert.ok(links.some(l => /geoservices\.ign\.fr/.test(l[2])), 'IGN'); assert.match(await p.textContent('dialog.clo-dlg[open] .sig-links'), /Licence Ouverte/);
            const rows = []; for (let j = 0; j < 30; j++) { const r = []; for (let i = 0; i < 40; i++) r.push(Math.round(300 + 80 * Math.sin(i / 6) + 60 * Math.cos(j / 5))); rows.push(r.join(' ')); }
            await p.setInputFiles('dialog.clo-dlg[open] [data-sig-rfile]', {name: 'valombre.asc', mimeType: 'text/plain', buffer: Buffer.from(`ncols 40\nnrows 30\nxllcorner 1.2\nyllcorner 45.78\ncellsize 0.004\nNODATA_value -9999\n${rows.join('\n')}\n`)});
            await p.fill('dialog.clo-dlg[open] [name="step"]', '20'); await okDlg(p);
            const s = await toolSpec(p); assert.equal(s.layers.length, n0 + 2); const img = s.layers.find(L => L.type === 'image' && /Relief/.test(L.name)), cl = s.layers.find(L => /Courbes/.test(L.name));
            assert.ok(img.style.href.startsWith('data:image/png') && img.style.georef.m.length === 6); assert.ok(cl.data.features.length > 3 && cl.data.features.every(f => f.properties.altitude % 20 === 0));
            await undo(p, n0);
        });
        await t('navigateur : ⌗ grille et projection (panneau du Fond), 🔍 zoom min / max, 🏷 halo, 🎨 règle, 🗂 groupe + 👁 du groupe, modèle de style', async () => {
            await setBase(p); await p.click('.cl-tool [data-cl-li="_fond"] [data-cl-pick]'); await sec(p, 'sig-grille');
            await p.check('.cl-tool [data-sig-k="spec.sig.grid.on"]'); await until(p, () => !!document.querySelector('dialog.cl-tool [data-sig-grid]'), null, 'grille dessinée');
            const proj = await p.$$eval('.cl-tool [data-sig-k="spec.view.projection"] option', os => os.map(o => o.value)); assert.ok(proj.length >= 3, 'projections : ' + proj);
            const other = proj.find(v => !['auto', 'mercator'].includes(v)); await p.selectOption('.cl-tool [data-sig-k="spec.view.projection"]', other); assert.equal((await toolSpec(p)).view.projection, other);
            await p.selectOption('.cl-tool [data-sig-k="spec.view.projection"]', 'auto');
            await p.click('.cl-tool [data-cl-li="pp"] [data-cl-pick]'); await sec(p, 'sig-zoom'); await sec(p, 'sig-etiq'); await sec(p, 'sig-regles'); await sec(p, 'sig-groupe');
            await p.fill('.cl-tool [data-sig-k="style.minZoom"]', '18'); await p.press('.cl-tool [data-sig-k="style.minZoom"]', 'Tab'); await until(p, () => !document.querySelector('dialog.cl-tool [data-cl-map] [data-cl-layer="pp"]'), null, 'caché à ce zoom');
            await p.fill('.cl-tool [data-sig-k="style.minZoom"]', ''); await p.press('.cl-tool [data-sig-k="style.minZoom"]', 'Tab'); await until(p, () => !!document.querySelector('dialog.cl-tool [data-cl-map] [data-cl-layer="pp"]'), null, 'revenu');
            await p.fill('.cl-tool [data-sig-k="style.haloWidth"]', '5'); await p.press('.cl-tool [data-sig-k="style.haloWidth"]', 'Tab');
            await until(p, () => [...document.querySelectorAll('dialog.cl-tool [data-cl-map] text')].some(t => t.getAttribute('stroke-width') === '5'), null, 'halo de 5');
            await p.click('.cl-tool [data-sig-cmd="rule-add"]'); await p.fill('.cl-tool [data-sig-k="style.rules.0.when"]', "famille = 'MAZAUD'"); await p.press('.cl-tool [data-sig-k="style.rules.0.when"]', 'Tab');
            await p.evaluate(() => { const i = document.querySelector('.cl-tool [data-sig-k="style.rules.0.color"]'); i.value = '#00aa00'; i.dispatchEvent(new Event('change', {bubbles: true})); });
            await until(p, () => document.querySelectorAll('dialog.cl-tool [data-cl-layer="pp"] [fill="#00aa00"]').length === 2, null, 'les deux MAZAUD en vert');
            await p.fill('.cl-tool [data-sig-k="group"]', 'Famille'); await p.press('.cl-tool [data-sig-k="group"]', 'Tab');
            await p.click('.cl-tool [data-cl-li="zz"] [data-cl-pick]'); await p.fill('.cl-tool [data-sig-k="group"]', 'Famille'); await p.press('.cl-tool [data-sig-k="group"]', 'Tab');
            await until(p, () => document.querySelectorAll('.cl-tool li.sig-grp').length === 1, null, 'titre du groupe');
            await p.click('.cl-tool li.sig-grp [data-sig-geye]'); assert.ok((await toolSpec(p)).layers.filter(L => L.group === 'Famille').every(L => L.visible === false), '👁 cache le groupe');
            await p.click('.cl-tool li.sig-grp [data-sig-geye]');
            await p.click('.cl-tool [data-cl-li="pp"] [data-cl-pick]'); await p.fill('.cl-tool [data-sig-model-name]', 'Lieux verts'); await p.click('.cl-tool [data-sig-cmd="model-save"]');
            await p.click('.cl-tool [data-cl-li="zz"] [data-cl-pick]'); await p.click('.cl-tool [data-sig-cmd="model-apply"]');
            assert.equal((await toolSpec(p)).layers.find(L => L.id === 'zz').style.rules?.[0]?.color, '#00aa00', 'modèle appliqué');
            await p.click('.cl-tool [data-sig-cmd="model-del"]'); assert.equal(await p.evaluate(() => window.LCNDA_EXT.carteLibreSig.models().length), 0);
        });
        await t('navigateur : ◧ rideau avant / après (poignée glissée), 🔖 vues enregistrées, 📜 cadastre (↗ liens, fichiers), 🔒 dans les outils', async () => {
            await setBase(p); await tool(p, 'Rideau avant / après…'); await p.selectOption('.sig-dock [data-sig-ulay]', 'pp');
            await until(p, () => /url\(#sig-curtain/.test(document.querySelector('dialog.cl-tool [data-cl-layer="pp"]')?.getAttribute('clip-path') || ''), null, 'calque coupé au rideau');
            const h = await p.locator('.cl-tool [data-sig-curtain] rect').boundingBox(); await p.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await p.mouse.down(); await p.mouse.move(h.x - 150, h.y + h.height / 2, {steps: 5}); await p.mouse.up();
            assert.ok(await p.evaluate(() => window.LCNDA_EXT.carteLibreSigUi.state(window.LCNDA_EXT.carteLibre.current()).curtain.x < .45), 'poignée déplacée');
            await p.click('.sig-dock [data-sig-close]'); assert.equal(await p.getAttribute('.cl-tool [data-cl-layer="pp"]', 'clip-path'), null, 'rideau retiré');
            await tool(p, 'Vues enregistrées…'); await p.fill('.sig-dock [data-sig-vname]', 'Le bourg en 1830'); await p.click('.sig-dock [data-sig-vadd]');
            const b0 = (await toolSpec(p)).view.bbox; await p.click('.cl-tool [data-cl-cmd="zin"]'); assert.notDeepEqual((await toolSpec(p)).view.bbox, b0);
            await p.click('.sig-dock [data-sig-vgo="0"]'); assert.deepEqual((await toolSpec(p)).view.bbox, b0, 'retour à la vue'); assert.equal((await toolSpec(p)).sig.views[0].name, 'Le bourg en 1830');
            await p.click('.sig-dock [data-sig-close]');
            await tool(p, 'Cadastre ancien et parcellaire…'); const links = await p.$$eval('dialog.clo-dlg[open] .sig-links a', as => as.map(a => [a.textContent.trim()[0], a.target, a.href]));
            assert.ok(links.length === 3 && links.every(l => l[0] === '↗' && l[1] === '_blank')); assert.ok(links.some(l => /cadastre\.data\.gouv\.fr/.test(l[2])));
            await p.click('dialog.clo-dlg[open] [data-sig-cfile]'); await p.waitForSelector('dialog.clo-dlg[open] [data-clo-pane="fichier"]:not([hidden])'); await p.click('dialog.clo-dlg[open] [data-clo-x]');
            await tool(p, 'Bloquer / débloquer la vue'); assert.equal((await toolSpec(p)).view.lock, true); await tool(p, 'Bloquer / débloquer la vue'); assert.equal((await toolSpec(p)).view.lock, false);
        });
        await t('navigateur : ⤓ exporter les données : GeoJSON relu, GeoPackage (en-tête SQLite), sans personne vivante', async () => {
            await setBase(p);
            await p.evaluate(() => { const T = window.LCNDA_EXT.carteLibre.current(), s = T.spec(); s.layers.find(L => L.id === 'pp').data.features.push({type: 'Feature', geometry: {type: 'Point', coordinates: [1.3, 45.85]}, properties: {name: 'Anne DURAND (vivante)', living: true}}); T.set(s); });
            const get = async fmt => { await p.click('.cl-tool [data-cl-cmd="export"]'); await p.getByText('Données : GeoJSON, KML, GPX, CSV, GeoPackage…', {exact: true}).first().click();
                await p.selectOption('dialog.clo-dlg[open] [name="fmt"]', fmt); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('dialog.clo-dlg[open] [data-clo-ok]')]); return fs.readFileSync(await dl.path()); };
            const gj = JSON.parse((await get('geojson')).toString('utf8')); assert.equal(gj.features.length, 7, 'deux zones, cinq lieux : ' + gj.features.length); assert.ok(!JSON.stringify(gj).includes('vivante'), 'la personne vivante n’est pas exportée');
            const gp = await get('gpkg'); assert.equal(gp.slice(0, 15).toString(), 'SQLite format 3');
            const csv = (await get('csv')).toString('utf8'); assert.ok(/MAZAUD/.test(csv) && !/vivante/.test(csv));
        });
        await t('navigateur : 🔒 Bloquer la vue : la molette ne zoome plus (la page défile), le glisser ne déplace plus ; ＋ marche ; débloquée : la molette zoome', async () => {
            const lockBtn = '.cl-tool [data-cl-cmd="lockview"]';
            await p.click(lockBtn); assert.equal(await p.getAttribute(lockBtn, 'aria-pressed'), 'true'); assert.equal(await p.locator('.cl-tool .cl-lockbadge').count(), 1, 'badge 🔒 sur la carte');
            assert.equal((await toolSpec(p)).view.lock, true, 'enregistré avec la carte');
            const b0 = (await toolSpec(p)).view.bbox;
            const prevented = await p.evaluate(() => { const m = document.querySelector('dialog.cl-tool [data-cl-map]'), r = m.getBoundingClientRect(), ev = new WheelEvent('wheel', {deltaY: -120, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, bubbles: true, cancelable: true}); m.querySelector('svg').dispatchEvent(ev); return ev.defaultPrevented; });
            assert.equal(prevented, false, 'la molette n’est pas retenue : la page défile'); await p.waitForTimeout(150); assert.deepEqual((await toolSpec(p)).view.bbox, b0, 'cadre inchangé');
            const box = await p.locator('.cl-tool [data-cl-map]').boundingBox(); await p.mouse.move(box.x + 200, box.y + 200); await p.mouse.down(); await p.mouse.move(box.x + 300, box.y + 260, {steps: 5}); await p.mouse.up();
            assert.deepEqual((await toolSpec(p)).view.bbox, b0, 'le glisser ne déplace pas');
            await p.click('.cl-tool [data-cl-cmd="zin"]'); assert.notDeepEqual((await toolSpec(p)).view.bbox, b0, '＋ marche toujours');
            await p.focus(lockBtn); await p.keyboard.press('Enter'); assert.equal(await p.getAttribute(lockBtn, 'aria-pressed'), 'false', 'au clavier');
            const b1 = (await toolSpec(p)).view.bbox; await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.wheel(0, -200); await p.waitForTimeout(200);
            assert.notDeepEqual((await toolSpec(p)).view.bbox, b1, 'débloquée : la molette zoome');
        });
        await ctx.close();
        const openBase = p => p.evaluate(b => { const C = window.LCNDA_EXT.carteLibre; C.open(C.normalize(JSON.parse(JSON.stringify(b)))); }, BASE).then(() => toolOpen(p));
        await t('navigateur : mode consultation (kiosque) : rien ne se modifie, ni dessin, ni ville, ni extrait, ni analyse ; le panneau est grisé ; la table et les vues se lisent', async () => {
            const c2 = await newCtx({viewport: {width: 1280, height: 900}}), q = await c2.newPage(); watch(q); await ready(q);
            try {
                await q.evaluate(() => document.body.classList.add('is-kiosk')); await openBase(q);
                assert.equal(await q.evaluate(() => window.LCNDA_EXT.carteLibre.current().ro), true, 'la carte est en lecture seule');
                assert.equal(await q.locator('.cl-tool [data-cl-cmd="save"]').count(), 0, 'pas de 💾');
                const s0 = JSON.stringify(await toolSpec(q));
                await tool(q, 'Dessiner à la main…'); await q.waitForTimeout(200); assert.equal(await q.locator('.sig-dock [data-sig-geom]').count(), 0, 'pas de dessin');
                await q.evaluate(() => { const U = window.LCNDA_EXT.carteLibreSigUi, T = window.LCNDA_EXT.carteLibre.current(); U.openCity(T); U.openExtract(T); });
                await q.waitForTimeout(200); assert.equal(await q.locator('dialog.clo-dlg[open]').count(), 0, 'ni 🏙 ville ni ✂ extrait (aucune requête)');
                await tool(q, 'Compter les points dans chaque zone…'); await q.waitForTimeout(300);
                assert.equal(await q.locator('dialog.clo-dlg[open]').count(), 0, 'pas d’analyse (elle ajouterait un calque)');
                await tool(q, 'Table des entités…'); await q.waitForSelector('.sig-dock table');
                assert.equal(await q.locator('.sig-dock [data-sig-tnew], .sig-dock [data-sig-thide], .sig-dock [data-sig-cadd]').count(), 0, 'la table se lit, sans boutons pour modifier');
                await q.click('.sig-dock [data-sig-close]');
                await tool(q, 'Vues enregistrées…'); await q.waitForSelector('.sig-dock [data-sig-vlist]'); assert.equal(await q.locator('.sig-dock [data-sig-vadd]').count(), 0, 'pas de ＋ vue');
                await q.click('.sig-dock [data-sig-close]');
                const live = await q.$$eval('.cl-tool [data-cl-style] input, .cl-tool [data-cl-style] select, .cl-tool [data-cl-style] textarea', xs => xs.filter(x => !x.disabled && !x.closest('.cl-cites')).length);
                assert.equal(live, 0, 'le panneau de style est grisé');
                await q.evaluate(() => { const T = window.LCNDA_EXT.carteLibre.current(), s = T.spec(); s.layers = []; T.set(s); });
                assert.equal(JSON.stringify(await toolSpec(q)), s0, 'la carte n’a pas changé');
            } finally { await c2.close(); }
        });
        for (const theme of ['light', 'dark']) await t(`navigateur : 390 px, thème ${theme === 'dark' ? 'sombre' : 'clair'} : 🏙 ville, ✂ extrait, table, règle, vues : rien ne déborde en largeur`, async () => {
            const c3 = await newCtx({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, colorScheme: theme}), q = await c3.newPage(); watch(q); await ready(q);
            try {
                await q.evaluate(th => { document.documentElement.dataset.theme = th; }, theme); await openBase(q);
                const over = sel => q.evaluate(s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 1 || r.right > window.innerWidth + 1 || r.left < -1 ? `${s} ${e.className} : ${e.scrollWidth}/${e.clientWidth} [${Math.round(r.left)}, ${Math.round(r.right)}]` : ''; }).filter(Boolean), sel);
                const page = () => q.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
                if (theme === 'dark') assert.notEqual(await q.evaluate(() => getComputedStyle(document.querySelector('dialog.cl-tool')).backgroundColor), 'rgb(255, 255, 255)', 'fenêtre sombre');
                for (const [label, sel] of [['Une ville, ce que je veux…', '[data-sig-city]'], ['Extrait d’une carte…', '[data-sig-xsrc]']]) {
                    await q.evaluate(l => window.LCNDA_EXT.carteLibreSigUi[l](window.LCNDA_EXT.carteLibre.current()), /ville/.test(label) ? 'openCity' : 'openExtract');
                    await q.waitForSelector(`dialog.clo-dlg[open] ${sel}`); await q.waitForTimeout(200);
                    assert.deepEqual(await over('dialog.clo-dlg[open]'), [], label); assert.ok(await page(), label + ' : la page ne défile pas en largeur');
                    await q.click('dialog.clo-dlg[open] [data-clo-x]'); await until(q, () => !document.querySelector('dialog.clo-dlg[open]'), null, 'fermée');
                }
                for (const [label, sel] of [['Table des entités…', '.sig-dock table'], ['Règle et surface…', '.sig-dock [data-sig-mres]'], ['Vues enregistrées…', '.sig-dock [data-sig-vlist]'], ['Dessiner à la main…', '.sig-dock [data-sig-geom]']]) {
                    await tool(q, label); await q.waitForSelector(sel); await q.waitForTimeout(150);
                    assert.deepEqual(await over('.sig-dock, .sig-dock .sig-dock-b'), [], label); assert.ok(await page(), label + ' : la page ne défile pas en largeur');
                    await q.click('.sig-dock [data-sig-close]');
                }
            } finally { await c3.close(); }
        });
        await t('navigateur : aucune erreur JavaScript', () => { assert.deepEqual(errors, []); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};

(async () => {
    await sandbox();
    if (!process.env.CL_NOBROWSER) await browserPart();
    console.log(failed ? `${failed} essai(s) en échec sur ${n + failed}` : `🖌 Carte à dessiner, façon QGIS : ${n} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
