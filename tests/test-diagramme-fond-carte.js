'use strict';
/**
 * 🗺️ Le fond des cartes des diagrammes (assets/js/heritage-diagram-fond-carte.js, branché dans drawBase de heritage-diagram-cartes.js
 * et resolveLive de heritage-diagrams.js) :
 *     node tests/test-diagramme-fond-carte.js
 * 1. Sans navigateur : le réglage lu et borné (rien d'autre ne passe) ; chaque mode (aucun, couleur, frontières, tuiles, opacité,
 *    filtre) ; les tuiles posées dans la projection (Lambert azimutale, Mercator) tombent là où la carte met leurs coins ;
 *    au plus 96 tuiles ; un dessin sans réglage reste celui d'avant (rien ne change pour les cartes existantes).
 * 2. Navigateur (Playwright, sinon partie sautée), base neuve : ⚙️ Personnaliser → 🗺 Fond de carte sur une carte colorée ;
 *    le fond hors ligne de l'app (tuiles lues et mises dans le dessin), l'opacité et le sépia ; ↶ Annuler ; gardé avec le diagramme
 *    (enregistré, rouvert) ; export SVG et PNG avec ce fond ; « aucun fond », « couleur unie », « frontières seules » ;
 *    pas de section pour un diagramme qui n'est pas une carte ; mode consultation : rien ne se change ; 390 px sombre ;
 *    aucune erreur JavaScript.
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
const sb = {window: {}, console, setTimeout, clearTimeout, performance, Intl, fetch: () => new Promise(() => {}), Math, JSON};
sb.window.LCNDA_APP = {mapTileUrl: (k, z, x, y) => `tile/${k}/${z}/${x}/${y}.png`};
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-fond-carte.js']) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sb, {filename: f});
const ext = sb.window.LCNDA_EXT, F = ext.diagramFondCarte, GC = ext.diagramCartes;

const sandbox = async () => {
    await t('le réglage est lu et borné', () => {
        assert.equal(F.read({}).mode, ''); assert.equal(F.active({}), false);
        assert.equal(F.read({mapBg: 'none'}).mode, 'none'); assert.equal(F.read({mapBg: 'tile:cassini'}).tile, 'cassini');
        assert.equal(F.read({mapBg: 'tile:../x'}).mode, '', 'clé de tuile piégée refusée');
        assert.equal(F.read({mapBg: '<script>'}).mode, '');
        assert.equal(F.read({mapBgColor: 'red;x'}).color, '#f4f1ea', 'couleur piégée refusée');
        assert.equal(F.read({mapBgOpacity: 500}).opacity, 1); assert.equal(F.read({mapBgOpacity: -3}).opacity, .05); assert.equal(F.read({mapBgOpacity: 40}).opacity, .4);
        assert.equal(F.read({mapBgFilter: 'blur'}).filter, ''); assert.equal(F.read({mapBgFilter: 'sepia'}).filter, 'sepia');
        assert.equal(F.active({mapBgOpacity: 60}), true, 'opacité seule : le fond d’avant, plus pâle');
    });
    const pr = GC.fitProj('laea', [-5.2, 41.3, 9.6, 51.15], 900, 900, true), w = 900, h = pr.h;
    await t('chaque mode : aucun, couleur, frontières, tuiles, opacité, filtre', () => {
        const old = () => '<rect id="avant"/>', ctx = () => ['M0 0L10 10'];
        assert.equal(F.under({}, ctx, pr, w, h, 'u', old), null, 'rien de choisi : drawBase garde son fond');
        const none = F.under({mapBg: 'none'}, ctx, pr, w, h, 'u', old); assert.doesNotMatch(none.svg, /<rect|<path|<image/); assert.equal(none.plainFill, undefined);
        const col = F.under({mapBg: 'color', mapBgColor: '#123456'}, ctx, pr, w, h, 'u', old); assert.match(col.svg, /<rect[^>]*fill="#123456"/);
        const bor = F.under({mapBg: 'borders'}, ctx, pr, w, h, 'u', old); assert.match(bor.svg, /<path d="M0 0L10 10" fill="none"/); assert.equal(bor.plainFill, 'none'); assert.equal(bor.line('#ffffff'), '#7a7f88'); assert.equal(bor.line('#123456'), '#123456');
        const op = F.under({mapBgOpacity: 50, mapBgFilter: 'bw'}, ctx, pr, w, h, 'u', old);
        assert.match(op.svg, /<g data-map-bg="sealand" opacity="0.5" filter="url\(#ubgf\)"><rect id="avant"\/><\/g>/); assert.match(op.svg, /feColorMatrix type="saturate" values="0"/);
        const sep = F.under({mapBg: 'tile:offline', mapBgFilter: 'sepia'}, ctx, pr, w, h, 'u', old);
        assert.match(sep.svg, /\.393 \.769 \.189/); assert.match(sep.svg, /href="tile\/offline\/\d+\/\d+\/\d+\.png"/); assert.equal(sep.plainFill, 'none');
        assert.equal(F.under({mapBg: 'tile:nexistepas'}, ctx, pr, w, h, 'u', old).svg.includes('<image'), false, 'un fond absent de l’app : rien');
    });
    await t('plus de fonds : dégradé, vieux papier, nuit, méridiens seuls ; 8 effets ; quadrillage par-dessus ; valeurs piégées refusées', () => {
        const old = () => '<rect id="avant"/>', ctx = () => ['M0 0L10 10'];
        const gr = F.under({mapBg: 'gradient', mapBgColor: '#112233', mapBgColor2: '#445566'}, ctx, pr, w, h, 'u', old);
        assert.match(gr.svg, /<linearGradient id="ubgg"[^>]*><stop offset="0" stop-color="#112233"\/><stop offset="1" stop-color="#445566"\/>/); assert.match(gr.svg, /fill="url\(#ubgg\)"/);
        const pa = F.under({mapBg: 'paper'}, ctx, pr, w, h, 'u', old); assert.match(pa.svg, /feTurbulence/); assert.match(pa.svg, /<path d="M0 0L10 10"/); assert.equal(pa.line('#ffffff'), '#8b6a3e');
        const ni = F.under({mapBg: 'night'}, ctx, pr, w, h, 'u', old); assert.match(ni.svg, /fill="#141a26"/); assert.equal(ni.plainFill, '#262f41');
        const gt = F.under({mapBg: 'graticule'}, ctx, pr, w, h, 'u', old); assert.match(gt.svg, /data-map-grid="10"/); assert.equal(gt.plainFill, 'none');
        const g5 = F.under({mapBg: 'graticule', mapBgGrid: '5'}, ctx, pr, w, h, 'u', old); assert.match(g5.svg, /data-map-grid="5"/);
        assert.ok((g5.svg.match(/M/g) || []).length > (gt.svg.match(/M/g) || []).length, 'tous les 5° : plus de lignes que tous les 10°');
        const ov = F.under({mapBgGrid: '10'}, ctx, pr, w, h, 'u', old); assert.match(ov.svg, /<rect id="avant"\/><path d="M[^"]+" fill="none"[^>]*data-map-grid="10"/, 'quadrillage par-dessus le fond d’avant');
        assert.equal(F.active({mapBgGrid: '10'}), true);
        for (const k of ['faded', 'contrast', 'dark', 'blue', 'invert']) { const x = F.under({mapBg: 'color', mapBgFilter: k}, ctx, pr, w, h, 'u', old); assert.match(x.svg, /<filter id="ubgf"/, k); assert.match(x.svg, /filter="url\(#ubgf\)"/, k); }
        assert.equal(F.read({mapBgGrid: '7'}).grid, 0, 'pas un quadrillage connu'); assert.equal(F.read({mapBgColor2: 'url(x)'}).color2, '#cfe3f2');
        assert.equal(F.read({mapBg: 'gradientx'}).mode, ''); assert.equal(F.read({mapBgFilter: 'url(#x)'}).filter, '');
    });
    await t('les tuiles tombent là où la carte met leurs coins (Lambert azimutale et Mercator), au plus 96', () => {
        for (const [kind, view, W] of [['laea', [-5.2, 41.3, 9.6, 51.15], 900], ['mercator', [-5.2, 41.3, 9.6, 51.15], 900], ['equalearth', [-180, -57, 180, 83.7], 1200], ['laea', [1.5, 47.5, 2.5, 48.2], 600]]) {
            const P = GC.fitProj(kind, view, W, W, true), list = F.tilesFor(P, W, P.h);
            assert.ok(list.length >= 1 && list.length <= 96, `${kind} : ${list.length} tuiles`);
            const svg = F.under({mapBg: 'tile:offline'}, null, P, W, P.h, 'v', null).svg;
            const uses = [...svg.matchAll(/<use href="#vbgbt(\d+)" transform="matrix\(([^)]+)\)"\/>/g)];
            assert.ok(uses.length >= list.length * .5, `${kind} : ${uses.length} morceaux posés pour ${list.length} tuiles`);
            // en Mercator, une tuile entière (k = 1) : son coin haut-gauche tombe sur le point projeté
            if (kind === 'mercator') { const [z, x, y] = list[Number(uses[0][1])], m = uses[0][2].split(' ').map(Number);
                const want = P.p(x / 2 ** z * 360 - 180, 180 / Math.PI * Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 2 ** z))));
                assert.ok(Math.hypot(m[4] - want[0], m[5] - want[1]) < .5, `coin ${m.slice(4)} ≠ ${want}`); }
            // n'importe quel carré : ses trois coins redressés tombent sur leurs points projetés (erreur < 0,5 px)
            const mm = [...svg.matchAll(/<clipPath id="vbgbt(\d+)c(\d+)_(\d+)"><polygon points="([^"]+)"\/><\/clipPath><g clip-path="url\(#vbgbt\d+c\d+_\d+\)"><use href="#vbgbt\d+" transform="matrix\(([^)]+)\)"\/><\/g>/g)];
            if (kind !== 'mercator' && mm.length) {
                const [, ti, ci, cj, , mat] = mm[Math.floor(mm.length / 2)], [tz, tx, ty] = list[Number(ti)], M = mat.split(' ').map(Number);
                const k2 = Math.max(...mm.filter(x => x[1] === ti).map(x => Number(x[2]))) + 1, st = 256 / k2, u0 = Number(ci) * st, v0 = Number(cj) * st;
                for (const [du, dv] of [[0, 0], [st, 0], [0, st], [st, st]]) {
                    const u = u0 + du, v = v0 + dv, lo2 = (tx + u / 256) / 2 ** tz * 360 - 180, la2 = 180 / Math.PI * Math.atan(Math.sinh(Math.PI * (1 - 2 * (ty + v / 256) / 2 ** tz)));
                    const pp = P.p(lo2, la2), q = [M[0] * u + M[2] * v + M[4], M[1] * u + M[3] * v + M[5]], err = Math.hypot(q[0] - pp[0], q[1] - pp[1]);
                    assert.ok(err < (du && dv ? 1 : .5), `${kind} : coin (${du},${dv}) à ${err.toFixed(2)} px`);
                }
            }
        }
    });
    await t('une carte sans réglage : le même dessin qu’avant', () => {
        const R = ext.diagramRender, s = {kind: 'flowmap', ...R.KINDS.flowmap.sample()}, a = R.svg(s);
        assert.doesNotMatch(a, /data-map-bg/);
        const b = R.svg({...s, o: {...(s.o || {}), mapBg: 'none'}});
        if (!/Chargement du fond/.test(a)) assert.match(b, /data-map-bg="none"/);
    });
};

/* ── 2. Navigateur ── */
const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'});
const freePort = () => new Promise(res => { const s = require('node:net').createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
const browserPart = async () => {
    if (!php) { console.log('… pas de PHP : partie navigateur sautée'); return; }
    let chromium; try { ({chromium} = require('playwright')); } catch (_) { console.log('… pas de Playwright : partie navigateur sautée'); return; }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-fdc-'));
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(php, ['-r', 'require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; db(); echo "ok";'], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (r.status !== 0) throw new Error(r.stderr || r.stdout);
    const seed = spawnSync(php, [path.join(appRoot, 'tests/fixtures/diagram-famille-seed.php')], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (seed.status !== 0 || !/^ok famille/m.test(seed.stdout)) throw new Error(seed.stderr || seed.stdout);
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch();
    const errors = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const ready = async p => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramPerso && window.LCNDA_EXT?.diagramFondCarte && window.LCNDA_EXT?.diagramCartes, null, {timeout: 30000}); await p.waitForTimeout(400); };
    const closeEditor = p => p.evaluate(() => document.querySelectorAll('.h-dg-dlg').forEach(d => { if (d.open) d.close(); d.remove(); }));
    const openSpec = async (p, spec, name = 'Fond') => { await closeEditor(p); await p.evaluate(([s, n2]) => { window.LCNDA_EXT.openDiagramEditor(null, {spec: s, name: n2}); }, [spec, name]); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg'); };
    const perso = async p => { await p.click('.h-dg-dlg [data-dg-tab="perso"]'); await p.waitForSelector('.h-dg-dlg [data-dgp]'); await p.evaluate(() => document.querySelectorAll('[data-dgp-xsec="fond-carte"]').forEach(d => { d.open = true; })); };
    const until = (p, fn, arg, what, timeout = 15000) => p.waitForFunction(fn, arg, {timeout}).catch(() => { throw new Error('attente : ' + what); });
    const apiGet = async (action, q = {}) => (await (await fetch(base + 'api.php?action=' + action + '&' + new URLSearchParams(q))).json());
    const sample = p => p.evaluate(() => { const R = window.LCNDA_EXT.diagramRender; return {kind: 'choropleth', ...R.KINDS.choropleth.sample()}; });
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 950}, acceptDownloads: true});
        const p = await ctx.newPage(); watch(p); await ready(p);
        await t('navigateur : 🗺 Fond de carte seulement pour les cartes', async () => {
            await openSpec(p, {kind: 'pie', o: {title: 'Parts'}, series: [{name: 'N'}], rows: [{label: 'A', s0: 3}, {label: 'B', s0: 5}]}); await perso(p);
            assert.equal(await p.$('[data-dgp-xsec="fond-carte"]'), null, 'pas pour un camembert');
            await openSpec(p, await sample(p)); await until(p, () => document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-geo-map]'), null, 'carte dessinée'); await perso(p);
            assert.ok(await p.$('[data-dgp-xsec="fond-carte"] [data-fdc-mode]'), 'la section est là');
            const opts = await p.$$eval('[data-fdc-mode] option', os => os.map(o => o.value));
            for (const v of ['', 'none', 'color', 'borders', 'tile:offline', 'tile:relief', 'tile:cassini', 'tile:etatmajor', 'tile:ta_osm_offline']) assert.ok(opts.includes(v), 'choix ' + v + ' : ' + opts.join(','));
        });
        await t('navigateur : fond hors ligne de l’app (tuiles mises dans le dessin), opacité, sépia, ↶ Annuler', async () => {
            await p.selectOption('[data-fdc-mode]', 'tile:offline');
            await until(p, () => document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-map-bg="tile:offline"] use'), null, 'tuiles posées');
            await until(p, () => { const im = [...document.querySelectorAll('.h-dg-dlg [data-dg-preview] svg image[id*="bgbt"]')]; return im.length && im.every(i => /^data:image\//.test(i.getAttribute('href'))); }, null, 'tuiles lues en data:', 30000);
            await p.$eval('[data-fdc-opacity]', e => { e.value = '50'; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); });
            await until(p, () => document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-map-bg="tile:offline"][opacity="0.5"]'), null, 'opacité 50 %');
            await p.click('[data-fdc-filter="sepia"]');
            await until(p, () => /\.393 \.769/.test(document.querySelector('.h-dg-dlg [data-dg-preview] svg')?.innerHTML || ''), null, 'sépia');
            // ↶ Annuler un changement de fond
            await p.selectOption('[data-fdc-mode]', 'none');
            await until(p, () => document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-map-bg="none"]'), null, 'aucun fond');
            await p.locator('.toast:has-text("Fond de carte changé") button:has-text("Annuler")').last().click();
            await until(p, () => document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-map-bg="tile:offline"]') && document.querySelector('[data-fdc-mode]')?.value === 'tile:offline', null, 'remis');
        });
        let savedId = 0;
        await t('navigateur : gardé avec le diagramme (enregistré, rouvert)', async () => {
            await p.click('.h-dg-dlg [data-dg-save]'); await p.waitForFunction(() => !document.querySelector('.h-dg-dlg'));
            const d = (await apiGet('diagrams')).diagrams.find(x => x.name === 'Fond'); assert.ok(d, 'enregistré'); savedId = d.id;
            assert.equal(d.spec.o.mapBg, 'tile:offline'); assert.equal(Number(d.spec.o.mapBgOpacity), 50); assert.equal(d.spec.o.mapBgFilter, 'sepia');
            assert.doesNotMatch(JSON.stringify(d.spec), /data:image/, 'les tuiles ne sont pas enregistrées dans le diagramme');
            await p.evaluate(id => window.LCNDA_EXT.openDiagramEditor(id), savedId); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg'); await perso(p);
            assert.equal(await p.$eval('[data-fdc-mode]', e => e.value), 'tile:offline'); assert.equal(await p.$eval('[data-fdc-opacity]', e => e.value), '50');
            assert.ok(await p.$('[data-fdc-filter="sepia"].is-active, [data-fdc-filter="sepia"][aria-pressed="true"], [data-fdc-filter="sepia"]:not(.secondary)'), 'sépia marqué');
        });
        await t('navigateur : export SVG et PNG avec ce fond', async () => {
            const [dl] = await Promise.all([p.waitForEvent('download'), p.evaluate(async id => { const I = window.LCNDA_EXT.diagramsInternals, d = I.byId(id); await I.exportAs('svg', 'Fond', I.specOf(d)); }, savedId)]);
            const txt = fs.readFileSync(await dl.path(), 'utf8');
            assert.match(txt, /data-map-bg="tile:offline"/); assert.match(txt, /<image id="[^"]*bgbt0"[^>]*href="data:image\//, 'tuiles dans le SVG');
            assert.doesNotMatch(txt, /href="(api\.php|https?:)/, 'aucune adresse à aller chercher');
            assert.match(txt, /opacity="0.5"/); assert.match(txt, /\.393 \.769/);
            const [png] = await Promise.all([p.waitForEvent('download'), p.evaluate(async id => { const I = window.LCNDA_EXT.diagramsInternals; await I.exportAs('png', 'Fond', I.specOf(I.byId(id)), {quality: 96}); }, savedId)]);
            const buf = fs.readFileSync(await png.path()); assert.equal(buf.slice(1, 4).toString(), 'PNG'); assert.ok(buf.length > 20000, 'image PNG : ' + buf.length);
        });
        await t('navigateur : aucun fond, couleur unie, frontières seules', async () => {
            await p.selectOption('[data-fdc-mode]', 'color');
            await until(p, () => document.querySelector('[data-fdc-color]'), null, 'case couleur');
            await p.$eval('[data-fdc-color]', e => { e.value = '#335577'; e.dispatchEvent(new Event('change', {bubbles: true})); });
            await until(p, () => document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-map-bg="color"] rect[fill="#335577"]'), null, 'couleur unie');
            await p.selectOption('[data-fdc-mode]', 'borders');
            await until(p, () => document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-map-bg="borders"] path[fill="none"]'), null, 'frontières');
            await p.click('[data-fdc-reset]');
            await until(p, () => !document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-map-bg]'), null, 'comme au départ');
        });
        await t('navigateur : tous les fonds de l’onglet Carte proposés, dégradé (deux couleurs), vieux papier, quadrillage, effet « Pâli »', async () => {
            const opts = await p.$$eval('[data-fdc-mode] option', os => os.map(o => o.value)), groups = await p.$$eval('[data-fdc-mode] optgroup', g => g.map(x => x.label));
            for (const v of ['gradient', 'paper', 'night', 'graticule', 'tile:satellite', 'tile:ohm', 'tile:osmfr', 'tile:esri_topo']) assert.ok(opts.includes(v), 'choix ' + v);
            assert.ok(!opts.includes('tile:color') && !opts.includes('tile:grid'), 'pas les fonds dessinés de l’onglet Carte');
            assert.equal(new Set(opts).size, opts.length, 'chaque fond une seule fois'); assert.ok(opts.length >= 30, opts.length + ' fonds'); assert.ok(groups.length >= 5, groups.join(' | '));
            await p.selectOption('[data-fdc-mode]', 'gradient');
            await until(p, () => document.querySelector('[data-fdc-color2]'), null, 'deux couleurs');
            await p.$eval('[data-fdc-color2]', e => { e.value = '#aa2200'; e.dispatchEvent(new Event('change', {bubbles: true})); });
            await until(p, () => document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-map-bg="gradient"] stop[stop-color="#aa2200"]'), null, 'dégradé');
            await p.selectOption('[data-fdc-mode]', 'paper');
            await until(p, () => document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-map-bg="paper"] rect[fill="#efe2c4"]'), null, 'vieux papier');
            await p.selectOption('[data-fdc-grid]', '10');
            await until(p, () => document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-map-bg="paper"] [data-map-grid="10"]'), null, 'quadrillage');
            await p.click('[data-fdc-filter="faded"]');
            await until(p, () => document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-map-bg="paper"][filter]') && document.querySelector('[data-fdc-filter="faded"][aria-pressed="true"]'), null, 'pâli');
            const sw = await p.$eval('[data-fdc]', e => e.scrollWidth - e.clientWidth); assert.ok(sw <= 1, 'les effets passent à la ligne');
            await p.click('[data-fdc-reset]');
            await until(p, () => !document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-map-bg]'), null, 'comme au départ');
        });
        await t('navigateur : mode consultation, rien ne se change', async () => {
            await p.evaluate(() => document.body.classList.add('is-kiosk'));
            await p.click('.h-dg-dlg [data-dg-tab="data"]').catch(() => {}); await perso(p);
            assert.equal(await p.$eval('[data-fdc-mode]', e => e.disabled), true);
            assert.equal(await p.$('[data-fdc-reset]'), null);
            await p.evaluate(() => document.body.classList.remove('is-kiosk'));
        });
        await ctx.close();
        const c2 = await browser.newContext({viewport: {width: 390, height: 844}, colorScheme: 'dark'}), q = await c2.newPage(); watch(q); await ready(q);
        await t('navigateur : 390 px sombre, la section tient dans la largeur', async () => {
            await q.evaluate(id => window.LCNDA_EXT.openDiagramEditor(id), savedId); await q.waitForSelector('.h-dg-dlg [data-dg-preview] svg'); await perso(q);
            const over = await q.$eval('[data-dgp-xsec="fond-carte"]', e => e.scrollWidth - e.clientWidth); assert.ok(over <= 1, 'déborde de ' + over);
            const b = await (await q.$('[data-fdc-mode]')).boundingBox(); assert.ok(b && b.x >= 0 && b.x + b.width <= 391, 'le menu se voit');
        });
        await c2.close();
        await t('navigateur : aucune erreur JavaScript', () => { assert.deepEqual(errors, []); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};

(async () => {
    await sandbox();
    await browserPart();
    console.log(failed ? `${failed} essai(s) en échec sur ${n + failed}` : `🗺 Fond des cartes des diagrammes : ${n} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
