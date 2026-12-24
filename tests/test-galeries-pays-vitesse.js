'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🖼 Galeries de l'Enquête photo (assets/js/heritage-enquete-photo-galeries.js) : le choix du pays et la vitesse.
 *   node tests/test-galeries-pays-vitesse.js          (BENCH_ONLY=1 : seulement les mesures, sans les vérifications)
 *  1. 🌍 « Tous les pays » : les pays présents dans le pack, avec leur nombre d'images, rangés par nom (dans la langue de l'app) ;
 *     les anciens codes (DD, SU) ont leur vrai nom (« Allemagne de l'Est (RDA) », « Union soviétique ») au lieu d'un doublon
 *     d'« Allemagne » / « Russie » ; les images sans pays : « Pays inconnu (N) » (rien d'inventé) ; choisir un pays filtre
 *     vraiment, et se combine avec la recherche, la sorte et 👁 Détails ; pendant le chargement, la liste dit « Chargement… ».
 *  2. ⏱ un grand pack inventé (4 560 lignes, comme tv-plates, chacune avec sa petite image PNG) : temps jusqu'aux premières
 *     images (première ouverture, puis seconde ouverture : le pack lu reste en mémoire), plus longue tâche de la page pendant le
 *     chargement, frappe dans la recherche (attente regroupée) ; installer un AUTRE pack ne fait pas relire celui-ci.
 *  3. 390 px, sombre : rien ne déborde ; aucune erreur JS.
 * Noms inventés (VALOMBRE, MAZAUD, DURAND, LACOMBE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const zlib = require('node:zlib');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
let chromium = null;
try { ({ chromium } = require('playwright')); } catch (_) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const BENCH_ONLY = !!process.env.BENCH_ONLY;

/* une petite image PNG de bruit (≈ 5 Ko, comme une vignette de 120 px en JPEG) : chaque image différente, à décoder pour de vrai */
function noisePng(seed, w = 48, h = 36) {
    let s = seed * 2654435761 >>> 0; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) >>> 24);
    const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; for (let x = 0; x < w * 3; x++) raw[y * (w * 3 + 1) + 1 + x] = rnd(); }
    const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td) >>> 0); return Buffer.concat([len, td, crc]); };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
    return 'data:image/png;base64,' + Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 1 })), chunk('IEND', Buffer.alloc(0))]).toString('base64');
}
/* 4 560 véhicules inventés : pays connus (dont les anciens codes DD et SU), et des lignes sans pays */
const CC = ['fr', 'fr', 'de', 'de', 'it', 'gb', 'jp', 'dd', 'su', 'be', '', ''];
const CATS = ['auto', 'auto', 'moto', 'camion', 'bus'];
function bigPack(n = 4560) {
    const rows = [], imgs = {};
    for (let i = 0; i < n; i++) {
        const f = `Valombre vehicle ${i}.png`, cat = CATS[i % CATS.length], cc = CC[i % CC.length];
        const name = `${['VALOMBRE', 'MAZAUD', 'DURAND', 'LACOMBE'][i % 4]} ${cat === 'auto' && i % 10 === 0 ? 'Cabriolet' : 'Type'} ${i}`;
        imgs[f] = [noisePng(i + 1), 'CC0', 'Photographe fictif', ''];
        rows.push([`Q9${String(i).padStart(6, '0')}`, name, cat, 1900 + (i % 90), null, i % 3 ? `Ateliers ${['Valombre', 'Durand'][i % 2]}` : '', cc, f, i % 10 === 0 ? 'cabriolet inventé à capote' : 'véhicule inventé', '', []]);
    }
    return { source: 'essai', licence: 'CC0 + Commons', url: 'https://www.wikidata.org/wiki/Wikidata:Copyright', built: '2026-12-05', family: 'vehicles',
        cols: ['q', 'nom', 'cat', 'de', 'a', 'lieu', 'pays', 'fichier', 'desc', 'iso', 'periodes'], rows, imgs, cats: {}, skipped: {} };
}
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });

