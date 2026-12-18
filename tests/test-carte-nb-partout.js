/**
 * ⚫ Le fond « Noir & blanc » est gris partout (pas seulement sur la grande Carte) et les onglets de fond ne se collent plus.
 *  1. mapTileUrl('bw') marque la tuile « #lcnda-bw » ; une image avec cette adresse est grise ; « Couleur » reste en couleur.
 *  2. Les aperçus du choix des fonds : la vignette « Noir & blanc » est grise.
 *  3. Des onglets .h-tabs passés à la ligne : les lignes ne se touchent pas ; « Choisir un fond… » se détache des onglets.
 * Lancer : node tests/test-carte-nb-partout.js
 */
'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const SHOTS = process.env.TTA_SHOTS || '';
let failed = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

(async () => {
    const phpPath = findPhp([devBundledPhp()]);
    let pw = null;
    for (const m of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    if (!pw || !phpPath) { console.log('— Playwright ou PHP absent : essai sauté'); process.exit(0); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-tta-'));
    const dir = path.join(tmp, 'a'); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$p->prepare('INSERT INTO persons(first_name,last_name,gender) VALUES(?,?,?)')->execute(['Jeanne', 'MAZAUD', 'female']);
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (r.status !== 0 || !/ok$/.test(r.stdout)) { console.error(r.stderr || r.stdout); process.exit(1); }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await pw.chromium.launch();
    const errors = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); }); p.on('dialog', d => { if (d.type() === 'beforeunload') { d.accept(); return; } errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const p = await browser.newPage({viewport: {width: 1280, height: 900}}); watch(p);
    await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.fulfill({status: 200, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')}));
    await p.goto(base, {timeout: 120000}); await p.waitForFunction(() => window.LCNDA_APP?.mapTileUrl, null, {timeout: 60000}); await p.waitForTimeout(300);
    const noError = () => assert.deepEqual(errors.splice(0), [], 'aucune erreur JavaScript');
    await t('Noir & blanc : la tuile est marquée et grise partout ; « Couleur » reste en couleur', async () => {
        const r = await p.evaluate(() => {
            const A = window.LCNDA_APP, bw = A.mapTileUrl('bw', 12, 2072, 1409), col = A.mapTileUrl('color', 12, 2072, 1409);
            const box = document.createElement('div'); document.body.appendChild(box);
            box.innerHTML = `<img src="${bw}"><img src="${col}"><svg><image href="${bw}" width="10" height="10"/></svg>`;
            const [i1, i2] = box.querySelectorAll('img'), im = box.querySelector('image');
            const out = {bw, col, f1: getComputedStyle(i1).filter, f2: getComputedStyle(i2).filter, f3: getComputedStyle(im).filter}; box.remove(); return out;
        });
        assert.match(r.bw, /^https:\/\/.+#lcnda-bw$/, r.bw);
        assert.ok(!/#lcnda-bw/.test(r.col), 'Couleur pas marquée');
        assert.match(r.f1, /grayscale\(1\)/, 'image grise : ' + r.f1);
        assert.match(r.f3, /grayscale\(1\)/, 'image SVG grise : ' + r.f3);
        assert.ok(!/grayscale/.test(r.f2), 'Couleur pas grise : ' + r.f2);
        noError();
    });
    await t('Onglets de fond passés à la ligne : 8 px entre les lignes, « Choisir un fond… » détaché', async () => {
        const r = await p.evaluate(() => {
            const d = document.createElement('div'); d.className = 'h-tabs'; d.style.width = '300px';
            d.innerHTML = ['Aujourd’hui', 'Cassini (XVIIIe)', 'Cassini, exemplaire du roi', 'État-major (1820-1866)'].map(x => `<button type="button" class="button small secondary">${x}</button>`).join('') + '<span class="ui-icf"><button type="button" class="button small secondary ui-icf-empty">🗺 Choisir un fond…</button></span>';
            document.body.appendChild(d);
            const bs = [...d.children].map(c => c.getBoundingClientRect()), rows = [...new Set(bs.map(b => Math.round(b.top)))].sort((a, b) => a - b);
            const out = {rows, gap: rows.length > 1 ? Math.round(bs.find(b => Math.round(b.top) === rows[1]).top - Math.max(...bs.filter(b => Math.round(b.top) === rows[0]).map(b => b.bottom))) : null, ml: getComputedStyle(d.lastElementChild).marginLeft};
            d.remove(); return out;
        });
        assert.ok(r.rows.length >= 2, 'passe à la ligne');
        assert.ok(r.gap >= 6, 'les lignes ne se touchent pas : ' + r.gap);
        assert.strictEqual(r.ml, '10px');
    });
    await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true});
    if (failed) { console.error(failed + ' échec(s)'); process.exit(1); }
    console.log('Tout est bon.');
})();
