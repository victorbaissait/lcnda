#!/usr/bin/env node
'use strict';
/* 🗺 Le bloc des parcelles d'une fiche : cartes, couleurs, réglages (assets/js/heritage-cadastre-bloc.js, heritage-cadastre-bloc-reglages.js).
 *   node tests/test-parcelle-bloc.js             tout (PARCELLE_SHOTS=dossier : captures ; PARCELLE_NODE=1 : sans navigateur)
 *  1. Node : réglages nettoyés, projection, cadre, points, tuiles, cartes de chaque disposition, ordre, année, couleurs, surface, échelle, dessin ;
 *  2. serveur : le contour à la demande, les noms de cartes d'une fiche vivante jamais envoyés à un invité ;
 *  3. navigateur : chaque disposition, chaque réglage, garder, annuler, une fiche ou toutes, cadrage à la souris, image, impression, grande Carte,
 *     atelier, hors ligne, consultation, plan ancien, 390 et 1280 px, clair et sombre, anglais.  Noms inventés : MAZAUD, DURAND, VALOMBRE. */
process.env.GENEALOGY_SKIP_REFERENCE = '1';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');
const K = require('../assets/js/heritage-cadastre-bloc.js');

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; };
const near = (a, b, e, m) => ok(Math.abs(a - b) <= e, `${m} (${a} ≈ ${b})`);

/* ═════ 1. calculs ═════ */
const M = 1 / 111320; // un mètre en degrés de latitude
const sq = (lon, lat, w, h = w) => { const x = w * M / Math.cos(lat * Math.PI / 180), y = h * M; return {type: 'MultiPolygon', coordinates: [[[[lon, lat], [lon + x, lat], [lon + x, lat + y], [lon, lat + y], [lon, lat]]]]}; };
const mk = (id, title, insee, commune, lieu, m2, nat, role, from, to, lon, lat, w) => ({id, title, section: title.split(' ')[0], numero: title.split(' ')[1].padStart(4, '0'), insee, commune, lieu_dit: lieu, surface_m2: m2, nature: nat, lat, lon, geometry: w ? sq(lon, lat, w) : null, houses: [], people: [], mine: {role, from, to, primary: true}});
const P = [mk(11, 'AB 185', '19272', 'Tulle', 'Le Clos', 2860, 'jardin', 'propriétaire', '1887', '', 1.77, 45.265, 53), mk(12, 'AB 251', '19272', 'Tulle', 'Le Pré du Moulin', 2140, 'pré', 'héritier', '1862', 'vers 1890', 1.772, 45.265, 46),
    mk(13, 'C 42', '19275', 'Ussel', 'Les Combes', 9800, 'terre', 'héritier', '1850', '1881', 2.31, 45.55, 99), mk(14, 'C 58', '19275', 'Ussel', '', null, '', 'fermier', '', '', 2.315, 45.55, 60)];
const S = o => K.cleanStyle(o), F = o => K.cleanFiche(o), ids = L => L.map(p => p.id);
eq(K.cleanStyle({lay: 'x', op: 999, sw: 'a', by: 'role', bg: '"><img', same: 'red', nei: 1, year: '19a', cols: {'r:x': '#AABBCC', y: 'url(x)'}, title: 'a\nb', stc: '#zz'}), {...K.DEF, op: 100, by: 'role', cols: {'r:x': '#aabbcc'}, title: 'a b'}, 'réglages lus : seulement des valeurs connues');
eq(K.cleanStyle(null), K.DEF, 'rien de gardé : les réglages de départ'); eq(K.cleanStyle(K.cleanStyle({pad: 80})), K.cleanStyle({pad: 80}), 'nettoyer deux fois ne change rien');
eq(F({off: [3, '3', -1, 'x'], order: [2, 1], n: 99, on: {5: 2, x: 1, 6: 99}, maps: {'com:19272': {name: ' Les terres ', bg: 'none', h: 9999, wide: true, view: {lat: 45, lon: 1, z: 99}}, '<x>': {name: 'x'}, 'one:': {view: {lat: 'a'}}}}),
    {style: null, off: [3], order: [2, 1], n: 8, on: {5: 2}, maps: {'com:19272': {name: 'Les terres', bg: 'none', h: 420, wide: true, view: {lat: 45, lon: 1, z: 21}}}}, 'réglages d’une fiche nettoyés');
