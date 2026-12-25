'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ⏱ 🚩 Drapeaux avec un très grand pack : la page reste libre pendant qu'il se lit, et changer d'onglet n'attend pas.
 *   node tests/test-perf-drapeaux.js            (N=30000 par défaut : N=… pour changer le nombre de lignes)
 *  Demande du 2026-12-02 : « Quand je clique sur l'onglet Données et que je suis sur Drapeaux […] et que je clique sur un autre onglet,
 *  c'est très lent. » — l'onglet 📊 Données se rouvre sur 🚩 Drapeaux ; avec tous les packs (≈ 66 000 lignes, ≈ 500 Mo d'images en
 *  data:), décompresser et lire le pack bloquait la page plusieurs secondes d'affilée (une seule tâche de 1,5 à 2 s, ≈ 5 s en tout),
 *  et le clic sur l'autre onglet attendait la fin. Maintenant : le pack se lit dans un Worker (heritage-enquete-photo-galeries.js),
 *  les lignes se fabriquent par paquets (app-listes-galeries.js), un seul Intl.Collator pour trier (app-listes-donnees.js).
 *  Un pack inventé (N drapeaux, chacun son image SVG de quelques Ko) servi comme une version GitHub (comme tests/test-liste-drapeaux.js) :
 *   - ouvrir 📊 Données → 🚩 Drapeaux sans rien en cache : aucune tâche longue de plus de 0,6 s, toutes les lignes sont là (N + les pays) ;
 *   - recharger, 📊 Données → 🚩 ; 300 ms après (le pack encore en lecture), clic sur Personnes : l’onglet change et se redessine
 *     en moins de 1,5 s, et moins de 1 s de tâches longues dans les 4 s qui suivent (avant : ≈ 5 s pour 40 000 lignes) ;
 *   - le pack lu dans le Worker : les mêmes lignes qu'avant (nom, sorte, pays, licence, auteur, image en data:) ; aucune erreur JS.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
let chromium = null;
try { ({ chromium } = require('playwright')); } catch (_) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };

