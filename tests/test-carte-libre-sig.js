'use strict';
/**
 * 🖌 Carte à dessiner — vague 3 « façon QGIS » (assets/js/heritage-carte-libre-sig.js, heritage-carte-libre-sig-ui.js) et le moteur :
 *     node tests/test-carte-libre-sig.js        (CL_NOBROWSER=1 : sans la partie navigateur)
 * 1. Sans navigateur : questions (analyseur à la main, refus des entrées malveillantes), calage affine, point dans une zone et comptes,
 *    le plus proche, longueurs et surfaces géodésiques, Voronoï, enveloppe et centres, grilles ASCII / GeoTIFF, relief ombré, courbes,
 *    exports relus (GeoJSON, KML, GPX, CSV, GeoPackage relu par SQLite de PHP), style par règles, zoom, grille, étendue des calques.
 * 2. Navigateur (Playwright) : la carte se cadre sur chaque calque ajouté (arrondissements, communes, départements, ville d'exemple,
 *    points de la famille, chaleur, hexagones…), ⤢ Tout voir, 🔒 Bloquer la vue ; chaque outil (dessin + aimantation, règle, calage,
 *    table, question, analyses, relief, cadastre, rideau, vues, export, règles, zoom, étiquettes, groupes, modèles, grille et
 *    projection) ; ↶ ; consultation ; 390 px clair et sombre ; aucune erreur JavaScript.
 * Serveur PHP de l'essai : port 20915 (aucun autre essai ne le prend).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const PORT = 20915;
let failed = 0, n = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const near = (a, b, eps, m) => assert.ok(Math.abs(a - b) <= eps, `${m || ''} : ${a} ≠ ${b} (± ${eps})`);
const J = v => JSON.parse(JSON.stringify(v));

/* ── 1. Bac à sable ── */
const sb = {window: {}, console, setTimeout, clearTimeout, setInterval, clearInterval, Intl, Math, JSON, Date, Promise, TextDecoder, TextEncoder, Blob, Response, DecompressionStream, CompressionStream};
sb.window.LCNDA_APP = {api: async () => ({points: []})};
sb.window.LCNDA_EXT = {};
sb.window.LCNDA_SHEET = require(path.join(appRoot, 'assets/js/app-tableur-engine.js'));
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-carte-libre.js', 'heritage-carte-libre-outils.js', 'heritage-carte-libre-sig.js']) {
    try { vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sb, {filename: f}); } catch (e) { if (f !== 'heritage-diagram-cartes.js') throw e; }
}
const ext = sb.window.LCNDA_EXT, C = ext.carteLibre, O = ext.carteLibreOutils, S = ext.carteLibreSig;
const F = (geometry, properties = {}) => ({type: 'Feature', geometry, properties});
const FCx = features => ({type: 'FeatureCollection', features});
const sq = (x0, y0, x1, y1, p = {}) => F({type: 'Polygon', coordinates: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]]}, p);
const pt = (x, y, p = {}) => F({type: 'Point', coordinates: [x, y]}, p);