near(K.latOf(K.Y(45.26)), 45.26, 1e-9, 'projection aller et retour'); near(K.lonOf(K.X(1.77)), 1.77, 1e-9, 'longitude');
eq(['1887', 'vers 1890', '12 mars 1902', 'an XII', '', null, '18871'].map(K.yearOf), [1887, 1890, 1902, null, null, null, null], 'l’année d’une date');
eq([1861, 1862, 1890, 1891].map(y => K.holds(P[1], y)), [false, true, true, false], 'à une année : de l’achat à la vente'); ok(K.holds(P[3], 1700) && K.undated(P[3]), 'sans date : pas écartée, comptée à part');
eq(ids(K.pick(P, S(), F({order: [13, 11], off: [12]}))), [13, 11, 14], 'mon ordre, et une parcelle cachée'); eq(ids(K.pick(P, S({ord: 'date'}), F())), [13, 12, 11, 14], 'par année'); eq(ids(K.pick(P, S({ord: 'surf'}), F())), [13, 11, 12, 14], 'par surface'); eq(ids(K.pick(P, S({year: '1888'}), F())), [11, 12, 14], 'en 1888');
const gs = (o, f) => K.groups(K.pick(P, S(o), F(f)), S(o), F(f), (s, v) => s.replace('{n}', v?.n)).map(g => [g.key, g.name, ids(g.list)]);
eq(gs({}), [['com:19272', 'Tulle', [11, 12]], ['com:19275', 'Ussel', [13, 14]]], 'une carte par commune'); eq(gs({lay: 'one'}), [['one:', 'Toutes ses parcelles', [11, 12, 13, 14]]], 'une seule carte');
eq(gs({lay: 'each'}).map(g => g[1]), ['AB 185 · Le Clos', 'AB 251 · Le Pré du Moulin', 'C 42 · Les Combes', 'C 58 · Ussel'], 'une par parcelle'); eq(gs({lay: 'mine'}, {n: 3, on: {11: 3, 13: 2}, maps: {'mine:3': {name: 'Les maisons'}}}), [['mine:1', 'Carte 1', [12]], ['mine:2', 'Carte 2', [13, 14]], ['mine:3', 'Les maisons', [11]]], 'je choisis');
eq([K.places(P, F()), K.places([...P, {id: 15, insee: '19001'}, {id: 16, insee: '19272'}], F({on: {12: 5}}))], [{11: 1, 12: 1, 13: 2, 14: 2}, {11: 1, 12: 5, 13: 2, 14: 2, 15: 3, 16: 1}], 'je choisis : au départ, une carte par commune ; une parcelle de plus ne déplace pas les autres');
eq(K.groups(K.pick(P, S({lay: 'mine'}), F({off: [11, 12]})), S({lay: 'mine'}), F(), undefined, P).map(g => g.key), ['mine:2'], 'cacher des parcelles ne change pas la carte des autres'); eq(gs({lay: 'none'}), [], 'sans carte');
const fr = K.frame(P.slice(0, 2), 400, 220, {pad: 35}); ok(!fr.far && fr.dots.every(d => !d), 'proches : de vrais contours');
fr.spots.forEach(s => ok((s.x0 - fr.x0) * fr.k >= 15 && (s.x1 - fr.x0) * fr.k <= 385 && (s.y0 - fr.y0) * fr.k >= 15 && (s.y1 - fr.y0) * fr.k <= 205, 'dans le cadre, avec l’espace autour'));
ok(K.frame(P.slice(0, 2), 400, 220, {pad: 150}).k < fr.k, 'plus d’espace autour : plus petit');
const far = K.frame(P, 400, 220); ok(far.far && far.dots.every(Boolean), 'éloignées : des points et le message'); ok(!K.frame(P, 400, 220, {view: {lat: 45.265, lon: 1.77, z: 17}}).far, 'cadrage choisi : pas de message');
eq(K.frame([{...P[0], geometry: null, lat: null, lon: null}], 400, 220), null, 'ni contour ni position : pas de carte'); ok(K.frame([{...P[0], geometry: null}], 400, 220).dots[0], 'sans contour mais une position : un point');
{ const at = (L, edge) => { const f = K.frame(L, 400, 220, {edge}); return f.spots.map(q => [(q.x0 - f.x0) * f.k, (q.y0 - f.y0) * f.k, (q.x1 - f.x0) * f.k, (q.y1 - f.y0) * f.k]); }, free = L => at(L, [16, 50, 42, 16]).every(([a, b, c, d]) => a >= 15.9 && b >= 15.9 && c <= 350.1 && d <= 178.1); ok(free(P) && free(P.slice(0, 2)), 'l’échelle (en bas) et le nord (à droite) ne cachent aucune parcelle, ni aucun point'); }
const v = K.viewOf(fr); near(K.frame(P.slice(0, 2), 400, 220, {view: v}).k, fr.k, 1e-3, 'le cadrage se garde et se relit'); near(v.lat, 45.2652, .001, 'son centre');
const sp = K.spot(P[0]); near(sp.cx, (sp.x0 + sp.x1) / 2, 1e-9, 'centre d’un carré');
for (const z of [15, 17]) { const L = K.tilesFor(fr, z); ok(L.length && Math.min(...L.map(t => t.px)) <= 0 && Math.max(...L.map(t => t.px + t.s)) >= 400 && Math.min(...L.map(t => t.py)) <= 0 && Math.max(...L.map(t => t.py + t.s)) >= 220, `tuiles du zoom ${z} : tout le cadre est couvert`); const t = L[0]; near(t.px, (t.x * 256 / 2 ** z - fr.x0) * fr.k, 1e-6, 'à leur place'); }
const mpp = 40075016.686 * Math.cos(45.265 * Math.PI / 180) / 256, sc = K.scaleBar(fr); near(sc.px * mpp / fr.k, sc.m, sc.m * .001, 'échelle juste'); near((sp.x1 - sp.x0) * mpp, 53, .3, '53 m restent 53 m');
eq([K.colorOf(P[0], S(), {}, P), K.colorOf(P[0], S(), {11: '#123456'}, P), K.colorOf(P[0], S({by: 'same', same: '#00ff00'}), {11: '#123456'}, P), K.colorOf(P[1], S({by: 'role'}), {}, P), K.colorOf(P[1], S({by: 'role', cols: {'r:héritier': '#abcdef'}}), {}, P), K.colorOf(P[1], S({by: 'nat'}), {}, P)], [K.PALETTE[0], '#123456', '#00ff00', '#c2410c', '#abcdef', '#15803d'], 'couleurs : à la main, une seule, rôle, nature');
eq(K.colorOf(P[1], S(), {}, [...P, {id: 99}]), K.colorOf(P[1], S(), {}, P), 'une parcelle de plus ne change pas les couleurs des autres');
{ const x0 = K.X(1.768), y0 = K.Y(45.267), plan = {w: 100, h: 100, t: [(K.X(1.775) - x0) / 100, 0, 0, (K.Y(45.263) - y0) / 100, x0, y0]}; eq([K.planSeen(plan, fr), K.planSeen(plan, K.frame(P.slice(2), 400, 220))], [true, false], 'un plan ancien : seulement là où il va'); }
eq(K.total(P), {m2: 14800, none: 1, undated: 1}, 'surface totale, et ce qui manque');
const D = (o = {}, x = {}) => K.draw(P.slice(0, 2), fr, {st: S(o), col: p => K.colorOf(p, S(o), {}, P), label: p => p.lieu_dit, id: 'z', title: 'T', ...x});
ok(/^<svg xmlns=.*<\/svg>$/s.test(D()) && (D().match(/class="cadb-poly"/g) || []).length === 2 && /cadb-sca/.test(D()) && !/cadb-nor/.test(D()), 'dessin de départ'); ok(/cadb-nor/.test(D({nor: true})) && !/cadb-sca/.test(D({sca: false})), 'nord, échelle');
ok(/<pattern/.test(D({fill: 'hatch'})) && /<circle cx="4.5"/.test(D({fill: 'dots'})) && /fill="transparent"/.test(D({fill: 'none'})), 'hachures, points, contour seul'); ok(/stroke-dasharray="8 5"/.test(D({dash: '8 5'})) && /stroke="#ffffff"[^>]*stroke-width="6"|stroke="#ffffff" stroke-opacity="1" stroke-width="6"/.test(D({stc: '#ffffff', sw: 6})), 'trait');
ok(D({op: 40}).includes('fill-opacity="0.4"') && D({}, {pale: () => true}).includes('fill-opacity="0.29"'), 'opacité, vendue plus pâle'); ok(D({fs: 20, font: 'Georgia, serif', tcol: '#ffffff'}).includes('font-family="Georgia, serif" font-weight="800" font-size="20" fill="#ffffff" stroke="#111111"'), 'texte : police, taille, couleur, bord lisible');
ok(!/<script|<b>/.test(K.draw([{...P[0], title: '<script>', lieu_dit: '"><b>'}], K.frame([P[0]], 300, 200), {st: S(), col: () => '#000000', label: p => p.lieu_dit, id: 'z'})), 'textes de la base : jamais du HTML');

