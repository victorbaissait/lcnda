'use strict';
/**
 * 🖌 Carte à dessiner : la place des panneaux d'outil (🧾 table des entités…), « Place : ▾ » (heritage-carte-libre-sig-ui.js, layoutDock ;
 * assets/css/carte-libre-sig.css) :
 *     node tests/test-carte-libre-dock-place.js
 *  · 1440 px, « Automatique » → à côté : la carte et la table tiennent ensemble dans l'écran, sans défiler ; un clic sur la carte
 *    choisit la bonne ligne (le SVG a changé de taille : les coordonnées suivent) ; tri et recherche marchent ;
 *  · « En dessous » : comme avant ; le choix est retenu (genealogie-carte-libre-dock-place), même après rechargement ;
 *  · « Tiroir » : par-dessus le bas de la carte ;
 *  · 390 px, thème sombre : tiroir automatique, rien ne déborde, la poignée replie et ouvre (clic, Entrée), ↑ et le glisser l'agrandissent ;
 *  · aucune erreur JavaScript, ni confirm / alert.
 * Serveur PHP de l'essai : port 20963.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const PORT = 20963;
let failed = 0, n = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

const php = (() => { const r = spawnSync('php', ['-v'], {encoding: 'utf8'}); return r.status === 0 ? 'php' : null; })();
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1'});
const SEED = 'require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; $pdo = db();'
    + ' $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,\'deceased\')")->execute(["Jean", "MAZAUD", "male"]); echo "ok";';
const BASE = {view: {bbox: [1.18, 45.76, 1.42, 45.92], width: 900, height: 620, lock: false}, layers: [
    {id: 'pp', type: 'source', name: 'Actes', data: {type: 'FeatureCollection', features: [
        ['Jean MAZAUD', 'tisserand', 1770, 1.24, 45.82], ['Marie LACOMBE', 'tisserand', 1810, 1.27, 45.85], ['Louis DURAND', 'meunier', 1790, 1.33, 45.84], ['Rose VALOMBRE', 'tisserand', 1795, 1.36, 45.80], ['Paul MAZAUD', 'laboureur', 1830, 1.25, 45.88]]
        .map(([name, m, y, lon, lat]) => ({type: 'Feature', geometry: {type: 'Point', coordinates: [lon, lat]}, properties: {name, 'métier': m, 'année': y}}))}, style: {role: 'land', pointSize: 5, labels: true}, visible: true}]};

(async () => {
    if (!php) { console.log('… pas de PHP : essai sauté'); return; }
    let chromium; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { console.log('… pas de Playwright : essai sauté'); return; } }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-dock-'));
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(php, ['-r', SEED], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (r.status !== 0 || !/ok$/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
    const base = `http://127.0.0.1:${PORT}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${PORT}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch();
    const errors = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|tile|ERR_FAILED/i.test(m.text())) errors.push('console : ' + m.text()); }); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const newCtx = async o => { const c = await browser.newContext(o); await c.route(u => !String(u).startsWith(base), rt => rt.abort()); return c; };
    const ready = async p => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.carteLibre && window.LCNDA_EXT?.carteLibreSigUi?.dock, null, {timeout: 40000}); await p.waitForTimeout(300); };
    const until = (p, fn, arg, what, timeout = 20000) => p.waitForFunction(fn, arg, {timeout}).catch(() => { throw new Error('attente : ' + what); });
    const openBase = async p => { await p.evaluate(b => { const C = window.LCNDA_EXT.carteLibre; C.open(C.normalize(JSON.parse(JSON.stringify(b)))); }, BASE); await p.waitForSelector('dialog.cl-tool[open] [data-cl-map] svg', {timeout: 20000}); };
    const openTable = async p => { await p.evaluate(() => { const T = window.LCNDA_EXT.carteLibre.current(); T.select('pp'); window.LCNDA_EXT.carteLibreSigUi.openTable(T); }); await p.waitForSelector('.sig-dock .sig-table tbody tr'); await p.waitForTimeout(250); };
    /** les boîtes à l'écran : la carte, le panneau, la fenêtre */
    const boxes = p => p.evaluate(() => { const R = e => { const b = e.getBoundingClientRect(); return {l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height}; };
        const cv = document.querySelector('dialog.cl-tool main.cl-canvas'), d = document.querySelector('.sig-dock');
        return {map: R(document.querySelector('dialog.cl-tool [data-cl-map]')), dock: R(d), W: innerWidth, H: innerHeight, place: d.dataset.place, sel: d.querySelector('[data-sig-place]').value,
            pos: getComputedStyle(d).position, canvasScroll: cv.scrollHeight - cv.clientHeight, pageX: document.documentElement.scrollWidth - innerWidth}; });
    /** le tour de la carte et le bas de la fenêtre : luminance (0 à 1) du fond de main.cl-canvas (le premier fond non transparent en remontant),
     *  et l'écart entre le bas de .cl-body et le bas du contenu de la fenêtre (une « bande vide » dessous : .cl-body de colis.css, max-height 70vh) */
    const chrome = p => p.evaluate(() => { const d = document.querySelector('dialog.cl-tool'), body = d.querySelector('.cl-body');
        let e = d.querySelector('main.cl-canvas'), c = 'rgba(0, 0, 0, 0)'; while (e) { c = getComputedStyle(e).backgroundColor; if (!/^rgba\(.*,\s*0\)$|^transparent$/.test(c)) break; e = e.parentElement; }
        const [r, g, b] = (c.match(/[\d.]+/g) || [255, 255, 255]).slice(0, 3).map(Number).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
        const dr = d.getBoundingClientRect(), contentBottom = dr.top + d.clientTop + d.clientHeight;
        return {bg: c, lum: .2126 * r + .7152 * g + .0722 * b, band: contentBottom - body.getBoundingClientRect().bottom}; });
    /** l'endroit [lon, lat] de la carte → l'écran, par le SVG tel qu'il est dessiné maintenant */
    const scr = (p, ll) => p.evaluate(([lon, lat]) => { const C = window.LCNDA_EXT.carteLibre, s = C.current().spec(), q = C.project(s.view.bbox, s.view.width, s.view.height, s.view.projection).p(lon, lat), m = document.querySelector('dialog.cl-tool [data-cl-map] svg').getScreenCTM(), r = new DOMPoint(q[0], q[1]).matrixTransform(m); return [r.x, r.y]; }, ll);
    try {
        const ctx = await newCtx({viewport: {width: 1440, height: 900}}); let p = await ctx.newPage(); watch(p); await ready(p);
        await p.evaluate(() => { try { localStorage.removeItem('genealogie-carte-libre-dock-place'); } catch (_) {} });
        await openBase(p);
        await t('1440 px, « Automatique » : la table à côté de la carte, les deux dans l’écran sans défiler', async () => {
            await openTable(p); const b = await boxes(p);
            assert.equal(b.sel, 'auto', 'Automatique par défaut'); assert.equal(b.place, 'cote', 'à côté sur grand écran');
            assert.ok(await p.evaluate(() => document.querySelector('dialog.cl-tool').classList.contains('sig-place-cote')), 'classe de place');
            assert.ok(b.dock.l >= b.map.r - 1, `le panneau est à droite de la carte (${Math.round(b.dock.l)} ≥ ${Math.round(b.map.r)})`);
            assert.ok(b.dock.w >= 280 && b.dock.w <= 420, 'environ 340 px de large : ' + Math.round(b.dock.w));
            for (const [k, x] of [['carte', b.map], ['table', b.dock]]) assert.ok(x.t >= 0 && x.b <= b.H + 1 && x.l >= 0 && x.r <= b.W + 1, `${k} dans l’écran : ${JSON.stringify(x)}`);
            assert.ok(b.canvasScroll <= 2, 'rien à faire défiler pour voir la carte : ' + b.canvasScroll); assert.ok(b.pageX <= 1, 'pas de défilement en largeur');
            assert.ok(b.map.w > 300, 'la carte garde de la place : ' + Math.round(b.map.w));
            const ch = await chrome(p); assert.ok(Math.abs(ch.band) <= 3, 'pas de bande vide sous la carte (bas de .cl-body = bas de la fenêtre) : ' + ch.band);
        });
        await t('1440 px, à côté : un clic sur la carte choisit la bonne ligne (coordonnées justes après le changement de taille) ; tri et recherche', async () => {
            const b = await boxes(p), [x, y] = await scr(p, [1.33, 45.84]);
            assert.ok(x > b.map.l && x < b.map.r && y > b.map.t && y < b.map.b, 'le lieu de Louis DURAND est dans la carte visible');
            await p.mouse.click(x, y); await until(p, () => document.querySelectorAll('.sig-dock tbody tr.is-sel').length === 1, null, 'clic sur la carte → une ligne');
            assert.match(await p.textContent('.sig-dock tbody tr.is-sel'), /Louis DURAND/);
            const [x2, y2] = await scr(p, [1.36, 45.80]); await p.mouse.click(x2, y2); await until(p, () => /Rose VALOMBRE/.test(document.querySelector('.sig-dock tbody tr.is-sel')?.textContent || ''), null, 'autre clic → Rose VALOMBRE');
            assert.equal(await p.locator('.cl-tool .sig-over .sig-hl').count(), 1, 'surligné sur la carte');
            await p.click('.sig-dock [data-sig-sort="année"]'); assert.equal(await p.textContent('.sig-dock tbody tr:first-child td:nth-child(2)'), 'Jean MAZAUD', 'tri');
            await p.fill('.sig-dock [data-sig-tfind]', 'meunier'); await until(p, () => document.querySelectorAll('.sig-dock tbody tr').length === 1, null, 'recherche');
            await p.fill('.sig-dock [data-sig-tfind]', '');
        });
        await t('« En dessous » : comme avant ; le choix est retenu (fermer, rouvrir, nouvelle page) ; « Tiroir » par-dessus le bas de la carte', async () => {
            await p.selectOption('.sig-dock [data-sig-place]', 'dessous'); await p.waitForTimeout(150);
            let b = await boxes(p); assert.equal(b.place, 'dessous'); assert.ok(b.dock.t >= b.map.b - 1, 'le panneau est sous la carte'); assert.equal(b.pos, 'static');
            let ch = await chrome(p); assert.ok(Math.abs(ch.band) <= 3, 'en dessous : pas de bande vide sous .cl-body : ' + ch.band);
            assert.equal(await p.evaluate(() => localStorage.getItem('genealogie-carte-libre-dock-place')), 'dessous', 'retenu');
            await p.click('.sig-dock [data-sig-close]'); assert.equal(await p.evaluate(() => document.querySelector('dialog.cl-tool').className.includes('sig-place-')), false, 'plus de place une fois fermé');
            await openTable(p); b = await boxes(p); assert.equal(b.sel, 'dessous'); assert.equal(b.place, 'dessous');
            p = await ctx.newPage(); watch(p); await ready(p); await openBase(p); await openTable(p); b = await boxes(p); assert.equal(b.sel, 'dessous', 'retenu dans une nouvelle page (même navigateur)');
            await p.selectOption('.sig-dock [data-sig-place]', 'tiroir'); await p.waitForTimeout(150); b = await boxes(p);
            assert.equal(b.place, 'tiroir'); assert.equal(b.pos, 'fixed'); assert.ok(Math.abs(b.dock.b - b.H) <= 1, 'collé en bas');
            ch = await chrome(p); assert.ok(Math.abs(ch.band) <= 3, 'tiroir : pas de bande vide sous .cl-body : ' + ch.band);
            assert.ok(b.dock.t < b.map.b, 'par-dessus le bas de la carte'); assert.ok(b.dock.h > b.H * .3 && b.dock.h < b.H * .5, 'environ 40 % de haut : ' + Math.round(b.dock.h));
            const [x, y] = await scr(p, [1.27, 45.85]); await p.mouse.click(x, y); await until(p, () => /Marie LACOMBE/.test(document.querySelector('.sig-dock tbody tr.is-sel')?.textContent || ''), null, 'tiroir : clic sur la carte → ligne');
            await p.selectOption('.sig-dock [data-sig-place]', 'auto'); await p.waitForTimeout(150); assert.equal((await boxes(p)).place, 'cote', 'retour à Automatique');
            await p.click('.sig-dock [data-sig-close]');
        });
        await ctx.close();
        await t('390 px, thème sombre : tiroir automatique, rien ne déborde ; la poignée replie et ouvre (clic, Entrée), ↑ et le glisser l’agrandissent', async () => {
            const c3 = await newCtx({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, colorScheme: 'dark'}), q = await c3.newPage(); watch(q); await ready(q);
            try {
                await q.evaluate(() => { document.documentElement.dataset.theme = 'dark'; try { localStorage.removeItem('genealogie-carte-libre-dock-place'); } catch (_) {} });
                await openBase(q);
                const ch = await chrome(q); assert.ok(ch.lum < .1, 'thème sombre : le tour de la carte est sombre (' + ch.bg + ', luminance ' + ch.lum.toFixed(3) + ')');
                assert.ok(Math.abs(ch.band) <= 3, '390 px : pas de bande vide sous .cl-body : ' + ch.band);
                await openTable(q); let b = await boxes(q);
                assert.equal(b.sel, 'auto'); assert.equal(b.place, 'tiroir', 'tiroir sur téléphone');
                const ch2 = await chrome(q); assert.ok(ch2.lum < .1 && Math.abs(ch2.band) <= 3, 'tiroir sombre : tour sombre, pas de bande : ' + JSON.stringify(ch2)); assert.equal(b.pos, 'fixed');
                assert.ok(b.dock.l >= -1 && b.dock.r <= b.W + 1, 'le tiroir tient en largeur : ' + JSON.stringify(b.dock)); assert.ok(b.pageX <= 1, 'pas de défilement en largeur');
                const over = await q.evaluate(() => [...document.querySelectorAll('.sig-dock, .sig-dock-h, .sig-dock-b')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.className));
                assert.deepEqual(over, [], 'rien ne déborde dans le tiroir');
                assert.ok(b.dock.h > b.H * .3 && b.dock.h < b.H * .5, 'environ 40 % : ' + Math.round(b.dock.h));
                assert.notEqual(await q.evaluate(() => getComputedStyle(document.querySelector('.sig-dock')).backgroundColor), 'rgb(255, 255, 255)', 'tiroir sombre');
                assert.ok(await q.isVisible('.sig-dock [data-sig-grip]'), 'poignée visible');
                await q.click('.sig-dock [data-sig-grip]'); await q.waitForTimeout(100); b = await boxes(q);
                assert.ok(b.dock.h < 130, 'replié : juste l’en-tête (' + Math.round(b.dock.h) + ')'); assert.equal(await q.getAttribute('.sig-dock [data-sig-grip]', 'aria-expanded'), 'false');
                assert.ok(!(await q.isVisible('.sig-dock .sig-table')), 'la table est cachée');
                await q.focus('.sig-dock [data-sig-grip]'); await q.keyboard.press('Enter'); await q.waitForTimeout(100); b = await boxes(q);
                assert.equal(await q.getAttribute('.sig-dock [data-sig-grip]', 'aria-expanded'), 'true', 'Entrée rouvre'); assert.ok(b.dock.h > b.H * .3, 'rouvert');
                const h0 = b.dock.h; await q.keyboard.press('ArrowUp'); await q.waitForTimeout(100); const h1 = (await boxes(q)).dock.h; assert.ok(h1 > h0 + 20, `↑ agrandit (${Math.round(h0)} → ${Math.round(h1)})`);
                const g = await q.evaluate(() => { const r = document.querySelector('.sig-dock [data-sig-grip]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
                await q.mouse.move(g[0], g[1]); await q.mouse.down(); await q.mouse.move(g[0], g[1] - 60, {steps: 6}); await q.mouse.move(g[0], g[1] - 120, {steps: 6}); await q.mouse.up(); await q.waitForTimeout(100);
                const h2 = (await boxes(q)).dock.h; assert.ok(h2 > h1 + 80, `le glisser agrandit (${Math.round(h1)} → ${Math.round(h2)})`);
                assert.equal(await q.getAttribute('.sig-dock [data-sig-grip]', 'aria-expanded'), 'true', 'un glisser ne replie pas');
                assert.ok((await boxes(q)).pageX <= 1, 'toujours pas de débordement');
                await q.selectOption('.sig-dock [data-sig-place]', 'dessous'); await q.waitForTimeout(150); b = await boxes(q); assert.equal(b.place, 'dessous'); assert.ok(b.pageX <= 1, 'en dessous à 390 px : pas de débordement');
                await q.click('.sig-dock [data-sig-close]');
            } finally { await c3.close(); }
        });
        await t('aucune erreur JavaScript, ni confirm / alert', () => { assert.deepEqual(errors, []); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
    console.log(failed ? `${failed} essai(s) en échec sur ${n + failed}` : `🖌 Carte à dessiner, place des panneaux : ${n} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
