'use strict';
/** 🧩 Cartes, dans un vrai navigateur : bouton « Réparer les trous » (et ↶ Annuler), GeoTIFF en JPEG ouvert (UTIF.js chargé à la demande, vraies couleurs), tampon de 600 formes par la fenêtre,
 *  avertissement « trop de colonnes ». Complète tests/test-carte-moteurs-lecture.js :  node tests/test-carte-lecture-nav.js */
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), {spawn, spawnSync} = require('node:child_process');
const R = path.resolve(__dirname, '..'), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-lec-')), PORT = 20000 + process.pid % 20000, base = `http://127.0.0.1:${PORT}/`; fs.mkdirSync(path.join(TMP, 'media'));
const env = {...process.env, GENEALOGY_DATA_DIR: TMP, GENEALOGY_MEDIA_DIR: path.join(TMP, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1'};
let n = 0, failed = 0; const t = async (nm, f) => { try { await f(); n++; console.log('✓', nm); } catch (e) { failed++; console.error('✗', nm, '\n ', e.stack || e); } };
const FC = features => ({type: 'FeatureCollection', features}), sq = (x, y, d) => [[x, y], [x + d, y], [x + d, y + d], [x, y + d], [x, y]], ft = (type, coordinates, properties = {}) => ({type: 'Feature', geometry: {type, coordinates}, properties});
(async () => {
    // une personne au moins : sur une base vide, l'app montre l'écran d'accueil et ne se charge pas (window.GENEALOGY_READY)
    const s = spawnSync('php', ['-r', 'require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; db()->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(\'Jean\',\'MAZAUD\',\'male\',\'deceased\')"); echo "ok";'], {cwd: R, env, encoding: 'utf8'}); assert.match(s.stdout, /ok$/, s.stderr);
    let chromium; try { ({chromium} = require('playwright')); } catch (_) { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); }
    const proc = spawn('php', ['-S', `127.0.0.1:${PORT}`, '-t', R, path.join(R, 'router.php')], {cwd: R, env, stdio: 'ignore'}); let browser;
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        browser = await chromium.launch(); const c = await browser.newContext({viewport: {width: 1440, height: 900}}), errors = []; await c.route(u => !/^(http:\/\/127\.0\.0\.1:|data:|blob:)/.test(String(u)), r => r.abort());
        const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (/Content Security Policy/i.test(m.text())) errors.push(m.text()); }); p.on('dialog', d => { errors.push('dialogue'); d.dismiss(); });
        await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.carteLibre && window.LCNDA_EXT?.carteLibreQgis2Ui && window.LCNDA_EXT?.carteDonnees && window.LCNDA_EXT?.carteLibre.tools['q2-buffer'], null, {timeout: 60000}); await p.waitForTimeout(300);
        const many = FC(Array.from({length: 600}, (_, i) => ft('Point', [1 + (i % 30) * .05, 45 + Math.floor(i / 30) * .05], {name: 'MAZAUD ' + i})));
        await p.evaluate(x => { const C = window.LCNDA_EXT.carteLibre; C.open(C.normalize(x)); }, {title: 'Valombre', view: {bbox: [.9, 44.9, 2.6, 46.1], width: 900, height: 620}, layers: [
            {id: 'trous', type: 'source', name: 'Bois', data: FC([ft('Polygon', [sq(1.3, 45.3, .2), sq(1, 45, 1).reverse()], {name: 'Bois DURAND'})]), style: {role: 'park'}, meta: {origin: 'fichier', format: 'Shapefile', files: ['bois.zip'], kind: 'polygons', count: 1, fields: []}, visible: true},
            {id: 'pts', type: 'source', name: 'Maisons', data: many, style: {}, meta: {kind: 'points'}, visible: true}]});
        await p.waitForSelector('dialog.cl-tool[open] [data-cl-map] svg', {timeout: 25000});
        const spec = () => p.evaluate(() => window.LCNDA_EXT.carteLibre.current().spec()), area = () => p.evaluate(() => window.LCNDA_EXT.carteLibreSig.geomAreaKm2(window.LCNDA_EXT.carteLibre.current().spec().layers.find(L => L.id === 'trous').data.features[0].geometry));
        await t('ancien import : « Réparer les trous » remet le bord en premier, la surface devient juste, ↶ Annuler revient', async () => {
            await p.evaluate(() => window.LCNDA_EXT.carteLibre.current().select('trous')); assert.equal(await area(), 0); const b = p.locator('.cl-tool [data-cl-cmd="clo-rings"]'); await b.waitFor({state: 'visible', timeout: 15000}); await b.click();
            await p.waitForFunction(() => !document.querySelector('.cl-tool [data-cl-cmd="clo-rings"]')); const a = await area(); assert.ok(a > 8000 && a < 8700, 'km² : ' + a); await p.click('.cl-tool [data-cl-cmd="undo"]'); assert.equal(await area(), 0);
        });
        await t('GeoTIFF en JPEG : UTIF.js se charge, l’image se pose, les couleurs sont les bonnes', async () => {
            const b64 = fs.readFileSync(path.join(__dirname, 'fixtures/carte-tiff/utif-jpeg-rvb.tif')).toString('base64');
            const r = await p.evaluate(async b => { const u = Uint8Array.from(atob(b), c => c.charCodeAt(0)), [x] = await window.LCNDA_EXT.carteLibreOutils.readFile('plan.tif', u), im = await window.LCNDA_EXT.carteRaster.readGeoTIFFImage(u); return {type: x.layer?.type, utif: !!window.UTIF, px: [...im.rgba.slice(0, 3)]}; }, b64);
            assert.equal(r.type, 'image'); assert.equal(r.utif, true); [20, 20, 200].forEach((v, i) => assert.ok(Math.abs(r.px[i] - v) <= 3, String(r.px)));
        });
        await t('tampon de 600 formes, une par élément, par la fenêtre : 600 zones ; « ■ Arrêter » arrête le calcul et la fenêtre reste ouverte', async () => {
            const go = async () => { await p.evaluate(() => { window.LCNDA_EXT.carteLibre.tools['q2-buffer'].run(null, {tool: window.LCNDA_EXT.carteLibre.current()}); }); const d = p.locator('dialog.clo-dlg[open]'); await d.waitFor(); await d.locator('[name=a]').selectOption('pts'); await d.locator('[name=km]').fill('1'); await p.evaluate(() => document.querySelectorAll('dialog.clo-dlg[open] details').forEach(x => { x.open = true; })); await d.locator('[name=dissolve]').uncheck(); return d; };
            const n0 = (await spec()).layers.length; let d = await go(); await d.locator('[data-clo-ok]').click(); await p.waitForFunction(k => window.LCNDA_EXT.carteLibre.current().spec().layers.length === k + 1, n0, {timeout: 60000}); assert.equal((await spec()).layers.find(L => L.meta?.qgis2?.op === 'buffer').data.features.length, 600);
            d = await go(); await p.evaluate(() => { const Q = window.LCNDA_EXT.carteLibreQgis2, f = Q.bufferAsync; Q.bufferAsync = (a, b, o) => { Q.bufferAsync = f; return f({...a, features: [].concat(...Array(12).fill(a.features))}, b, {...o, onProgress: x => { o.onProgress(x); document.querySelector('dialog.clo-dlg[open] [data-q2-stop]')?.click(); }}); }; }); await d.locator('[data-clo-ok]').click(); await p.waitForFunction(() => /arrêté/.test(document.querySelector('dialog.clo-dlg[open] [data-clo-msg]')?.textContent || ''), null, {timeout: 30000}); assert.equal(await d.locator('[data-q2-stop]').count(), 0); await p.waitForTimeout(500); await d.locator('[data-clo-x]').first().click(); await d.waitFor({state: 'detached'}); assert.equal((await spec()).layers.length, n0 + 1, 'rien d’ajouté');
        });
        await t('aucune erreur JavaScript, aucune infraction à la politique de sécurité', async () => assert.deepEqual(errors, []));
    } finally { await browser?.close(); proc.kill(); fs.rmSync(TMP, {recursive: true, force: true}); }
    console.log(`\n${n} réussi(s), ${failed} raté(s)`); process.exit(failed ? 1 : 0);
})();
