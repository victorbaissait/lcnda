'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ✨ Trésors — 📐 · 📤 Envoyer vers… · ⤓ Télécharger… dans le ⋯ de CHAQUE trésor (assets/js/heritage-tresors-t3.js) :   node tests/test-tresors-t3.js
 * Un arbre d'essai de 7 générations (tests/tresors-design-seed.php ; Léa MAZAUD, vivante, au départ).
 *  - tous les trésors s'ouvrent, ont les trois boutons dans le ⋯ ; ce qui est reconnu (image, svg, text, rows, images, audio) est relevé
 *    (T3_REPORT=fichier.json : le relevé trésor par trésor) ;
 *  - 📤 : « Que veux-tu envoyer ? » puis le menu d'ext.sendTo ; ⤓ : ext.downloadMenu reçoit les données ; 📐 : le document de la
 *    mise en page (les textes d'un dessin en blocs modifiables ; une page à imprimer : titre + texte en blocs) ;
 *  - les vivants : leurs lignes retirées du texte, une image (canvas, photo) d'une page qui en nomme un ne part pas ;
 *  - en consultation : seulement ⤓ ; à 390 px en anglais et en thème sombre : le ⋯ traduit, rien ne déborde ; aucune erreur.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const appRoot = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-tresors-t3-')); fs.mkdirSync(path.join(tmp, 'media'));
const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
const ONLY = (process.env.T3_ONLY || '').split(',').filter(Boolean);
let failed = 0, count = 0;
const T0 = Date.now(); const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name, `(${Math.round((Date.now() - T0) / 1000)} s)`); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

