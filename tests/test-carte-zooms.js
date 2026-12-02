'use strict';
/**
 * 🔍 Zooms et îles des cartes colorées (assets/js/heritage-diagram-cartes.js : zoomsOf, islesCfg, islandGroups, zoomInsets, isleInsets,
 * ⚙️ Personnaliser → « 🔍 Zooms et îles » ; heritage-diagram-fond-carte.js : chrome) :
 *     node tests/test-carte-zooms.js
 * 1. Sans navigateur : réglages bornés (rien d'autre ne passe) ; « Paris et petite couronne » par défaut comme avant ; le fond nuit et le
 *    vieux papier DANS chaque vignette (zoom et îles), cadre et titre accordés ; un zoom sur Marseille ; coins ; îles décochées, à droite,
 *    seulement celles qui ont des chiffres, Corse en vignette, ordre ; autres pays (États-Unis : Alaska et Hawaï ; Espagne : Canaries ;
 *    Portugal : Açores et Madère).
 * 2. Navigateur (Playwright, sinon partie sautée), base neuve, éditeur dans la page (↶) : fond nuit puis papier dans les vignettes (couleur
 *    calculée) ; zoom sur Marseille par la case de recherche ; déplacé dans un coin puis glissé à la main ; zoom de Paris retiré ; Mayotte
 *    décochée ; îles à droite ; seulement celles qui ont des chiffres ; ordre au clavier ; ↶ ; gardé (enregistré) et repris à l'export SVG ;
 *    390 px en sombre ; aucune erreur JavaScript. Noms fictifs.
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
const MARSEILLE = [5.17, 43.16, 5.62, 43.44];
const draw = async (o = {}, W = 900, more = {}) => { const s = K.sample(); return R.svg(await K.resolve({kind: 'choropleth', ...s, ...more, o: {...s.o, ...o}}), W); };
/** le morceau d'une vignette (de son ouverture à la suivante) */
const part = (svg, attr) => { const i = svg.indexOf(attr); if (i < 0) return ''; const j = svg.indexOf('<g data-geo-', i); return svg.slice(i, j < 0 ? undefined : j); };
const J = x => JSON.parse(JSON.stringify(x)); // les tableaux du bac à sable → ceux d'ici
const mapW = svg => Number(svg.match(/data-geo-hit="1" width="([\d.]+)"/)[1]);
const isles = svg => [...svg.matchAll(/data-geo-isle="([\w.-]+)" data-x="([\d.]+)" data-y="([\d.]+)"/g)].map(m => ({k: m[1], x: Number(m[2]), y: Number(m[3])}));