const sandbox = async () => {
    await t('enregistrement : crochets du moteur (styler en tête, filter, hide, overlay, panel)', () => {
        assert.equal(C.hooks.styler[0], S.rulesStyler); for (const k of ['filter', 'hide', 'overlay', 'panel']) assert.ok(C.hooks[k].length >= 1, k);
        const js = ['heritage-carte-libre-sig.js', 'heritage-carte-libre-sig-ui.js'].map(f => fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8')).join('\n');
        assert.doesNotMatch(js, /\beval\(|new Function\(|setTimeout\(\s*['"`]/, 'pas d’eval');
        assert.doesNotMatch(js, /fetch\(\s*['"`]https?:/, 'rien n’est lu sur Internet');
    });
    await t('étendue d’un calque : données, fc.bbox, source coupée au cadre (seulement si tout tient dedans), image calée', () => {
        const L = {id: 'a', type: 'source', data: FCx([pt(2.3, 48.8), pt(2.4, 48.9)])};
        assert.deepEqual(J(C.layerExtent(L, L.data)), [2.3, 48.8, 2.4, 48.9]);
        assert.deepEqual(J(C.layerExtent(L, {...L.data, bbox: [1, 2, 3, 4]})), [1, 2, 3, 4]);
        C.registerSource('essai_cadre', {label: 'cadre', bbox: true, loadSync: () => FCx([])});
        const B = {id: 'b', type: 'source', source: 'essai_cadre'}, fc = FCx([sq(2, 46, 3, 47)]);
        assert.deepEqual(J(C.layerExtent(B, fc, [-5, 41, 10, 52])), [2, 46, 3, 47], 'tout tient dans le cadre : étendue');
        assert.equal(C.layerExtent(B, fc, [2.4, 46.4, 2.6, 46.6]), null, 'coupée au cadre : pas d’étendue propre');
        assert.equal(C.layerExtent({type: 'text'}, FCx([])), null);
        const fb = C.fitBox([2, 48, 2.2, 48.1]); assert.ok(fb[0] < 2 && fb[2] > 2.2 && fb[1] < 48 && fb[3] > 48.1);
    });
};

/* ── 2. Navigateur ── */
const php = (() => { const r = spawnSync('php', ['-v'], {encoding: 'utf8'}); return r.status === 0 ? 'php' : null; })();
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'});
const SEED = `require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; $pdo = db();
$tag = function ($t) use ($pdo) { $s = $pdo->prepare("SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1"); $s->execute([$t]); return (int) $s->fetchColumn(); };
$pl = []; foreach ([["Valombre", 45.83, 1.26], ["Saint-Lacombe", 45.9, 1.4], ["Mazaud-le-Bas", 45.78, 1.33]] as [$n, $la, $lo]) { $pdo->prepare("INSERT INTO places(name,county,state,country,latitude,longitude) VALUES(?,'Haute-Vienne','Nouvelle-Aquitaine','France',?,?)")->execute([$n, $la, $lo]); $pl[] = (int) $pdo->lastInsertId(); }
$k = 0; foreach ([["Jean", "MAZAUD"], ["Marie", "LACOMBE"], ["Louis", "DURAND"], ["Rose", "VALOMBRE"], ["Paul", "MAZAUD"], ["Anne", "DURAND"]] as [$f, $l]) {
  $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,'deceased')")->execute([$f, $l, $k % 2 ? "female" : "male"]); $p = (int) $pdo->lastInsertId();
  foreach ([["BIRT", 1760 + $k * 17], ["DEAT", 1820 + $k * 13], ["RESI", 1790 + $k * 14]] as $j => [$t, $y]) $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES('person',?,?,?,?,?,?)")->execute([$p, $tag($t), (string) $y, $y, "$y-01-01", $pl[($k + $j) % 3]]);
  $k++; }
echo "ok";`;

const browserPart = async () => {
    if (!php) { console.log('… pas de PHP : partie navigateur sautée'); return; }
    let chromium; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { console.log('… pas de Playwright : partie navigateur sautée'); return; } }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-sig-'));
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(php, ['-r', SEED], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (r.status !== 0 || !/ok$/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
    const files = path.join(dir, 'fichiers'); fs.mkdirSync(files);
    const base = `http://127.0.0.1:${PORT}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${PORT}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch();
    const errors = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|tile|ERR_FAILED/i.test(m.text())) errors.push('console : ' + m.text()); }); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const newCtx = async o => { const c = await browser.newContext({acceptDownloads: true, ...o}); await c.route(u => !String(u).startsWith(base), rt => rt.abort()); return c; };
    const ready = async p => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.carteLibre && window.LCNDA_EXT?.carteLibreSig && window.LCNDA_EXT?.diagramRender?.KINDS?.cartelibre, null, {timeout: 40000}); await p.waitForTimeout(300); };
    const until = (p, fn, arg, what, timeout = 20000) => p.waitForFunction(fn, arg, {timeout}).catch(() => { throw new Error('attente : ' + what); });
    const toolOpen = p => p.waitForSelector('dialog.cl-tool[open] [data-cl-map] svg', {timeout: 20000});
    const toolSpec = p => p.evaluate(() => window.LCNDA_EXT.carteLibre.current()?.spec());
    const loaded = p => until(p, () => { const s = document.querySelector('dialog.cl-tool [data-cl-map] svg'); return s && !s.getAttribute('data-cl-pending'); }, null, 'données chargées', 40000);
    /** la part du cadre couverte par un calque dessiné (largeur, hauteur) */
    const cover = (p, lid) => p.evaluate(id => { const svg = document.querySelector('dialog.cl-tool [data-cl-map] svg'), g = svg.querySelector(`[data-cl-layer="${id}"]`); if (!g) return null; const b = g.getBBox(), vb = svg.viewBox.baseVal;
        const x0 = Math.max(0, b.x), y0 = Math.max(0, b.y), x1 = Math.min(vb.width, b.x + b.width), y1 = Math.min(vb.height, b.y + b.height); return {w: (x1 - x0) / vb.width, h: (y1 - y0) / vb.height, scale: svg.querySelector('[data-cl-scale]')?.getAttribute('data-cl-scale')}; }, lid);
    try {
        const ctx = await newCtx({viewport: {width: 1440, height: 950}}), p = await ctx.newPage(); watch(p); await ready(p);
        await t('navigateur : une carte vierge, « ＋ Calque ▾ » → Arrondissements de Paris : la carte se cadre sur Paris (échelle en km, pas 200 km), ↶ remet le cadre', async () => {
            await p.evaluate(() => { window.LCNDA_EXT.carteLibre.open(window.LCNDA_EXT.carteLibre.normalize({title: '', view: {bbox: [-5.2, 41.3, 9.6, 51.2]}, layers: []})); }); await toolOpen(p);
            const bb0 = (await toolSpec(p)).view.bbox;
            await p.click('.cl-tool .cl-top [data-cl-cmd="addlayer"]'); await p.getByText('Arrondissements de Paris', {exact: true}).first().click();
            await until(p, b => JSON.stringify(window.LCNDA_EXT.carteLibre.current().spec().view.bbox) !== JSON.stringify(b), bb0, 'cadrée sur Paris', 30000); await loaded(p);
            const s = await toolSpec(p), L = s.layers[s.layers.length - 1], c = await cover(p, L.id);
            assert.ok(c && (c.w > .4 || c.h > .4), 'Paris remplit la carte : ' + JSON.stringify(c)); assert.ok(Number(c.scale) <= 5000, 'barre d’échelle en mètres / quelques km : ' + c.scale);
            await p.click('.cl-tool [data-cl-cmd="undo"]'); await until(p, () => !window.LCNDA_EXT.carteLibre.current().spec().layers.length, null, '↶ retire le calque');
            assert.deepEqual((await toolSpec(p)).view.bbox, bb0, '↶ remet le cadre d’avant');
        });
        await t('navigateur : chaque source ajoutée à une carte vierge se cadre sur son étendue (> 40 % de la largeur ou de la hauteur) et l’échelle suit', async () => {
            const cases = [['arr_lyon', 'source'], ['arr_marseille', 'source'], ['arr_plm', 'source'], ['communes-fr', 'source'], ['departements-fr', 'source'], ['demo', 'source'], ['famille', 'points'], ['famille', 'heat'], ['famille', 'hex'], ['demo-lieux', 'points'], ['clo-genea', 'points']];
            for (const [src, type] of cases) {
                const has = await p.evaluate(k => !!window.LCNDA_EXT.carteLibre.sources[k], src); if (!has) continue;
                const start = /fr$/.test(src) ? [-5.2, 41.3, 9.6, 51.2] : [-30, 20, 40, 65]; // les fonds de France : depuis la carte vierge (la France)
                await p.evaluate(b => { const T = window.LCNDA_EXT.carteLibre.current(); T.set({...T.spec(), view: {...T.spec().view, bbox: b}, layers: []}); }, start);
                const lid = await p.evaluate(([k, ty]) => { const T = window.LCNDA_EXT.carteLibre.current(), s = T.spec(), id = 'essai_' + k.replace(/\W/g, '') + ty; s.layers.push({id, type: ty, source: k, params: {}, visible: true, style: ty === 'source' ? {role: 'land'} : {}}); T.set(s); return id; }, [src, type]);
                await until(p, b0 => JSON.stringify(window.LCNDA_EXT.carteLibre.current().spec().view.bbox) !== JSON.stringify(b0), start, `cadrée : ${src} (${type})`, 40000); await loaded(p);
                const c = await cover(p, lid); assert.ok(c && (c.w > .4 || c.h > .4), `${src} (${type}) remplit la carte : ${JSON.stringify(c)}`);
                const s = await toolSpec(p), span = s.view.bbox[3] - s.view.bbox[1], m = Number(c.scale);
                assert.ok(m < span * 111000, `${src} : la barre d’échelle (${m} m) est plus petite que la carte (${Math.round(span * 111)} km)`);
                if (src === 'communes-fr' || src === 'departements-fr') assert.ok(c.h > .7 || c.w > .7, `${src} : la France remplit la carte ${JSON.stringify(c)}`);
            }
        });
        await t('navigateur : ⤢ Tout voir prend l’étendue de tous les calques visibles (pas seulement les points)', async () => {
            await p.evaluate(() => { const T = window.LCNDA_EXT.carteLibre.current(); T.set({...T.spec(), view: {...T.spec().view, bbox: [1.2, 45.7, 1.5, 45.95]}, layers: [
                {id: 'pp', type: 'source', name: 'Moulin', data: {type: 'FeatureCollection', features: [{type: 'Feature', geometry: {type: 'Point', coordinates: [1.26, 45.83]}, properties: {}}]}, style: {}, visible: true},
                {id: 'zz', type: 'source', name: 'Zone', data: {type: 'FeatureCollection', features: [{type: 'Feature', geometry: {type: 'Polygon', coordinates: [[[4, 44], [5, 44], [5, 45], [4, 45], [4, 44]]]}, properties: {}}]}, style: {}, visible: true}]}); });
            await p.click('.cl-tool [data-cl-cmd="fit"]'); const b = (await toolSpec(p)).view.bbox;
            assert.ok(b[0] < 1.26 && b[2] > 5 && b[1] < 44 && b[3] > 45.83, 'les deux calques : ' + JSON.stringify(b));
        });
        await t('navigateur : 🔒 Bloquer la vue : la molette ne zoome plus (la page défile), le glisser ne déplace plus ; ＋ marche ; débloquée : la molette zoome', async () => {
            const lockBtn = '.cl-tool [data-cl-cmd="lockview"]';
            await p.click(lockBtn); assert.equal(await p.getAttribute(lockBtn, 'aria-pressed'), 'true'); assert.equal(await p.locator('.cl-tool .cl-lockbadge').count(), 1, 'badge 🔒 sur la carte');
            assert.equal((await toolSpec(p)).view.lock, true, 'enregistré avec la carte');
            const b0 = (await toolSpec(p)).view.bbox;
            const prevented = await p.evaluate(() => { const m = document.querySelector('dialog.cl-tool [data-cl-map]'), r = m.getBoundingClientRect(), ev = new WheelEvent('wheel', {deltaY: -120, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, bubbles: true, cancelable: true}); m.querySelector('svg').dispatchEvent(ev); return ev.defaultPrevented; });
            assert.equal(prevented, false, 'la molette n’est pas retenue : la page défile'); await p.waitForTimeout(150); assert.deepEqual((await toolSpec(p)).view.bbox, b0, 'cadre inchangé');
            const box = await p.locator('.cl-tool [data-cl-map]').boundingBox(); await p.mouse.move(box.x + 200, box.y + 200); await p.mouse.down(); await p.mouse.move(box.x + 300, box.y + 260, {steps: 5}); await p.mouse.up();
            assert.deepEqual((await toolSpec(p)).view.bbox, b0, 'le glisser ne déplace pas');
            await p.click('.cl-tool [data-cl-cmd="zin"]'); assert.notDeepEqual((await toolSpec(p)).view.bbox, b0, '＋ marche toujours');
            await p.focus(lockBtn); await p.keyboard.press('Enter'); assert.equal(await p.getAttribute(lockBtn, 'aria-pressed'), 'false', 'au clavier');
            const b1 = (await toolSpec(p)).view.bbox; await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.wheel(0, -200); await p.waitForTimeout(200);
            assert.notDeepEqual((await toolSpec(p)).view.bbox, b1, 'débloquée : la molette zoome');
        });
        await ctx.close();
        await t('navigateur : aucune erreur JavaScript', () => { assert.deepEqual(errors, []); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};

(async () => {
    await sandbox();
    if (!process.env.CL_NOBROWSER) await browserPart();
    console.log(failed ? `${failed} essai(s) en échec sur ${n + failed}` : `🖌 Carte à dessiner, façon QGIS : ${n} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
