'use strict';
/**
 * 🔍 Un zoom (encart) de la carte colorée, réglé à la main (assets/js/heritage-diagram-cartes.js : zoomsOf/zoomStore (sw, hide),
 * zoomInsets, zoomDrawn, freezeZoom, zoomResize, zoomPan, zoomHandles, zoomMinis ; ⚙️ Personnaliser → « 🔍 Zooms et îles ») :
 *     node tests/test-carte-zooms-reglage.js
 * 1. Sans navigateur : sw (largeur du cadre sur mesure) et hide bornés et gardés ; un cadre sur mesure garde sa taille où qu'il soit
 *    (le bogue : une vignette « automatique » glissée à la main prenait la plus grande taille) ; masqué : pas dessiné.
 * 2. Navigateur (Playwright, sinon partie sautée), base neuve, éditeur dans la page (↶ ↷) : « Paris et petite couronne » glissé →
 *    même taille ; poignée ◢ → cadre plus grand, même échelle ; Alt + poignée → le contenu grandit avec ; flèches du clavier sur la
 *    poignée ; ＋ (zoomer dans le cadre) ; N (plus au nord) ; Alt + glisser dedans (le fond suit) ; ▭ Recadrer ; 👁 masquer puis
 *    montrer ; petit aperçu ; ↶ défait ; retirer puis « ↶ Annuler » ; ☆ Enregistrer comme modèle puis repris sur une autre carte ;
 *    390 px en sombre sans débordement ; aucune erreur JavaScript. Noms fictifs.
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

/* ── 1. Bac à sable ── */
const readGeo = url => fs.readFileSync(path.join(appRoot, String(url).split('?')[0]));
const sb = {window: {}, console, setTimeout, clearTimeout, performance, TextDecoder, Response, Blob, DecompressionStream, Intl,
    fetch: async url => { const b = readGeo(url); return {ok: true, json: async () => JSON.parse(b.toString('utf8')), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)}; }};
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-fond-carte.js']) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sb, {filename: f});
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, GC = ext.diagramCartes, K = R.KINDS.choropleth;
const PC = [2.06, 48.66, 2.64, 49.02];
const draw = async (o = {}, W = 900) => { const s = K.sample(); return R.svg(await K.resolve({kind: 'choropleth', ...s, o: {...s.o, ...o}}), W); };
const J = x => JSON.parse(JSON.stringify(x));
const mapW = svg => Number(svg.match(/data-geo-hit="1" width="([\d.]+)"/)[1]);
const zoomBox = (svg, i = 0) => { const m = svg.match(new RegExp(`data-geo-zoom="${i}" data-x="([\\d.]+)" data-y="([\\d.]+)" transform="[^"]+"><rect width="([\\d.]+)" height="([\\d.]+)"`)); return m ? m.slice(1).map(Number) : null; };

const sandbox = async () => {
    await t('sw et hide : bornés, gardés, rien d’autre ne passe', () => {
        const z = GC.zoomsOf({zooms: [{t: 'Paris', b: PC, sw: 5, hide: true}, {t: 'x', b: PC, sw: 'large', hide: 'oui'}, {t: 'y', b: PC, sw: .01}]});
        assert.equal(z[0].sw, .9); assert.equal(z[0].hide, true); assert.equal(z[1].sw, 0); assert.equal(z[1].hide, false); assert.equal(z[2].sw, .06);
        assert.deepEqual(J(GC.zoomStore(z[0])), {t: 'Paris', b: PC, sw: .9, hide: true}); assert.deepEqual(J(GC.zoomStore(z[1])), {t: 'x', b: PC});
        assert.equal(GC.ZT_KEY, 'genealogie-diagram-zoom-modeles'); assert.doesNotMatch(GC.ZT_KEY, /-\d+$/);
    });
    await t('le bogue : un zoom glissé (sur mesure) garde la taille qu’il avait, où qu’on le pose', async () => {
        const auto = await draw({}), [, , S0, H0] = zoomBox(auto), w = mapW(auto);
        for (const at of [[.02, .02], [.5, .4], [.7, .6]]) {
            const s = await draw({zooms: [{t: '', k: 'pc', b: PC, sw: S0 / w, pos: 'free', at}]}), [x, , S, H] = zoomBox(s);
            assert.ok(Math.abs(S - S0) < .2 && Math.abs(H - H0) < .2, `${at} : ${S}×${H} au lieu de ${S0}×${H0}`); assert.ok(Math.abs(x - Math.min(at[0] * w, w - S)) < .2);
        }
        const wide = zoomBox(await draw({zooms: [{t: '', k: 'pc', b: PC, sw: .4, pos: 'tl'}]})); assert.ok(Math.abs(wide[2] - .4 * w) < .2, 'sur mesure : 40 % de la carte');
        assert.doesNotMatch(await draw({zooms: [{t: 'Paris', b: PC, hide: true}]}), /data-geo-zoom=/, 'masqué : pas dessiné');
        assert.doesNotMatch(await draw({zooms: [{t: 'Paris', b: PC, sw: .3, pos: 'free', at: [.9, .9]}]}, 390), /NaN|undefined|Infinity/);
    });
};

