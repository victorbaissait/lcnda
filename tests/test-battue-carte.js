#!/usr/bin/env node
/* 🗺 Battue « Sur la carte » (assets/js/heritage-battue-carte.js, lib/battue_carte.php ; maquette docs/design/battue-ajouts.html) :
 *  1) les calculs (Node) : tuiles posées dans la projection de la carte, cercles en km, noms sans chevauchement, « où chercher en premier »,
 *     l'avancement dans le temps, les autres battues, les réglages ;
 *  2) le serveur : api battue_carte (dates, événements de la famille, conjoints, autres battues) — une lecture n'écrit rien en base ;
 *  3) le navigateur : la barre, le fond Cassini et son attribution, les cercles, la marche, 🔥, ⛪, 🏷, 🎞, 🧭, réglage gardé avec la
 *     battue, consultation (rien n'est enregistré), 390 px en sombre sans débordement, aucune erreur dans la console.
 *   flock /tmp/…/browser2.lock node tests/test-battue-carte.js   (BC_NO_BROWSER=1 : sans le navigateur) */
'use strict';
const assert = require('assert');
const path = require('path');
const {spawnSync} = require('child_process');
const root = path.join(__dirname, '..');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n   ' + (e && e.stack || e).toString().split('\n').slice(0, 4).join('\n   ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const BC = require(path.join(root, 'assets/js/heritage-battue-carte.js'));

