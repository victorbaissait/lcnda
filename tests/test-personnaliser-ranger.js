'use strict';
/**
 * 📊 Diagrammes → « ⚙️ Personnaliser » → « ✎ Ranger la liste » (assets/js/heritage-diagram-perso-rangement.js ;
 * maquette docs/design/personnaliser-ranger.html).
 *     node tests/test-personnaliser-ranger.js        (PDR_SHOTS=<dossier> pour les captures)
 * 1. Sans navigateur : l'ordre rangé (une section inconnue garde sa place, ★ en tête, masquées à part), la fusion avec l'ordre
 *    gardé (sections d'autres sortes), pour tous / pour une sorte, données gardées abîmées ignorées.
 * 2. Navigateur : ↑ ↓, ⠿ glisser à la souris, ⠿ + flèches du clavier, 👁 masquer → « Masquées (n) ▸ » et toujours trouvée par 🔍,
 *    ★ en tête, pour tous / pour cette sorte, « ✓ Terminé » (↶ Annuler), « ↺ Ordre de départ » (↶ Annuler), « 👁 Tout réafficher »,
 *    gardé après rechargement, données abîmées sans casse, consultation sans rangement, 390 px sombre sans défilement de côté,
 *    aucune erreur.
 *  Noms inventés : MAZAUD, LACOMBE.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
let failed = 0, n = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const J = v => JSON.parse(JSON.stringify(v));

/* ── 1. Bac à sable ── */
const store = {};
const sb = {window: {localStorage: {getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }}}, console, setTimeout, clearTimeout, performance, Intl, MutationObserver: class { observe() {} }, CSS: {escape: s => s}, fetch: () => new Promise(() => {}), document: {documentElement: {}, querySelectorAll: () => [], addEventListener() {}, createElement: () => ({})}};
sb.window.LCNDA_APP = {state: {bootstrap: {startPersonId: 1}}};
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-perso.js', 'heritage-diagram-perso-rangement.js']) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sb, {filename: f});
const T = sb.window.LCNDA_EXT.diagramPersoTidy;

const sandbox = async () => {
    await t('l’ordre rangé : ★ en tête, masquées à part, une section inconnue garde sa place de départ', () => {
        const ids = ['style', 'notes', 'refs', 'x:new', 'time'];
        let a = T.arrange(ids, null);
        assert.deepEqual(J(a.order), ids, 'rien de gardé : l’ordre de départ');
        a = T.arrange(ids, {order: ['time', 'refs', 'notes', 'style'], hide: ['refs'], fav: ['notes']});
        assert.deepEqual(J(a.order), ['notes', 'time', 'refs', 'x:new', 'style'], 'x:new reste à sa place (4e)');
        assert.deepEqual(J(a.shown), ['notes', 'time', 'x:new', 'style']); assert.deepEqual(J(a.hidden), ['refs']);
        a = T.arrange(['style', 'notes'], {order: ['x:gone', 'notes', 'style'], hide: ['x:gone'], fav: ['x:gone']});
        assert.deepEqual(J(a.order), ['notes', 'style'], 'une section absente ici ne gêne pas'); assert.deepEqual(J(a.hidden), []);
    });
    await t('fusion avec l’ordre gardé : les sections d’autres sortes gardent leur place derrière leur voisine', () => {
        assert.deepEqual(J(T.mergeOrder(['style', 'refs', 'notes', 'facet'], ['notes', 'style'])), ['notes', 'facet', 'style', 'refs'], 'refs derrière style, facet derrière notes');
        assert.deepEqual(J(T.mergeOrder(['x:map', 'style'], ['style', 'notes'])), ['x:map', 'style', 'notes']);
        assert.deepEqual(J(T.mergeOrder([], ['a', 'b'])), ['a', 'b']);
    });
    await t('pour tous / pour cette sorte : la sorte d’abord, sinon le commun', () => {
        for (const k of Object.keys(store)) delete store[k];
        T.saveLayout('columns', 'all', {order: ['notes', 'style'], hide: ['notes'], fav: []}, ['style', 'notes']);
        let pf = T.prefs(); assert.deepEqual(J(pf.all.order), ['notes', 'style']); assert.deepEqual(J(pf.kinds), {});
        T.saveLayout('pie', 'kind', {order: ['style', 'notes'], hide: [], fav: ['style']}, ['style', 'notes']);
        pf = T.prefs(); assert.deepEqual(J(pf.kinds.pie.fav), ['style']); assert.deepEqual(J(pf.all.hide), ['notes'], 'le commun ne bouge pas');
        assert.deepEqual(J(T.layoutFor('pie').fav), ['style']); assert.deepEqual(J(T.layoutFor('columns').hide), ['notes']);
        assert.equal(T.scopeFor('pie'), 'kind'); assert.equal(T.scopeFor('columns'), 'all');
        // « pour tous » depuis une sorte : la sorte revient au commun
        T.saveLayout('pie', 'all', {order: ['style', 'notes'], hide: [], fav: []}, ['style', 'notes']);
        assert.equal(T.scopeFor('pie'), 'all');
        // une section masquée ailleurs (absente ici) le reste
        T.saveLayout('columns', 'all', {order: ['style', 'notes'], hide: ['notes'], fav: []}, ['style', 'notes']);
        T.saveLayout('pie', 'all', {order: ['style'], hide: [], fav: []}, ['style']);
        assert.deepEqual(J(T.prefs().all.hide), ['notes']);
        T.saveLayout('columns', 'all', {order: [], hide: [], fav: []}, []);
        assert.ok(T.prefs().learn && typeof T.prefs().learn === 'object', 'ce qui est appris reste');
    });
    await t('données gardées abîmées : ignorées sans casse', () => {
        store[T.KEY] = '{pas du json';
        let pf = T.prefs(); assert.equal(pf.all, null); assert.deepEqual(J(pf.kinds), {});
        store[T.KEY] = JSON.stringify({all: {order: [1, '<b>x</b>', 'style', 'style', 'x:pp-a11y', 'a'.repeat(90)], hide: 'tout', fav: [null, {}]}, kinds: {'mauvaise sorte': {order: ['style']}, pie: 'non', bars: {order: ['notes']}}, learn: {style: ['font']}});
        pf = T.prefs();
        assert.deepEqual(J(pf.all), {order: ['style', 'x:pp-a11y'], hide: [], fav: []});
        assert.deepEqual(Object.keys(pf.kinds), ['bars']);
        assert.deepEqual(J(pf.learn.style), ['font']);
        assert.deepEqual(J(T.arrange(['style', 'notes'], pf.all).order), ['style', 'notes']);
        store[T.KEY] = JSON.stringify([1, 2]); assert.equal(T.prefs().all, null);
    });
};