const sandbox = async () => {
    await t('réglages bornés ; « Paris et petite couronne » par défaut, comme avant', () => {
        assert.deepEqual(J(GC.zoomsOf({map: 'fr'}).map(z => z.k)), ['pc']);
        assert.deepEqual(J(GC.zoomsOf({map: 'fr', level: 'reg'})), [], 'régions : pas de zoom par défaut');
        assert.deepEqual(J(GC.zoomsOf({map: 'fr', idf: 'none'})), []);
        assert.deepEqual(J(GC.zoomsOf({map: 'fr', zooms: []})), [], 'liste vide : aucun zoom (même pas Paris)');
        const z = GC.zoomsOf({zooms: [{t: 'x'.repeat(99), b: MARSEILLE, size: 'énorme', pos: '<b>', at: [3, -1], link: 0}, {b: [1, 2]}, {b: ['a', 1, 2, 3]}, 'rien', {b: [0, 0, 200, 80]}]});
        assert.equal(z.length, 1, 'boîtes invalides écartées'); assert.equal(z[0].t.length, 60); assert.equal(z[0].size, ''); assert.equal(z[0].pos, '');
        assert.deepEqual(J(z[0].at), [1, 0], 'place ramenée dans la carte'); assert.equal(z[0].link, true, '0 n’est pas « non »');
        assert.equal(GC.zoomsOf({zooms: Array.from({length: 20}, () => ({b: MARSEILLE}))}).length, 8, '8 zooms au plus');
        const I = GC.islesCfg({isles: {hide: ['976', '<x>', 3], pos: 'partout', size: 99, at: {'971': [.5, .5], '../': [1, 1], '972': 'x'}, corse: 'oui', only: 'true'}});
        assert.deepEqual(J([...I.hide]), ['976']); assert.equal(I.pos, ''); assert.equal(I.size, 2.5); assert.deepEqual(Object.keys(I.at), ['971']); assert.equal(I.corse, ''); assert.equal(I.only, false);
        assert.equal(GC.ZOOM_PRESETS.length, 10);
        for (const k of ['pc', 'lyon', 'marseille', 'lille', 'toulouse', 'bordeaux', 'nantes', 'strasbourg', 'nice']) assert.ok(GC.ZOOM_PRESETS.some(p => p[0] === k), k);
    });
    await t('le fond nuit dans chaque vignette (zoom et îles), cadre et titre accordés', async () => {
        const s = await draw({mapBg: 'night'}), z = part(s, 'data-geo-inset="idf"');
        assert.ok(z, 'zoom de Paris'); assert.match(z, /data-map-bg="night"><rect [^>]*fill="#141a26"/, 'mer de nuit dans le zoom'); assert.match(z, /<title>Paris \(75\) : 11 naissances/);
        assert.match(z, /^data-geo-inset="idf" data-geo-zoom="0" data-x="[\d.]+" data-y="[\d.]+" transform="[^"]+"><rect [^>]*fill="#1b2232"/, 'cadre sombre');
        assert.match(z, /fill="#e6ebf3"[^>]*>Paris et petite couronne<\/text>/, 'titre clair sur la nuit');
        assert.deepEqual(isles(s).map(x => x.k), ['971', '972', '973', '974', '976']);
        for (const k of ['971', '972', '973', '974', '976']) { const g = part(s, `data-geo-isle="${k}"`); assert.match(g, /data-map-bg="night"><rect [^>]*fill="#141a26"/, k); assert.match(g, /fill="#1b2232"/, k + ' cadre'); }
        assert.match(part(s, 'data-geo-isle="971"'), /<title>Guadeloupe \(971\) : 1 naissance/, 'chiffre et bulle dans l’île');
        assert.doesNotMatch(s, /NaN|undefined|Infinity/);
        const plain = await draw({}); assert.doesNotMatch(part(plain, 'data-geo-isle="971"'), /data-map-bg/, 'sans réglage : la mer d’avant'); assert.match(part(plain, 'data-geo-isle="971"'), /fill="#e3edf6"/);
    });
    await t('le vieux papier, le dégradé, le filtre, l’opacité et le quadrillage aussi', async () => {
        const s = await draw({mapBg: 'paper', mapBgGrid: '1', mapBgFilter: 'sepia', mapBgOpacity: 60});
        for (const a of ['data-geo-inset="idf"', 'data-geo-isle="972"']) { const g = part(s, a);
            assert.match(g, /data-map-bg="paper" opacity="0.6" filter="url\(#[^)]+\)"/, a); assert.match(g, /feTurbulence/, a + ' papier'); assert.match(g, /\.393 \.769/, a + ' sépia'); assert.match(g, /data-map-grid="1"/, a + ' quadrillage'); assert.match(g, /fill="#efe2c4"/, a + ' cadre papier'); }
        const gr = await draw({mapBg: 'gradient', mapBgColor: '#102030', mapBgColor2: '#405060'});
        assert.match(part(gr, 'data-geo-isle="974"'), /stop-color="#405060"/); assert.match(part(gr, 'data-geo-isle="974"'), /fill="#102030"/, 'cadre de la couleur du fond (foncée : texte clair)');
        const tl = await draw({mapBg: 'tile:offline'}); assert.match(part(tl, 'data-geo-inset="idf"'), /data-map-bg="tile:offline"/); assert.match(part(tl, 'data-geo-inset="idf"'), /<image id="[^"]+bgbt0"/, 'tuiles dans le zoom');
        const ids = [...tl.matchAll(/ id="([^"]+)"/g)].map(m => m[1]); assert.equal(new Set(ids).size, ids.length, 'aucun id en double');
    });
    await t('un zoom sur Marseille, dans un coin ou à la main ; trait et cadre au choix', async () => {
        const s = await draw({zooms: [{t: 'Marseille', b: MARSEILLE, pos: 'tr', size: 'm'}]});
        const z = part(s, 'data-geo-inset="zoom"'); assert.match(z, />Marseille<\/text>/); assert.match(z, /<title>Bouches-du-Rhône \(13\) : 2 naissances/);
        assert.doesNotMatch(s, /data-geo-inset="idf"/, 'Paris retiré : la liste remplace le défaut');
        const x = Number(z.match(/data-x="([\d.]+)"/)[1]), y = Number(z.match(/data-y="([\d.]+)"/)[1]); assert.ok(x > 600 && y < 10, `en haut à droite : ${x}, ${y}`);
        assert.match(s, /data-geo-zoomlink="0"/); assert.match(s, /data-geo-zoombox="0"/);
        const f = await draw({zooms: [{t: 'Marseille', b: MARSEILLE, pos: 'free', at: [.4, .5], link: false, box: false}]}), zf = part(f, 'data-geo-zoom="0"');
        assert.equal(Number(zf.match(/data-x="([\d.]+)"/)[1]), Math.round(mapW(f) * .4 * 10) / 10); assert.doesNotMatch(f, /data-geo-zoomlink|data-geo-zoombox/);
        const two = await draw({zooms: [{b: GC.ZOOM_PRESETS[0][2], k: 'pc', t: ''}, {t: 'Marseille', b: MARSEILLE, pos: 'tl'}, {t: 'Lyon', b: GC.ZOOM_PRESETS[2][2], pos: 'tl'}]});
        assert.equal((two.match(/data-geo-zoom="\d"/g) || []).length, 3, 'trois zooms');
        const box = k => { const g = part(two, `data-geo-zoom="${k}"`); return [Number(g.match(/data-x="([\d.]+)"/)[1]), Number(g.match(/data-y="([\d.]+)"/)[1])]; };
        assert.ok(box(2)[1] > box(1)[1] + 50, 'deux zooms dans le même coin : le second se pousse dessous');
        assert.doesNotMatch(await draw({}, 390), /NaN|undefined|Infinity/);
    });
    await t('les îles : décochées, à droite, seulement celles qui ont des chiffres, Corse en vignette, ordre', async () => {
        const h = await draw({isles: {hide: ['976']}}); assert.deepEqual(isles(h).map(x => x.k), ['971', '972', '973', '974']); assert.doesNotMatch(h, /Mayotte/, 'Mayotte absente');
        const r = isles(await draw({isles: {pos: 'right'}})); assert.equal(new Set(r.map(x => x.x)).size, 1, 'une colonne'); assert.ok(r[0].x > 700, 'à droite : ' + r[0].x);
        const b = isles(await draw({isles: {pos: 'bottom'}})); assert.equal(new Set(b.map(x => x.y)).size, 1, 'une rangée');
        assert.deepEqual(isles(await draw({isles: {only: true}})).map(x => x.k), ['971'], 'seulement la Guadeloupe (1 naissance)');
        const c = await draw({isles: {corse: 'inset'}}); assert.ok(isles(c).some(x => x.k === 'corse')); assert.match(part(c, 'data-geo-isle="corse"'), /Haute-Corse/);
        assert.doesNotMatch(c.slice(0, c.indexOf('data-geo-isle')), /<title>Haute-Corse/, 'la Corse n’est plus à sa place');
        assert.deepEqual(isles(await draw({isles: {order: ['976', '971']}})).map(x => x.k).slice(0, 2), ['976', '971']);
        const fs0 = await draw({isles: {pos: 'free', at: {'971': [.5, .5]}}}), fr = isles(fs0); assert.equal(fr.find(x => x.k === '971').x, mapW(fs0) / 2, 'à la moitié de la carte');
        const big = isles(await draw({isles: {size: 2}})), small = isles(await draw({}));
        assert.ok(big[0].y < small[0].y, 'plus grandes : elles montent');
        assert.equal(isles(await draw({insets: false})).length, 0, 'sans vignettes');
        assert.equal(isles(await draw({frame: 'sudouest'})).length, 0, 'cadrage : pas de vignette');
        const com = await draw({level: 'com'}, 900, {rows: [{label: 'Pointe-à-Pitre', s0: 2}, {label: 'Rennes', s0: 3}]});
        assert.deepEqual(isles(com).map(x => x.k), ['971', '972', '973', '974', '976'], 'communes : une vignette par département d’outre-mer');
    });
    await t('autres pays : Alaska et Hawaï, Canaries, Açores et Madère', async () => {
        const one = async (cc, rows = []) => R.svg(await K.resolve({kind: 'choropleth', o: {map: 'pays', country: cc}, rows}), 900);
        const us = await one('US', [{label: 'Alaska', s0: 4}]); assert.deepEqual(isles(us).map(x => x.k), ['US-AK', 'US-HI']); assert.match(part(us, 'data-geo-isle="US-AK"'), /<title>Alaska/);
        const es = await one('ES'); assert.ok(isles(es).some(x => /^(ES-TF|ES-GC|r-canary-is)$/.test(x.k)), 'Canaries : ' + isles(es).map(x => x.k)); assert.match(es, /data-geo-isle="(ES-TF|ES-GC|r-canary-is)"[^]*?>Îles Canaries<\/text>/);
        const esP = R.svg(await K.resolve({kind: 'choropleth', o: {map: 'pays', country: 'ES', level: 'adm1'}, rows: []}), 900); assert.match(esP, /data-geo-isle="ES-(TF|GC)"[^]*?>Îles Canaries<\/text>/, 'provinces : les deux regroupées');
        assert.deepEqual(isles(await one('PT')).map(x => x.k).sort(), ['PT-20', 'PT-30']);
        assert.equal(isles(await one('DE')).length, 0, 'Allemagne : rien d’éloigné');
        assert.deepEqual(isles(R.svg(await K.resolve({kind: 'choropleth', o: {map: 'pays', country: 'US', isles: {hide: ['US-HI']}}, rows: []}), 900)).map(x => x.k), ['US-AK']);
        for (const cc of ['US', 'ES', 'PT']) assert.doesNotMatch(await one(cc), /NaN|undefined|Infinity/, cc);
    });
};