(async () => {
    if (!chromium) { console.log('SKIP : Playwright absent'); return; }
    const phpPath = findPhp([devBundledPhp()]);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-galpv-'));
    const dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const gp = path.join(dir, 'grands-packs'); fs.mkdirSync(gp, { recursive: true }); // « installé » : dans le dossier des grands packs
    const pk = bigPack();
    const gz = zlib.gzipSync(Buffer.from(JSON.stringify(pk)), { level: 6 });
    fs.writeFileSync(path.join(gp, 'tv-vehicles.json.gz'), gz);
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1' };
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; db()->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Jean','VALOMBRE','male','deceased',1)");`], { cwd: appRoot, encoding: 'utf8', env });
    if (r.status !== 0) throw new Error(r.stderr || r.stdout);
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const browser = await chromium.launch();
    const out = { packMo: +(gz.length / 1e6).toFixed(1), rows: pk.rows.length };
    const expect = {}; for (const [, , , , , , cc] of pk.rows) expect[cc || '?'] = (expect[cc || '?'] || 0) + 1;
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        const p = await ctx.newPage(); const errs = [];
        p.on('pageerror', e => errs.push(e.message));
        await p.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
        if (process.env.GAL_JS) await p.route(/heritage-enquete-photo-galeries\.js/, rt => rt.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(process.env.GAL_JS, 'utf8') })); // mesurer une autre version (avant / après)
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_EXT?.enquetePhotoGalleries && window.LCNDA_EXT?.grandsPacks && window.LCNDA_APP?.state?.csrf, null, { timeout: 30000 });
        const G = 'dialog[data-epg="vehicles"]';
        /* ⏱ l'ouverture, mesurée dans la page : premières images, liste des pays prête, plus longue tâche */
        const timedOpen = () => p.evaluate(() => new Promise(res => {
            const L = []; let po = null; try { po = new PerformanceObserver(l => l.getEntries().forEach(e => L.push(e.duration))); po.observe({ type: 'longtask', buffered: false }); } catch (_) {}
            const t0 = performance.now(); let first = 0, imgs = 0;
            const tick = () => {
                const d = document.querySelector('dialog[data-epg="vehicles"]');
                if (d && !first && d.querySelector('[data-epg-it] img')) first = performance.now() - t0;
                if (d && first && !imgs) { const im = [...d.querySelectorAll('[data-epg-it] img')].slice(0, 12); if (im.length && im.every(x => x.complete && x.naturalWidth)) imgs = performance.now() - t0; }
                const sel = d?.querySelector('[data-epg-where]');
                if (first && imgs && sel && !sel.disabled && sel.options.length > 2) { setTimeout(() => { po?.disconnect(); res({ firstCard: Math.round(first), firstImgs: Math.round(imgs), filtersReady: Math.round(performance.now() - t0), longest: Math.round(Math.max(0, ...L)), longSum: Math.round(L.reduce((a, b) => a + b, 0)) }); }, 50); return; }
                if (performance.now() - t0 > 60000) { po?.disconnect(); res({ timeout: true }); return; }
                requestAnimationFrame(tick);
            };
            window.LCNDA_EXT.enquetePhotoGalleries.open('vehicles'); requestAnimationFrame(tick);
        }));
        out.cold = await timedOpen();
        out.loadingSel = await p.evaluate(g => { const s = document.querySelector(`${g} [data-epg-where]`); return { disabled: s.disabled, n: s.options.length }; }, G);
        out.options = await p.evaluate(g => [...document.querySelectorAll(`${g} [data-epg-where] option`)].map(o => [o.value, o.textContent]), G);
        /* 🌍 filtrer */
        const shown = () => p.evaluate(g => { const d = document.querySelector(g); const t = d.querySelector('[data-epg-more]').textContent; const m = t.match(/\(([\d\s  ]+)\)/); const cards = d.querySelectorAll('[data-epg-it]').length; return { cards, total: m ? cards + Number(m[1].replace(/\D/g, '')) : Number((t.match(/[\d\s  ]+/) || ['0'])[0].replace(/\D/g, '')), names: [...d.querySelectorAll('.epg-name')].slice(0, 400).map(b => b.textContent) }; }, G);
        // (machine chargée : les cartes arrivent un peu après le clic ; on attend le nombre attendu, 10 s au plus, puis on lit ce qui est vraiment à l'écran)
        const shownFor = async keep => { const n = pk.rows.filter(keep).length; for (let i = 0; i < 100 && (await shown()).total !== n; i++) await sleep(100); return shown(); };
        const pick = async v => { try { await p.selectOption(`${G} [data-epg-where]`, v, { timeout: 3000 }); } catch (e) { if (!BENCH_ONLY) throw e; return { total: null, names: [] }; } await sleep(350); return shownFor(x => (v === 'cc:?' ? !x[6] : x[6] === v.slice(3))); };
        out.de = await pick('cc:de');
        out.dd = await pick('cc:dd');
        out.unknown = await pick('cc:?');
        await pick('cc:fr');
        await p.fill(`${G} [data-epg-q]`, 'mazaud'); await sleep(500);
        out.frMazaud = await shownFor(x => x[6] === 'fr' && /MAZAUD/.test(x[1]));
        await p.fill(`${G} [data-epg-q]`, ''); await sleep(500);
        await p.click(`${G} [data-epg-cat="auto"]`); await sleep(300);
        out.frAuto = await shownFor(x => x[6] === 'fr' && x[2] === 'auto');
        // 👁 Ce que je vois → 🔍 Détails : « Capote » (le texte de l'image en parle)
        await p.evaluate(g => { const d = document.querySelector(`${g} [data-epv]`); if (d) d.open = true; }, G); await sleep(300);
        const det = await p.$(`${G} [data-epv-detail="capote"]`);
        if (det) { await det.click(); await sleep(400); out.frAutoCapote = await shownFor(x => x[6] === 'fr' && x[2] === 'auto' && /capote/.test(x[8])); }
        out.selKept = await p.$eval(`${G} [data-epg-where]`, s => s.value);
        await p.evaluate(() => document.querySelectorAll('dialog[data-epg]').forEach(d => d.close())); await sleep(300);

        /* ⏱ seconde ouverture : le pack lu est gardé */
        out.warm = await timedOpen();
        await p.evaluate(() => document.querySelectorAll('dialog[data-epg]').forEach(d => d.close())); await sleep(200);
        /* un AUTRE pack installé (lcnda:installs-changed) : la galerie des véhicules n'est pas relue */
        await p.evaluate(() => window.dispatchEvent(new CustomEvent('lcnda:installs-changed'))); await sleep(600);
        out.afterOther = await timedOpen();
        /* ⏱ la frappe : 8 lettres, une toutes les 40 ms */
        const wantV = pk.rows.filter(x => /valombre/i.test(`${x[1]} ${x[5]}`)).length;
        out.typing = await p.evaluate(async ([g, want]) => {
            const d = document.querySelector(g), q = d.querySelector('[data-epg-q]'); const L = []; const po = new PerformanceObserver(l => l.getEntries().forEach(e => L.push(e.duration))); po.observe({ type: 'longtask' });
            const total = () => { const t = d.querySelector('[data-epg-more]').textContent, m = t.match(/\(([\d\s\u00a0\u202f]+)\)/), cards = d.querySelectorAll('[data-epg-it]').length; return m ? cards + Number(m[1].replace(/\D/g, '')) : Number((t.match(/[\d\s\u00a0\u202f]+/) || ['0'])[0].replace(/\D/g, '')); };
            const t0 = performance.now(); let busy = 0;
            for (const ch of 'valombre') { const a = performance.now(); q.value += ch; q.dispatchEvent(new Event('input', { bubbles: true })); busy += performance.now() - a; await new Promise(r => setTimeout(r, 40)); }
            const typed = performance.now() - t0;
            await new Promise(r => { const w = () => (total() === want || performance.now() - t0 > 10000 ? r() : setTimeout(w, 5)); w(); });
            const done = performance.now() - t0; po.disconnect(); return { inputHandlers: Math.round(busy), typed: Math.round(typed), untilResult: Math.round(done), longest: Math.round(Math.max(0, ...L)), ok: total() === want };
        }, [G, wantV]);
        await p.evaluate(() => document.querySelectorAll('dialog[data-epg]').forEach(d => d.close())); await sleep(200);
        /* 390 px, sombre */
        await p.setViewportSize({ width: 390, height: 844 }); await p.emulateMedia({ colorScheme: 'dark' }); await sleep(300);
        await p.evaluate(() => window.LCNDA_EXT.enquetePhotoGalleries.open('vehicles')); await p.waitForSelector(`${G} [data-epg-it]`); await sleep(400);
        out.narrow = await p.evaluate(g => { const d = document.querySelector(g), bad = [...d.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1); }).map(e => e.className || e.tagName).slice(0, 5);
            return { page: document.documentElement.scrollWidth <= window.innerWidth, dlg: d.scrollWidth <= d.clientWidth + 1, bad }; }, G);
        out.imgAttrs = await p.$eval(`${G} [data-epg-it] img`, im => ({ loading: im.getAttribute('loading'), decoding: im.getAttribute('decoding') }));
        out.errs = errs;
    } finally { await browser.close(); proc.kill(); }
    console.log(JSON.stringify({ packMo: out.packMo, rows: out.rows, cold: out.cold, warm: out.warm, afterOther: out.afterOther, typing: out.typing }));
    if (BENCH_ONLY) { console.log(JSON.stringify(out.options.slice(0, 20)), JSON.stringify({ de: out.de.total, dd: out.dd.total, unknown: out.unknown.total })); return; }
    // 1. les pays
    const opt = Object.fromEntries(out.options);
    assert.ok(!out.loadingSel.disabled && out.loadingSel.n > 2, 'la liste des pays est prête');
    assert.match(opt['cc:de'], /^Allemagne \(760\)$/, 'le pays et son nombre d’images');
    assert.match(opt['cc:dd'], /^Allemagne de l’Est \(RDA\) \(380\)$/, 'DD : son vrai nom, pas un second « Allemagne »');
    assert.match(opt['cc:su'], /^Union soviétique \(URSS\) \(380\)$/, 'SU : son vrai nom, pas « Russie »');
    assert.match(opt['cc:?'], /^Pays inconnu \(760\)$/, 'les images sans pays : dit honnêtement');
    const ccNames = out.options.filter(([v]) => /^cc:[a-z]{2}$/.test(v)).map(([, l]) => l.replace(/\s*\([\d\s  ]+\)$/, ''));
    assert.deepEqual(ccNames, [...ccNames].sort((a, b) => a.localeCompare(b, 'fr')), 'rangés par nom');
    assert.equal(new Set(ccNames).size, ccNames.length, 'aucun nom en double');
    assert.equal(out.options[0][0], '', '« Tous les pays » en premier');
    assert.equal(out.de.total, expect.de, 'Allemagne : toutes ses images, et elles seules');
    assert.equal(out.dd.total, expect.dd);
    assert.equal(out.unknown.total, expect['?'], 'Pays inconnu : les images sans pays');
    const frMaz = pk.rows.filter(x => x[6] === 'fr' && /MAZAUD/.test(x[1])).length, frAuto = pk.rows.filter(x => x[6] === 'fr' && x[2] === 'auto').length;
    assert.equal(out.frMazaud.total, frMaz, 'pays + recherche');
    assert.ok(out.frMazaud.names.every(n => n.startsWith('MAZAUD')));
    assert.equal(out.frAuto.total, frAuto, 'pays + sorte');
    if (out.frAutoCapote) { const n = pk.rows.filter(x => x[6] === 'fr' && x[2] === 'auto' && /capote/.test(x[8])).length; assert.equal(out.frAutoCapote.total, n, 'pays + sorte + 👁 Détails'); }
    assert.equal(out.selKept, 'cc:fr', 'le pays choisi reste choisi');
    // 2. la vitesse (larges marges : machine de test partagée)
    assert.ok(!out.cold.timeout && !out.warm.timeout && !out.afterOther.timeout, 'la galerie s’ouvre');
    assert.ok(out.warm.firstCard < 400, `seconde ouverture rapide (${out.warm.firstCard} ms)`);
    assert.ok(out.afterOther.firstCard < 400, `un autre pack installé : pas de relecture (${out.afterOther.firstCard} ms)`);
    assert.ok(out.cold.longest < 400, `aucune longue tâche pendant le chargement (${out.cold.longest} ms)`);
    assert.ok(out.typing.ok, 'la recherche trouve ses images');
    assert.ok(out.typing.inputHandlers < 40, `la frappe ne bloque pas (${out.typing.inputHandlers} ms)`);
    assert.deepEqual(out.imgAttrs, { loading: 'lazy', decoding: 'async' });
    // 3.
    assert.ok(out.narrow.page && out.narrow.dlg && !out.narrow.bad.length, '390 px : ' + JSON.stringify(out.narrow));
    assert.deepEqual(out.errs, [], 'aucune erreur JS');
    console.log('OK test-galeries-pays-vitesse');
})().catch(e => { console.error(e); process.exit(1); });