/* ── 2. Serveur et navigateur ── */
const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
const exe = ['/opt/pw-browsers/chromium-1194/chrome-linux/chrome'].find(p => fs.existsSync(p));
const SHOTS = process.env.PDR_SHOTS || '';
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1'});
const freePort = () => new Promise(res => { const s = require('node:net').createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
const runPhp = (dir, code) => { const r = spawnSync(php, ['-r', code], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
const COLS = {kind: 'columns', o: {title: 'Baptêmes MAZAUD'}, series: [{name: 'Baptêmes'}, {name: 'Sépultures'}], rows: [['1750', 32, 25], ['1760', 28, 41], ['1770', 35, 22], ['1780', 38, 27]].map(([label, s0, s1]) => ({label, s0, s1}))};
const BARS = {...COLS, kind: 'bars', o: {title: 'Mariages LACOMBE'}};

const browserPart = async () => {
    if (!php) { console.log('… pas de PHP : partie navigateur sautée'); return; }
    let chromium; try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({chromium} = require('playwright')); } catch (__) { console.log('… pas de Playwright : partie navigateur sautée'); return; } }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-pdr-'));
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    runPhp(dir, 'require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; db();');
    const seed = spawnSync(php, [path.join(appRoot, 'tests/fixtures/diagram-famille-seed.php')], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (seed.status !== 0 || !/^ok famille/m.test(seed.stdout)) throw new Error(seed.stderr || seed.stdout);
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    const browser = await chromium.launch(exe ? {executablePath: exe} : {});
    const errors = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); }); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const ready = async p => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramPersoTidy, null, {timeout: 30000}); await p.waitForTimeout(400); };
    const shot = async (p, name, sel = '.h-dg-dlg') => { if (!SHOTS) return; fs.mkdirSync(SHOTS, {recursive: true}); const el = sel ? await p.$(sel) : null; await (el || p).screenshot({path: path.join(SHOTS, name + '.png')}); };
    const closeEditor = p => p.evaluate(() => document.querySelectorAll('.h-dg-dlg').forEach(d => { if (d.open) d.close(); d.remove(); }));
    const openSpec = async (p, spec) => { await closeEditor(p); await p.evaluate(s => { window.LCNDA_EXT.openDiagramEditor(null, {spec: s, name: 'Essai'}); }, spec); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg'); };
    const perso = async p => { await p.click('.h-dg-dlg [data-dg-tab="perso"]'); await p.waitForSelector('.h-dg-dlg [data-dgp] [data-dgp-q]'); };
    const until = (p, fn, arg, what) => p.waitForFunction(fn, arg, {timeout: 8000}).catch(() => { throw new Error('attente : ' + what); });
    const order = p => p.$$eval('.h-dg-dlg [data-dgp] > details', l => l.map(d => d.dataset.dgpSec || 'x:' + d.dataset.dgpXsec));
    const shownOrder = p => p.$$eval('.h-dg-dlg [data-dgp] > details', l => l.filter(d => d.getClientRects().length).map(d => d.dataset.dgpSec || 'x:' + d.dataset.dgpXsec));
    const listOrder = p => p.$$eval('.h-dg-dlg [data-dgr-list] > li', l => l.map(x => x.dataset.dgrId));
    const visible = (p, id) => p.evaluate(x => { const d = document.querySelector(`.h-dg-dlg [data-dgp-sec="${x}"], .h-dg-dlg [data-dgp-xsec="${x.replace(/^x:/, '')}"]`); return !!d && !!d.querySelector('summary').getClientRects().length; }, id);
    const prefs = p => p.evaluate(k => { try { return JSON.parse(localStorage.getItem(k) || '{}'); } catch (_) { return {}; } }, T.KEY);
    const clearPrefs = p => p.evaluate(k => localStorage.removeItem(k), T.KEY);
    const undo = p => p.locator('.toast button:has-text("Annuler"), .ui-toast button:has-text("Annuler")').last().click(); // le dernier message (un plus ancien peut rester affiché)
    const btn = (p, id, a) => p.click(`.h-dg-dlg [data-dgr-list] > li[data-dgr-id="${id}"] [data-dgr-a="${a}"]`);
    const edit = async p => { await p.click('.h-dg-dlg [data-dgr-go]'); await p.waitForSelector('.h-dg-dlg [data-dgr-list]'); };
    const done = async p => { await p.click('.h-dg-dlg [data-dgr-ok]'); await until(p, () => !document.querySelector('.h-dg-dlg [data-dgr-list]'), null, 'fin du rangement'); };
    try {
        const p = await browser.newPage({viewport: {width: 1440, height: 950}}); watch(p); await ready(p);
        const start = ['style', 'notes', 'refs', 'facet', 'time'];

        await t('navigateur : « ✎ Ranger la liste » ouvre la liste, avec le choix pour tous / pour cette sorte', async () => {
            await clearPrefs(p); await openSpec(p, COLS); await perso(p);
            const def = await order(p); assert.deepEqual(def.filter(x => !x.startsWith('x:')), start, 'ordre de départ');
            assert.equal(await p.$('.h-dg-dlg [data-dgr-list]'), null, 'pas de liste avant le clic');
            await edit(p);
            assert.deepEqual(await listOrder(p), def, 'la liste : toutes les sections, dans l’ordre');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgr-scope][value="all"]', e => e.checked), true, 'pour tous : par défaut');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgr-scope][value="kind"]', e => e.checked), false);
            const pc = await p.$$eval('.h-dg-dlg .h-dgr-pc', l => l.map(x => x.textContent));
            assert.equal(pc.length, 2); assert.ok(pc.every(x => /✓/.test(x) && /✗/.test(x)), 'avantage et inconvénient');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgp-sec="style"]', d => !!d.getClientRects().length), false, 'les sections laissent la place à la liste');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgr-list] > li:first-child [data-dgr-a="up"]', b => b.disabled), true, '↑ grisé en tête');
            await shot(p, '01-ranger');
            await done(p);
            assert.deepEqual(await prefs(p), {}, 'rien de changé : rien de gardé');
        });

        await t('navigateur : ↑ ↓, puis « ✓ Terminé » (↶ Annuler)', async () => {
            await clearPrefs(p); await openSpec(p, COLS); await perso(p); await edit(p);
            await btn(p, 'time', 'up'); await btn(p, 'time', 'up');
            let l = await listOrder(p); assert.ok(l.indexOf('time') < l.indexOf('refs') && l.indexOf('time') > l.indexOf('notes'), l.join(','));
            assert.equal(await p.evaluate(() => document.activeElement?.dataset?.dgrA), 'up', 'le focus reste sur ↑');
            await btn(p, 'style', 'dn');
            l = await listOrder(p); assert.equal(l[0], 'notes');
            await done(p);
            const o = (await order(p)).filter(x => !x.startsWith('x:'));
            assert.deepEqual(o, ['notes', 'style', 'time', 'refs', 'facet']);
            assert.deepEqual((await prefs(p)).all.order.filter(x => !x.startsWith('x:')), ['notes', 'style', 'time', 'refs', 'facet']);
            await until(p, () => [...document.querySelectorAll('.toast, .ui-toast')].some(x => /Liste rangée/.test(x.textContent)), null, 'message');
            await undo(p); await p.waitForTimeout(200);
            assert.deepEqual((await order(p)).filter(x => !x.startsWith('x:')), start, '↶ remet l’ordre');
            assert.equal((await prefs(p)).all, undefined);
        });

        await t('navigateur : ⠿ glisser à la souris, et ⠿ + flèches du clavier', async () => {
            await clearPrefs(p); await openSpec(p, COLS); await perso(p); await edit(p);
            const g = await p.$('.h-dg-dlg [data-dgr-list] > li[data-dgr-id="facet"] [data-dgr-grip]'), to = await p.$('.h-dg-dlg [data-dgr-list] > li[data-dgr-id="style"]');
            const a = await g.boundingBox(), b = await to.boundingBox();
            await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await p.mouse.down();
            await p.mouse.move(a.x + a.width / 2, b.y + 10, {steps: 12}); await p.mouse.move(a.x + a.width / 2, b.y + 4, {steps: 3}); await p.mouse.up();
            let l = await listOrder(p); assert.equal(l[0], 'facet', 'glissé en tête : ' + l.join(','));
            assert.equal((await prefs(p)).all.order[0], 'facet', 'gardé tout de suite');
            await p.focus('.h-dg-dlg [data-dgr-list] > li[data-dgr-id="style"] [data-dgr-grip]');
            await p.keyboard.press('ArrowDown');
            l = await listOrder(p); assert.ok(l.indexOf('style') === 2, l.join(','));
            assert.equal(await p.evaluate(() => document.activeElement?.closest('li')?.dataset.dgrId), 'style', 'le focus suit la section');
            assert.match(await p.$eval('.h-dg-dlg [data-dgr-say]', e => e.textContent), /place 3 sur/);
            await p.keyboard.press('Escape');
            await until(p, () => !document.querySelector('.h-dg-dlg [data-dgr-list]'), null, 'Échap termine');
            assert.equal(await p.$eval('.h-dg-dlg', d => d.open !== false && d.isConnected), true, 'l’éditeur reste ouvert');
            assert.equal((await order(p))[0], 'facet');
        });

        await t('navigateur : 👁 masquer → « Masquées (1) ▸ », toujours trouvée par 🔍 ; « 👁 Tout réafficher »', async () => {
            await clearPrefs(p); await openSpec(p, COLS); await perso(p); await edit(p);
            await btn(p, 'refs', 'eye');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgr-list] > li[data-dgr-id="refs"]', e => e.classList.contains('is-off')), true, 'barrée dans la liste');
            await done(p);
            assert.equal(await visible(p, 'refs'), false, 'masquée');
            assert.ok(await p.$('.h-dg-dlg [data-dgp-sec="refs"]'), 'jamais supprimée');
            assert.match(await p.$eval('.h-dg-dlg [data-dgr-hidbtn]', e => e.textContent), /Masquées \(1\) ▸/);
            assert.equal((await order(p)).at(-1), 'refs', 'en bas');
            await shot(p, '02-masquee');
            await p.click('.h-dg-dlg [data-dgr-hidbtn]');
            assert.equal(await visible(p, 'refs'), true, 'Masquées ▾ : montrée');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgr-hidbtn]', e => e.getAttribute('aria-expanded')), 'true');
            await p.click('.h-dg-dlg [data-dgr-hidbtn]'); assert.equal(await visible(p, 'refs'), false);
            await p.fill('.h-dg-dlg [data-dgp-q]', 'logarithmique');
            await until(p, () => { const d = document.querySelector('.h-dg-dlg [data-dgp-sec="refs"]'); return d && d.getClientRects().length; }, null, 'la recherche trouve la section masquée');
            assert.equal(await visible(p, 'notes'), false);
            await p.press('.h-dg-dlg [data-dgp-q]', 'Escape');
            assert.equal(await visible(p, 'refs'), false, 'masquée de nouveau sans recherche');
            await edit(p);
            assert.equal(await p.$eval('.h-dg-dlg [data-dgr-all]', b => b.disabled), false);
            await p.click('.h-dg-dlg [data-dgr-all]'); await done(p);
            assert.equal(await visible(p, 'refs'), true, 'tout réaffiché');
            assert.equal(await p.$('.h-dg-dlg [data-dgr-hidbtn]'), null);
        });

        await t('navigateur : ★ favori tout en haut', async () => {
            await clearPrefs(p); await openSpec(p, COLS); await perso(p); await edit(p);
            await btn(p, 'time', 'fav');
            assert.equal((await listOrder(p))[0], 'time', 'en tête de la liste');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgr-list] > li[data-dgr-id="style"] [data-dgr-a="up"]', b => b.disabled), true, 'une autre ne passe pas au-dessus d’un favori');
            await done(p);
            assert.equal((await order(p))[0], 'time');
            assert.ok(await p.$('.h-dg-dlg [data-dgp-sec="time"] > summary .h-dgr-star'), '★ sur la section');
            assert.deepEqual((await prefs(p)).all.fav, ['time']);
        });

        await t('navigateur : pour cette sorte seulement (colonnes), le commun ailleurs (barres)', async () => {
            await clearPrefs(p); await openSpec(p, COLS); await perso(p); await edit(p);
            await btn(p, 'facet', 'fav'); // commun : ▦ en tête
            await p.check('.h-dg-dlg [data-dgr-scope][value="kind"]');
            await btn(p, 'notes', 'eye'); // colonnes seulement : ✏️ masquée
            await done(p);
            let pf = await prefs(p);
            assert.deepEqual(pf.all.fav, ['facet']); assert.deepEqual(pf.all.hide, []);
            assert.deepEqual(pf.kinds.columns.hide, ['notes']); assert.deepEqual(pf.kinds.columns.fav, ['facet']);
            assert.equal(await visible(p, 'notes'), false);
            await openSpec(p, BARS); await perso(p);
            assert.equal(await visible(p, 'notes'), true, 'barres : le rangement commun');
            assert.equal((await order(p))[0], 'facet');
            await edit(p); assert.equal(await p.$eval('.h-dg-dlg [data-dgr-scope][value="all"]', e => e.checked), true); await done(p);
            await openSpec(p, COLS); await perso(p); await edit(p);
            assert.equal(await p.$eval('.h-dg-dlg [data-dgr-scope][value="kind"]', e => e.checked), true, 'colonnes : la sorte se souvient');
            await p.check('.h-dg-dlg [data-dgr-scope][value="all"]');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgr-list] > li[data-dgr-id="notes"]', e => e.classList.contains('is-off')), false, 'le commun revient');
            await done(p);
            pf = await prefs(p); assert.equal(pf.kinds, undefined);
            assert.equal(await visible(p, 'notes'), true);
            await undo(p); await p.waitForTimeout(200);
            pf = await prefs(p); assert.deepEqual(pf.kinds.columns.hide, ['notes'], '↶ rend le rangement de la sorte');
            assert.equal(await visible(p, 'notes'), false);
        });

        await t('navigateur : « ↺ Ordre de départ » (↶ Annuler), gardé après rechargement', async () => {
            await clearPrefs(p); await openSpec(p, COLS); await perso(p); await edit(p);
            await btn(p, 'time', 'fav'); await btn(p, 'refs', 'eye'); await btn(p, 'facet', 'up');
            await done(p);
            const saved = await order(p);
            await p.reload(); await ready(p); await openSpec(p, COLS); await perso(p);
            assert.deepEqual(await order(p), saved, 'même ordre après rechargement');
            assert.equal(await visible(p, 'refs'), false, 'toujours masquée');
            await edit(p); await p.click('.h-dg-dlg [data-dgr-reset]');
            assert.deepEqual((await listOrder(p)).filter(x => !x.startsWith('x:')), start, 'ordre de départ');
            assert.equal(await p.$$eval('.h-dg-dlg [data-dgr-list] > li.is-off, .h-dg-dlg [data-dgr-list] > li.is-fav', l => l.length), 0, 'ni masquée ni favori');
            await until(p, () => [...document.querySelectorAll('.toast, .ui-toast')].some(x => /Ordre de départ remis/.test(x.textContent)), null, 'message');
            await undo(p); await p.waitForTimeout(200);
            assert.equal((await listOrder(p))[0], 'time', '↶ remet le rangement');
            await done(p);
            assert.equal(await visible(p, 'refs'), false);
        });

        await t('navigateur : données gardées abîmées, une section inconnue', async () => {
            await p.evaluate(k => localStorage.setItem(k, JSON.stringify({all: {order: ['<img src=x onerror=alert(1)>', 7, 'time', 'x:inconnue', 'style'], hide: 'oui', fav: [{}]}, kinds: {'co lumns': {hide: ['style']}, columns: 12}})), T.KEY);
            await openSpec(p, COLS); await perso(p);
            const o = (await order(p)).filter(x => !x.startsWith('x:'));
            assert.deepEqual(o, ['time', 'notes', 'refs', 'facet', 'style'], 'seuls les identifiants valables comptent : ' + o.join(','));
            assert.equal(await visible(p, 'style'), true);
            await p.evaluate(k => localStorage.setItem(k, '{cassé'), T.KEY);
            await openSpec(p, COLS); await perso(p);
            assert.deepEqual((await order(p)).filter(x => !x.startsWith('x:')), start);
            await edit(p); await done(p);
        });

        await t('navigateur : en consultation, pas de rangement (lecture seule), le rangement gardé s’applique', async () => {
            await clearPrefs(p); await openSpec(p, COLS); await perso(p); await edit(p); await btn(p, 'time', 'fav'); await done(p);
            await p.evaluate(() => document.body.classList.add('is-kiosk'));
            await openSpec(p, COLS); await perso(p);
            assert.equal(await p.$('.h-dg-dlg [data-dgr-go]'), null, 'pas de « ✎ Ranger la liste »');
            assert.equal((await order(p))[0], 'time');
            await p.evaluate(() => document.body.classList.remove('is-kiosk'));
        });

        await t('navigateur : 390 px, sombre, sans défilement de côté, boutons assez grands', async () => {
            const pm = await browser.newPage({viewport: {width: 390, height: 844}, colorScheme: 'dark'}); watch(pm); await ready(pm);
            await pm.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            await openSpec(pm, COLS); await perso(pm); await edit(pm);
            await btn(pm, 'refs', 'eye'); await pm.check('.h-dg-dlg [data-dgr-scope][value="kind"]');
            const over = await pm.evaluate(() => { const d = document.querySelector('.h-dg-dlg .h-dgp'); return d ? d.scrollWidth - d.clientWidth : -1; });
            assert.ok(over <= 2, 'pas de défilement de côté : ' + over);
            const wide = await pm.evaluate(() => [...document.querySelectorAll('.h-dg-dlg .h-dgr-li, .h-dg-dlg .h-dgr-scope, .h-dg-dlg .h-dgr-acts')].filter(s => s.scrollWidth - s.clientWidth > 2).length);
            assert.equal(wide, 0, 'chaque ligne tient');
            const small = await pm.evaluate(() => [...document.querySelectorAll('.h-dg-dlg .h-dgr-li button, .h-dg-dlg .h-dgr-acts button')].filter(b => b.getBoundingClientRect().height < 40).length);
            assert.equal(small, 0, 'cibles d’au moins 40 px de haut');
            const bg = await pm.$eval('.h-dg-dlg .h-dgr', e => getComputedStyle(e).backgroundColor);
            const lum = bg.match(/\d+/g).slice(0, 3).map(Number).reduce((a, b) => a + b, 0);
            assert.ok(lum < 300, 'fond sombre : ' + bg);
            await shot(pm, '03-390-sombre', null);
            await done(pm);
            const over2 = await pm.evaluate(() => { const d = document.querySelector('.h-dg-dlg .h-dgp'); return d.scrollWidth - d.clientWidth; });
            assert.ok(over2 <= 2, 'après : ' + over2);
            await pm.close();
        });
        await t('aucune erreur dans la console', () => { assert.deepEqual(errors, []); });
    } finally {
        await browser.close(); proc.kill(); try { fs.rmSync(dir, {recursive: true, force: true}); } catch (_) {}
    }
};

(async () => {
    await sandbox();
    if (!process.env.PDR_NO_BROWSER) await browserPart().catch(e => { failed++; console.error('✗ partie navigateur', e); });
    console.log(`${failed ? '✗' : '✓'} Personnaliser → ranger la liste : ${n} vérifications${failed ? `, ${failed} en échec` : ''}`);
    process.exit(failed ? 1 : 0);
})();