(async () => {
    /* ═════════ 1) les calculs ═════════ */
    const b = {minLon: 1.6, minLat: 45.4, maxLon: 2.0, maxLat: 45.8}, w = 1000, h = 560;
    await t('tuiles : posées par leurs coins exacts, elles couvrent tout le cadre sans trou', () => {
        const z = BC.tileZoom(b, 1000, [6, 14]); assert.ok(z >= 6 && z <= 14, 'zoom ' + z);
        const tiles = BC.tilesFor(b, w, h, z); assert.ok(tiles.length > 0 && tiles.length <= 48, tiles.length + ' tuiles');
        const minX = Math.min(...tiles.map(x => x.X)), maxX = Math.max(...tiles.map(x => x.X + x.W)), minY = Math.min(...tiles.map(x => x.Y)), maxY = Math.max(...tiles.map(x => x.Y + x.H));
        assert.ok(minX <= 0 && maxX >= w && minY <= 0 && maxY >= h, 'couvre le cadre');
        // deux tuiles voisines (même colonne) se touchent exactement
        const col = tiles.filter(x => x.x === tiles[0].x).sort((a, c) => a.Y - c.Y); for (let i = 1; i < col.length; i++) assert.ok(Math.abs(col[i - 1].Y + col[i - 1].H - col[i].Y) < 1e-6);
        assert.ok(BC.tileZoom(b, 1000, [0, 18], 4) < BC.tileZoom(b, 1000, [0, 18], 48), 'moins de tuiles permises : zoom plus petit');
    });
    await t('cercle en km : une ellipse (les degrés de longitude sont plus courts)', () => {
        const E = BC.kmEllipse([1.8, 45.6], 10, b, w, h);
        assert.ok(Math.abs(E.cx - 500) < 1e-6 && Math.abs(E.cy - 280) < 1e-6);
        assert.ok(Math.abs(E.ry - 10 / 111.32 / .4 * h) < 1e-6);
        assert.ok(Math.abs(E.rx - 10 / (111.32 * Math.cos(45.6 * Math.PI / 180)) / .4 * w) < 1e-6);
    });
    await t('noms : les plus importants d’abord, jamais deux qui se chevauchent', () => {
        const items = [{id: 'a', x: 500, y: 280, lines: ['VALOMBRE', '2/3 reg.'], prio: 10}, {id: 'b', x: 505, y: 285, lines: ['Chamberet'], prio: 1}, {id: 'c', x: 100, y: 100, lines: ['Treignac'], prio: 5}];
        const out = BC.layoutLabels(items, {fs: 12, w, h});
        assert.deepStrictEqual(out.map(x => x.id).sort(), ['a', 'c']);
        assert.strictEqual(BC.layoutLabels(items, {fs: 12, w, h, max: 1}).length, 1);
    });
    const communes = [
        {insee_code: 'S', name: 'Départ', level: 0, centroid_lon: 1.8, centroid_lat: 45.6, commune_status: 'done'},
        {insee_code: 'E', name: 'Est', level: 1, centroid_lon: 1.9, centroid_lat: 45.6},
        {insee_code: 'W', name: 'Ouest', level: 1, centroid_lon: 1.7, centroid_lat: 45.6},
        {insee_code: 'F', name: 'Loin', level: 2, centroid_lon: 1.95, centroid_lat: 45.75},
    ];
    await t('🔥 où chercher : la commune pas faite la plus proche des événements de la famille, avec sa phrase', () => {
        const sp = {n: 10, p50: 6, p80: 11.4, p90: 20, cdf: Array.from({length: 101}, (_, k) => Math.min(1, k / 15))};
        const H = BC.heat(communes, {W: 6}, sp, 'S');
        assert.strictEqual(H.best, 'W'); assert.ok(H.scores.W > H.scores.E && H.scores.E > H.scores.F);
        const s = BC.heatSentence(H, sp); assert.ok(/Ouest/.test(s) && /80 %/.test(s) && /12 km/.test(s), s);
        assert.strictEqual(BC.spouseSentence({n: 1, p80: 5}), '', 'trop peu de couples : rien');
        const all = BC.heat(communes.map(c => ({...c, commune_status: 'done'})), {}, null, 'S'); assert.strictEqual(all.best, '');
    });
    await t('🎞 l’avancement : commencée dès la 1re annotation, puis l’état enregistré à sa date', () => {
        const T = BC.timeline({statuses: [['E', 'done', '2026-03-10 10:00:00']], items: [['E', 'found', '2026-03-01 09:00:00', '2026-03-01'], ['W', 'todo', '2026-03-05 08:00:00', '']]});
        assert.deepStrictEqual(T.days, ['2026-03-01', '2026-03-05', '2026-03-10']);
        assert.strictEqual(BC.stateAt(T, 'E', '2026-02-28'), 'not_started'); assert.strictEqual(BC.stateAt(T, 'E', '2026-03-02'), 'unfinished'); assert.strictEqual(BC.stateAt(T, 'E', '2026-03-10'), 'done');
        assert.strictEqual(BC.stateAt(T, 'W', '2026-03-10'), 'unfinished'); assert.strictEqual(BC.stateAt(T, 'F', '2026-03-10'), 'not_started');
    });
    await t('🧭 autres battues, ⛪ zones, 📏 tranches de marche, réglages', () => {
        const idx = BC.othersIndex([{id: 2, title: 'Mariage MAZAUD', communes: {E: ['done', 3, 3]}}, {id: 3, title: 'Décès DURAND', communes: {E: ['unfinished', 1, 0], W: ['done', 0, 0]}}]);
        assert.strictEqual(idx.E.length, 2); assert.strictEqual(idx.W[0].title, 'Décès DURAND');
        const cells = BC.voronoi([{x: 100, y: 100}, {x: 300, y: 100}], 400, 200); assert.strictEqual(cells.length, 2);
        assert.ok(cells[0].every(([x]) => x <= 200.001) && cells[1].every(([x]) => x >= 199.999), 'la médiatrice');
        assert.strictEqual(BC.walkBands(45, 60), 0); assert.strictEqual(BC.walkBands(130, 60), 2); assert.strictEqual(BC.walkBands(9999, 60), 5); assert.strictEqual(BC.walkBands(NaN, 60), -1);
        const c = BC.clean({bg: 'evil', rings: 'km', km: [5, 'x', -1, 300, 12], labels: 'nope', heat: 'yes', speed: 3});
        assert.strictEqual(c.bg, ''); assert.deepStrictEqual(c.km, [5, 12]); assert.strictEqual(c.labels, 'auto'); assert.strictEqual(c.heat, false); assert.strictEqual(c.speed, 1);
        assert.deepStrictEqual(Object.keys(BC.LAYERS).sort(), ['cassini', 'etatmajor', 'ign_planv2', 'ign_relief', 'ta_hydro']);
        Object.values(BC.LAYERS).forEach(L => assert.ok(/Licence Ouverte 2\.0/.test(L.attr) && /^https:\/\//.test(L.url)));
    });

    /* ═════════ 2) + 3) le serveur et le navigateur ═════════ */
    if (process.env.BC_NO_BROWSER === '1') { console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon (sans navigateur).'); process.exit(fails ? 1 : 0); }
    const {start} = require(path.join(root, 'tests/prendre-depuis-seed.js'));
    const B = await start();
    const {page, ctx, api} = B;
    const consoleErrs = [];
    page.on('console', m => { if (m.type() === 'error') consoleErrs.push(m.text()); });
    // pas de réseau ici : les tuiles (IGN, OSM…) reçoivent une petite image fabriquée
    const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    await ctx.route(u => !/^http:\/\/127\.0\.0\.1/.test(String(u)), r => r.fulfill({status: 200, contentType: 'image/png', body: PNG, headers: {'access-control-allow-origin': '*'}}));
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require(path.join(root, 'electron/php-server.js'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: B.tmp, GENEALOGY_MEDIA_DIR: path.join(B.tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', GENEALOGY_TEST: '1'}}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim(); };
    let ID = {};
    try {
        // une grille de 3 × 3 communes autour de Treignac (+ une à l'est), une battue au niveau 1 (5 communes), deux battues ouvertes, des couples, une paroisse
        ID = JSON.parse(php(String.raw`
$sq = fn($x, $y) => json_encode(['type' => 'Polygon', 'coordinates' => [[[$x, $y], [$x + .1, $y], [$x + .1, $y + .1], [$x, $y + .1], [$x, $y]]]]);
$names = ['VALOMBRE-Sud-Ouest', 'Sud', 'Sud-Est', 'Chamberet-Ouest', 'Treignac-Centre', 'Est', 'Nord-Ouest', 'Nord', 'Nord-Est', 'Loin-Est'];
$ins = $pdo->prepare('INSERT INTO commune_contours(insee_code,name,geometry_json,min_lon,min_lat,max_lon,max_lat,centroid_lon,centroid_lat) VALUES(?,?,?,?,?,?,?,?,?)');
for ($k = 0; $k < 10; $k++) { $c = $k % 3; $r = intdiv($k, 3); if ($k === 9) { $c = 3; $r = 1; } $x = 1.65 + $c * .1; $y = 45.43 + $r * .1; $ins->execute(['1990' . $k, $names[$k], $sq($x, $y), $x, $y, $x + .1, $y + .1, $x + .05, $y + .05]); }
$nb = $pdo->prepare('INSERT INTO commune_neighbors(insee_code,neighbor_insee_code) VALUES(?,?)');
for ($k = 0; $k < 9; $k++) { foreach ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [$dc, $dr]) { $c = $k % 3 + $dc; $r = intdiv($k, 3) + $dr; if ($c >= 0 && $c < 3 && $r >= 0 && $r < 3) { $nb->execute(['1990' . $k, '1990' . ($r * 3 + $c)]); } } }
$nb->execute(['19905', '19909']); $nb->execute(['19909', '19905']);
$pdo->exec("INSERT INTO battues(title,target_type,start_insee_code,max_level,status) VALUES('Naissance de Jean MAZAUD','naissance','19904',1,'open')"); $a = (int) $pdo->lastInsertId();
$pdo->exec("INSERT INTO battues(title,target_type,start_insee_code,max_level,status) VALUES('Mariage DURAND','mariage','19909',1,'open')"); $bb = (int) $pdo->lastInsertId();
$it = $pdo->prepare('INSERT INTO battue_search_items(battue_id,insee_code,record_type,period,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?)');
$it->execute([$a, '19904', 'naissance', '1780-1790', 'not_found', '2026-03-01 09:00:00', '2026-03-02 09:00:00']); $it->execute([$a, '19904', 'naissance', '1790-1800', 'todo', '2026-03-03 09:00:00', '2026-03-03 09:00:00']);
$it->execute([$a, '19901', 'naissance', '1780-1800', 'not_found', '2026-03-05 09:00:00', '2026-03-05 09:00:00']);
$st = $pdo->prepare('INSERT INTO battue_commune_statuses(battue_id,insee_code,status,updated_at) VALUES(?,?,?,?)');
$st->execute([$a, '19904', 'done', '2026-03-04 10:00:00']); $st->execute([$a, '19901', 'unfinished', '2026-03-06 10:00:00']);
$st->execute([$bb, '19905', 'done', '2026-04-01 10:00:00']); $st->execute([$bb, '19909', 'done', '2026-04-02 10:00:00']);
$pdo->exec("UPDATE places SET admin4_code='19904' WHERE id=1");
$fa = $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)'); for ($i = 1; $i <= 60; $i += 2) { $fa->execute([$i, $i + 1]); }
$pdo->exec("INSERT INTO place_parishes(place_id,parish_name,parish_place_id,until_year) VALUES(1,'Saint-Martin de Treignac',1,1790)");
echo json_encode(['a' => $a, 'b' => $bb]);`));
    } catch (e) { fails++; console.log('✗ données d’essai\n   ' + e.message); await B.stop(); process.exit(1); }

    await t('serveur : dates, événements de la famille (code INSEE et contour), conjoints, autres battues', async () => {
        const r = await api('battue_carte', {id: ID.a});
        assert.ok(r.ok, JSON.stringify(r).slice(0, 200));
        assert.strictEqual(r.dates.statuses.length, 2); assert.strictEqual(r.dates.items.length, 3);
        assert.ok(r.family['19904'] > 0, 'Treignac par son code INSEE'); assert.ok(r.family['19903'] > 0, 'Chamberet par ses coordonnées dans le contour');
        assert.ok(r.spouses.n >= 10 && r.spouses.p80 > 0 && r.spouses.cdf.length === 101, JSON.stringify(r.spouses).slice(0, 120));
        assert.strictEqual(r.others.length, 1); assert.strictEqual(r.others[0].communes['19905'][0], 'done');
        assert.ok(r.extra['19909']?.geometry, 'la commune hors de la battue, avec son contour');
        assert.strictEqual(JSON.stringify(r).includes('MAZAUD Jean'), false);
    });
    await t('serveur : une lecture n’écrit rien en base', () => {
        const out = php(`function battue_level_map(PDO $p, string $s, int $m): array { return [$s => 0, '19903' => 1]; } require 'lib/battue_carte.php'; $c0 = (int) $pdo->query('SELECT total_changes()')->fetchColumn(); $r = bcarte_get($pdo, ${ID.a}); $c1 = (int) $pdo->query('SELECT total_changes()')->fetchColumn(); echo ($c1 - $c0) . '|' . ($r['family']['19903'] ?? 0);`);
        const [changes, fam] = out.split('|').map(Number); assert.strictEqual(changes, 0, 'aucune écriture'); assert.ok(fam > 0);
    });

    const openBattue = async id => {
        await page.evaluate(i => { const A = window.LCNDA_APP; A.state.enquetesTab = 'battue'; A.state.currentInvestigationId = 0; A.state.currentBattueId = i; A.renderSidebar(); A.setModule('enquetes'); }, id);
        await page.waitForSelector('.battue-detail [data-bc-bar] select[data-bc="bg"]', {timeout: 20000}); await sleep(300);
    };
    await t('navigateur : la barre « 🗺 Sur la carte », noms et numéros écrits sur la carte, sans chevauchement', async () => {
        await openBattue(ID.a);
        assert.ok(await page.$('.battue-map > g.bc-under') && await page.$('.battue-map > g.bc-over') && await page.$('.battue-map > g.bc-labels'));
        assert.ok(await page.$('[data-bc-bar] details.bc-adv .bc-pc'), '✓ · ✗ dans les réglages avancés');
        const labs = await page.$$eval('.battue-map .bc-lab', els => els.map(e => { const r = e.getBBox(); return {t: e.textContent, r: [r.x, r.y, r.x + r.width, r.y + r.height]}; }));
        assert.ok(labs.length >= 5, labs.length + ' noms'); assert.ok(labs.some(l => /Treignac-Centre/.test(l.t) && /1\/2 reg\./.test(l.t)), 'nom et registres faits');
        for (let i = 0; i < labs.length; i++) for (let j = i + 1; j < labs.length; j++) { const a = labs[i].r, c = labs[j].r; assert.ok(a[2] <= c[0] || c[2] <= a[0] || a[3] <= c[1] || c[3] <= a[1], `${labs[i].t} / ${labs[j].t}`); }
        assert.ok(await page.$('[data-bc-layout]'), '📐 atelier');
    });
    await t('navigateur : fond Cassini sous les communes (même projection), attribution exacte ↗, gardé avec la battue', async () => {
        await page.selectOption('[data-bc-bar] select[data-bc="bg"]', 'cassini');
        await page.waitForSelector('.battue-map g.bc-under g.bc-cassini image');
        const href = await page.$eval('.battue-map g.bc-under g.bc-cassini image', e => e.getAttribute('href')); assert.ok(/data\.geopf\.fr\/wmts.*CASSINI/.test(href), href);
        assert.ok(await page.$eval('.battue-map', e => e.classList.contains('bc-has-bg') && e.firstElementChild.classList.contains('bc-under')), 'sous les communes');
        const at = await page.$eval('.bc-attrib', e => ({t: e.textContent, a: e.querySelector('a')?.getAttribute('href')})); assert.ok(/Cassini/.test(at.t) && /Licence Ouverte 2\.0/.test(at.t) && /↗/.test(at.t) && /^https:/.test(at.a), JSON.stringify(at));
        await page.click('[data-bc-bar] details.bc-adv > summary'); // les cases sont dans « ⚙️ Réglages avancés ▸ »
        await page.check('[data-bc-bar] input[data-bc="relief"]'); await page.waitForSelector('.battue-map g.bc-ign_relief image');
        const pref = await page.evaluate(id => JSON.parse(localStorage.getItem('genealogie-enquetes-prefs')).battueCarte[id], ID.a);
        assert.strictEqual(pref.bg, 'cassini'); assert.strictEqual(pref.relief, true);
        await openBattue(ID.a); assert.strictEqual(await page.$eval('select[data-bc="bg"]', e => e.value), 'cassini');
    });
    await t('navigateur : cercles en km, puis temps de marche (sans relief : on le dit)', async () => {
        await page.selectOption('[data-bc-bar] select[data-bc="rings"]', 'km');
        await page.waitForSelector('.battue-map .bc-rings ellipse'); assert.strictEqual((await page.$$('.battue-map .bc-rings ellipse')).length, 3);
        assert.ok(/5, 10, 20 km/.test(await page.$eval('.bc-legend', e => e.textContent)));
        await page.selectOption('[data-bc-bar] select[data-bc="rings"]', 'walk');
        await page.waitForSelector('.battue-map .bc-walk .bc-wband', {timeout: 15000});
        assert.ok(/5 km\/h|selon la pente/.test(await page.$eval('[data-bc-msg="walk"]', e => e.textContent)));
        assert.ok(await page.$$eval('.battue-map .bc-lab', els => els.some(e => /min|h \d\d/.test(e.textContent))), 'le temps sous le nom');
        await page.selectOption('[data-bc-bar] select[data-bc="rings"]', 'border'); await sleep(150); assert.strictEqual(await page.$('.battue-map .bc-walk'), null);
    });
    await t('navigateur : 🔥 où chercher en premier (une aide, pas une certitude)', async () => {
        await page.click('[data-bc-toggle="heat"]'); await page.waitForSelector('.battue-map .bc-heat .bc-best', {timeout: 15000});
        const m = await page.$eval('[data-bc-msg="heat"]', e => e.textContent); assert.ok(/Conseillée ensuite/.test(m) && /pas une certitude/.test(m), m);
        assert.ok(await page.$('.battue-map .bc-fam-t'), '🌳 nombre d’événements');
    });
    await t('navigateur : ⛪ paroisses d’avant 1792 (et la limite de la couche, dite)', async () => {
        await page.click('[data-bc-toggle="parishes"]'); await page.waitForSelector('[data-bc-msg="par"]', {timeout: 15000});
        const m = await page.$eval('[data-bc-msg="par"]', e => e.textContent); assert.ok(/ne couvre que/.test(m), m);
        assert.ok(await page.$$eval('.battue-map .bc-par-t', els => els.some(e => /Saint-Martin de Treignac/.test(e.textContent))), 'la paroisse sur la carte');
    });
    await t('navigateur : 🧭 autres battues hachurées, même hors de la battue', async () => {
        await page.click('[data-bc-toggle="others"]'); await page.waitForSelector('.battue-map .bc-oth-z', {timeout: 15000});
        assert.ok(await page.$('.battue-map .bc-oth-z.is-out'), 'la commune hors de la battue');
        assert.ok(/Mariage DURAND/.test(await page.$eval('[data-bc-msg="oth"]', e => e.textContent)));
    });
    await t('navigateur : 🎞 l’avancement se rejoue (▶ / ❚❚, curseur)', async () => {
        await page.click('[data-bc-play]'); await page.waitForSelector('[data-bc-player]:not([hidden])');
        assert.ok(Number(await page.$eval('[data-bc-frame]', e => e.max)) >= 3);
        await page.click('[data-bc-pp]'); // pause
        await page.$eval('[data-bc-frame]', e => { e.value = '0'; e.dispatchEvent(new Event('input')); });
        assert.strictEqual(await page.$$eval('.battue-map .bc-rp.commune-status-not_started', x => x.length) >= 3, true);
        await page.$eval('[data-bc-frame]', e => { e.value = e.max; e.dispatchEvent(new Event('input')); });
        assert.ok(await page.$('.battue-map .bc-rp.commune-status-done'));
        await page.click('[data-bc-stop]'); assert.ok(await page.$eval('.battue-map g.bc-replay', e => e.hasAttribute('hidden')));
    });
    await t('navigateur : ⊞ Comparer — l’avancement à plusieurs dates (et les fonds) côte à côte, qui bougent ensemble', async () => {
        await page.click('[data-bc-planche]'); await page.waitForSelector('dialog.mpl-dlg[open] .mpl-cell svg.mpl-svg g.mpl-v svg', {timeout: 20000});
        const vals = await page.$$eval('dialog.mpl-dlg[open] .mpl-cell select[data-mpl-v]', e => e.map(x => x.value));
        assert.strictEqual(vals.length, 2); assert.ok(vals.every(v => /^d:\d{4}-\d\d-\d\d$/.test(v)) && vals[0] < vals[1], 'deux dates : ' + vals);
        const opts = await page.$$eval('dialog.mpl-dlg[open] .mpl-cell select[data-mpl-v] option', e => e.map(x => x.value));
        assert.ok(opts.includes('f:cassini') && opts.includes('f:none'), 'les fonds aussi');
        // l'état de la commune de départ change entre la 1re date et aujourd'hui
        const fills = await page.$$eval('dialog.mpl-dlg[open] .mpl-cell', cs => cs.map(c => [...c.querySelectorAll('path[fill]')].map(p => p.getAttribute('fill')).join(',')));
        assert.ok(fills[0] && fills[1] && fills[0] !== fills[1], 'deux états différents');
        assert.ok(/[Ll]égende|Terminé|En cours/.test(await page.$eval('dialog.mpl-dlg[open] [data-mpl-legend]', e => e.textContent)));
        await page.evaluate(() => document.querySelector('dialog.mpl-dlg[open]')?.close());
    });
        await t('navigateur : consultation — on regarde, rien n’est enregistré', async () => {
        const before = await page.evaluate(() => localStorage.getItem('genealogie-enquetes-prefs'));
        await page.evaluate(() => document.body.classList.add('is-kiosk'));
        await page.selectOption('[data-bc-bar] select[data-bc="bg"]', 'etatmajor'); await page.waitForSelector('.battue-map g.bc-etatmajor image');
        assert.strictEqual(await page.evaluate(() => localStorage.getItem('genealogie-enquetes-prefs')), before);
        await page.evaluate(() => document.body.classList.remove('is-kiosk'));
    });
    await t('navigateur : 390 px en thème sombre, rien ne déborde', async () => {
        await page.setViewportSize({width: 390, height: 840});
        await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
        await openBattue(ID.a); await sleep(400);
        const r = await page.evaluate(() => { const bar = document.querySelector('[data-bc-bar]').getBoundingClientRect(); return {sw: document.documentElement.scrollWidth, right: bar.right, bg: getComputedStyle(document.querySelector('[data-bc-bar]')).backgroundColor}; });
        assert.ok(r.sw <= 390 && r.right <= 391, JSON.stringify(r)); assert.strictEqual(r.bg, 'rgb(33, 33, 33)');
        const over = await page.$$eval('[data-bc-bar] *', els => els.filter(e => e.getBoundingClientRect().right > 392 && e.getClientRects().length).map(e => e.className || e.tagName).slice(0, 5)); assert.deepStrictEqual(over, []);
        await page.setViewportSize({width: 1440, height: 900});
    });
    await t('aucune erreur dans la console', () => { assert.deepStrictEqual([...B.errs, ...consoleErrs], []); });
    await B.stop();
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