const N = Math.max(1000, Number(process.env.N) || 30000);
const COLS = ['q', 'nom', 'cat', 'de', 'a', 'lieu', 'pays', 'fichier', 'desc', 'iso', 'periodes'];
const CATS = ['region', 'ville', 'historique', 'autre'], CC = ['fr', 'be', 'de', 'it', 'es', 'us', 'br', 'lu'];
// une image comme celles des vrais packs (quelques Ko, peu compressible) : un dessin et des chemins pseudo-aléatoires
const img = i => { const rnd = crypto.createHash('sha512').update(String(i)).digest('hex').repeat(60);
    let d = ''; for (let k = 0; k < rnd.length - 8; k += 8) d += `L${parseInt(rnd.slice(k, k + 3), 16) % 300} ${parseInt(rnd.slice(k + 3, k + 6), 16) % 200}`;
    return 'data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200"><rect width="300" height="200" fill="#${rnd.slice(0, 6)}"/><path d="M0 0${d}" fill="none" stroke="#${rnd.slice(6, 12)}"/></svg>`).toString('base64'); };

(async () => {
    if (!chromium) { console.log('— Playwright absent : essai sauté'); return; }
    const phpPath = findPhp([devBundledPhp()]);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-pdr-'));
    const dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const gpDir = path.join(tmp, 'gp'); fs.mkdirSync(gpDir, { recursive: true });
    const rows = [], imgs = {};
    for (let i = 0; i < N; i++) { const f = `Flag of Lieu-Essai ${i}.svg`; rows.push([`Q${7000000 + i}`, `Drapeau de Lieu-Essai ${i}`, CATS[i % 4], 1800 + (i % 200), i % 3 ? null : 1990, `Lieu-Essai ${i}`, CC[i % 8], f, '', '', []]); imgs[f] = [img(i), 'CC0', `Auteur fictif ${i % 50}`, '']; }
    const json = Buffer.from(JSON.stringify({ source: 'essai', licence: 'CC0', url: 'https://www.wikidata.org/wiki/Wikidata:Copyright', built: '2026-12-02', family: 'flags', cols: COLS, rows, imgs, cats: {}, skipped: {} }));
    const gz = zlib.gzipSync(json, { level: 1 });
    fs.writeFileSync(path.join(gpDir, 'tv-flags.json.gz'), gz);
    fs.writeFileSync(path.join(gpDir, 'telech-v-manifest.json'), JSON.stringify({ version: '2026-12-02', packs: { 'tv-flags': { name: 'tv-flags.json.gz', size: gz.length, sha256: crypto.createHash('sha256').update(gz).digest('hex'), built: '2026-12-02', rows: N, licence: 'CC0', source: 'essai' } } }));
    console.log(`  (pack inventé : ${N.toLocaleString('fr-FR')} drapeaux, ${Math.round(json.length / 1e6)} Mo de JSON)`);
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1', LCNDA_TEST_GP_DIR: gpDir };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db(); $pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Jean','VALOMBRE','male','deceased',1)");`);
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const browser = await chromium.launch();
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        const p = await ctx.newPage(); const errs = [];
        p.on('pageerror', e => errs.push(e.message));
        const boot = async () => {
            await p.goto(base);
            await p.waitForFunction(() => window.LCNDA_EXT?.dataListsEngine && window.LCNDA_EXT?.grandsPacks && window.LCNDA_EXT?.enquetePhotoGalleries && window.LCNDA_APP?.state?.csrf
                && (window.LCNDA_APP.defaultListTypes || []).some(x => x[0] === 'data_epg_flags'), null, { timeout: 60000 });
            await sleep(1500); // la page a fini de s'ouvrir
            await p.evaluate(() => { window.__lt = []; new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt.push([e.startTime, e.duration]))).observe({ type: 'longtask' }); });
        };
        await boot();
        await p.evaluate(() => window.LCNDA_EXT.grandsPacks.install('tv-flags'));
        await boot(); // rien en cache
        const ready = () => /lignes?$/.test(document.querySelector('.ld-page[data-ld-page="epg_flags"] [data-ld-count]')?.textContent || '') && !!document.querySelector('.ld-page[data-ld-page="epg_flags"] .ld-table');

        await t(`📊 Données → 🚩 Drapeaux, ${N.toLocaleString('fr-FR')} lignes du pack, rien en cache : aucune tâche longue de plus de 0,6 s ; toutes les lignes`, async () => {
            const r = await p.evaluate(async rd => {
                window.__lt.length = 0; const t0 = performance.now(); window.LCNDA_APP.setModule('donnees'); setTimeout(() => window.LCNDA_EXT.dataListsEngine.open('epg_flags', { q: '' }), 0);
                const ok = new Function('return (' + rd + ')()');
                await new Promise((res, rej) => { const f = () => (ok() ? res() : performance.now() - t0 > 120000 ? rej(new Error('pas de lignes')) : setTimeout(f, 20)); f(); });
                await new Promise(res => setTimeout(res, 1000));
                return { ms: Math.round(performance.now() - t0), long: window.__lt.filter(x => x[0] >= t0).map(x => Math.round(x[1])), count: document.querySelector('[data-ld-count]').textContent };
            }, ready.toString());
            console.log(`  (ouverte en ${r.ms} ms ; tâches longues : ${r.long.length}, la plus longue ${Math.max(0, ...r.long)} ms, en tout ${r.long.reduce((s, x) => s + x, 0)} ms)`);
            assert.ok(Math.max(0, ...r.long) < 600, `une tâche longue de ${Math.max(...r.long)} ms`);
            assert.ok(Number(r.count.replace(/\D/g, '')) > N, r.count);
        });

        await t('le pack lu dans le Worker : les mêmes lignes (nom, sorte, pays, licence, auteur, image en data:)', async () => {
            await p.evaluate(() => window.LCNDA_EXT.dataListsEngine.open('epg_flags', { q: 'Lieu-Essai 1234' }));
            await p.waitForFunction(() => /^\d+ lignes?$/.test(document.querySelector('[data-ld-count]')?.textContent || '') && /Lieu-Essai 1234(?!\d)/.test(document.querySelector('.ld-table tbody')?.textContent || ''), null, { timeout: 30000 });
            const r = await p.evaluate(() => { const tr = [...document.querySelectorAll('.ld-table tbody tr')].find(x => /Drapeau de Lieu-Essai 1234(?!\d)/.test(x.textContent)); return tr && { t: tr.textContent, img: tr.querySelector('.ldg-th img')?.getAttribute('src') || '' }; });
            assert.ok(r, 'la ligne 1234'); assert.match(r.t, /Ancien/); assert.match(r.t, /Allemagne/); assert.match(r.t, /CC0/); assert.match(r.t, /Auteur fictif 34/); assert.match(r.img, /^data:image\/svg\+xml;base64,/);
            const data = await p.evaluate(async () => { const d = await window.LCNDA_EXT.enquetePhotoGalleries.load('flags'); const x = d.rows.find(r => r.q === 'Q7001234'); return { installed: d.installed, n: d.packs['tv-flags'].n, from: x.from, to: x.to, cc: x.cc, file: x.file }; });
            assert.deepEqual(data, { installed: true, n: N, from: 1834, to: null, cc: 'de', file: 'Flag of Lieu-Essai 1234.svg' });
        });

        await t('recharger, 📊 Données → 🚩 ; 300 ms après (le pack encore en lecture), clic sur Personnes → l’onglet change et se redessine en moins de 1,5 s, moins de 1 s de tâches longues ensuite', async () => {
            await p.evaluate(() => window.LCNDA_APP.setModule('dashboard')); await sleep(800); // (sinon la page rechargée rouvre 🚩 toute seule et le pack est déjà lu)
            await boot(); // rien en cache
            await p.evaluate(() => window.LCNDA_APP.setModule('dashboard')); await sleep(500);
            const r = await p.evaluate(async () => {
                window.LCNDA_APP.setModule('donnees'); window.LCNDA_EXT.dataListsEngine.open('epg_flags', { q: '' }); // (comme un clic sur 🚩 dans la colonne)
                const t0 = performance.now(); do { await new Promise(res => setTimeout(res, performance.now() - t0 < 300 ? 300 : 20)); } while (!document.querySelector('.ld-page[data-ld-page="epg_flags"]') && performance.now() - t0 < 15000); // (machine chargée : la page met plus de 300 ms à s’ouvrir)
                const opened = !!document.querySelector('.ld-page[data-ld-page="epg_flags"]') && !document.querySelector('.ld-page[data-ld-page="epg_flags"] .ld-table'); // 🚩 ouvert, le pack encore en lecture
                window.__lt.length = 0; const t1 = performance.now(); document.querySelector('.nav-item[data-module="personnes"]').click();
                await new Promise((res, rej) => { const f = () => (window.LCNDA_APP.state.module === 'personnes' && !document.querySelector('.ld-page') ? res() : performance.now() - t1 > 60000 ? rej(new Error('pas changé')) : setTimeout(f, 5)); f(); });
                const painted = await new Promise(res => requestAnimationFrame(() => setTimeout(() => res(performance.now() - t1), 0)));
                await new Promise(res => setTimeout(res, 4000));
                const lt = window.__lt.filter(x => x[0] >= t1).map(x => Math.round(x[1]));
                return { opened, painted: Math.round(painted), long: lt, mod: window.LCNDA_APP.state.module };
            });
            console.log(`  (redessiné ${r.painted} ms après le clic ; tâches longues ensuite : ${r.long.length}, en tout ${r.long.reduce((s, x) => s + x, 0)} ms)`);
            assert.ok(r.opened, '🚩 ouvert, le pack encore en lecture'); assert.equal(r.mod, 'personnes');
            assert.ok(r.painted < 1500, `${r.painted} ms`);
            assert.ok(r.long.reduce((s, x) => s + x, 0) < 1000, r.long.join(', '));
        });

        await t('aucune erreur JS', async () => { assert.deepEqual(errs, []); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
    console.log(fails ? `\n${fails} échec(s), ${passed} réussi(s)` : `\nTout est bon (${passed}).`);
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