/* ── 2. Navigateur ── */
const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'});
const freePort = () => new Promise(res => { const s = require('node:net').createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
const browserPart = async () => {
    if (!php) { console.log('… pas de PHP : partie navigateur sautée'); return; }
    let chromium; try { ({chromium} = require('playwright')); } catch (_) { console.log('… pas de Playwright : partie navigateur sautée'); return; }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-zooms-'));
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
    const ready = async p => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramPerso && window.LCNDA_EXT?.diagramFondCarte?.chrome && window.LCNDA_EXT?.diagramCartes?.zoomsOf, null, {timeout: 30000}); await p.waitForTimeout(400); };
    const until = (p, fn, arg, what, timeout = 15000) => p.waitForFunction(fn, arg, {timeout}).catch(() => { throw new Error('attente : ' + what); });
    const PV = '.h-dg-dlg [data-dg-preview] svg';
    const section = async (p, id) => { if (!(await p.$('.h-dg-dlg [data-dgp]'))) { await p.click('.h-dg-dlg [data-dg-tab="perso"]'); await p.waitForSelector('.h-dg-dlg [data-dgp]'); } await p.evaluate(x => document.querySelectorAll(`[data-dgp-xsec="${x}"]`).forEach(d => { d.open = true; }), id); };
    const fillOf = (p, sel) => p.$eval(sel, e => getComputedStyle(e).fill);
    const specO = p => p.evaluate(() => JSON.parse(JSON.stringify(document.querySelector('.h-dg-dlg [data-dg-preview]')._dgmApi.spec().o)));
    const NAME = 'Naissances des Fictivon';
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 950}, acceptDownloads: true});
        const p = await ctx.newPage(); watch(p); await ready(p);
        // l'éditeur DANS la page (comme l'onglet Diagrammes) : enregistré tout seul, ↶ ↷
        await p.evaluate(name => { const host = document.createElement('div'); host.id = 'zoom-host'; document.body.prepend(host); const R0 = window.LCNDA_EXT.diagramRender;
            window.LCNDA_EXT.openDiagramEditor(null, {spec: {kind: 'choropleth', ...R0.KINDS.choropleth.sample()}, name, host}); }, NAME);
        await until(p, s => document.querySelector(s + ' [data-geo-isle="971"]') && document.querySelector(s + ' [data-geo-inset="idf"]'), PV, 'carte dessinée, Paris et les îles');
        await t('navigateur : le fond nuit dans les vignettes (couleur de fond calculée), cadre sombre', async () => {
            await section(p, 'fond-carte'); await p.selectOption('[data-fdc-mode]', 'night');
            await until(p, s => document.querySelector(s + ' [data-geo-zoom="0"] [data-map-bg="night"]') && document.querySelector(s + ' [data-geo-isle="976"] [data-map-bg="night"]'), PV, 'nuit dans les vignettes');
            assert.equal(await fillOf(p, `${PV} [data-geo-zoom="0"] [data-map-bg="night"] > rect`), 'rgb(20, 26, 38)');
            for (const k of ['971', '972', '973', '974', '976']) assert.equal(await fillOf(p, `${PV} [data-geo-isle="${k}"] [data-map-bg="night"] > rect`), 'rgb(20, 26, 38)', k);
            assert.equal(await fillOf(p, `${PV} [data-geo-zoom="0"] > rect`), 'rgb(27, 34, 50)', 'cadre du zoom');
            assert.equal(await fillOf(p, `${PV} [data-geo-isle="971"] > text`), 'rgb(230, 235, 243)', 'titre lisible');
            if (shots) await (await p.$('.h-dg-dlg [data-dg-preview]')).screenshot({path: path.join(shots, 'navigateur-nuit.png')});
        });
        await t('navigateur : le vieux papier aussi', async () => {
            await p.selectOption('[data-fdc-mode]', 'paper');
            await until(p, s => document.querySelector(s + ' [data-geo-isle="972"] [data-map-bg="paper"]'), PV, 'papier dans les îles');
            assert.equal(await fillOf(p, `${PV} [data-geo-isle="972"] [data-map-bg="paper"] > rect`), 'rgb(239, 226, 196)');
            assert.equal(await fillOf(p, `${PV} [data-geo-zoom="0"] [data-map-bg="paper"] > rect`), 'rgb(239, 226, 196)');
            await p.selectOption('[data-fdc-mode]', 'night'); await until(p, s => document.querySelector(s + ' [data-geo-isle="972"] [data-map-bg="night"]'), PV, 'de nouveau la nuit');
        });
        await t('navigateur : la section 🔍 Zooms et îles ; un zoom sur Marseille par son nom', async () => {
            await section(p, 'zooms-iles');
            assert.equal(await p.$eval('[data-dzi] [data-zi="0"] [data-dzi-z="t"]', e => e.value), 'Paris et petite couronne', 'Paris par défaut dans la liste');
            const presets = await p.$$eval('[data-dzi-preset] option', os => os.map(o => o.value).filter(Boolean)); assert.equal(presets.length, 10, presets.join());
            assert.deepEqual(await p.$$eval('[data-dzi-show]', a => a.map(x => x.dataset.dziShow)), ['971', '972', '973', '974', '976']);
            await p.fill('[data-dzi-search]', 'Marseille');
            const item = p.locator('.dgm-ac .pk-item', {hasText: 'Marseille'}).first(); await item.waitFor({timeout: 30000}); await item.click();
            await until(p, s => [...document.querySelectorAll(s + ' [data-geo-zoom] text')].some(x => x.textContent === 'Marseille'), PV, 'vignette « Marseille »');
            const o = await specO(p); assert.equal(o.zooms.length, 2); assert.equal(o.zooms[1].t, 'Marseille'); assert.ok(o.zooms[1].b[0] < 5.4 && o.zooms[1].b[2] > 5.4 && o.zooms[1].b[1] < 43.3 && o.zooms[1].b[3] > 43.3, 'la boîte entoure Marseille');
            assert.equal(await p.$eval('[data-zi="1"] [data-dzi-z="t"]', e => e.value), 'Marseille');
        });
        const zxy = () => p.$eval(`${PV} [data-geo-zoom="1"]`, g => [Number(g.dataset.x), Number(g.dataset.y)]);
        const mapW = () => p.$eval(`${PV} [data-geo-map] [data-geo-hit]`, e => Number(e.getAttribute('width')));
        await t('navigateur : le zoom en bas à droite, puis glissé à la main', async () => {
            await p.selectOption('[data-zi="1"] [data-dzi-z="pos"]', 'tl');
            await until(p, s => { const g = document.querySelector(s + ' [data-geo-zoom="1"]'); return g && Number(g.dataset.x) < 10; }, PV, 'en haut à gauche');
            const [x0, y0] = await zxy(); assert.ok(y0 > 100, 'sous le zoom de Paris, déjà dans ce coin : ' + y0);
            await p.selectOption('[data-zi="1"] [data-dzi-z="size"]', 's');
            await p.selectOption('[data-zi="1"] [data-dzi-z="pos"]', 'br');
            await until(p, ([s, w]) => { const g = document.querySelector(s + ' [data-geo-zoom="1"]'); return g && Number(g.dataset.x) > w * .6 && Number(g.dataset.y) > 300; }, [PV, await mapW()], 'en bas à droite');
            const [x1, y1] = await zxy(); assert.ok(x1 !== x0 || y1 !== y0);
            const bb = await (await p.$(`${PV} [data-geo-zoom="1"] > rect`)).boundingBox();
            await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await p.mouse.move(bb.x + bb.width / 2 - 60, bb.y + bb.height / 2 - 40, {steps: 6}); await p.mouse.move(bb.x + bb.width / 2 - 120, bb.y + bb.height / 2 - 80, {steps: 6}); await p.mouse.up();
            await until(p, () => document.querySelector('.h-dg-dlg [data-dg-preview]')._dgmApi.spec().o.zooms[1].pos === 'free', null, 'à la main');
            await until(p, ([s, x]) => { const g = document.querySelector(s + ' [data-geo-zoom="1"]'); return g && Number(g.dataset.x) < x - 40; }, [PV, x1], 'glissé vers la gauche');
            const o = await specO(p); assert.ok(o.zooms[1].at[0] > 0 && o.zooms[1].at[0] < 1 && o.zooms[1].at[1] > 0, JSON.stringify(o.zooms[1].at));
            await until(p, () => document.querySelector('[data-zi="1"] [data-dzi-z="pos"]')?.value === 'free' && document.querySelector('[data-zi="1"] [data-dzi-z="ax"]'), null, 'réglage « à la main » et ses deux cases');
            const map = await (await p.$('.h-dg-dlg [data-dg-preview] [data-geo-map]')).evaluate(e => e.getAttribute('style') || ''); assert.doesNotMatch(map, /translate\((?!0px)/, 'la carte n’a pas bougé');
        });
        await t('navigateur : retirer le zoom de Paris', async () => {
            await p.click('[data-dzi-del="0"]');
            await until(p, s => !document.querySelector(s + ' [data-geo-inset="idf"]') && document.querySelectorAll(s + ' [data-geo-zoom]').length === 1, PV, 'Paris retiré');
            assert.deepEqual((await specO(p)).zooms.map(z => z.t), ['Marseille']);
            await p.waitForTimeout(450); // ↶ : une étape par geste (l'éditeur garde un instantané 350 ms après le dernier changement)
        });
        await t('navigateur : les îles — Mayotte décochée, à droite, ordre au clavier, seulement celles qui ont des chiffres', async () => {
            await p.click('[data-dzi-show="976"]');
            await until(p, s => !document.querySelector(s + ' [data-geo-isle="976"]') && document.querySelector(s + ' [data-geo-isle="971"]'), PV, 'Mayotte absente'); await p.waitForTimeout(450);
            await p.selectOption('[data-dzi-i="pos"]', 'right');
            await until(p, s => { const g = [...document.querySelectorAll(s + ' [data-geo-isle]')], w = Number(document.querySelector(s + ' [data-geo-map] [data-geo-hit]').getAttribute('width')); return g.length === 4 && g.every(x => Number(x.dataset.x) > w * .8); }, PV, 'îles à droite');
            await p.focus('[data-dzi-down="971"]'); await p.keyboard.press('Enter');
            await until(p, () => [...document.querySelectorAll('[data-dzi-key]')].map(x => x.dataset.dziKey).join() === '972,971,973,974,976', null, 'ordre changé au clavier');
            assert.equal(await p.evaluate(() => document.activeElement?.dataset.dziDown), '971', 'le bouton garde la main');
            assert.deepEqual((await specO(p)).isles.order, ['972', '971', '973', '974', '976']);
            if (shots) await (await p.$('.h-dg-dlg [data-dg-preview]')).screenshot({path: path.join(shots, 'navigateur-marseille-iles-droite.png')});
            await p.waitForTimeout(450); await p.click('[data-dzi-i="only"]');
            await until(p, s => [...document.querySelectorAll(s + ' [data-geo-isle]')].map(x => x.dataset.geoIsle).join() === '971', PV, 'seulement la Guadeloupe');
        });
        await t('navigateur : ↶ défait (les îles reviennent)', async () => {
            await p.waitForTimeout(500);
            await p.click('.h-dg-dlg [data-dg-undo]');
            await until(p, s => document.querySelectorAll(s + ' [data-geo-isle]').length === 4 && !document.querySelector(s + ' [data-geo-isle="976"]'), PV, '↶ : quatre îles, Mayotte toujours décochée');
            await until(p, () => document.querySelector('[data-dzi-i="only"]')?.checked === false, null, 'case décochée');
            assert.equal((await specO(p)).isles.only, undefined);
        });
        let savedId = 0;
        await t('navigateur : gardé dans le diagramme (enregistré tout seul) et repris à l’export SVG', async () => {
            await until(p, () => /Enregistré/.test(document.querySelector('.h-dg-dlg [data-ui-status]')?.textContent || ''), null, 'enregistré', 20000);
            const list = await (await fetch(base + 'api.php?action=diagrams')).json(), d = list.diagrams.find(x => x.name === NAME); assert.ok(d, 'enregistré'); savedId = d.id;
            assert.deepEqual(d.spec.o.zooms.map(z => z.t), ['Marseille']); assert.equal(d.spec.o.zooms[0].pos, 'free');
            assert.deepEqual(d.spec.o.isles.hide, ['976']); assert.equal(d.spec.o.isles.pos, 'right'); assert.equal(d.spec.o.mapBg, 'night');
            const [dl] = await Promise.all([p.waitForEvent('download'), p.evaluate(async id => { const I = window.LCNDA_EXT.diagramsInternals; await I.exportAs('svg', 'Zooms', I.specOf(I.byId(id))); }, savedId)]);
            const txt = fs.readFileSync(await dl.path(), 'utf8');
            assert.match(txt, /data-geo-inset="zoom" data-geo-zoom="0"/); assert.match(txt, />Marseille<\/text>/); assert.doesNotMatch(txt, /data-geo-isle="976"|Paris et petite couronne/);
            assert.match(txt, /data-geo-isle="971"[^>]*>[\s\S]*?data-map-bg="night"/); assert.equal((txt.match(/data-geo-isle=/g) || []).length, 4);
        });
        await ctx.close();
        const c2 = await browser.newContext({viewport: {width: 390, height: 844}, colorScheme: 'dark'}), q = await c2.newPage(); watch(q); await ready(q);
        await q.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
        await t('navigateur : 390 px en sombre, la section tient dans la largeur', async () => {
            await q.evaluate(id => window.LCNDA_EXT.openDiagramEditor(id), savedId); await q.waitForSelector(PV + ' [data-geo-map]');
            await section(q, 'zooms-iles'); await q.waitForSelector('[data-dzi] [data-dzi-show="971"]');
            const over = await q.$eval('[data-dgp-xsec="zooms-iles"]', e => e.scrollWidth - e.clientWidth); assert.ok(over <= 1, 'déborde de ' + over);
            for (const sel of ['[data-dzi-search]', '[data-dzi-i="pos"]', '[data-zi="0"] [data-dzi-z="pos"]']) { await q.$eval(sel, e => e.scrollIntoView()); const b = await (await q.$(sel)).boundingBox(); assert.ok(b && b.x >= 0 && b.x + b.width <= 391, sel + ' se voit'); }
            assert.notEqual(await q.$eval('[data-dzi] .h-dzi-z', e => getComputedStyle(e).backgroundColor), 'rgb(250, 251, 252)', 'fond sombre');
            const svg = await q.$eval(PV, e => e.outerHTML); assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
            if (shots) await q.screenshot({path: path.join(shots, 'navigateur-390-sombre.png'), fullPage: false});
        });
        await c2.close();
        await t('navigateur : aucune erreur JavaScript', () => { assert.deepEqual(errors, []); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};

(async () => {
    await sandbox();
    await browserPart();
    console.log(failed ? `${failed} essai(s) en échec sur ${n + failed}` : `🔍 Zooms et îles des cartes : ${n} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
