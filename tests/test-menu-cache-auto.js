/**
 * 👁 Affichage de la barre de menu (maquette docs/design/menu-cache-auto.html, assets/js/app-menu-cache.js) :
 *  au départ toujours visible ; « Se cache toute seule » : partie, la souris en haut la fait revenir après le délai, elle repart
 *  quand la souris s'en va ; Tab la fait revenir ; un menu ou une fenêtre ouverts depuis elle la gardent ; Échap et Alt ;
 *  « Se cache quand on fait défiler » ; la languette « ▾ menu » ; « Réduire les animations » : d'un coup ; « ↶ Annuler » ;
 *  390 px au doigt ; mode consultation : toujours visible ; aucune erreur.
 * Lancer : node tests/test-menu-cache-auto.js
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
    const boot = async pg => { await pg.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.menuCache, null, {timeout: 60000}); await pg.waitForTimeout(500); };
    await p.goto(base, {timeout: 120000}); await boot(p);
    const noError = () => assert.deepEqual(errors.splice(0), [], 'aucune erreur JavaScript');
    const KEY = 'genealogie-menu-affichage';
    /** où est la barre : son haut et son bas, l'état du module, la hauteur laissée à la page */
    const st = (pg = p) => pg.evaluate(() => { const b = document.querySelector('.topbar').getBoundingClientRect(), w = document.getElementById('workspace').getBoundingClientRect();
        return {...window.LCNDA_EXT.menuCache.state(), top: Math.round(b.top), bottom: Math.round(b.bottom), wsTop: Math.round(w.top), on: document.documentElement.classList.contains('mc-on'),
            pos: getComputedStyle(document.querySelector('.topbar')).position, rows: getComputedStyle(document.getElementById('app')).gridTemplateRows}; });
    /** la barre revenue, une fois sa glissade finie (elle dure plus longtemps sur une machine chargée) : 3 s au plus, puis l'état tel qu'il est */
    const posee = async (pg = p) => { let s = await st(pg); for (let i = 0; i < 60 && (s.hidden || s.top + 0 !== 0); i++) { await pg.waitForTimeout(50); s = await st(pg); } return s; };
    const openMenus = async (pg = p) => { await pg.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'nav_menus'; A.setModule('maintenance'); });
        await pg.waitForFunction(() => { const b = document.getElementById('lc-mcache-host'); return b && b.checkVisibility(); }, null, {timeout: 20000}); await pg.waitForTimeout(300); };
    const lastToast = (pg = p) => pg.evaluate(() => [...document.querySelectorAll('.toast')].map(t => t.textContent.trim()).pop() || '');
    const pickMode = async (m, pg = p) => { await pg.locator(`#lc-mcache-host input[name="mc_mode"][value="${m}"]`).check(); await pg.waitForTimeout(450); };
    const setPrefs = async (o, pg = p) => { await pg.evaluate(o => window.LCNDA_EXT.menuCache.save({...window.LCNDA_EXT.menuCache.read(), ...o}), o); await pg.waitForTimeout(350); };

    await t('Au départ : toujours visible (rien ne change)', async () => {
        const s = await st();
        assert.strictEqual(s.on, false); assert.strictEqual(s.hidden, false);
        assert.notStrictEqual(s.pos, 'fixed'); assert.strictEqual(s.top, 0);
        assert.match(s.rows, /^76px /, s.rows);
        assert.strictEqual(await p.evaluate(k => localStorage.getItem(k), KEY), null);
        noError();
    });
    await t('Réglages → Menu : « 👁 Affichage de la barre », trois choix, réglages avancés', async () => {
        await openMenus();
        const r = await p.evaluate(() => { const b = document.getElementById('lc-mcache-host');
            return {h: b.querySelector('h3').textContent, modes: [...b.querySelectorAll('[name="mc_mode"]')].map(i => i.value + (i.checked ? '*' : '')), pros: [...b.querySelectorAll('.mc-pro')].map(x => x.textContent),
                sum: b.querySelector('summary').textContent, din: b.querySelector('[data-mc-range="din"]').value, dout: b.querySelector('[data-mc-range="dout"]').value, zone: b.querySelector('[data-mc-zone]').value,
                flags: Object.fromEntries([...b.querySelectorAll('[data-mc-flag]')].map(c => [c.dataset.mcFlag, c.checked])), out: b.querySelector('[data-mc-out="din"]').textContent}; });
        assert.match(r.h, /Affichage de la barre/);
        assert.deepEqual(r.modes, ['fixe*', 'auto', 'scroll']);
        assert.ok(r.pros.every(x => /^✓ .+ · ✗ /.test(x)), r.pros.join(' | '));
        assert.match(r.sum, /Réglages avancés/);
        assert.deepEqual([r.din, r.dout, r.zone, r.out], ['200', '800', '14', '0,2 s']);
        assert.deepEqual(r.flags, {tab: true, keys: true, home: false, touch: true, show: false});
        noError();
    });
    await t('« Se cache toute seule » : message avec « ↶ Annuler », la page prend la place ; ↶ Annuler remet comme avant', async () => {
        await p.mouse.move(640, 600);
        await pickMode('auto');
        assert.match(await lastToast(), /La barre de menu se cache toute seule\./);
        assert.match(await lastToast(), /↶ Annuler/);
        assert.strictEqual(await p.evaluate(k => localStorage.getItem(k), KEY), '{"mode":"auto"}');
        let s = await st();
        assert.strictEqual(s.on, true); assert.strictEqual(s.hidden, true); assert.strictEqual(s.pos, 'fixed');
        assert.ok(s.bottom <= 0, 'partie vers le haut : ' + s.bottom);
        assert.strictEqual(s.wsTop, 0, 'la page prend la place libérée');
        assert.strictEqual(await p.evaluate(() => getComputedStyle(document.querySelector('.topbar')).display), 'grid', 'jamais display:none');
        await p.locator('.toast button', {hasText: '↶ Annuler'}).last().click(); await p.waitForTimeout(450);
        s = await st();
        assert.strictEqual(s.on, false); assert.strictEqual(s.top, 0);
        assert.strictEqual(await p.evaluate(k => localStorage.getItem(k), KEY), null);
        assert.strictEqual(await p.locator('#lc-mcache-host input[value="fixe"]').isChecked(), true);
        await pickMode('auto');
        assert.strictEqual((await st()).hidden, true);
        noError();
    });
    await t('La souris en haut : elle revient après le délai (0,2 s), reste dessus, repart 0,8 s après', async () => {
        await p.mouse.move(640, 500); await p.mouse.move(640, 4, {steps: 4});
        await p.waitForTimeout(60);
        assert.strictEqual((await st()).hidden, true, 'pas avant le délai');
        await p.waitForTimeout(600); // 0,2 s de délai + 0,22 s pour glisser
        let s = await st();
        assert.strictEqual(s.hidden, false, 'revenue'); assert.strictEqual(s.top, 0);
        assert.strictEqual(s.wsTop, 0, 'par-dessus la page : rien ne saute');
        await p.mouse.move(640, 40, {steps: 3}); await p.waitForTimeout(1200);
        assert.strictEqual((await st()).hidden, false, 'reste tant que la souris est dessus');
        await p.mouse.move(640, 500, {steps: 3}); await p.waitForTimeout(350);
        assert.strictEqual((await st()).hidden, false, 'pas tout de suite');
        await p.waitForTimeout(900);
        assert.strictEqual((await st()).hidden, true, 'repartie');
        noError();
    });
    await t('Tab : la barre revient au clavier, et repart quand le clavier la quitte', async () => {
        await p.mouse.move(640, 600);
        // le point de départ du clavier : tout au début de la page, juste avant la barre
        await p.evaluate(() => { const b = document.createElement('button'); b.id = 'mc-depart'; b.textContent = 'départ'; b.style.cssText = 'position:fixed;left:0;bottom:0'; document.body.prepend(b); b.focus(); });
        let inBar = false;
        for (let i = 0; i < 6 && !inBar; i++) { await p.keyboard.press('Tab'); inBar = await p.evaluate(() => !!document.activeElement?.closest('.topbar')); }
        assert.ok(inBar, 'Tab atteint la barre cachée');
        await p.evaluate(() => document.getElementById('mc-depart').remove());
        await p.waitForTimeout(100);
        assert.strictEqual((await st()).hidden, false, 'revenue au clavier');
        await p.waitForTimeout(1200);
        assert.strictEqual((await st()).hidden, false, 'reste tant que le clavier y est');
        await p.evaluate(() => document.querySelector('#workspace [name="mc_mode"]').focus());
        await p.waitForTimeout(1200);
        assert.strictEqual((await st()).hidden, true, 'repartie');
        noError();
    });
    await t('Un menu ou une fenêtre ouverts depuis la barre la gardent', async () => {
        // un sous-menu de la barre (aria-expanded) : elle reste
        await p.mouse.move(640, 4, {steps: 3}); await p.waitForTimeout(450);
        assert.strictEqual((await st()).hidden, false);
        await p.evaluate(() => { const b = document.createElement('details'); b.id = 'mc-essai'; b.open = true; b.innerHTML = '<summary>Essai</summary><p>sous-menu</p>'; document.querySelector('.topbar-meta, .topbar').append(b); });
        await p.mouse.move(640, 600, {steps: 3}); await p.waitForTimeout(1500);
        assert.strictEqual((await st()).hidden, false, 'sous-menu ouvert : elle reste');
        await p.evaluate(() => document.getElementById('mc-essai').remove()); await p.waitForTimeout(900);
        assert.strictEqual((await st()).hidden, true, 'sous-menu fermé : elle repart');
        // la fenêtre « ＋ Ajouter un onglet » ouverte depuis le ＋ de la barre
        await p.mouse.move(640, 4, {steps: 3}); await p.waitForTimeout(450);
        const plus = p.locator('.topbar .nav-add-tab').first();
        assert.ok(await plus.count(), 'le ＋ du menu');
        await plus.scrollIntoViewIfNeeded(); await plus.click(); await p.waitForTimeout(400);
        assert.ok(await p.evaluate(() => !!document.querySelector('dialog[open]')), 'la fenêtre est ouverte');
        await p.mouse.move(640, 700, {steps: 3}); await p.waitForTimeout(1600);
        assert.strictEqual((await st()).hidden, false, 'fenêtre ouverte depuis la barre : elle reste');
        await p.keyboard.press('Escape'); await p.waitForTimeout(300);
        assert.ok(await p.evaluate(() => !document.querySelector('dialog[open]')), 'fenêtre fermée');
        await p.mouse.click(700, 600); await p.waitForTimeout(1300);
        assert.strictEqual((await st()).hidden, true, 'repartie après');
        noError();
    });
    await t('Échap et Alt la font revenir ; réglage éteint : rien', async () => {
        await p.mouse.move(640, 600);
        await p.keyboard.press('Escape'); await p.waitForTimeout(150);
        assert.strictEqual((await st()).hidden, false, 'Échap');
        await p.waitForTimeout(3300);
        assert.strictEqual((await st()).hidden, true, 'repartie après Échap');
        await p.keyboard.press('Alt'); await p.waitForTimeout(150);
        assert.strictEqual((await st()).hidden, false, 'Alt');
        await p.keyboard.press('Alt'); await p.waitForTimeout(150);
        assert.strictEqual((await st()).hidden, true, 'Alt encore : repartie');
        await p.keyboard.press('Alt+KeyX'); await p.waitForTimeout(150);
        assert.strictEqual((await st()).hidden, true, 'Alt + une autre touche : rien');
        await setPrefs({keys: false});
        await p.keyboard.press('Escape'); await p.keyboard.press('Alt'); await p.waitForTimeout(250);
        assert.strictEqual((await st()).hidden, true, 'réglage éteint');
        await setPrefs({keys: true});
        noError();
    });
    await t('La languette « ▾ menu » : visible quand elle est cachée, un clic la fait revenir ; éteinte : absente', async () => {
        await p.mouse.move(640, 600);
        const box = await p.locator('.mc-tab').boundingBox();
        assert.ok(box && box.y === 0 && Math.abs(box.x + box.width / 2 - 640) < 2, 'en haut au milieu : ' + JSON.stringify(box));
        assert.match(await p.locator('.mc-tab').textContent(), /▾ menu/);
        await p.locator('.mc-tab').click(); await p.waitForTimeout(150);
        assert.strictEqual((await st()).hidden, false, 'revenue');
        assert.strictEqual(await p.locator('.mc-tab').isVisible(), false, 'la languette s’efface');
        await p.mouse.move(640, 600, {steps: 3}); await p.waitForTimeout(3300);
        assert.strictEqual((await st()).hidden, true);
        await setPrefs({tab: false});
        assert.strictEqual(await p.locator('.mc-tab').isVisible(), false, 'éteinte');
        await setPrefs({tab: true, show: true, zone: 30});
        const z = await p.evaluate(() => { const e = document.querySelector('.mc-zone'), cs = getComputedStyle(e); return {h: Math.round(e.getBoundingClientRect().height), bg: cs.backgroundImage}; });
        assert.strictEqual(z.h, 30); assert.match(z.bg, /repeating-linear-gradient/, 'zone montrée');
        await setPrefs({show: false, zone: 14});
        noError();
    });
    await t('Toujours visible sur l’accueil (réglage) ; mode consultation : toujours visible', async () => {
        await setPrefs({home: true});
        await p.evaluate(() => window.LCNDA_APP.setModule('dashboard')); await p.waitForTimeout(600);
        assert.strictEqual((await st()).on, false, 'accueil : toujours visible');
        await p.evaluate(() => window.LCNDA_APP.setModule('listes')); await p.waitForTimeout(600);
        assert.strictEqual((await st()).hidden, true, 'ailleurs : cachée');
        await setPrefs({home: false});
        await p.evaluate(() => document.body.classList.add('is-kiosk')); await p.waitForTimeout(300);
        let s = await st();
        assert.strictEqual(s.on, false, 'consultation : toujours visible'); assert.strictEqual(s.top, 0);
        await p.evaluate(() => document.body.classList.remove('is-kiosk')); await p.waitForTimeout(300);
        assert.strictEqual((await st()).hidden, true, 'hors consultation : reprend');
        noError();
    });
    await t('Réduire les animations : elle apparaît d’un coup', async () => {
        const dur = () => p.evaluate(() => getComputedStyle(document.querySelector('.topbar')).transitionDuration);
        assert.match(await dur(), /0\.22s/, 'glisse normalement');
        await p.emulateMedia({reducedMotion: 'reduce'});
        assert.ok((await dur()).split(',').every(d => d.trim() === '0s'), 'aucune transition : ' + await dur());
        await p.keyboard.press('Escape'); await p.waitForTimeout(30);
        assert.strictEqual((await st()).top, 0, 'là tout de suite');
        await p.emulateMedia({reducedMotion: 'no-preference'});
        await p.mouse.move(640, 600, {steps: 2}); await p.waitForTimeout(3300);
        noError();
    });
    await t('« Se cache quand on fait défiler » : part en descendant, revient en remontant', async () => {
        await openMenus();
        await pickMode('scroll');
        assert.match(await lastToast(), /La barre de menu se cache quand on fait défiler\./);
        let s = await st();
        assert.strictEqual(s.hidden, false); assert.match(s.rows, /^76px /, 'à sa place en haut de page : ' + s.rows);
        await p.mouse.move(700, 600);
        await p.evaluate(() => { const w = document.getElementById('workspace'); w.style.minHeight = ''; const pad = document.createElement('div'); pad.id = 'mc-long'; pad.style.height = '3000px'; w.append(pad); });
        for (let i = 0; i < 6; i++) { await p.mouse.wheel(0, 120); await p.waitForTimeout(60); }
        await p.waitForTimeout(450);
        s = await st();
        assert.strictEqual(s.hidden, true, 'partie en descendant'); assert.match(s.rows, /^0px /, 'la page reprend la place : ' + s.rows);
        await p.mouse.wheel(0, -150); await p.waitForTimeout(450);
        s = await posee();
        assert.strictEqual(s.hidden, false, 'revenue en remontant'); assert.strictEqual(s.top + 0, 0, 'barre en haut : ' + s.top);
        await p.evaluate(() => document.getElementById('mc-long').remove());
        await pickMode('auto');
        noError();
    });

    // 390 px, au doigt
    const ctx = await browser.newContext({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true});
    const m = await ctx.newPage(); watch(m);
    await m.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.fulfill({status: 200, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')}));
    await m.goto(base, {timeout: 120000}); await m.evaluate(k => localStorage.setItem(k, '{"mode":"auto"}'), KEY); await m.reload(); await boot(m);
    await t('390 px au doigt : cachée, toucher le haut la fait revenir, toucher la page la fait repartir ; rien ne déborde', async () => {
        let s = await st(m);
        assert.strictEqual(s.hidden, true); assert.ok(s.bottom <= 0, 'partie : ' + s.bottom);
        await m.touchscreen.tap(60, 4); await m.waitForTimeout(200);
        s = await posee(m);
        assert.strictEqual(s.hidden, false, 'revenue au doigt'); assert.strictEqual(s.top + 0, 0, "barre en haut : " + s.top); // -0 et 0 : même position
        await m.touchscreen.tap(200, 700); await m.waitForTimeout(1200);
        assert.strictEqual((await st(m)).hidden, true, 'repartie');
        const tab = await m.locator('.mc-tab').boundingBox();
        assert.ok(tab && tab.width >= 44, 'languette assez large');
        await m.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'nav_menus'; A.setModule('maintenance'); });
        await m.waitForFunction(() => document.getElementById('lc-mcache-host')?.checkVisibility(), null, {timeout: 20000});
        await m.evaluate(() => { document.querySelector('#lc-mcache-host details').open = true; });
        const r = await m.evaluate(() => { const b = document.getElementById('lc-mcache-host'), br = b.getBoundingClientRect();
            return {sw: document.documentElement.scrollWidth, bw: Math.round(br.right), small: [...b.querySelectorAll('.mc-opt, .mc-chks label, select, input[type=range], summary')].filter(e => e.getBoundingClientRect().height < 44).map(e => e.className || e.tagName)}; });
        assert.ok(r.sw <= 390, 'pas de défilement de côté : ' + r.sw);
        assert.ok(r.bw <= 390, 'le cadre tient : ' + r.bw);
        assert.deepEqual(r.small, [], 'cibles de 44 px');
        noError();
    });
    await ctx.close();
    await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true});
    if (failed) { console.error(failed + ' échec(s)'); process.exit(1); }
    console.log('Tout est bon.');
})();