(async () => {
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— Playwright ou PHP absent : sauté'); return finish(); }
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), path.join(__dirname, 'tresors-design-seed.php')], { cwd: appRoot, encoding: 'utf8', env });
    if (r.status !== 0 || !/ok$/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await pw.chromium.launch(), errors = [], mine = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 } });
        const watch = (page, tag) => {
            page.on('pageerror', e => { const s = `${tag} ${e.message}\n${e.stack || ''}`; errors.push(s); if (/tresors-t3/.test(e.stack || '')) mine.push(s); });
            page.on('dialog', d => { errors.push(`${tag} dialogue : ${d.message()}`); d.dismiss(); });
            page.on('console', m => { if (/tresorSvgTexts/.test(m.text())) mine.push(`${tag} ${m.text()}`); if (m.type() === 'error' && !/favicon|Failed to load resource|net::ERR/.test(m.text())) errors.push(`${tag} ${m.text()}`); });
        };
        const page = await ctx.newPage(); watch(page, '');
        const boot = async p => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.tresors && window.LCNDA_EXT.tresorPageTools && window.LCNDA_EXT.tresorFeatures?.length > 20, null, { timeout: 30000 });
            await p.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); window.LCNDA_APP.applyMenuOrder?.(); }); };
        await boot(page);
        const open = async (key, p = page) => {
            await p.keyboard.press('Escape').catch(() => {});
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            await p.evaluate(k => { window.__t3open = false; Promise.resolve(window.LCNDA_EXT.tresors.open(k)).then(() => { window.__t3open = true; }, () => { window.__t3open = true; }); }, key);
            await p.waitForFunction(k => window.__t3open && document.querySelector(`[data-tr-page="${k}"] [data-tr-body]`), key, { timeout: 20000 });
            await p.waitForTimeout(350);
        };
        const menuLabels = (p = page) => p.evaluate(() => [...document.querySelectorAll('.ui-actmenu .ui-actmenu-i')].filter(e => e.offsetParent).map(e => e.textContent.replace(/\s+/g, ' ').trim()));
        const openMore = async (p = page) => { await p.click('[data-tr-page] .page-header details.ui-ph-more > summary'); await p.waitForSelector('.ui-actmenu .ui-actmenu-i'); };
        const clickItem = async (re, p = page) => { await p.locator('.ui-actmenu .ui-actmenu-i:visible', { hasText: re }).first().click(); };
        const closeMenus = p => p.keyboard.press('Escape').then(() => p.waitForTimeout(80));
        // ⤓ : le menu commun vient d'un autre fichier ; s'il manque ici, une doublure qui garde les données reçues
        await page.evaluate(() => { const X = window.LCNDA_EXT; if (!X.downloadMenu) { X.__dlStub = true; X.downloadMenu = (a, get) => { window.__dl = Promise.resolve(get()); }; } });

        const report = {};
        await t('📐 📤 ⤓ dans le ⋯ de chaque trésor ; le contenu reconnu, trésor par trésor', async () => {
            const keys = (await page.evaluate(() => window.LCNDA_EXT.tresorFeatures.map(f => f.key))).filter(k => !ONLY.length || ONLY.includes(k));
            const noBtns = [], fails = [];
            for (const k of keys) {
                try { await open(k); } catch (e) { fails.push(`${k} : ${e.message.split('\n')[0]}`); continue; }
                const s = await page.evaluate(k => { const pg = document.querySelector(`[data-tr-page="${k}"]`), st = window.LCNDA_EXT.tresorToolsState(pg);
                    return { ...st, btns: ['layout', 'send', 'download'].filter(x => pg.querySelector(`.page-header details.ui-ph-more [data-t3-${x}]`)).length, own: typeof pg._trLayout === 'function' }; }, k);
                report[k] = { layout: s.layout, own: s.own, send: s.send, download: s.download, kinds: s.kinds };
                if (s.btns !== 3) noBtns.push(k);
            }
            if (process.env.T3_REPORT) fs.writeFileSync(process.env.T3_REPORT, JSON.stringify(report, null, 1));
            const n = Object.keys(report).length, L = Object.values(report).filter(x => x.layout).length, S = Object.values(report).filter(x => x.send).length;
            console.log(`  ${n} trésors : 📐 ${L}, 📤 ${S}, avec un 📐 à eux ${Object.values(report).filter(x => x.own).length}`);
            assert.deepEqual(noBtns, [], 'les trois boutons manquent');
            assert.deepEqual(fails, [], 'ne s’ouvrent pas');
            assert.ok(S >= n * 0.9, `📤 sur ${S}/${n}`);
            assert.deepEqual(mine, []);
        });
        const pickKey = (fn, pref = []) => pref.find(k => report[k] && fn(report[k])) || Object.keys(report).find(k => fn(report[k]));

        await t('📤 un dessin : « Que veux-tu envoyer ? » puis les outils qui reçoivent un dessin', async () => {
            const k = pickKey(x => x.kinds.includes('svg') && x.kinds.length > 1); assert.ok(k, 'un trésor avec un dessin');
            await open(k); await openMore();
            const labs = await menuLabels();
            assert.ok(labs.some(l => /Améliorer dans l’atelier de mise en page/.test(l)), labs.join(' | '));
            assert.ok(labs.some(l => /Envoyer vers/.test(l)) && labs.some(l => /Télécharger/.test(l)), labs.join(' | '));
            await clickItem(/Envoyer vers/); await page.waitForTimeout(250);
            const kinds = await menuLabels(); assert.ok(kinds.some(l => /Le dessin \(SVG\)/.test(l)) && kinds.some(l => /L’image \(PNG\)/.test(l)), kinds.join(' | '));
            await clickItem(/Le dessin \(SVG\)/); await page.waitForTimeout(600);
            const targets = await menuLabels(); assert.ok(targets.some(l => /Mise en page|Dessin vectoriel|site/i.test(l)), targets.join(' | '));
            await closeMenus(page);
        });
        await t('⤓ Télécharger : ext.downloadMenu reçoit {kind, …} ; un tableau sans les vivants', async () => {
            const k = pickKey(x => x.kinds.includes('rows')) || pickKey(x => x.kinds.includes('text')); await open(k);
            const kind = report[k].kinds.includes('rows') ? 'rows' : 'text';
            const p = await page.evaluate(async kind => { const r = await window.LCNDA_EXT.tresorPayload(document.querySelector('[data-tr-page]'), kind); return r && { kind: r.kind, n: (r.rows || []).length, html: r.html || JSON.stringify(r.rows) }; }, kind);
            assert.equal(p.kind, kind); assert.doesNotMatch(p.html, /Léa MAZAUD/);
            if (await page.evaluate(() => !!window.LCNDA_EXT.__dlStub)) {
                await openMore(); await clickItem(/Télécharger/); await page.waitForTimeout(200);
                if (await page.$('.ui-actmenu .ui-actmenu-i:visible')) await clickItem(kind === 'rows' ? /Le tableau/ : /Le texte/);
                const got = await page.evaluate(async () => { const r = await window.__dl; return r && r.kind; }); assert.equal(got, kind);
            } else { // le vrai menu commun (heritage-tresors-t4-formats.js) : les formats de la sorte reconnue
                await openMore(); await clickItem(/Télécharger/); await page.waitForTimeout(250);
                if ((await menuLabels()).some(l => /Le tableau|Le texte/.test(l))) await clickItem(kind === 'rows' ? /Le tableau/ : /Le texte/);
                await page.waitForTimeout(600);
                const labs = await menuLabels(); assert.ok(labs.some(l => kind === 'rows' ? /CSV|XLSX/.test(l) : /DOCX|TXT|ODT/.test(l)), labs.join(' | '));
                await closeMenus(page);
            }
        });
        await t('les vivants : retirés du texte ; une image d’une page qui en nomme un ne part pas', async () => {
            // une page qui nomme Léa MAZAUD (vivante, personne de départ)
            let k = null;
            for (const key of Object.keys(report).filter(x => report[x].kinds.includes('text'))) {
                await open(key);
                if (await page.evaluate(() => /Léa MAZAUD/.test(document.querySelector('[data-tr-body]').textContent))) { k = key; break; }
            }
            assert.ok(k, 'une page qui nomme la personne vivante');
            const r = await page.evaluate(async () => { const pg = document.querySelector('[data-tr-page]'), X = window.LCNDA_EXT, t = await X.tresorPayload(pg, 'text');
                const c = X.tresorContent(pg).map(x => x.kind), img = c.includes('image') && !document.querySelector('[data-tr-body] svg') ? await X.tresorPayload(pg, 'image') : 'skip';
                return { html: t.html, img: img === 'skip' ? 'skip' : img === null ? null : 'sent' }; });
            assert.doesNotMatch(r.html, /Léa MAZAUD/);
            assert.ok(r.img === 'skip' || r.img === null, `image ${r.img}`);
        });
        await t('📐 un dessin : l’image à son format et ses textes en blocs modifiables', async () => {
            const k = pickKey(x => x.kinds.includes('svg') && !x.own) || pickKey(x => x.kinds.includes('svg')); await open(k);
            const d = await page.evaluate(async () => { const K = window.LCNDA_EXT.layoutKit, o = K.openEditor; let got = null; K.openEditor = async x => { got = x.doc; };
                try { document.querySelector('[data-tr-page] [data-t3-layout]').click(); for (let i = 0; i < 60 && !got; i++) await new Promise(r => setTimeout(r, 100)); } finally { K.openEditor = o; }
                return got && { pages: got.pages.length, items: got.pages[0].items.map(i => i.type), text: got.pages.flatMap(p => p.items).filter(i => i.type === 'text').map(i => i.html.replace(/<[^>]+>/g, '')).join(' ') }; });
            assert.ok(d, 'le document de la mise en page');
            assert.ok(d.items.includes('frame'), JSON.stringify(d.items));
            assert.doesNotMatch(d.text, /Léa MAZAUD/);
            // les textes simples d'un dessin : des blocs ; un texte tourné reste dans l'image
            const sx = await page.evaluate(() => { const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200"><rect width="400" height="200" fill="#eee"/><text x="200" y="60" text-anchor="middle" font-size="30" fill="#7a2e2e">Famille MAZAUD</text><text x="20" y="150" font-size="14">1890 – 1950</text><text x="300" y="150" transform="rotate(30 300 150)">Tourné</text></svg>';
                const r = window.LCNDA_EXT.tresorSvgTexts('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg), 210, 105); if (!r) return null;
                const left = decodeURIComponent(escape(atob(r.src.split(',')[1]))); return { n: r.items.length, html: r.items.map(i => i.html).join(''), first: r.items[0], left }; });
            assert.equal(sx.n, 2); assert.match(sx.html, /Famille MAZAUD/); assert.match(sx.html, /text-align:center/);
            assert.doesNotMatch(sx.left, /Famille MAZAUD/); assert.match(sx.left, /Tourné/);
            assert.ok(Math.abs(sx.first.x + sx.first.w / 2 - 105) < 3 && sx.first.y > 5 && sx.first.y < 35, JSON.stringify(sx.first)); // centré comme dans le dessin
        });
        await t('📐 une page à imprimer sans 📐 à elle : titre et texte en blocs, dans le vrai atelier', async () => {
            const k = pickKey(x => x.layout && !x.own && !x.kinds.some(c => c === 'image' || c === 'svg') && x.kinds.includes('text'))
                || pickKey(x => x.layout && !x.own && x.kinds.includes('text')); assert.ok(k, 'une page à imprimer');
            await open(k); await openMore(); await clickItem(/Améliorer dans l’atelier/);
            await page.waitForSelector('.ly-top', { timeout: 15000 });
            const n = await page.evaluate(() => document.querySelectorAll('.ly-txt, [data-type="text"], .ly-item.is-text').length);
            assert.ok(n >= 1, `blocs de texte ${n}`);
            await page.keyboard.press('Escape'); await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        });
        await t('en consultation : seulement ⤓ Télécharger', async () => {
            const k = pickKey(x => x.layout && x.send);
            await page.evaluate(() => document.body.classList.add('is-kiosk'));
            try { await open(k);
                const s = await page.evaluate(() => { const pg = document.querySelector('[data-tr-page]'); window.LCNDA_EXT.tresorToolsState(pg); pg.querySelector('.page-header details.ui-ph-more > summary').click(); return ['layout', 'send', 'download'].map(x => !pg.querySelector(`[data-t3-${x}]`).hidden); });
                await closeMenus(page);
                assert.deepEqual(s, [false, false, true]);
            } finally { await page.evaluate(() => document.body.classList.remove('is-kiosk')); }
        });
        await t('390 px, anglais, thème sombre : le ⋯ traduit, rien ne déborde', async () => {
            const c2 = await browser.newContext({ viewport: { width: 390, height: 844 } }), p2 = await c2.newPage(); watch(p2, '[390 en]');
            await p2.addInitScript(() => { try { localStorage.setItem('lcnda-langue', 'en'); } catch (_) {} });
            await boot(p2);
            await p2.evaluate(() => { const d = window.LCNDA_APP.readDesignSettings(); d.preset = 'dark'; localStorage.setItem('genealogie-design', JSON.stringify(d)); window.LCNDA_APP.applyDesign(); });
            const k = pickKey(x => x.layout && x.send && x.kinds.includes('svg')) || pickKey(x => x.layout && x.send);
            await open(k, p2); await openMore(p2);
            const labs = await menuLabels(p2);
            assert.ok(labs.some(l => /Improve in the layout studio/.test(l)) && labs.some(l => /Send to/.test(l)), labs.join(' | '));
            await clickItem(/Send to/, p2); await p2.waitForTimeout(250);
            const ov = await p2.evaluate(() => ({ scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth, menu: [...document.querySelectorAll('.ui-actmenu')].map(m => { const b = m.getBoundingClientRect(); return b.left >= -1 && b.right <= 391; }) }));
            assert.equal(ov.scroll, 0); assert.ok(ov.menu.every(Boolean), JSON.stringify(ov));
            const bg = await p2.evaluate(() => getComputedStyle(document.querySelector('.ui-actmenu') || document.body).backgroundColor);
            const lum = c => { const [r, g, b] = (c.match(/[\d.]+/g) || []).map(Number); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
            assert.ok(lum(bg) < 0.4, `menu ${bg}`);
            await c2.close();
        });
        await t('aucune erreur venue de ce fichier ; aucune erreur dans les pages essayées', () => {
            assert.deepEqual(mine, []);
            if (errors.length) console.log('  (erreurs des trésors eux-mêmes :)\n  ' + [...new Set(errors)].slice(0, 15).join('\n  '));
            assert.deepEqual(errors, []);
        });
    } finally { await browser.close(); srv.kill(); }
    finish();
})();
function finish() { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} console.log(`${failed ? '✗' : '✓'} trésors 📐 📤 ⤓ : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