/* ── 2. Navigateur ── */
const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'});
const freePort = () => new Promise(res => { const s = require('node:net').createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
const browserPart = async () => {
    if (!php) { console.log('… pas de PHP : partie navigateur sautée'); return; }
    let chromium; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { console.log('… pas de Playwright : partie navigateur sautée'); return; } }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-zooms-reglage-'));
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(php, ['-r', 'require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; db(); echo "ok";'], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (r.status !== 0) throw new Error(r.stderr || r.stdout);
    const seed = spawnSync(php, [path.join(appRoot, 'tests/fixtures/diagram-famille-seed.php')], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (seed.status !== 0 || !/^ok famille/m.test(seed.stdout)) throw new Error(seed.stderr || seed.stdout);
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch();
    const errors = [], shots = process.env.ZOOM_SHOTS || '';
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const ready = async p => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramPerso && window.LCNDA_EXT?.diagramCartes?.zoomTemplates, null, {timeout: 30000}); await p.waitForTimeout(400); };
    const until = (p, fn, arg, what, timeout = 15000) => p.waitForFunction(fn, arg, {timeout}).catch(() => { throw new Error('attente : ' + what); });
    const PV = '.h-dg-dlg [data-dg-preview] svg';
    const section = async (p, id) => { if (!(await p.$('.h-dg-dlg [data-dgp]'))) { await p.click('.h-dg-dlg [data-dg-tab="perso"]'); await p.waitForSelector('.h-dg-dlg [data-dgp]'); } await p.evaluate(x => document.querySelectorAll(`[data-dgp-xsec="${x}"]`).forEach(d => { d.open = true; }), id); };
    const specO = p => p.evaluate(() => JSON.parse(JSON.stringify(document.querySelector('.h-dg-dlg [data-dg-preview]')._dgmApi.spec().o)));
    const drawn = (p, i = 0) => p.evaluate(([s, i]) => { const g = document.querySelector(`${s} [data-geo-zoom="${i}"]`), r = g?.querySelector(':scope > rect'); return g ? {x: Number(g.dataset.x), y: Number(g.dataset.y), S: Number(r.getAttribute('width')), H: Number(r.getAttribute('height'))} : null; }, [PV, i]);
    const changed = (p, before, what) => until(p, ([s, b]) => { const g = document.querySelector(`${s} [data-geo-zoom="0"]`), r = g?.querySelector(':scope > rect'); return g && `${g.dataset.x},${g.dataset.y},${r.getAttribute('width')},${r.getAttribute('height')}` !== b; }, [PV, `${before.x},${before.y},${before.S},${before.H}`], what);
    const bOf = async p => (await specO(p)).zooms[0].b;
    const step = p => p.waitForTimeout(450); // ↶ : une étape par geste (instantané 350 ms après le dernier changement)
    const NAME = 'Naissances MAZAUD et LACOMBE';
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 950}});
        const p = await ctx.newPage(); watch(p); await ready(p);
        await p.evaluate(name => { const host = document.createElement('div'); host.id = 'zoom-host'; document.body.prepend(host); const R0 = window.LCNDA_EXT.diagramRender;
            window.LCNDA_EXT.openDiagramEditor(null, {spec: {kind: 'choropleth', ...R0.KINDS.choropleth.sample()}, name, host}); }, NAME);
        await until(p, s => document.querySelector(s + ' [data-geo-inset="idf"]') && document.querySelector('.h-dg-dlg [data-dg-preview] > .dgm-zh'), PV, 'Paris et petite couronne, sa poignée');
        await t('navigateur : glisser « Paris et petite couronne » le déplace sans l’agrandir (le bogue)', async () => {
            const a = await drawn(p); assert.ok(a && a.S > 40, JSON.stringify(a));
            const bb = await (await p.$(`${PV} [data-geo-zoom="0"] > rect`)).boundingBox(), cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2;
            await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(cx + 60, cy + 40, {steps: 5}); await p.mouse.move(cx + 140, cy + 90, {steps: 5}); await p.mouse.up();
            await changed(p, a, 'zoom déplacé');
            const b = await drawn(p); assert.ok(Math.abs(b.S - a.S) < .6 && Math.abs(b.H - a.H) < .6, `même taille : ${a.S}×${a.H} → ${b.S}×${b.H}`); assert.ok(b.x > a.x + 40 && b.y > a.y + 20, 'il a bougé');
            const o = await specO(p); assert.equal(o.zooms[0].pos, 'free'); assert.ok(o.zooms[0].sw > 0, 'taille gardée (sw)'); assert.deepEqual(o.zooms[0].b, [2.06, 48.66, 2.64, 49.02], 'même zone');
            assert.ok(await p.locator('.toast, [role="status"]', {hasText: 'Zoom déplacé'}).count(), 'message « Zoom déplacé »');
            await step(p);
        });
        await t('navigateur : la poignée ◢ agrandit le cadre, même échelle (on voit plus large)', async () => {
            const a = await drawn(p), b0 = await bOf(p), hb = await (await p.$('.h-dg-dlg [data-dg-preview] > .dgm-zh[data-dgm-zh="0"]')).boundingBox();
            await p.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await p.mouse.down(); await p.mouse.move(hb.x + 40, hb.y + 30, {steps: 4}); await p.mouse.move(hb.x + 80, hb.y + 50, {steps: 4});
            assert.ok(await p.$('.h-dg-dlg [data-dg-preview] > .dgm-rubber'), 'pointillé de la future taille'); await p.mouse.up();
            await changed(p, a, 'cadre agrandi');
            const b = await drawn(p), b1 = await bOf(p); assert.ok(b.S > a.S + 30 && b.H > a.H + 15, `${a.S}×${a.H} → ${b.S}×${b.H}`); assert.ok(Math.abs(b.x - a.x) < .6 && Math.abs(b.y - a.y) < .6, 'coin haut-gauche fixe');
            const scale = (q, S) => (q[2] - q[0]) / S; assert.ok(Math.abs(scale(b1, b.S) / scale(b0, a.S) - 1) < .06, 'même échelle');
            assert.ok(b1[2] - b1[0] > (b0[2] - b0[0]) * 1.1, 'on voit plus large'); assert.ok(Math.abs(b1[0] - b0[0]) < 1e-3 && Math.abs(b1[3] - b0[3]) < 1e-3, 'le coin nord-ouest reste');
            await step(p);
        });
        await t('navigateur : Alt + poignée → le contenu grandit avec (même zone) ; flèches du clavier', async () => {
            const a = await drawn(p), b0 = await bOf(p), hb = await (await p.$('.h-dg-dlg [data-dg-preview] > .dgm-zh[data-dgm-zh="0"]')).boundingBox();
            await p.keyboard.down('Alt'); await p.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await p.mouse.down(); await p.mouse.move(hb.x + 30, hb.y, {steps: 4}); await p.mouse.move(hb.x + 50, hb.y, {steps: 3}); await p.mouse.up(); await p.keyboard.up('Alt');
            await changed(p, a, 'agrandi avec le contenu');
            const b = await drawn(p); assert.ok(b.S > a.S + 20, `${a.S} → ${b.S}`); assert.deepEqual(await bOf(p), b0, 'même zone : le contenu grandit');
            await step(p);
            await p.focus('.h-dg-dlg [data-dg-preview] > .dgm-zh[data-dgm-zh="0"]'); await p.keyboard.press('ArrowLeft');
            await changed(p, b, 'flèche ←'); const c = await drawn(p); assert.ok(c.S < b.S - 2, `${b.S} → ${c.S}`);
            await until(p, () => document.activeElement?.matches?.('.dgm-zh[data-dgm-zh="0"]'), null, 'la poignée garde la main');
            await step(p);
        });
        await t('navigateur : panneau — ＋ zoomer dans le cadre, N plus au nord, même cadre ; petit aperçu', async () => {
            await section(p, 'zooms-iles'); await p.waitForSelector('[data-zi="0"] [data-dzi-zm="in"]');
            await until(p, () => document.querySelector('[data-zi="0"] [data-dzi-pv] g'), null, 'petit aperçu rempli');
            assert.equal(await p.$eval('[data-zi="0"] [data-dzi-z="size"]', e => e.value), 'custom', 'taille « Sur mesure »');
            const a = await drawn(p), b0 = await bOf(p); await p.click('[data-zi="0"] [data-dzi-zm="in"]');
            await until(p, w => { const b = document.querySelector('.h-dg-dlg [data-dg-preview]')._dgmApi.spec().o.zooms[0].b; return Math.abs((b[2] - b[0]) - w / 1.12) < 1e-3; }, b0[2] - b0[0], 'zone 1,12 fois plus petite (pas moyens)'); assert.equal(await p.inputValue('.h-dg-dlg [data-dzi-step]'), 'moyen', 'le pas des boutons : moyen par défaut');
            await p.waitForTimeout(200); const b = await drawn(p); assert.ok(Math.abs(b.S - a.S) < .6, 'le cadre ne change pas de largeur');
            assert.equal(await p.evaluate(() => document.activeElement?.dataset.dziZm), 'in', 'le bouton garde la main');
            await step(p);
            const c0 = await bOf(p); await p.click('[data-zi="0"] [data-dzi-pan="n"]');
            await until(p, y => document.querySelector('.h-dg-dlg [data-dg-preview]')._dgmApi.spec().o.zooms[0].b[3] > y + 1e-3, c0[3], 'plus au nord');
            const c1 = await bOf(p); assert.ok(Math.abs(c1[0] - c0[0]) < 1e-4 && Math.abs(c1[2] - c0[2]) < 1e-4, 'ni est ni ouest'); assert.ok(Math.abs((c1[3] - c1[1]) - (c0[3] - c0[1])) < 1e-3, 'même hauteur');
            await step(p);
        });
        await t('navigateur : ↶ défait le dernier geste (plus au nord)', async () => {
            const before = await bOf(p); await p.click('.h-dg-dlg [data-dg-undo]');
            await until(p, y => { const b = document.querySelector('.h-dg-dlg [data-dg-preview]')._dgmApi.spec().o.zooms[0].b; return b[3] < y - 1e-3; }, before[3], '↶ : de nouveau au sud');
            await p.waitForSelector('[data-zi="0"] [data-dzi-pan="n"]'); await p.click('.h-dg-dlg [data-dg-redo]');
            await until(p, y => document.querySelector('.h-dg-dlg [data-dg-preview]')._dgmApi.spec().o.zooms[0].b[3] > y - 1e-4, before[3], '↷ : de nouveau au nord');
            await step(p);
        });
        await t('navigateur : Alt + glisser dans le zoom déplace le fond, pas le cadre', async () => {
            const a = await drawn(p), b0 = await bOf(p), bb = await (await p.$(`${PV} [data-geo-zoom="0"] > rect`)).boundingBox(), cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2;
            await p.keyboard.down('Alt'); await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(cx - 20, cy + 10, {steps: 3}); await p.mouse.move(cx - 40, cy + 30, {steps: 3}); await p.mouse.up(); await p.keyboard.up('Alt');
            await until(p, x => document.querySelector('.h-dg-dlg [data-dg-preview]')._dgmApi.spec().o.zooms[0].b[0] > x + 1e-3, b0[0], 'le fond a bougé (vers l’est : on tire vers l’ouest)');
            const b1 = await bOf(p); assert.ok(b1[3] > b0[3] + 1e-3, 'et vers le nord (on tire vers le bas)'); await p.waitForTimeout(200);
            const b = await drawn(p); assert.ok(Math.abs(b.x - a.x) < .6 && Math.abs(b.y - a.y) < .6, 'le cadre n’a pas bougé');
            await step(p);
        });
        await t('navigateur : ▭ Recadrer — la même vignette, une zone tracée sur la grande carte', async () => {
            await p.click('[data-zi="0"] [data-dzi-recrop]'); assert.equal(await p.$eval('[data-zi="0"] [data-dzi-recrop]', e => e.getAttribute('aria-pressed')), 'true');
            const m = await (await p.$(`${PV} [data-geo-map] [data-geo-hit]`)).boundingBox(), x0 = m.x + m.width * .6, y0 = m.y + m.height * .6;
            await p.mouse.move(x0, y0); await p.mouse.down(); await p.mouse.move(x0 + 40, y0 + 30, {steps: 4}); await p.mouse.move(x0 + 70, y0 + 50, {steps: 4}); await p.mouse.up();
            await until(p, () => document.querySelector('.h-dg-dlg [data-dg-preview]')._dgmApi.spec().o.zooms[0].b[3] < 47.5, null, 'nouvelle zone (au sud de Paris)');
            const o = await specO(p); assert.equal(o.zooms.length, 1, 'pas de zoom en plus'); assert.ok(o.zooms[0].sw > 0 && o.zooms[0].pos === 'free');
            await until(p, () => document.querySelector('[data-zi="0"] [data-dzi-recrop]')?.getAttribute('aria-pressed') === 'false', null, 'bouton relâché');
            await step(p); await p.click('.h-dg-dlg [data-dg-undo]');
            await until(p, () => document.querySelector('.h-dg-dlg [data-dg-preview]')._dgmApi.spec().o.zooms[0].b[3] > 48.5, null, '↶ : de nouveau Paris');
            await step(p);
        });
        await t('navigateur : 👁 masquer pour un temps (comme un calque), puis montrer', async () => {
            await p.waitForSelector('[data-zi="0"] [data-dzi-eye]'); await p.click('[data-zi="0"] [data-dzi-eye]');
            await until(p, s => !document.querySelector(s + ' [data-geo-zoom="0"]') && !document.querySelector('.h-dg-dlg [data-dg-preview] > .dgm-zh'), PV, 'masqué, sans poignée');
            await until(p, () => document.querySelector('[data-zi="0"]')?.classList.contains('is-hidden') && document.querySelector('[data-zi="0"] .h-dzi-pvw')?.classList.contains('is-empty'), null, 'toujours dans la liste');
            assert.equal(await p.$eval('[data-zi="0"] [data-dzi-eye]', e => e.getAttribute('aria-pressed')), 'false'); assert.equal((await specO(p)).zooms[0].hide, true);
            await step(p); await p.click('[data-zi="0"] [data-dzi-eye]');
            await until(p, s => document.querySelector(s + ' [data-geo-zoom="0"]') && document.querySelector('.h-dg-dlg [data-dg-preview] > .dgm-zh'), PV, 'de nouveau là');
            assert.equal((await specO(p)).zooms[0].hide, undefined); await step(p);
        });
        let tplB = null, tplSw = 0;
        await t('navigateur : ☆ Enregistrer comme modèle', async () => {
            const o = await specO(p); tplB = o.zooms[0].b; tplSw = o.zooms[0].sw;
            await p.click('[data-zi="0"] [data-dzi-tpl-save]');
            await until(p, () => document.querySelectorAll('[data-dzi-tpl-use]').length === 1, null, 'modèle dans la liste');
            const L = await p.evaluate(k => JSON.parse(localStorage.getItem(k)), 'genealogie-diagram-zoom-modeles');
            assert.equal(L.list.length, 1); assert.deepEqual(L.list[0].b, tplB); assert.equal(L.list[0].sw, tplSw); assert.equal(L.list[0].pos, 'free'); assert.equal(L.list[0].t, 'Paris et petite couronne');
            assert.ok(L.list[0].at[0] > 0 && L.list[0].at[1] > 0); assert.equal(L.list[0].hide, undefined);
        });
        await t('navigateur : retirer le zoom, puis « ↶ Annuler » (aucune question)', async () => {
            await step(p); await p.click('[data-dzi-del="0"]');
            await until(p, s => !document.querySelector(s + ' [data-geo-zoom]'), PV, 'zoom retiré');
            await p.locator('button', {hasText: '↶ Annuler'}).last().click();
            await until(p, s => document.querySelector(s + ' [data-geo-zoom="0"]'), PV, 'zoom revenu');
            assert.deepEqual((await specO(p)).zooms[0].b, tplB);
        });
        await t('navigateur : le modèle repris sur une autre carte', async () => {
            await p.evaluate(() => { document.getElementById('zoom-host').remove(); const host = document.createElement('div'); host.id = 'zoom-host2'; document.body.prepend(host); const R0 = window.LCNDA_EXT.diagramRender, s = R0.KINDS.choropleth.sample();
                window.LCNDA_EXT.openDiagramEditor(null, {spec: {kind: 'choropleth', ...s, o: {...s.o, title: 'Mariages DURAND et VALOMBRE', zooms: []}}, name: 'Mariages DURAND et VALOMBRE', host}); });
            await until(p, s => document.querySelector(s + ' [data-geo-map]') && !document.querySelector(s + ' [data-geo-zoom]'), PV, 'autre carte, sans zoom');
            await section(p, 'zooms-iles'); await p.waitForSelector('[data-dzi-tpl-use]');
            await p.click('[data-dzi-tpl-use]');
            await until(p, s => document.querySelector(s + ' [data-geo-zoom="0"]'), PV, 'zoom du modèle');
            const o = await specO(p); assert.deepEqual(o.zooms[0].b, tplB); assert.equal(o.zooms[0].sw, tplSw); assert.equal(o.zooms[0].pos, 'free'); assert.equal(o.zooms[0].t, 'Paris et petite couronne');
            const w = await p.$eval(`${PV} [data-geo-map] [data-geo-hit]`, e => Number(e.getAttribute('width'))), d = await drawn(p); assert.ok(Math.abs(d.S - tplSw * w) < .6, 'même taille de cadre');
            await step(p); await p.click('[data-dzi-tpl-del]');
            await until(p, () => !document.querySelector('[data-dzi-tpl-use]'), null, 'modèle supprimé');
            await p.locator('button', {hasText: '↶ Annuler'}).last().click();
            await until(p, () => document.querySelectorAll('[data-dzi-tpl-use]').length === 1, null, 'modèle revenu');
            if (shots) await p.screenshot({path: path.join(shots, 'zooms-reglage.png')});
        });
        await ctx.close();
        const c2 = await browser.newContext({viewport: {width: 390, height: 844}, colorScheme: 'dark'}), q = await c2.newPage(); watch(q); await ready(q);
        await q.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
        await t('navigateur : 390 px en sombre, rien ne déborde', async () => {
            await q.evaluate(() => { const host = document.createElement('div'); host.id = 'zoom-host'; document.body.prepend(host); const R0 = window.LCNDA_EXT.diagramRender, s = R0.KINDS.choropleth.sample();
                window.LCNDA_EXT.openDiagramEditor(null, {spec: {kind: 'choropleth', ...s, o: {...s.o, zooms: [{t: 'Paris', b: [2.06, 48.66, 2.64, 49.02], k: 'pc', sw: .3, pos: 'free', at: [.05, .05]}]}}, name: 'Décès LACOMBE', host}); });
            await q.waitForSelector(PV + ' [data-geo-zoom="0"]'); await section(q, 'zooms-iles'); await q.waitForSelector('[data-zi="0"] [data-dzi-pan="e"]');
            await until(q, () => document.querySelector('[data-zi="0"] [data-dzi-pv] g'), null, 'petit aperçu');
            const over = await q.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); assert.ok(over <= 1, 'la page déborde de ' + over);
            const sec = await q.$eval('[data-dgp-xsec="zooms-iles"]', e => e.scrollWidth - e.clientWidth); assert.ok(sec <= 1, 'la section déborde de ' + sec);
            for (const sel of ['[data-zi="0"] [data-dzi-pan="e"]', '[data-zi="0"] [data-dzi-recrop]', '[data-zi="0"] [data-dzi-tpl-save]', '[data-zi="0"] .h-dzi-pvw']) { await q.$eval(sel, e => e.scrollIntoView()); const b = await (await q.$(sel)).boundingBox(); assert.ok(b && b.x >= 0 && b.x + b.width <= 391, sel + ' se voit'); }
            assert.equal(await q.$eval('[data-zi="0"] .h-dzi-pvw', e => getComputedStyle(e).backgroundColor), 'rgb(29, 29, 31)', 'aperçu sur fond sombre');
            assert.equal(await q.$eval('.h-dg-dlg [data-dg-preview] > .dgm-zh', e => getComputedStyle(e).backgroundColor), 'rgb(29, 29, 31)', 'poignée sombre');
            for (const sel of ['[data-dzi-eye]', '[data-dzi-mv="n"]', '[data-dzi-bs="+"]', '[data-dzi-zm="out"]', '[data-dzi-pan="s"]']) assert.ok(await q.$eval(`[data-zi="0"] ${sel}`, e => e.getAttribute('aria-label')), sel + ' a un nom');
            if (shots) await q.screenshot({path: path.join(shots, 'zooms-reglage-390.png'), fullPage: false});
        });
        await c2.close();
        await t('navigateur : aucune erreur JavaScript', () => { assert.deepEqual(errors, []); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};

(async () => {
    await sandbox();
    await browserPart();
    console.log(failed ? `${failed} essai(s) en échec sur ${n + failed}` : `🔍 Un zoom réglé à la main : ${n} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