/* ═════ 2. serveur ═════ */
const root = path.resolve(__dirname, '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-parcelle-bloc-')), SHOTS = process.env.PARCELLE_SHOTS || '';
const phpPath = findPhp([devBundledPhp()]) || 'php', env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), PHP_CLI_SERVER_WORKERS: '4'};
fs.mkdirSync(path.join(dir, 'media'));
fs.writeFileSync(path.join(dir, 'parcelles.json'), JSON.stringify(P));
const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; require 'tests/api_functions.php'; $pdo = db(); $o = []; $ids = [];
foreach ([['Paul','Mazaud','deceased'],['Louis','Valombre','deceased'],['Antoine','Durand','living']] as [$f,$l,$s]) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,'male',?)")->execute([$f,$l,$s]); $ids[] = (int) $pdo->lastInsertId(); }
foreach (json_decode(file_get_contents(DATA_DIR.'/parcelles.json'), true) as $p) {
    $r = save_cadastre_parcel($pdo, ['id'=>0,'commune_name'=>$p['commune']] + $p + ['source'=>'api']); $o['parcels'][] = $r['id'];
    cadastre_link($pdo, ['parcel_id'=>$r['id'],'kind'=>'person','id'=>$ids[0],'role'=>$p['mine']['role'],'from'=>$p['mine']['from'],'to'=>$p['mine']['to'],'primary'=>true,'on'=>true]);
}
cadastre_link($pdo, ['parcel_id'=>$o['parcels'][0],'kind'=>'person','id'=>$ids[1],'role'=>'propriétaire','on'=>true]);
cadastre_link($pdo, ['parcel_id'=>$o['parcels'][0],'kind'=>'person','id'=>$ids[2],'role'=>'propriétaire','on'=>true]);
$im = imagecreatetruecolor(100, 100); imagefill($im, 0, 0, imagecolorallocate($im, 240, 220, 180)); imagepng($im, MEDIA_DIR.'/plan.png');
$pdo->exec("INSERT INTO media(title,filename,media_type) VALUES('Plan','plan.png','image')"); $m = (int) $pdo->lastInsertId();
$x = static fn($lon) => ($lon + 180) / 360 * 256; $y = static function ($lat) { $s = sin(deg2rad($lat)); return (0.5 - log((1 + $s) / (1 - $s)) / (4 * M_PI)) * 256; };
$pdo->prepare("INSERT INTO old_maps(title,year_text,notes,media_id,img_w,img_h,control_points,transform,markers,opacity) VALUES('Plan de Tulle','1834','',?,100,100,'[]',?,'[]',0.6)")->execute([$m, json_encode([($x(1.775) - $x(1.768)) / 100, 0, 0, ($y(45.263) - $y(45.267)) / 100, $x(1.768), $y(45.267)])]); $o['plan'] = (int) $pdo->lastInsertId();
$a = cadastre_for($pdo, 'person', $ids[0]); $b = cadastre_for($pdo, 'person', $ids[0], '', true); $o['geom'] = [array_key_exists('geometry', $a[0]), ($b[0]['geometry']['type'] ?? '')];
$ins = $pdo->prepare('INSERT INTO app_settings(key,value) VALUES(?,?)'); foreach ($ids as $i) { $ins->execute(["genealogie-bloc-parcelles-$i", '{"maps":{"mine:1":{"name":"Terres"}}}']); }
$see = static fn() => array_values(array_filter(array_keys(app_settings_for_page() ?? []), static fn($k) => str_starts_with($k, 'genealogie-bloc-')));
$o['owner'] = count($see()); file_put_contents(kiosk_path(), json_encode(['hash'=>password_hash('secret1', PASSWORD_DEFAULT),'since'=>'x'])); $o['guest'] = $see(); unlink(kiosk_path());
$o['keys'] = [in_array('genealogie-bloc-parcelles', site_defaults_allowed_keys(), true), in_array('genealogie-parcelles-couleurs', site_defaults_allowed_keys(), true)];
$pdo->exec("DELETE FROM app_settings WHERE key LIKE 'genealogie-bloc-%'"); $o['ids'] = $ids; echo json_encode($o);`], {cwd: root, encoding: 'utf8', env});
if (r.status !== 0) throw new Error(r.stderr || r.stdout);
const o = JSON.parse(r.stdout.slice(r.stdout.indexOf('{'))), [paul, louis, antoine] = o.ids;
eq(o.geom, [false, 'MultiPolygon'], 'la fiche reste légère ; le contour vient à la demande'); eq([o.owner, o.guest], [3, [paul, louis].map(i => `genealogie-bloc-parcelles-${i}`)], 'invité : rien des réglages d’une fiche vivante'); eq(o.keys, [true, true], 'clés connues du serveur');
const appKeys = fs.readFileSync(path.join(root, 'assets/js/app.js'), 'utf8'); ok(/'genealogie-bloc-parcelles', 'genealogie-parcelles-couleurs'/.test(appKeys), 'et de app.js');
console.log(`  ✓ Node et serveur : ${n} vérifications`);

/* ═════ 3. navigateur : une seule page pour tout, chaque étape note ses échecs et la suite continue (tests/inc-parcelle-nav.js) ═════ */
(async () => {
    let pw = null; if (!process.env.PARCELLE_NODE) for (const p of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
    if (!pw) { console.log('  – navigateur : sauté'); return; }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'}), base = `http://127.0.0.1:${port}/`;
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        const {t, page, step, ok, eq, near, fits, done} = await require('./inc-parcelle-nav')({pw, base, shots: SHOTS, prefix: 'bloc-', from: n, bye: () => { proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }});
        const BL = '.person-page .cadb', PV = '.cadb-dlg .cadb-prev', SET = '.cadb-dlg .cadb-opts', [p1, p2, p3] = o.parcels;
        const adv = (open = true) => page.evaluate(open => { document.querySelector('.cadb-adv').open = open; }, open);
        /** la fenêtre des réglages (elle se rouvre si une page neuve l'a perdue) */
        const settings = async (id = paul) => { if (await page.locator('.cadb-dlg').count()) return; await t.on(id); await page.locator(`${BL} [data-cadb-set]`).click(); await page.waitForSelector(`${PV} .cadb`); await t.calm(); await adv(); };
        const setv = async (sel, val) => { await page.evaluate(({sel, val}) => { const e = document.querySelector('.cadb-dlg ' + sel); if (!e) throw new Error('absent : ' + sel); if (e.type === 'checkbox' || e.type === 'radio') e.checked = val; else e.value = val; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); }, {sel, val}); await t.calm(); };
        const attr = (sel, a) => page.locator(`${PV} ${sel}`).first().getAttribute(a), count = sel => page.locator(sel).count(), text = async sel => (await page.locator(sel).first().innerText()).replace(/\s+/g, ' ');
        const keep = async () => { await page.locator('.cadb-dlg [type=submit]').click(); await page.waitForSelector('.cadb-dlg', {state: 'detached'}); await t.calm(); };
        const toastBtn = async name => { await page.getByRole('button', {name}).last().click(); await t.calm(); };

        /* — chaque disposition, à deux largeurs, clair et sombre — */
        for (const [w, dark] of [[1280, false], [390, false], [390, true], [1280, true]]) {
            t.as(w, dark);
            await step('le bloc', async () => {
                await t.sheet(paul); await page.locator(`${BL} .cadb-m`).nth(1).scrollIntoViewIfNeeded(); await t.calm();
                eq([await count(`${BL} .cadb-m svg`), await count(`${BL} .cadb-poly`), await count(`${BL} .cadb-sw`)], [2, 4, 4], 'au départ : une carte par commune, quatre contours, la liste');
                const at = await text(`${BL} .cadb-attr`); ok(/OpenStreetMap|IGN|©/.test(at) && /DGFiP/.test(at), 'attribution écrite : ' + at);
                const sum = await text(`${BL} .cadb-sum`); ok(/14.800.m²/.test(sum) && /toutes époques confondues.*1 sans surface/.test(sum), 'surface totale honnête : ' + sum); await fits(BL, 'bloc'); await t.shot('depart');
            });
            await step('la fenêtre', async () => { await settings(); await adv(false); await fits('.cadb-dlg', 'fenêtre'); await t.shot('fenetre'); await adv(); });
            for (const [lay, maps] of [['one', 1], ['each', 4], ['mine', 2], ['none', 0], ['com', 2]]) await step(`disposition ${lay}`, async () => {
                await settings(); await setv(`[name=cadb_lay][value=${lay}]`, true); eq(await count(`${PV} .cadb-m`), maps, `disposition ${lay}`);
                eq(await page.locator(`${PV} .cadb-far`).isVisible(), lay === 'one', `message des points (${lay})`);
                if (lay === 'one') { eq(await count(`${PV} .cadb-dot`), 4, 'éloignées : des points'); ok(/loin les unes des autres/.test(await text(`${PV} .cadb-far`)), 'et le message'); await t.shot('points'); }
                if (lay === 'none') eq(await count(`${PV} .cadb-sw`), 4, 'sans carte : la liste reste');
            });
            await step('réglages avancés', async () => { await settings(); await page.locator('.cadb-adv').scrollIntoViewIfNeeded(); await t.calm(); await fits(SET, 'réglages avancés'); await t.shot('avances'); await page.locator(`${SET} [data-part=parcels]`).scrollIntoViewIfNeeded(); await t.shot('parcelles'); });
            await step('erreurs', async () => t.clean(), {always: true});
        }
        t.as();

        const prep = async () => { await settings(); await setv('[data-title]', 'Ses terres'); await setv('[data-s=op]', '45'); await setv('[data-key="com:19272"] [data-m=name]', 'Les terres'); if (!(await count(`${PV} .cadb-poly[fill="#00aa55"]`))) await setv(`[data-c="p:${p1}"]`, '#00aa55'); };
        const forget = () => page.evaluate(ids => { const K = window.LCNDA_EXT.cadastreBloc; [K.KEY, K.HAND, 'genealogie-person-blocks', ...ids.flatMap(id => [K.ficheKey(id), `genealogie-person-blocks-${id}`])].forEach(k => localStorage.removeItem(k)); return K.redraw(ids[0]); }, [paul, louis]); // rien de gardé (l'étape peut recommencer)
        const px = () => page.locator(`${PV} .cadb-poly`).first().evaluate(e => { const b = e.getBBox(); return [b.x, b.width]; }), names = () => page.locator(`${PV} .ui-row-name`).allInnerTexts();
        const blk = async () => { await page.waitForSelector(`${BL} .cadb-poly`, {state: 'attached'}); return page.evaluate(id => { const s = document.querySelector('.person-page [data-pblock="parcels"]'); return [s.querySelector('h3').textContent.trim(), (s.className.match(/span-(\d+)/) || [])[1], s.querySelector(`.cadb-poly[data-cad-bopen="${id}"]`)?.getAttribute('fill-opacity')]; }, p1); }; // toujours la même parcelle (pas vendue) : l'étape « ordre » en met une vendue, plus pâle, en premier
        /** ce que l'étape « garder » laisse (refait si la page est neuve, ou si cette étape a déjà été réussie une autre fois) */
        const kept = async () => { if (await page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null')?.style?.op === 55, `genealogie-bloc-parcelles-${paul}`)) return; await forget(); await prep(); await setv('[data-width]', '6'); await keep(); };
        await step('seulement à l’écran', async () => { await t.shut(); await page.setViewportSize({width: 1280, height: 200}); await page.evaluate(id => window.LCNDA_APP.openPersonById(id), paul); await page.waitForSelector('.person-page [data-pblock="parcels"]', {state: 'attached'}); await t.calm(); await page.evaluate(() => window.LCNDA_SHEET_LAZY.show(document.querySelector('.person-page [data-pblock="parcels"]'))); await page.waitForTimeout(900);
            const [top, svg] = await page.evaluate(() => { const m = document.querySelector('.person-page .cadb-m'); return [m.getBoundingClientRect().top - innerHeight, document.querySelectorAll('.person-page .cadb-m svg').length]; }); if (top > 260) eq(svg, 0, 'une carte loin de l’écran n’est pas dessinée'); await page.setViewportSize({width: 1280, height: 900}); });
        /* — chaque réglage change l'aperçu tout de suite — */
        await step('fonds', async () => {
            await t.sheet(paul); await settings();
            await setv('[data-s=bg]', 'none'); eq(await count(`${PV} image`), 0, 'aucun fond'); await setv('[data-s=bg]', 'white'); ok(await count(`${PV} .cadb-nei image`) > 0 && !(await count(`${PV} .cadb-base`)), 'cadastre seul, sur blanc');
            await setv('[data-s=bg]', 'cassini'); ok(/CASSINI/i.test(await attr('.cadb-base image', 'href')), 'fond de la liste de l’app'); ok(/Cassini|IGN/i.test(await text(`${PV} .cadb-attr`)), 'avec son attribution : ' + await text(`${PV} .cadb-attr`));
            await setv('[data-s=bg]', `old:${o.plan}`); await t.calm(); eq(await count(`${PV} .cadb-plan`), 1, 'plan ancien calé : sur la carte qu’il couvre'); const at = await page.locator(`${PV} .cadb-attr`).allTextContents(); ok(/^Plan de Tulle, 1834 · /.test(at[0]) && /^« Plan de Tulle, 1834 » ne couvre pas cet endroit\. · /.test(at[1]), 'le nom du plan est écrit ; là où il ne va pas, c’est dit : ' + at.join(' | ')); await t.shot('plan');
            ok(await page.evaluate(s => { const a = document.querySelector(s + ' .cadb-plan').getBoundingClientRect(), b = document.querySelector(s + ' .cadb-poly').getBoundingClientRect(); return a.left <= b.left && a.right >= b.right && a.top <= b.top && a.bottom >= b.bottom; }, PV), 'le plan est sous la parcelle, à sa place');
            await setv('[data-s=bg]', 'cassini'); await setv('[data-key="com:19275"] [data-m=bg]', 'none'); eq(await count(`${PV} .cadb-base`), 1, 'un fond propre à une carte'); await setv('[data-key="com:19275"] [data-m=bg]', 'same'); eq(await count(`${PV} .cadb-base`), 2, '« Comme les autres »'); await setv('[data-s=bg]', 'app');
        });
        await step('« ✎ Changer » les fonds', async () => {
            await settings(); await page.locator(`${SET} [data-s=bg] + .ui-icf-host [data-icf=change]`).click(); await page.waitForSelector('.ui-ig.is-bg .ui-ig-tile'); const L = await page.locator('.ui-ig .ui-ig-tile').allInnerTexts(); ok(L.length > 40 && ['Le fond choisi dans l’app', 'Cadastre seul, sur blanc', 'Aucun fond', 'Plan de Tulle, 1834'].every(x => L.some(y => y.includes(x))), `grille des fonds de l’app (${L.length})`);
            const im = await page.evaluate(() => { const f = q => [...document.querySelectorAll('.ui-ig .ui-ig-tile')].find(b => b.textContent.includes(q))?.querySelector('img')?.getAttribute('src') || ''; return [f('Aucun fond'), f('Plan de Tulle'), f('Cassini')]; }); ok(/^data:image\/svg/.test(im[0]) && /^media\/plan\.png/.test(im[1]) && /^https:/.test(im[2]), 'vignettes : jamais une carte pour « Aucun fond » ' + im.map(x => x.slice(0, 40))); await t.shot('changer');
            await page.locator('.ui-ig .ui-ig-tile').filter({hasText: 'Cadastre seul'}).first().click(); await t.calm(); ok(await count(`${PV} .cadb-nei image`) > 0 && !(await count(`${PV} .cadb-base`)), 'choisi dans la grille'); await setv('[data-s=bg]', 'app');
        });
        await step('chaque carte', async () => { await settings(); await setv('[data-key="com:19272"] [data-m=name]', 'Les terres'); ok(/Les terres/.test(await text(`${PV} .cadb-name`)), 'nom d’une carte'); await setv('[data-key="com:19272"] [data-m=h]', '300'); eq(await attr('.cadb-map svg', 'height'), '300', 'hauteur d’une carte'); });
        await step('remplissage et trait', async () => {
            await settings();
            for (const [v, re] of [['hatch', /<pattern[^>]*><rect/], ['dots', /<pattern[^>]*><circle/], ['none', /fill="transparent"/], ['full', /cadb-poly/]]) { await setv('[data-s=fill]', v); ok(re.test(await page.locator(`${PV} .cadb-map`).first().innerHTML()), `remplissage ${v}`); }
            await setv('[data-s=op]', '70'); eq(await attr('.cadb-poly', 'fill-opacity'), '0.3', 'transparence'); await setv('[data-s=sw]', '6'); eq(await attr('.cadb-poly', 'stroke-width'), '6', 'épaisseur'); await setv('[data-s=dash]', '2 5'); eq(await attr('.cadb-poly', 'stroke-dasharray'), '2 5', 'style du trait');
            await setv('[data-stc]', '1'); eq(await attr('.cadb-poly', 'stroke'), '#111111', 'couleur du trait'); await setv('[data-c=stc]', '#ffffff'); eq(await attr('.cadb-poly', 'stroke'), '#ffffff', 'une autre couleur du trait'); await t.shot('trait');
        });
        await step('textes', async () => {
            await settings();
            for (const [v, w] of [['lieu', 'Le Clos'], ['surf', '2 860 m²'], ['date', 'depuis 1887'], ['num', 'AB 185']]) { await setv('[data-s=lab]', v); eq((await page.locator(`${PV} .cadb-lab`).first().textContent()).replace(/\s/g, ' '), w, `écrit : ${v}`); }
            await setv('[data-s=lab]', ''); eq(await count(`${PV} .cadb-lab`), 0, 'rien d’écrit'); await setv('[data-s=lab]', 'num');
            await setv('[data-s=fs]', '20'); await setv('[data-s=font]', 'monospace'); await setv('[data-c=tcol]', '#aa0000'); eq([await attr('.cadb-lab', 'font-size'), await attr('.cadb-lab', 'font-family'), await attr('.cadb-lab', 'fill')], ['20', 'monospace', '#aa0000'], 'taille, police, couleur du texte');
            await setv('[data-title]', 'Ses terres'); ok(/Ses terres \(4\)/.test(await text(`${PV} .cadb-ptitle`)), 'titre');
        });
        await step('la place', async () => { await settings(); const w0 = (await px())[1]; await setv('[data-s=pad]', '150'); ok((await px())[1] < w0, 'espace autour'); await setv('[data-s=pad]', '35'); await setv('[data-s=side]', '2'); eq((await page.locator(`${PV} .cadb-maps`).evaluate(e => getComputedStyle(e).gridTemplateColumns)).split(' ').length, 2, 'côte à côte'); await setv('[data-key="com:19272"] [data-m=wide]', true); eq(await count(`${PV} .cadb-m.is-wide`), 1, 'une carte sur toute la largeur'); await t.shot('cote-a-cote'); });
        await step('montrer', async () => {
            await settings();
            for (const [k, sel, on] of [['nei', '.cadb-nei', false], ['leg', '.cadb-sw', false], ['sum', '.cadb-sum', false], ['cap', '.cadb-name', false], ['sca', '.cadb-sca', false], ['nor', '.cadb-nor', true]]) { await setv(`[data-ck=${k}]`, on); eq(await count(`${PV} ${sel}`) > 0, on, `montrer : ${k}`); await setv(`[data-ck=${k}]`, !on); }
            const pale = () => count(`${PV} .cadb-sw.is-gone`); eq(await pale(), 2, 'vendues : plus pâles'); await setv('[data-ck=gone]', false); eq(await pale(), 0, 'ou pas'); await setv('[data-ck=gone]', true);
        });
        await step('une année', async () => { await settings(); await setv('[data-year]', '1888'); eq(await count(`${PV} .cadb-sw`), 3, 'en 1888 : trois parcelles'); const s = await text(`${PV} .cadb-sum`); ok(/5.000.m².*en 1888.*1 sans surface.*1 sans date/.test(s), 'surface à cette année ' + s); await setv('[data-year]', '1700'); eq(await count(`${PV} .cadb-sw`), 1, 'en 1700 : seulement celle sans date'); await setv('[data-year]', ''); eq(await count(`${PV} .cadb-sw`), 4, 'toutes'); });
        await step('ordre, cacher', async () => {
            await settings();
            await setv('[data-s=ord]', 'surf'); ok(/42/.test((await names())[0]), 'ordre : la plus grande'); await setv('[data-s=ord]', 'date'); ok(/42/.test((await names())[0]) && /58/.test((await names())[3]), 'par année'); await page.locator(`${SET} [data-down="${p1}"]`).evaluate(b => b.click()); await t.calm(); ok(!/185/.test((await names())[0]), '↓ (ou glisser ⠿, avec une souris : heritage-dnd.js) : mon ordre');
            await page.locator(`${SET} [data-hide="${p2}"]`).click(); await t.calm(); eq(await count(`${PV} .cadb-sw`), 3, 'cacher'); await page.locator(`${SET} [data-hide="${p2}"]`).click(); await t.calm(); eq(await count(`${PV} .cadb-sw`), 4, 'montrer');
        });
        await step('couleurs', async () => {
            await settings();
            await setv('[data-s=by]', 'role'); eq(await count(`${SET} [data-part=by] .ui-color`), 3, 'une couleur par rôle'); await setv('[data-s=by]', 'nat'); eq(await count(`${SET} [data-part=by] .ui-color`), 4, 'par nature'); await t.shot('par-nature'); await setv('[data-s=by]', 'same'); await setv('[data-c=same]', '#ff00aa'); eq(await attr('.cadb-poly', 'fill'), '#ff00aa', 'une seule couleur');
            await setv(`[data-c="p:${p1}"]`, '#00aa55'); eq([await count(`${PV} .cadb-poly[fill="#00aa55"]`), await page.locator('.cadb-dlg [data-s=by]').inputValue()], [1, 'own'], 'couleur à la main : « la couleur de chaque parcelle »'); eq(await count(`${SET} [data-auto="${p1}"]`), 1, 'et « ↺ » pour la rendre');
            eq(await count('.cadb-dlg input[type=color]'), 0, 'couleurs : seulement UI.colorField');
        });
        await step('cadrage à la souris', async () => {
            await settings();
            await page.locator(`${PV} .cadb-map`).first().scrollIntoViewIfNeeded(); const b = await page.locator(`${PV} .cadb-map`).first().boundingBox(), a0 = await px(); await page.mouse.move(b.x + 60, b.y + 60); await page.mouse.down(); await page.mouse.move(b.x + 100, b.y + 70, {steps: 4}); await page.mouse.up(); await t.calm(); const a1 = await px(); near(a1[0] - a0[0], 40, 2, 'glisser déplace');
            await page.mouse.wheel(0, -200); await t.calm(); ok((await px())[1] > a1[1] * 1.1, 'la molette zoome'); await setv('[data-s=op]', '45'); ok((await px())[1] > a1[1] * 1.1, 'le cadrage reste quand on change autre chose');
            await page.locator(`${SET} [data-key="com:19272"] [data-z="0"]`).click(); await t.calm(); near((await px())[1], a0[1], 1, '« ⤢ Tout voir »'); await page.locator(`${SET} [data-key="com:19272"] [data-z="1"]`).click(); await t.calm(); ok((await px())[1] > a0[1] * 1.2, '＋');
        });
        /* — ↺, garder, revenir — */
        await step('réglages de départ', async () => { await prep(); await page.locator(`${SET} [data-reset]`).click(); await t.calm(); eq([await attr(`.cadb-poly[data-cad-bopen="${p1}"]`, 'fill-opacity'), await count(`${PV} .cadb-poly[fill="#00aa55"]`)], ['0.65', 1], '↺ : réglages de départ, la couleur à la main reste'); await toastBtn('↶ Annuler'); eq(await attr(`.cadb-poly[data-cad-bopen="${p1}"]`, 'fill-opacity'), '0.55', '« ↶ Annuler » les rend'); });
        await step('garder', async () => { await forget(); await prep(); await setv('[data-width]', '6'); eq((await blk()).slice(1), ['12', '0.65'], 'la fiche ne bouge pas avant « ✓ Garder »'); await keep(); eq(await blk(), ['🗺 Ses terres (4)', '6', '0.55'], 'gardé : titre, largeur, dessin'); await t.shot('garde'); await toastBtn('↶ Annuler'); eq((await blk()).slice(1), ['12', '0.65'], '« ↶ Annuler » remet la fiche comme avant'); await toastBtn('↷ Rétablir'); eq((await blk())[2], '0.55', '« ↷ Rétablir »'); });
        await step('après rechargement', async () => { await kept(); await page.waitForTimeout(1500); await page.reload({waitUntil: 'domcontentloaded'}); await t.ready(); await t.sheet(paul); eq((await blk())[2], '0.55', 'encore là après rechargement'); await t.sheet(louis); eq([(await blk())[2], await count(`${BL} .cadb-poly[fill="#00aa55"]`)], ['0.65', 1], 'pas sur une autre fiche ; mais la couleur de la parcelle, si'); });
        await step('pour toutes les fiches', async () => { await kept(); await settings(louis); await setv('[data-s=op]', '20'); await setv('[name=cadb_scope][value=all]', true); await keep(); eq((await blk())[2], '0.8', 'gardé pour toutes'); await t.sheet(paul); eq((await blk())[2], '0.55', 'une fiche réglée à part garde les siens'); });
        await step('je choisis', async () => {
            await t.shut(); await forget(); await t.sheet(paul); await settings(); await setv('[name=cadb_lay][value=mine]', true); eq(await page.locator(`${SET} [data-on]`).evaluateAll(L => L.map(s => s.value)), ['1', '1', '2', '2'], 'au départ : une carte par commune'); await setv('[data-key="mine:2"] [data-m=name]', 'Les maisons'); ok((await page.locator(`${SET} [data-on] option`).allTextContents()).includes('Les maisons'), 'son nom dans le choix');
            await page.locator(`${SET} [data-newmap]`).click(); await t.calm(); eq(await page.locator(`${SET} [data-on]`).first().locator('option').count(), 3, '＋ Une carte de plus'); await setv(`[data-on="${p3}"]`, '3'); eq([await count(`${PV} .cadb-m`), await page.locator(`${PV} .cadb-m`).evaluateAll(L => L.map(f => f.querySelectorAll('.cadb-poly').length))], [3, [2, 1, 1]], 'une parcelle va sur la carte qu’on veut'); await t.shot('je-choisis'); await setv('[name=cadb_lay][value=com]', true); await keep();
        });
        /* — sorties — */
        const more = async label => { await page.locator(`${BL} [data-cadb-more]`).first().click(); await t.calm(); await page.locator('button, [role=menuitem]').filter({hasText: label}).last().click(); };
        await step('image', async () => {
            await kept(); await t.on(paul); await t.calm();
            const [dl] = await Promise.all([page.waitForEvent('download', {timeout: 60000}), more('Garder l’image')]), png = fs.readFileSync(await dl.path()); ok(png.length > 3000 && png.subarray(1, 4).toString() === 'PNG' && /Les terres/.test(dl.suggestedFilename()), 'image ' + dl.suggestedFilename() + ' ' + png.length); if (SHOTS) fs.writeFileSync(path.join(SHOTS, 'bloc-image.png'), png);
            eq(await page.evaluate(async () => { const s = await window.LCNDA_EXT.cadastreBloc.standalone(document.querySelector('.person-page .cadb-m')); return [s.missing, /href="https?:/.test(s.svg), /DGFiP/.test(s.svg)]; }), [0, false, true], 'image : tout est dedans, l’attribution aussi');
        });
        await step('impression', async () => {
            await t.on(paul);
            const paper = async () => { await page.locator(`${BL} [data-cadb-print]`).click(); await page.waitForSelector('dialog[open] iframe', {timeout: 60000}); await t.calm(); return page.evaluate(() => { const d = [...document.querySelectorAll('dialog[open] iframe')].pop().contentDocument; return [d.querySelectorAll('.m > svg').length, d.querySelectorAll('li').length, d.body.textContent]; }); };
            const pr = await paper(); eq(pr.slice(0, 2), [2, 4], 'impression : les cartes et la liste'); ok(/Mazaud/i.test(pr[2]) && /m²/.test(pr[2]), 'avec le nom et la surface'); await t.shot('impression');
            const as = v => page.evaluate(v => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); window.LCNDA_APP.state.currentPerson.person.living_status = v; }, v); await as('living'); const lv = await paper(); ok(lv[0] === 2 && !/Mazaud/i.test(lv[2]), 'une personne vivante n’est pas nommée sur le papier'); await as('deceased');
        });
        await step('atelier', async () => { await t.shut(); await t.on(paul); await page.evaluate(() => { window.__lay = null; window.__img = window.LCNDA_EXT.v2bToLayout.image; window.LCNDA_EXT.v2bToLayout.image = x => { window.__lay = x; }; }); await more('Améliorer dans l’atelier'); await page.waitForFunction(() => window.__lay, null, {timeout: 60000}); ok(await page.evaluate(() => /^data:image\/jpeg/.test(window.__lay.src) && /DGFiP/.test(window.__lay.caption)), 'atelier : la carte et sa légende'); });
        await step('grande Carte', async () => { await page.evaluate(() => { if (window.__img) window.LCNDA_EXT.v2bToLayout.image = window.__img; }); await t.on(paul); await more('grande Carte'); await page.waitForSelector('#cad-layer', {state: 'attached', timeout: 60000}); const mc = await page.evaluate(() => [window.LCNDA_APP.state.mapCenter.lat, window.LCNDA_APP.state.mapZoom]); near(mc[0], 45.265, .01, 'grande Carte : au bon endroit'); ok(mc[1] >= 15, 'et de près'); await page.waitForTimeout(900); await t.shot('grande-carte'); });
        await step('hors ligne', async () => {
            await page.evaluate(() => { window.LCNDA_APP.state.mapCenter = null; }); await t.sheet(paul); await page.evaluate(() => { Object.defineProperty(navigator, 'onLine', {get: () => false, configurable: true}); window.LCNDA_EXT.cadastreBloc.redraw(window.LCNDA_APP.state.currentPersonId); }); t.out.length = 0; await page.waitForTimeout(900);
            eq([await count(`${BL} image`), await count(`${BL} .cadb-poly`) > 0, await count(`${BL} .cadb-sw`), t.out.filter(u => /geopf|openstreetmap/.test(u)).length], [0, true, 4, 0], 'hors ligne : contours et liste, sans fond'); await t.shot('hors-ligne');
        });
        await step('erreurs', async () => t.clean(), {always: true});
        t.as(1280, false, 'en'); await step('anglais', async () => { await page.evaluate(() => { delete navigator.onLine; }); await t.shut(); await t.sheet(louis); await settings(louis); const en = await page.innerText('.cadb-dlg'); ok(/One map per municipality/.test(en) && /Advanced settings/.test(en), 'anglais'); const fr = en.match(/[^\n]*(Combien|Réglages|Épaisseur|Espace|Garder|Couleur|parcelle|carte)[^\n]*/i); ok(!fr, 'anglais : reste en français « ' + (fr || [''])[0] + ' »'); await setv('[name=cadb_lay][value=mine]', true); ok((await page.locator(`${SET} [data-on] option`).allTextContents()).includes('Map 1'), '« Map 1 » (une carte, pas une carte à jouer)'); await t.shot('anglais'); });
        t.as();
        /* — consultation — */
        await step('consultation', async () => {
            await page.evaluate(() => { delete navigator.onLine; }); const isK = await page.evaluate(() => document.body.classList.contains('is-kiosk')); if (!isK) await kept(); ok(isK || (await t.api('kiosk_enter', {password: 'secret1'})).ok, 'mode consultation'); await page.reload({waitUntil: 'domcontentloaded'}); await t.ready(); await page.waitForFunction(() => document.body.classList.contains('is-kiosk')); await t.calm(); t.out.length = 0; await t.sheet(paul);
            eq([await count(`${BL} [data-cadb-set]`), await count(`${BL} .cadb-poly`) > 0, await count(`${BL} image`)], [0, true, 0], 'invité : le bloc, sans réglages ni fond'); eq(t.out.filter(u => /geopf|wmts|apicarto|openstreetmap/i.test(u)), [], 'invité : aucune connexion'); eq((await blk())[0], '🗺 Ses terres (4)', 'invité : le bloc comme réglé'); await t.shot('invite');
            eq(await page.evaluate(async id => { const K = window.LCNDA_EXT.cadastreBloc, items = await K.load(id), div = document.createElement('div'); div.style.width = '600px'; document.body.append(div); K.paint(div, id, items, {style: K.cleanStyle({bg: 'offline'}), fiche: K.cleanFiche(null), hand: {}}); await Promise.all([...div.querySelectorAll('.cadb-m')].map(f => K.fill(f, true))); const L = [...div.querySelectorAll('image')].map(i => i.getAttribute('href')); div.remove(); return [L.length > 0, L.every(u => /^api\.php\?action=offline_tile/.test(u))]; }, paul), [true, true], 'invité : un fond déjà gardé dans l’app se montre');
            await page.locator(`${BL} [data-cadb-more]`).first().click(); await t.calm(); const M = await page.locator('button, [role=menuitem]').allTextContents(); ok(M.some(x => /Garder l’image/.test(x)) && !M.some(x => /Améliorer dans l’atelier|Ouvrir sur la grande Carte|Cartes et couleurs…/.test(x)), 'invité : l’image seulement'); await page.keyboard.press('Escape');
            await page.evaluate(() => window.LCNDA_EXT.cadastreBlocReglages.open(window.LCNDA_APP.state.currentPersonId)); await t.calm(); eq(await count('.cadb-dlg'), 0, 'invité : la fenêtre ne s’ouvre pas');
        });
        await step('erreurs', async () => t.clean(), {always: true});
        await done();
    } finally { proc.kill(); }
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => fs.rmSync(dir, {recursive: true, force: true}));
