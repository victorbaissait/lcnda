'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🧰 Outils v5b (maison) :   node tests/test-outils-v5b.js     (SHOTS=dossier pour garder des captures)
 *  heritage-house-v5b.js, serveur lib/maison_v5b.php :
 *   159 façades (revêtements dessinés, volets, encadrements, styles régionaux) · 160 export GLB et OBJ (+ .mtl)
 *   161 terrain (pente, bosses, jardin ; relief seulement depuis la carte du relief de l’app) · 162 mètre 3D (surface)
 *   163 meubler d’après un inventaire après décès (lien vers la source) · 164 pièces d’après un recensement · 165 QR code
 *  🔒 Une personne vivante (VALOMBRE) et une confidentielle (DURAND) ne sont jamais inscrites dans la maison ; en consultation,
 *     leurs noms ne sortent même pas du serveur.
 *  Sans navigateur : chaque calcul ; index.php ; réglages enregistrés ; textes traduits ; rien vers Internet.
 *  Navigateur : chaque outil utilisé, ↶ vérifié ; GLB lu (en-tête + JSON), OBJ lisible ; 1440 et 390 px, clair et sombre ;
 *  aucune erreur JS ; aucune requête au-dehors.   Noms inventés seulement (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const H5 = require('../assets/js/heritage-house-v5b.js');
const appRoot = path.resolve(__dirname, '..');
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const FILES = ['assets/js/heritage-house-v5b.js'];
const TOUCHED = [...FILES, 'assets/js/heritage-house.js', 'assets/js/heritage-house3d.js', 'assets/js/app.js'];
let failed = 0, count = 0;
const t = async (name, fn) => { try { await Promise.race([fn(), new Promise((_, rej) => setTimeout(() => rej(new Error('plus de 120 s')), 120000).unref())]); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const HIDDEN = /VALOMBRE|Sophie|DURAND/;
const finish = () => { console.log(`\n${count} réussi(s), ${failed} échec(s)`); process.exit(failed ? 1 : 0); };
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const W = pts => pts.map((p, i) => ({id: 'w' + i, a: p, b: pts[(i + 1) % pts.length], t: 30}));

(async () => {
    /* ═════════ 1. sans navigateur ═════════ */
    await t('159 façades : faces extérieures trouvées, style appliqué au dehors seulement, réglages nettoyés', () => {
        const f = {id: 'f', walls: W(rect(0, 0, 1000, 600)), rooms: [{id: 'r', pts: rect(0, 0, 1000, 600)}], openings: [], items: []};
        const sides = f.walls.map(w => H5.exteriorSides(f, w)); assert.ok(sides.every(x => x.length === 1), JSON.stringify(sides));
        f.walls.push({id: 'w4', a: [600, 0], b: [600, 600], t: 20}); f.rooms = [{id: 'r', pts: rect(0, 0, 600, 600)}, {id: 'q', pts: rect(600, 0, 1000, 600)}];
        assert.deepEqual(H5.exteriorSides(f, f.walls[4]), [], 'un mur entre deux pièces n’a pas de façade');
        const H = {floors: [f], roof: {on: true, kind: 'tuiles', color: '#a0522d', pitch: 30}};
        const n = H5.applyStyle(H, 'granit', {roof: true, shutters: true, frames: true});
        assert.equal(n, 4, 'quatre faces');
        const ext0 = f.walls.slice(0, 4).map(w => [w.lMat, w.rMat]); assert.ok(ext0.every(([l, r]) => (l === 'granit') !== (r === 'granit')), 'un seul côté (le dehors) par mur ' + JSON.stringify(ext0));
        assert.ok(!f.walls[4].lMat && !f.walls[4].rMat, 'le mur intérieur ne change pas');
        assert.equal(H.facade.style, 'granit'); assert.equal(H.facade.shutters, true);
        const c = H5.cleanFacade({style: 'x<script>', shutters: 1, frames: 0, shutColor: 'red;x', frameColor: '#ffffff', evil: 1});
        assert.ok(!('evil' in c)); assert.ok(!/script/.test(c.style || '')); assert.notEqual(c.shutColor, 'red;x');
        assert.equal(H5.STYLES.length, 10); for (const m of ['granit', 'bardage', 'galets', 'meuliere', 'essentage', 'silex']) assert.ok(H5.NEW_MATS.some(x => x[0] === m || x.k === m || x.id === m), m);
    });
    await t('161 terrain : bornes (pente 0–60 %, côté 20–300 m, 24 bosses), plateforme plate sous la maison, pente d’après la grille du relief', () => {
        const c = H5.cleanTerrain({on: 1, slope: 400, dir: 725, size: 5, bumps: Array.from({length: 40}, () => ({x: 0, y: 0, r: 100, h: 50})), kind: 'lave', note: 'n'});
        assert.equal(c.slope, 60); assert.equal(c.size, 20); assert.ok(c.bumps.length <= 24); assert.ok(c.dir >= 0 && c.dir < 360);
        const H = {floors: [{walls: W(rect(0, 0, 1000, 600)), rooms: [], items: []}]}, tr = H5.cleanTerrain({on: true, slope: 10, dir: 0, size: 60, bumps: [{x: 2000, y: 0, r: 500, h: 200}]});
        const ctr = H5.houseCenter(H), bx = H5.houseBox(H); assert.deepEqual(ctr, [500, 300]);
        assert.equal(H5.terrainHeight(tr, ctr, 500, 300, bx), 0, 'la maison est sur le plat');
        assert.ok(H5.terrainHeight(tr, ctr, 500, -3000, bx) < H5.terrainHeight(tr, ctr, 500, 3000, bx), 'sens 0 : ça descend vers le haut du plan');
        assert.ok(H5.terrainHeight(tr, ctr, 2500, 300) > H5.terrainHeight(tr, ctr, 3200, 300), 'la bosse');
        // la grille de relief : nord → sud, les altitudes baissent vers le sud
        const rows = 5, cols = 5, z = []; for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) z.push(500 - r * 20);
        const s = H5.reliefSlope({installed: true, rows, cols, z, s: 45, n: 45.04, w: 1.7, e: 1.74, min: 420, max: 500});
        assert.ok(s && Math.abs(s.bearing - 180) < 5, JSON.stringify(s)); assert.ok(s.slope > 0);
    });
    await t('162 mètre 3D : surface et périmètre (polygone en pente compris)', () => {
        assert.equal(H5.polyArea3([[0, 0, 0], [3, 0, 0], [3, 0, 2], [0, 0, 2]]), 6);
        assert.ok(Math.abs(H5.polyArea3([[0, 0, 0], [2, 0, 0], [2, 1, 1], [0, 1, 1]]) - 2 * Math.SQRT2) < 1e-9);
        assert.equal(H5.polyPerim3([[0, 0, 0], [3, 0, 0], [3, 0, 2], [0, 0, 2]], true), 10);
    });
    await t('160 export : GLB valide (en-tête glTF, JSON, binaire aligné), OBJ et MTL lisibles, bornes', () => {
        const parts = [{color: [.6, .5, .3], name: 'mur', pos: [0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0], idx: [0, 1, 2, 2, 1, 3], alpha: 1}, {color: [.1, .2, .4], name: 'vitre', pos: [0, 0, 1, 1, 0, 1, 0, 1, 1], idx: [0, 1, 2], alpha: .4}];
        const b = H5.writeGLB(parts, {name: 'Maison MAZAUD'}); const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
        assert.equal(dv.getUint32(0, true), 0x46546c67); assert.equal(dv.getUint32(4, true), 2); assert.equal(dv.getUint32(8, true), b.byteLength);
        const jl = dv.getUint32(12, true); assert.equal(dv.getUint32(16, true), 0x4e4f534a); assert.equal(jl % 4, 0);
        const J = JSON.parse(Buffer.from(b.buffer, b.byteOffset + 20, jl).toString('utf8')); assert.equal(J.asset.version, '2.0'); assert.equal(J.meshes.length >= 1, true);
        assert.ok(J.accessors.every(a => !a.min || a.min.length === a.max.length)); assert.ok(J.materials.some(m => m.alphaMode === 'BLEND'));
        assert.equal(dv.getUint32(20 + jl + 4, true), 0x004e4942, 'morceau BIN');
        assert.doesNotMatch(JSON.stringify(J), /MAZAUD/, 'aucun nom dans le GLB'); assert.doesNotMatch(H5.writeOBJ(parts, {mtl: 'maison.mtl', name: 'Maison MAZAUD'}).obj, /MAZAUD/, 'aucun nom dans l’OBJ');
        const o = H5.writeOBJ(parts, {mtl: 'maison.mtl'}); assert.match(o.obj, /^mtllib maison\.mtl$/m); assert.equal((o.obj.match(/^v /gm) || []).length, 7); assert.equal((o.obj.match(/^f /gm) || []).length, 3); assert.match(o.mtl, /^newmtl /m); assert.match(o.mtl, /^Kd /m);
        assert.ok(H5.MAX_VERTS <= 1e6 && H5.MAX_BYTES <= 100 * 1024 * 1024); assert.throws(() => H5.writeGLB([]), /vide/);
        assert.throws(() => H5.writeOBJ([{pos: new Array((H5.MAX_VERTS + 1) * 3).fill(0), idx: [0, 1, 2]}]), /sommets/);
    });
    await t('163 inventaire : meubles reconnus avec les quantités écrites en lettres ; pièces reconnues', () => {
        const m = H5.matchFurniture('Une table de chêne avec six chaises et deux bancs', ''); const k = Object.fromEntries(m.map(x => [x.kind, x.qty]));
        assert.equal(k.chaise, 6); assert.equal(k.banc, 2); assert.ok(Object.keys(k).some(x => /table/.test(x)));
        assert.equal(H5.matchFurniture('un lit clos garni', '')[0].kind, 'litclos'); assert.deepEqual(H5.matchFurniture('trois vaches', ''), []);
        const rooms = [{id: 'a', name: 'Salle commune'}, {id: 'b', name: 'Chambre haute'}]; assert.equal(H5.matchRoom('dans la chambre', rooms)?.id, 'b'); assert.equal(H5.matchRoom('cuisine', [{id: 'c', name: 'Cuisine'}])?.id, 'c');
    });
    await t('164 recensement : pièces proposées (ménages, ferme, domestiques) et plan cohérent', () => {
        const r = H5.censusRooms({households: 2, people: 9, farm: true, shop: false, servants: 1}); assert.ok(r.length >= 6); assert.ok(r.some(x => /Étable|Grange/.test(x.name)));
        const p = H5.censusPlan(r, {wallT: 20}); assert.equal(p.rooms.length, r.length); assert.ok(p.walls.length > r.length); assert.ok(p.openings.some(o => o.type === 'door'));
        assert.ok(p.rooms.every(x => x.pts.length === 4)); assert.ok(p.width > 0 && p.depth > 0);
    });
    await t('165 QR code : seulement http(s), 200 octets au plus', () => {
        assert.ok(H5.urlOk('https://famille-mazaud.example/maison')); assert.ok(H5.urlOk('http://192.168.1.20/'));
        for (const bad of ['javascript:alert(1)', 'ftp://x.example/', 'https://x.example/' + 'é'.repeat(95), 'https://a b.example', 'data:text/html,x', '']) assert.ok(!H5.urlOk(bad), bad);
        const p = H5.cleanPref({qrUrl: 'javascript:x', qrDark: 'red;', style: 'granit', evil: 1}); assert.equal(p.qrUrl, ''); assert.ok(!('evil' in p));
    });
    await t('index.php (?v=), réglages enregistrés (app.js et api.php), aucune apostrophe droite dans ces commentaires ; api maison_v5b en lecture seule', () => {
        const I = src('index.php');
        for (const f of TOUCHED) assert.match(I, new RegExp(f.replace(/[.]/g, '\\.') + '\\?v=\\d+'), f);
        assert.ok(I.indexOf('heritage-house.js?') < I.indexOf('heritage-house-v5b.js'), 'v5b après heritage-house.js');
        for (const f of ['assets/js/app.js', 'api.php']) { const line = src(f).split('\n').find(l => l.includes("'genealogie-maison-v5b'")); assert.ok(line, f);
            assert.doesNotMatch(line.split('//')[1] || '', /'/, `${f} : pas d’apostrophe droite dans le commentaire`); }
        assert.match(src('api.php'), /if \(!\$isWrite && \$action === 'maison_v5b'\)/);
        const P = src('lib/maison_v5b.php'); assert.match(P, /cl_hidden_people/); assert.match(P, /kiosk_state/); assert.doesNotMatch(P, /\b(INSERT|UPDATE|DELETE)\b/);
    });
    await t('rien vers Internet (ni Overpass), pas de confirm() ni prompt(), 📐 atelier de mise en page proposé, ↶ Annuler', () => {
        for (const f of FILES) { const s = src(f); assert.doesNotMatch(s, /fetch\(\s*['"`]https?:/, f); assert.doesNotMatch(s, /overpass/i, f); assert.doesNotMatch(s, /\b(confirm|prompt)\(/, f); assert.match(s, /📐 Améliorer dans l’atelier de mise en page/, f); assert.match(s, /undoable|undoToast/, f); }
    });
    await t('textes traduits : chaque i18n(\'…\') du nouveau fichier est dans en.json ; TSV outils-v5b à 8 langues', () => {
        const en = JSON.parse(src('assets/i18n/en.json')), miss = [];
        for (const f of FILES) for (const m of src(f).matchAll(/\bi18n\('((?:[^'\\]|\\.)+)'/g)) { const k = m[1].replace(/\\'/g, '\''); if (!(k in en)) miss.push(`${f}: ${k}`); }
        assert.deepEqual(miss, []);
        const tsv = src('assets/i18n/src/outils-v5b.tsv').split('\n'); assert.equal(tsv[0].trim(), 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        tsv.slice(1).filter(l => l.trim() && !l.startsWith('#')).forEach(l => assert.equal(l.split(' ¦ ').length, 8, l));
    });

    /* ═════════ 2. navigateur ═════════ */
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-v5b-')); const media = path.join(tmp, 'media'); fs.mkdirSync(media);
    const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: media, GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1' };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null; require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,occupation,is_private) VALUES(1,'Jean','MAZAUD','male','deceased','laboureur',0),(2,'Marie','LACOMBE','female','deceased','',0),(3,'Pierre','MAZAUD','male','deceased','meunier',0),(4,'Sophie','VALOMBRE','female','living','',0),(5,'Anne','DURAND','female','deceased','',1)");
$pdo->exec("INSERT INTO places(id,name) VALUES(1,'Naves')");
$pdo->exec("INSERT INTO census_records(id,year,address,place_id) VALUES(1,1906,'Le Bourg',1)");
$pdo->exec("INSERT INTO census_members(census_id,person_id,display_name,age_text,occupation,household_position) VALUES(1,1,'','52','cultivateur','chef de ménage'),(1,2,'','48','','épouse'),(1,4,'','20','','fille'),(1,5,'','70','','belle-mère'),(1,NULL,'Louis FERRAND','30','domestique de ferme','domestique')");
$pdo->exec("INSERT INTO probate_inventories(id,person_id,date_text,year,place_text) VALUES(1,1,'12 mars 1850',1850,'Naves'),(2,5,'3 mai 1860',1860,'Naves')");
$pdo->exec("INSERT INTO probate_items(inventory_id,room,category,description,quantity,position) VALUES(1,'cuisine','meubles','Une table de chêne avec deux chaises','',1),(1,'chambre','meubles','un lit clos garni','',2),(1,'étable','betail','trois vaches','3',3),(2,'chambre','meubles','une armoire de noyer','',1)");
echo 'ok';`);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await pw.chromium.launch(), errors = [], outside = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 }, acceptDownloads: true });
        await ctx.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
        const page = await ctx.newPage();
        page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        page.on('request', r => { const u = r.url(); if (!u.startsWith(base) && !/^(data|blob):/.test(u) && !/^https:\/\/tile\.openstreetmap\.org\//.test(u)) outside.push(u); });
        const shot = async n => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await page.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        await page.goto(base);
        await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.openHouse && window.LCNDA_EXT?.houseV5b && window.LCNDA_EXT?.house3d?.buildHouse && window.LCNDA_EXT?.qr, null, { timeout: 60000 });
        const clearToasts = () => page.evaluate(() => document.querySelectorAll('.toast, .ui-toast').forEach(x => x.remove()));
        const undoClick = async rx => { await sleep(200); const ok = await page.evaluate(src0 => { const re = new RegExp(src0); const b = [...document.querySelectorAll('.toast, .ui-toast')].reverse().filter(x => re.test(x.textContent)).map(x => [...x.querySelectorAll('button')].find(y => /Annuler/.test(y.textContent))).find(Boolean); b?.click(); return !!b; }, rx.source); await sleep(500); return ok; };
        const toastText = () => page.evaluate(() => [...document.querySelectorAll('.toast, .ui-toast')].map(x => x.textContent).join(' | '));
        const noOverflow = async what => { const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: window.innerWidth })); assert.ok(o.sw <= o.w + 1, `${what} ${JSON.stringify(o)}`); };
        const dlgFits = async (sel, what) => { const o = await page.$eval(sel, d => ({ r: d.getBoundingClientRect().right, vw: window.innerWidth, sw: d.scrollWidth, cw: d.clientWidth })); assert.ok(o.r <= o.vw + 1, `${what} ${JSON.stringify(o)}`); assert.ok(o.sw <= o.cw + 1, `${what} ${JSON.stringify(o)}`); };
        const setTheme = async th => { await page.emulateMedia({ colorScheme: th }); await page.evaluate(x => { document.documentElement.dataset.theme = x; }, th); };
        const submit = sel => page.locator(`dialog[open]:has(${sel}) button[type=submit]`).last().click();
        const closeDlg = sel => page.evaluate(s => document.querySelectorAll(`dialog[open]:has(${s})`).forEach(d => d.close()), sel);
        const hsCmd = c => page.evaluate(k => { const b = document.querySelector(`.h-hs-dlg [data-hs-cmd="v5b:${k}"]`); if (!b) throw new Error('bouton absent : ' + k); b.click(); }, c);
        const H = () => page.evaluate(() => JSON.parse(JSON.stringify(window.__ed.house)));
        const toHouseTab = () => page.evaluate(() => window.__ed.setTab('house'));

        await page.evaluate(async () => { window.__ed = await window.LCNDA_EXT.openHouse({});
            const f = window.__ed.house.floors[0]; const R = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
            f.walls = R(0, 0, 1000, 600).map((p, i, a) => ({id: 'w' + i, a: p, b: a[(i + 1) % 4], t: 30})); f.walls.push({id: 'w4', a: [600, 0], b: [600, 600], t: 20});
            f.rooms = [{id: 'r1', name: 'Cuisine', pts: R(0, 0, 600, 600)}, {id: 'r2', name: 'Chambre', pts: R(600, 0, 1000, 600)}];
            f.openings = [{id: 'o1', type: 'door', wall: 'w0', pos: .3, w: 90, h: 210, sill: 0}, {id: 'o2', type: 'window', wall: 'w0', pos: .75, w: 100, h: 120, sill: 90}];
            window.__ed.commit('plan'); window.__ed.setTab('house'); });
        await page.waitForSelector('.h-hs-dlg [data-hs5-pane]', { state: 'attached', timeout: 20000 });

        await t('159 façades : style régional appliqué (faces extérieures, toit, volets), ↶ Annuler, couleurs par UI.colorField', async () => {
            await hsCmd('style'); await page.waitForSelector('dialog[open] .hs5-styles');
            assert.ok(await page.locator('dialog[open] [data-hs5-c="shut"] input, dialog[open] [data-hs5-c="shut"] .ui-color, dialog[open] [data-hs5-c="shut"] *').count() > 0, 'colorField monté');
            await page.click('dialog[open] .hs5-st:has(input[value=colombage])'); assert.ok(await page.isChecked('dialog[open] input[name=style][value=colombage]')); await page.check('dialog[open] input[name=shutters]');
            await shot('v5b-style.png'); await submit('.hs5-styles'); await sleep(300);
            const h = await H(), mat = h.floors[0].walls[0].lMat || h.floors[0].walls[0].rMat; assert.equal(h.facade?.style, 'colombage'); assert.ok(mat);
            assert.ok(h.floors[0].walls.slice(0, 4).every(w => (w.lMat === mat) !== (w.rMat === mat)), 'une seule face (le dehors) par mur');
            const w4 = h.floors[0].walls.find(w => w.id === 'w4'); assert.ok(w4.lMat !== mat && w4.rMat !== mat, 'le mur intérieur reste');
            assert.ok(await undoClick(/Style/), 'toast ↶'); assert.ok(!(await H()).facade?.style, 'annulé');
            await hsCmd('style'); await page.waitForSelector('dialog[open] .hs5-styles'); await page.click('dialog[open] .hs5-st:has(input[value=granit])'); await submit('.hs5-styles'); await sleep(300);
            assert.equal((await H()).facade?.style, 'granit'); await clearToasts(); await toHouseTab();
        });
        await t('161 terrain : pente, une bosse, jardin ; relief honnête quand la carte n’est pas installée ou le lieu sans coordonnées', async () => {
            await hsCmd('terrain'); await page.waitForSelector('dialog[open] [data-hs5-bumps]'); await sleep(400);
            await page.check('dialog[open] input[name=on]'); await page.fill('dialog[open] input[name=slope]', '12'); await page.fill('dialog[open] input[name=dir]', '90');
            await page.click('dialog[open] [data-hs5-badd]'); await page.check('dialog[open] input[name=gon]'); await page.selectOption('dialog[open] select[name=gkind]', 'verger');
            await page.click('dialog[open] [data-hs5-relief]'); await sleep(400); assert.match(await page.textContent('dialog[open] [data-hs5-rout]'), /coordonnées|relief|altitude/);
            await shot('v5b-terrain.png'); await submit('[data-hs5-bumps]'); await sleep(300);
            const tr = (await H()).terrain; assert.equal(tr.on, true); assert.equal(tr.slope, 12, JSON.stringify(tr)); assert.equal(tr.dir, 90); assert.equal(tr.bumps.length, 1); assert.equal(tr.garden?.on, true); assert.equal(tr.garden?.kind, 'verger');
            assert.ok(await undoClick(/Terrain/)); assert.ok(!(await H()).terrain?.on); await hsCmd('terrain'); await page.waitForSelector('dialog[open] [data-hs5-bumps]'); await sleep(400); await page.check('dialog[open] input[name=on]'); await page.fill('dialog[open] input[name=slope]', '8'); await page.check('dialog[open] input[name=gon]'); await submit('[data-hs5-bumps]'); await sleep(300);
            assert.equal((await H()).terrain.slope, 8); await clearToasts(); await toHouseTab();
        });
        await page.evaluate(() => document.querySelectorAll('dialog[open]:not(.h-hs-dlg)').forEach(d => d.close()));
        await t('162 vue 3D : terrain, volets et « 📐 Surface » (trois clics → m² et périmètre, ↶ dernier point) ; tout est rendu à la fermeture', async () => {
            await page.evaluate(() => window.__ed.toggle3d(true)); await page.waitForSelector('.h-hs-dlg [data-h3v5="area"]', { timeout: 30000 }); await sleep(800);
            await page.click('.h-hs-dlg [data-h3v5="area"]');
            const box = await page.evaluate(() => { const c = document.querySelector('.h-hs-dlg [data-hs-3d] canvas'); const r = c.getBoundingClientRect(); return {x: r.left, y: r.top, w: r.width, h: r.height}; });
            const pts = [[.42, .62], [.58, .62], [.58, .78], [.42, .78]];
            for (const [px, py] of pts) await page.mouse.click(box.x + box.w * px, box.y + box.h * py);
            await sleep(200); const inf = await page.evaluate(() => window.LCNDA_EXT.houseV5b.area3d.info());
            assert.equal(inf.n, 4, JSON.stringify(inf)); assert.ok(inf.area > 0.05 && inf.perim > 0.5, JSON.stringify(inf));
            assert.match(await page.textContent('.h-hs-dlg .hs5-area'), /m² · /); await shot('v5b-surface.png');
            await page.click('.h-hs-dlg .hs5-area [data-hs5-a="pop"]'); assert.equal(await page.evaluate(() => window.LCNDA_EXT.houseV5b.area3d.info().n), 3);
            const deco = await page.evaluate(() => { let n = 0; window.__ed.view3d && document.querySelector('.h-hs-dlg [data-hs-3d] canvas') && (n = 1); return n; }); assert.equal(deco, 1);
            await page.evaluate(() => window.__ed.toggle3d(false)); await sleep(200);
            assert.equal(await page.locator('.h-hs-dlg .hs5-area').count(), 0, 'l’étiquette est retirée'); assert.equal(await page.evaluate(() => window.LCNDA_EXT.houseV5b.area3d), null);
        });
        await t('160 export : GLB (en-tête glTF 2.0, JSON, couleurs) et OBJ + MTL téléchargés ; noms de fichiers sûrs', async () => {
            await toHouseTab();
            const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), hsCmd('glb')]);
            assert.match(dl.suggestedFilename(), /^[\w.-]+\.glb$/); const b = fs.readFileSync(await dl.path());
            assert.equal(b.readUInt32LE(0), 0x46546c67); assert.equal(b.readUInt32LE(4), 2); assert.equal(b.readUInt32LE(8), b.length); assert.equal(b.readUInt32LE(16), 0x4e4f534a);
            const J = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')); assert.equal(J.asset.version, '2.0'); assert.ok(J.meshes.length >= 2 && J.materials.length >= 2, `${J.meshes.length} maillages`);
            const ex = await page.evaluate(() => window.LCNDA_EXT.houseV5b.lastExport); assert.equal(ex.kind, 'glb'); assert.ok(ex.tris > 50, JSON.stringify(ex));
            const dls = []; const on = d => dls.push(d); page.on('download', on); await hsCmd('obj');
            for (let i = 0; i < 60 && dls.length < 2; i++) await sleep(250); page.off('download', on);
            const names = dls.map(d => d.suggestedFilename()).sort(); assert.equal(names.length, 2, names.join()); assert.match(names[0], /\.mtl$/); assert.match(names[1], /\.obj$/);
            const obj = fs.readFileSync(await dls.find(d => /\.obj$/.test(d.suggestedFilename())).path(), 'utf8'), mtl = fs.readFileSync(await dls.find(d => /\.mtl$/.test(d.suggestedFilename())).path(), 'utf8');
            assert.match(obj, new RegExp('^mtllib ' + names[0].replace(/[.]/g, '\\.') + '$', 'm')); const nv = (obj.match(/^v /gm) || []).length;
            assert.ok(nv > 100); assert.ok(obj.split('\n').filter(l => l.startsWith('f ')).every(l => l.split(' ').slice(1).every(x => { const k = parseInt(x, 10); return k >= 1 && k <= nv; })), 'faces dans les bornes');
            assert.match(mtl, /^newmtl /m); await clearToasts();
        });
        await t('163 inventaire après décès : meubles posés pièce par pièce avec la source ; inventaire d’une personne confidentielle sans son nom', async () => {
            await toHouseTab(); await hsCmd('inv'); await page.waitForSelector('dialog[open] select[name=inv]');
            const opts = await page.$$eval('dialog[open] select[name=inv] option', o => o.map(x => x.textContent)); assert.equal(opts.length, 2); assert.match(opts[0], /Jean MAZAUD/); assert.match(opts[1], /🔒/);
            const rows = await page.$$eval('dialog[open] .hs5-tbl tbody tr', r => r.map(x => x.textContent)); assert.ok(rows.length >= 3, rows.join('|')); assert.ok(!rows.some(r => /vaches/.test(r)), 'le bétail n’est pas un meuble');
            await shot('v5b-inventaire.png'); await submit('select[name=inv]'); await sleep(300);
            let its = (await H()).floors[0].items.filter(i => Number(i.probate) === 1); assert.ok(its.length >= 4, its.length);
            assert.ok(its.every(i => /Inventaire après décès de Jean MAZAUD \(12 mars 1850\)/.test(i.note)));
            const cuisine = [[0, 0], [600, 600]]; assert.ok(its.filter(i => /chaise|table/.test(i.kind)).every(i => i.x > cuisine[0][0] && i.x < cuisine[1][0]), 'chaises et table dans la cuisine');
            assert.ok(its.filter(i => /lit/.test(i.kind)).every(i => i.x > 600), 'le lit dans la chambre');
            assert.ok(await undoClick(/inventaire/)); assert.equal((await H()).floors[0].items.filter(i => Number(i.probate) === 1).length, 0, '↶');
            await hsCmd('inv'); await page.waitForSelector('dialog[open] select[name=inv]'); await submit('select[name=inv]'); await sleep(300);
            await toHouseTab(); await hsCmd('inv'); await page.waitForSelector('dialog[open] select[name=inv]'); await page.selectOption('dialog[open] select[name=inv]', '2'); await sleep(200); await submit('select[name=inv]'); await sleep(300);
            const h = await H(); its = h.floors[0].items.filter(i => Number(i.probate) === 2); assert.ok(its.length >= 1); assert.ok(its.every(i => /Inventaire après décès \(3 mai 1860\)/.test(i.note) && !HIDDEN.test(i.note)), its.map(i => i.note).join());
            await toHouseTab(); assert.equal(await page.locator('.h-hs-dlg [data-hs-cmd^="v5b:invopen:"]').count(), 2, 'un lien vers chaque inventaire source'); await clearToasts();
        });
        await t('164 recensement : ménages et personnes lus au serveur ; pièces ajoutées ; vivante et confidentielle jamais inscrites ; 📐', async () => {
            await page.evaluate(() => { window.__ed.house.meta = window.__ed.house.meta || {}; window.__ed.house.meta.census = [{id: 1, label: 'Recensement 1906 · Naves', short: '1906 · Naves', pid: 0}]; window.__ed.commit('rec'); window.__ed.setTab('house'); });
            await hsCmd('census'); await page.waitForSelector('dialog[open] [data-hs5-cinfo] .hs5-ppl', { timeout: 15000 });
            const txt = await page.textContent('dialog[open] [data-hs5-cinfo]'); assert.match(txt, /Jean MAZAUD/); assert.match(txt, /Louis FERRAND/); assert.match(txt, /🔒/);
            assert.equal(await page.inputValue('dialog[open] input[name=ppl]'), '5'); assert.equal(await page.isChecked('dialog[open] input[name=farm]'), true); assert.equal(await page.isChecked('dialog[open] input[name=serv]'), true);
            assert.ok(await page.locator('dialog[open] [data-hs5-cprev] svg').count() === 1); await shot('v5b-recensement.png');
            const before = (await H()).floors[0].rooms.length; await submit('[data-hs5-cinfo]'); await sleep(300);
            const h = await H(); assert.ok(h.floors[0].rooms.length > before + 4); const ppl = h.floors[0].rooms.flatMap(r => r.people || []);
            assert.deepEqual([...new Set(ppl.map(p => p.id))].sort(), [1, 2]); assert.doesNotMatch(JSON.stringify(h), HIDDEN);
            assert.ok(await undoClick(/recensement/)); assert.equal((await H()).floors[0].rooms.length, before); await clearToasts();
        });
        await t('165 QR code : adresse refusée si pas http(s) ; aperçu ; ⤓ SVG ; 📐 atelier', async () => {
            await toHouseTab(); await hsCmd('qr'); await page.waitForSelector('dialog[open] [data-hs5-qrimg]');
            await page.fill('dialog[open] input[name=url]', 'javascript:alert(1)'); await sleep(150); assert.equal(await page.locator('dialog[open] [data-hs5-qrimg] svg, dialog[open] [data-hs5-qrimg] img, dialog[open] [data-hs5-qrimg] canvas').count(), 0);
            await page.fill('dialog[open] input[name=url]', 'https://famille-mazaud.example/maison'); await sleep(150);
            assert.ok(await page.locator('dialog[open] [data-hs5-qrimg] svg, dialog[open] [data-hs5-qrimg] img, dialog[open] [data-hs5-qrimg] canvas').count() > 0);
            const [dl] = await Promise.all([page.waitForEvent('download'), page.click('dialog[open] [data-hs5-qr="svg"]')]); assert.match(fs.readFileSync(await dl.path(), 'utf8'), /<svg/); assert.match(dl.suggestedFilename(), /^[\w.-]+\.svg$/);
            assert.equal(await page.locator('dialog[open] [data-hs5-qr="lay"]').count(), 1, '📐 atelier'); await shot('v5b-qr.png'); await closeDlg('[data-hs5-qrimg]');
        });
        await t('390 et 1440 px, clair et sombre : chaque fenêtre sans débordement', async () => {
            for (const [w, h] of [[1440, 950], [390, 844]]) for (const th of ['light', 'dark']) {
                await page.setViewportSize({ width: w, height: h }); await setTheme(th); await sleep(150);
                for (const [c, sel] of [['style', '.hs5-styles'], ['terrain', '[data-hs5-bumps]'], ['inv', 'select[name=inv]'], ['census', '[data-hs5-cinfo]'], ['qr', '[data-hs5-qrimg]']]) {
                    await toHouseTab(); await hsCmd(c); await page.waitForSelector(`dialog[open]:has(${sel})`); await sleep(250);
                    await dlgFits(`dialog[open]:has(${sel})`, `${c} ${w} ${th}`); await noOverflow(`${c} ${w} ${th}`);
                    if (th === 'dark') { const bg = await page.$eval(`dialog[open]:has(${sel})`, d => getComputedStyle(d).backgroundColor); const m = bg.match(/\d+/g).map(Number); assert.ok(m[0] + m[1] + m[2] < 300, `${c} : fond sombre ${bg}`); }
                    if (w === 390) await shot(`v5b-${c}-${w}-${th}.png`); await closeDlg(sel);
                }
            }
            await page.setViewportSize({ width: 1440, height: 950 }); await setTheme('light');
        });
        await t('🔒 consultation : rien ne change ni ne s’exporte (JS) ; le serveur ne donne aucun nom de vivant ou de confidentiel', async () => {
            const k0 = await page.evaluate(() => JSON.stringify(window.__ed.house));
            await page.evaluate(() => document.body.classList.add('is-kiosk')); await toHouseTab(); let got = false; const on = () => { got = true; }; page.on('download', on);
            for (const c of ['style', 'glb', 'inv']) { await hsCmd(c); await sleep(300); }
            page.off('download', on); assert.equal(got, false, 'aucun téléchargement'); assert.equal(await page.locator('dialog[open] .hs5-styles, dialog[open] select[name=inv]').count(), 0); assert.match(await toastText(), /Mode consultation/);
            assert.equal(await page.evaluate(() => JSON.stringify(window.__ed.house)), k0); await page.evaluate(() => document.body.classList.remove('is-kiosk')); await clearToasts();
            php(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; file_put_contents(kiosk_path(), json_encode(['hash' => password_hash('x', PASSWORD_DEFAULT), 'since' => date('c')]));`);
            try {
                const c = await (await fetch(base + 'api.php?action=maison_v5b&op=census&id=1')).text(); assert.match(c, /Jean MAZAUD/); assert.doesNotMatch(c, HIDDEN); assert.equal(JSON.parse(c).kiosk, true);
                const v = await (await fetch(base + 'api.php?action=maison_v5b&op=inventories')).text(); assert.doesNotMatch(v, HIDDEN); assert.doesNotMatch(v, /armoire de noyer/, 'l’inventaire de la confidentielle n’est pas donné');
                const bad = await fetch(base + 'api.php?action=maison_v5b&op=census&id=abc'); assert.ok(bad.status >= 400);
            } finally { php(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; @unlink(kiosk_path());`); }
            const c2 = await (await fetch(base + 'api.php?action=maison_v5b&op=census&id=1')).json(); const hid = c2.members.filter(m => m.hidden); assert.equal(hid.length, 2); assert.ok(hid.every(m => m.pid === 0));
        });
        await t('↗ source : le lien rouvre l’inventaire après décès (la maison enregistrée d’abord) ; 📐 plan vers l’atelier', async () => {
            await page.evaluate(() => window.__ed.save()); await sleep(600);
            await toHouseTab(); await hsCmd('invopen:1'); await sleep(800);
            const st = await page.evaluate(() => ({t: window.LCNDA_APP.state.listType, e: window.LCNDA_APP.state.hEdit, open: !!document.querySelector('.h-hs-dlg'), txt: document.body.innerText}));
            assert.equal(st.t, 'probate'); assert.equal(st.open, false, 'la maison est fermée');
            assert.ok(st.e?.id === 1 || /12 mars 1850/.test(st.txt), 'l’inventaire 1 est ouvert (ou sa demande déjà prise par la liste)');
        });
        await t('aucune erreur JS, rien vers Internet', async () => { assert.deepEqual(errors, []); assert.deepEqual(outside, []); });
    } finally { await browser.close(); srv.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
    finish();
})().catch(e => { console.error(e); process.exit(1); });
