#!/usr/bin/env node
'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🗺 Plan du réseau et carte des listes de métro (assets/js/heritage-metros.js → networkPlan, mapLayer / mapPoint ;
 * assets/js/app-listes-donnees.js → paintMap ; assets/js/heritage.js → miniMap, points à la carte) :
 *     node tests/test-metros-plan.js
 * Le réseau inventé de Valombre (tests/fixtures/metros/valombre-essai.osm) passé par les VRAIS scripts (sources.sh avec osmium, build.js) :
 * la ligne 1 a le tracé de ses voies (3 points), la 2 et le tram T1 n'en ont pas (repli : d'une station à l'autre) ; Mazaud a deux sorties.
 *  - 🧰 Données → « Lignes » et « Stations » en 🗺 Carte : chaque ligne d'un trait de sa couleur, stations blanches cerclées de noir,
 *    correspondance plus grosse (plus « un seul point par ligne ») ;
 *  - 🗺 Plan du réseau : tracés aux couleurs, les deux tracés (et le choix gardé), pastilles (montrer / cacher, Toutes, Aucune), un clic
 *    sur une ligne du tableau = cette ligne seule, la station cliquée (lignes « desservie depuis », sorties ; un clic = centrée),
 *    sorties seulement au zoom ≥ 16, opacités, 👻 fermées, 🔎 une station, barre ⚙ (app-barres.js), ouvert depuis la fiche d'une ligne,
 *    d'une station, la liste des villes ; 1440 et 390 px, clair et sombre, rien ne déborde ; aucune erreur JS ; rien hors de 127.0.0.1 (sauf tuiles).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');

const root = path.resolve(__dirname, '..');
const FIXD = path.join(__dirname, 'fixtures/metros');
const PORT = Number(process.env.METROS_PLAN_PORT || 20931);
const PK = 'tu-metro_fr_valombre';
let failed = 0;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { failed++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, +(process.env.MTR_LINES || 8)).join('\n  ')); } };

/* ── le pack de Valombre, fabriqué par les vrais scripts ── */
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-mplan-')), srcDir = path.join(work, 'src'), out = path.join(work, 'sortie');
const envB = {...process.env, LCNDA_METROS_CATALOGUE: path.join(FIXD, 'catalogue-essai.json'), LCNDA_METROS_LOCAL: path.join(FIXD, 'valombre-essai.osm'), LCNDA_METROS_DATE: '2026-12-05'};
function build() {
    if (spawnSync('osmium', ['--version']).error) return false;
    const d = path.join(srcDir, 'ville-valombre'); fs.mkdirSync(d, {recursive: true});
    let r = spawnSync('bash', [path.join(root, 'scripts/metros-monde/sources.sh'), 'ville', 'valombre', srcDir], {env: envB, encoding: 'utf8'});
    if (r.status !== 0) throw new Error(r.stderr + r.stdout);
    const j = JSON.parse(fs.readFileSync(path.join(FIXD, 'wikidata-essai.json'), 'utf8'));
    fs.writeFileSync(path.join(d, 'wd.json'), JSON.stringify(j.wd)); fs.writeFileSync(path.join(d, 'img.json'), JSON.stringify(j.img));
    r = spawnSync(process.execPath, [path.join(root, 'scripts/metros-monde/build.js'), 'ville', 'valombre', srcDir, out], {env: envB, encoding: 'utf8'});
    if (r.status !== 0) throw new Error(r.stderr + r.stdout);
    return true;
}

async function main() {
    let chromium = null; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) {} }
    if (!chromium) { console.log('… navigateur absent : essai sauté'); return; }
    if (!build()) { console.log('… osmium absent : essai sauté'); return; }
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-mplan-d-')), gpDir = path.join(tmp, 'gp'); fs.mkdirSync(gpDir);
    for (const f of [PK + '.json.gz', 'telech-u-manifest.json']) fs.copyFileSync(path.join(out, f), path.join(gpDir, f));
    const testIndex = fs.readFileSync(path.join(out, 'metros-monde.json'), 'utf8');
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1', LCNDA_TEST_GP_DIR: gpDir};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Pierre','MAZAUD','male','deceased',1)");
echo json_encode(['ok' => 1]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/"ok"/.test(seed.stdout)) throw new Error(seed.stderr || seed.stdout);
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${PORT}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${PORT}/`;
    for (let i = 0; i < 150; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch(), errs = [], outside = [];
    const noOverflow = pg => pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1 && [...document.querySelectorAll('dialog[open]')].every(d => { const r = d.getBoundingClientRect(); return r.right <= window.innerWidth + 1 && r.left >= -1 && d.scrollWidth <= d.clientWidth + 1; }));
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-premier-vu', '1'); localStorage.setItem('genealogie-visite-guidee', JSON.stringify({seen: true})); } catch (_) {} });
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => { outside.push(r.request().url()); return r.abort(); });
        await ctx.route(/assets\/data\/geo\/metros-monde\.json/, r => r.fulfill({status: 200, contentType: 'application/json', body: testIndex}));
        const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && /heritage-metros|app-listes-donnees|mini-carte/.test(m.text())) errs.push(m.text()); });
        await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.metros && window.LCNDA_EXT?.grandsPacks && window.LCNDA_EXT?.dataListsEngine && window.LCNDA_EXT?.miniMap, null, {timeout: 60000});
        await p.evaluate(() => localStorage.removeItem('lcnda-metros-plan'));
        await p.evaluate(id => window.LCNDA_EXT.metros.install(id), PK);
        await p.waitForFunction(id => window.LCNDA_EXT.metros.isInstalled(id), PK, {timeout: 30000});
        await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        const ids = await p.evaluate(async id => { const P = await window.LCNDA_EXT.metros.load(id), N = window.LCNDA_EXT.metros.netOf(P), g = n => N.groups.find(x => x.name === n)?.id;
            return {mazaud: g('Mazaud'), gare: g('Gare de Valombre'), tilleuls: g('Les Tilleuls'), roch: g('Valombre-Saint-Roch'), groups: N.groups.filter(x => !x.closed && x.lines.size).length,
                l1: P.lines.find(l => l.ref === '1').id, l2: P.lines.find(l => l.ref === '2').id, t1: P.lines.find(l => l.ref === 'T1').id,
                mzStation: P.stations.find(s => s.name === 'Mazaud' && s.kind === 'metro').id}; }, PK);
        const lines = sel => p.$$eval(sel, ls => ls.map(l => ({c: l.getAttribute('stroke').toLowerCase(), n: (l.getAttribute('points') || '').trim().split(/\s+/).filter(Boolean).length})));
        const openList = async id => { await p.evaluate(id => window.LCNDA_EXT.dataListsEngine.open(id), id); await p.waitForSelector(`[data-ld-page="${id}"] [data-ld-view="map"]`, {timeout: 30000}); };

        await t('🧰 Lignes en 🗺 Carte : chaque ligne d’un trait de sa couleur, toutes les stations (blanches, cerclées de noir, correspondance plus grosse)', async () => {
            await openList('metros_lignes');
            await p.click('[data-ld-page="metros_lignes"] [data-ld-view="map"]');
            await p.waitForSelector('.ld-results [data-mm-ready] .mm-lines polyline', {timeout: 20000});
            const ls = await lines('.ld-results .mm-lines polyline');
            assert.deepEqual(ls.map(l => l.c).sort(), ['#0055a4', '#e3000f', '#ffcd00'], JSON.stringify(ls));
            const st = await p.$$eval('.ld-results .h-map-point[data-mm-key^="mtr-st|"]', gs => gs.map(g => { const c = g.querySelector('circle'); return {name: g.querySelector('title').textContent, fill: c.getAttribute('fill'), stroke: c.getAttribute('stroke'), r: Number(c.getAttribute('r'))}; }));
            assert.equal(st.length, ids.groups, 'toutes les stations des lignes, pas un point par ligne');
            assert.ok(st.every(s => s.fill === '#fff' && s.stroke === '#111'), JSON.stringify(st));
            const gare = st.find(s => s.name === 'Gare de Valombre'), lac = st.find(s => s.name === 'Lacombe');
            assert.ok(gare.r > lac.r, 'la correspondance est plus grosse');
            // la pastille de chaque ligne (son numéro, sa couleur) : un clic ouvre sa fiche
            const badges = await p.$$eval('.ld-results .h-map-point[data-ld-map-row]', gs => gs.map(g => [g.querySelector('circle').getAttribute('fill'), g.querySelector('text')?.textContent || '']));
            assert.deepEqual(badges.map(b => b[1]).sort(), ['1', '2', 'T1']); assert.ok(badges.some(b => b[0].toLowerCase() === '#ffcd00'));
            assert.equal(await p.$('.ld-results .h-map-cluster:not([style*="none"])'), null, 'pas de regroupement en pastilles');
            // un clic sur une station de la carte : sa fiche
            await p.$eval(`.ld-results .h-map-point[data-mm-key="mtr-st|${PK}|${ids.mzStation}"]`, g => g.dispatchEvent(new MouseEvent('click', {bubbles: true})));
            await p.waitForSelector('dialog[open] .mtr-card', {timeout: 10000});
            assert.match(await p.$eval('dialog[open] .modal-head h2', h => h.textContent), /Mazaud/);
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        });
        await t('🧰 Stations en 🗺 Carte : les stations blanches cerclées de noir sur le tracé des lignes', async () => {
            await openList('metros_stations');
            await p.click('[data-ld-page="metros_stations"] [data-ld-view="map"]');
            await p.waitForSelector('.ld-results [data-mm-ready] .mm-lines polyline', {timeout: 20000});
            assert.deepEqual((await lines('.ld-results .mm-lines polyline')).map(l => l.c).sort(), ['#0055a4', '#e3000f', '#ffcd00']);
            const pts = await p.$$eval('.ld-results .h-map-point[data-ld-map-row]', gs => gs.map(g => { const c = g.querySelector('circle'); return [g.querySelector('title').textContent, c.getAttribute('fill'), c.getAttribute('stroke'), Number(c.getAttribute('r')), c.getAttribute('stroke-dasharray') || '']; }));
            assert.ok(pts.filter(x => !x[4]).every(x => x[1] === '#fff' && x[2] === '#111'), JSON.stringify(pts));
            assert.ok(pts.some(x => x[4] && /Saint-Roch/.test(x[0])), 'la gare fermée : en pointillé');
            const big = pts.filter(x => /^Gare de Valombre/.test(x[0])).map(x => x[3]), small = pts.filter(x => /^Durand/.test(x[0])).map(x => x[3]);
            assert.ok(Math.max(...big) > Math.max(...small), 'correspondance plus grosse');
        });
        const plan = '.mtr-plan-dlg[open]';
        const planLines = () => lines(`${plan} .mtr-pl-map .mm-lines polyline`);
        const waitDraw = async (fn, arg) => p.waitForFunction(fn, arg, {timeout: 10000});
        await t('🗺 Plan du réseau (depuis la barre « Installés ») : tracés aux couleurs, d’une station à l’autre par défaut, barre ⚙, sources', async () => {
            await openList('metros_lignes');
            await p.waitForSelector(`[data-mtr-bar] [data-mtr-network^="${PK}|"]`, {timeout: 20000});
            assert.match(await p.$eval('[data-mtr-bar]', b => b.textContent.replace(/\s+/g, ' ')), /Installés : Valombre/);
            await p.click(`[data-mtr-bar] [data-mtr-network^="${PK}|"]`);
            await p.waitForSelector(`${plan} .mtr-pl-map [data-mm-ready] .mm-lines polyline`, {timeout: 20000});
            assert.match(await p.$eval(`${plan} .modal-head h2`, h => h.textContent), /Plan du réseau · Valombre/);
            const ls = await planLines();
            assert.deepEqual(ls.map(l => l.c).sort(), ['#0055a4', '#e3000f', '#ffcd00']);
            assert.equal(ls.find(l => l.c === '#ffcd00').n, 4, 'ligne 1 : ses 4 stations');
            assert.equal(await p.$eval(`${plan} [data-mtr-pl-map]`, m => m.dataset.mtrTrace), 'stops');
            assert.ok(await p.$eval(`${plan} [data-mtr-pl-trace][value="stops"]`, i => i.checked));
            const st = await p.$$eval(`${plan} .h-map-point.mtr-pt:not(.mtr-ghost):not(.mtr-exit)`, gs => gs.map(g => [g.querySelector('title').textContent, g.querySelector('circle').getAttribute('fill'), g.querySelector('circle').getAttribute('stroke'), Number(g.querySelector('circle').getAttribute('r'))]));
            assert.equal(st.length, ids.groups); assert.ok(st.every(x => x[1] === '#fff' && x[2] === '#111'));
            assert.ok(st.find(x => x[0] === 'Gare de Valombre')[3] > st.find(x => x[0] === 'Durand')[3]);
            assert.equal(await p.$(`${plan} .mtr-exit`), null, 'pas de sorties de loin');
            // la barre : ⚙ app-barres.js, ⋯ et « Réorganiser » ; les outils de la carte gardés
            assert.ok(await p.$eval(`${plan} [data-bar-key="metros-plan"]`, b => b.classList.contains('bar-on') && !!b.querySelector('details.ui-ph-more [data-bar-cfg]')));
            for (const s of ['[data-mtr-pl-diagram]', '[data-mtr-pl-fit]', '[data-mtr-pl-nb]', '.mm-ctl [data-mm-nb]', '.mm-ctl [data-mm-fit]']) assert.ok(await p.$(`${plan} ${s}`), s);
            const src = await p.$$eval(`${plan} [data-mtr-pl-src] a`, as => as.map(a => a.href));
            assert.ok(src.includes('https://www.openstreetmap.org/copyright') && src.includes('https://www.wikidata.org/wiki/Wikidata:Licensing'), src.join(' '));
            const tbl = await p.$$eval(`${plan} [data-mtr-pl-row]`, rs => rs.map(r => [...r.cells].map(c => c.textContent.replace(/\s+/g, ' ').trim())));
            assert.deepEqual(tbl.map(r => r[0]), ['1', '2', 'T1'], 'métro, puis tram');
            assert.deepEqual(tbl[0].slice(2, 4), ['1902', '4']); assert.match(tbl[0][4], /^[\d,]+ km$/);
        });
        await t('tracé « le long des voies » : la ligne 1 suit ses voies, les autres d’une station à l’autre ; le choix est gardé', async () => {
            const before = await p.$eval(`${plan} [data-mtr-pl-row]`, r => r.cells[4].textContent);
            await p.check(`${plan} [data-mtr-pl-trace][value="geo"]`);
            await waitDraw(() => document.querySelector('.mtr-plan-dlg[open] [data-mtr-pl-map]')?.dataset.mtrTrace === 'geo');
            await p.waitForSelector(`${plan} .mtr-pl-map [data-mm-ready] .mm-lines polyline`);
            const ls = await planLines();
            assert.equal(ls.find(l => l.c === '#ffcd00').n, 3, 'ligne 1 : les 3 points de son tracé');
            assert.equal(ls.find(l => l.c === '#0055a4').n, 4, 'ligne 2 sans tracé : d’une station à l’autre');
            assert.equal(ls.find(l => l.c === '#e3000f').n, 3);
            const want = await p.evaluate(async a => { const M = window.LCNDA_EXT.metros, P = await M.load(a[0]), l = P.byLine.get(a[1]), r = Math.PI / 180;
                const km = (q, w) => 12742 * Math.asin(Math.sqrt(Math.sin((w[0] - q[0]) * r / 2) ** 2 + Math.cos(q[0] * r) * Math.cos(w[0] * r) * Math.sin((w[1] - q[1]) * r / 2) ** 2));
                const len = t => M.pathsOf(P, l, t).reduce((s, pc) => s + pc.slice(1).reduce((x, q, i) => x + km(pc[i], q), 0), 0);
                return [len('stops'), len('geo')].map(v => `${v.toLocaleString('fr-FR', {maximumFractionDigits: 1})} km`); }, [PK, ids.l1]);
            assert.deepEqual([before, await p.$eval(`${plan} [data-mtr-pl-row]`, r => r.cells[4].textContent)], want, 'la longueur suit le tracé');
            assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('lcnda-metros-plan')).trace), 'geo');
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            await p.evaluate(id => window.LCNDA_EXT.metros.networkPlan(id), PK);
            await p.waitForSelector(`${plan} .mtr-pl-map [data-mm-ready] .mm-lines polyline`, {timeout: 20000});
            assert.ok(await p.$eval(`${plan} [data-mtr-pl-trace][value="geo"]`, i => i.checked), 'gardé');
            assert.equal((await planLines()).find(l => l.c === '#ffcd00').n, 3);
            await p.check(`${plan} [data-mtr-pl-trace][value="stops"]`);
            await waitDraw(() => document.querySelector('.mtr-plan-dlg[open] [data-mtr-pl-map]')?.dataset.mtrTrace === 'stops');
        });
        await t('pastilles des lignes : cacher / montrer, « Aucune », « Toutes »', async () => {
            const chips = await p.$$eval(`${plan} [data-mtr-pl-line]`, bs => bs.map(b => [b.textContent.trim(), getComputedStyle(b).borderRadius, getComputedStyle(b).backgroundColor]));
            assert.deepEqual(chips.map(c => c[0]), ['1', '2', 'T1']); assert.ok(chips.every(c => parseFloat(c[1]) >= 15), 'rondes'); assert.equal(chips[0][2], 'rgb(255, 205, 0)');
            await p.click(`${plan} [data-mtr-pl-line="${ids.l2}"]`);
            await waitDraw(l2 => !document.querySelector('.mtr-plan-dlg[open] [data-mtr-pl-map]').dataset.mtrLines.split(',').includes(l2), ids.l2);
            assert.equal(await p.$eval(`${plan} [data-mtr-pl-line="${ids.l2}"]`, b => b.getAttribute('aria-pressed')), 'false');
            assert.deepEqual((await planLines()).map(l => l.c).sort(), ['#e3000f', '#ffcd00']);
            assert.ok(!(await p.$$eval(`${plan} .h-map-point.mtr-pt title`, ts => ts.map(x => x.textContent))).includes('Valombre-Sud'), 'les stations de la ligne cachée aussi');
            await p.click(`${plan} [data-mtr-pl-all="0"]`);
            await waitDraw(() => document.querySelector('.mtr-plan-dlg[open] [data-mtr-pl-map]').dataset.mtrLines === '');
            assert.equal((await planLines()).length, 0);
            assert.ok(await p.$(`${plan} .mtr-pl-map [data-mm-ready]`), 'la carte reste là');
            await p.click(`${plan} [data-mtr-pl-all="1"]`);
            await waitDraw(() => document.querySelector('.mtr-plan-dlg[open] [data-mtr-pl-map]').dataset.mtrLines.split(',').length === 3);
            assert.equal((await planLines()).length, 3);
            assert.deepEqual(await p.$$eval(`${plan} [data-mtr-pl-line]`, bs => bs.map(b => b.getAttribute('aria-pressed'))), ['true', 'true', 'true']);
        });
        await t('tableau des lignes : un clic = cette ligne seule (recadrée), un autre clic = toutes', async () => {
            const z0 = await p.evaluate(() => window.LCNDA_EXT.miniMapOf(document.querySelector('.mtr-plan-dlg[open] [data-mtr-pl-map]')).getView());
            await p.click(`${plan} [data-mtr-pl-row="${ids.t1}"]`);
            await waitDraw(t1 => document.querySelector('.mtr-plan-dlg[open] [data-mtr-pl-map]').dataset.mtrLines === t1, ids.t1);
            await p.waitForSelector(`${plan} .mtr-pl-map [data-mm-ready] .mm-lines polyline`);
            assert.deepEqual((await planLines()).map(l => l.c), ['#e3000f']);
            assert.ok(await p.$eval(`${plan} [data-mtr-pl-row="${ids.t1}"]`, r => r.classList.contains('is-only')));
            assert.deepEqual(await p.$$eval(`${plan} [data-mtr-pl-line]`, bs => bs.map(b => b.getAttribute('aria-pressed'))), ['false', 'false', 'true']);
            const v = await p.evaluate(() => window.LCNDA_EXT.miniMapOf(document.querySelector('.mtr-plan-dlg[open] [data-mtr-pl-map]')).getView());
            assert.ok(Math.abs(v.lat - z0.lat) > 1e-4 || Math.abs(v.lon - z0.lon) > 1e-4 || v.zoom !== z0.zoom, 'recadrée sur la ligne');
            await p.click(`${plan} [data-mtr-pl-row="${ids.t1}"]`);
            await waitDraw(() => document.querySelector('.mtr-plan-dlg[open] [data-mtr-pl-map]').dataset.mtrLines.split(',').length === 3);
            assert.equal(await p.$(`${plan} tr.is-only`), null);
        });
        await t('la station cliquée : lignes et « desservie depuis », sorties (escalier / ascenseur, ♿, sortie seulement) ; un clic sur une sortie la centre ; sorties seulement au zoom ≥ 16', async () => {
            await p.$eval(`${plan} .h-map-point[data-mm-key="mtr-g|${ids.mazaud}"]`, g => g.dispatchEvent(new MouseEvent('click', {bubbles: true})));
            await p.waitForSelector(`${plan} [data-mtr-pl-card]:not([hidden]) .mtr-pl-exits`, {timeout: 10000});
            const c = await p.$eval(`${plan} [data-mtr-pl-card]`, el => el.textContent.replace(/\s+/g, ' '));
            assert.match(c, /Mazaud/); assert.match(c, /Métro 1 — desservie depuis 1902/); assert.match(c, /Tram T1 — desservie depuis 2001/);
            assert.match(c, /Sorties \(2\)/); assert.match(c, /Sortie 2 · Place Mazaud 🛗 ascenseur ♿ accessible en fauteuil sortie seulement/);
            assert.equal(await p.$eval(`${plan} .h-map-point[data-mm-key="mtr-g|${ids.mazaud}"] circle`, c => c.getAttribute('stroke')), '#055dff', 'la station choisie en bleu');
            assert.equal(await p.$(`${plan} .mtr-exit`), null, 'pas encore de sorties (zoom < 16)');
            await p.click(`${plan} [data-mtr-pl-exit="1"]`);
            await p.waitForSelector(`${plan} .h-map-point.mtr-exit`, {timeout: 10000});
            const v = await p.evaluate(() => window.LCNDA_EXT.miniMapOf(document.querySelector('.mtr-plan-dlg[open] [data-mtr-pl-map]')).getView());
            assert.ok(Math.abs(v.lat - 45.0998) < 1e-4 && Math.abs(v.lon - 4.1799) < 1e-4 && v.zoom >= 16, JSON.stringify(v));
            const ex = await p.$$eval(`${plan} .h-map-point.mtr-exit`, gs => gs.map(g => [g.querySelector('title').textContent, g.querySelector('circle').getAttribute('fill')]));
            assert.equal(ex.length, 2); assert.ok(ex.some(e => /Sortie 2 · Place Mazaud/.test(e[0]) && e[1] === '#d4380d'), JSON.stringify(ex));
            assert.match(await p.$eval(`${plan} [data-mtr-pl-zoom]`, e => e.textContent), /sorties sont sur la carte/);
            // de loin : plus de sorties
            await p.evaluate(() => window.LCNDA_EXT.miniMapOf(document.querySelector('.mtr-plan-dlg[open] [data-mtr-pl-map]')).setView(45.1, 4.2, 13));
            await p.waitForFunction(() => !document.querySelector('.mtr-plan-dlg[open] .mtr-exit'), null, {timeout: 10000});
            assert.match(await p.$eval(`${plan} [data-mtr-pl-zoom]`, e => e.textContent), /Zoome davantage/);
            // « Sorties » décoché : rien même de près
            await p.uncheck(`${plan} [data-mtr-pl-show="exits"]`);
            await p.evaluate(() => window.LCNDA_EXT.miniMapOf(document.querySelector('.mtr-plan-dlg[open] [data-mtr-pl-map]')).setView(45.1, 4.18, 17));
            await sleep(700); assert.equal(await p.$(`${plan} .mtr-exit`), null);
            await p.check(`${plan} [data-mtr-pl-show="exits"]`);
            await p.waitForSelector(`${plan} .h-map-point.mtr-exit`, {timeout: 10000});
            await p.click(`${plan} [data-mtr-pl-unsel]`); assert.ok(await p.$eval(`${plan} [data-mtr-pl-card]`, el => el.hidden));
            await p.click(`${plan} [data-mtr-pl-fit]`); await sleep(500);
        });
        await t('Stations / 👻 fermées, opacité du fond et des lignes (gardées), 🔎 une station', async () => {
            await p.check(`${plan} [data-mtr-pl-show="ghost"]`);
            await p.waitForSelector(`${plan} .h-map-point.mtr-ghost[data-mm-key="mtr-g|${ids.roch}"]`, {timeout: 10000});
            await p.uncheck(`${plan} [data-mtr-pl-show="st"]`);
            await waitDraw(() => !document.querySelector('.mtr-plan-dlg[open] .h-map-point.mtr-pt:not(.mtr-ghost):not(.mtr-exit)'));
            await p.check(`${plan} [data-mtr-pl-show="st"]`); await p.uncheck(`${plan} [data-mtr-pl-show="ghost"]`);
            await waitDraw(() => !document.querySelector('.mtr-plan-dlg[open] .mtr-ghost') && !!document.querySelector('.mtr-plan-dlg[open] .h-map-point.mtr-pt'));
            const setRange = (k, v) => p.$eval(`${plan} [data-mtr-pl-op="${k}"]`, (i, v) => { i.value = String(v); i.dispatchEvent(new Event('input', {bubbles: true})); }, v);
            await setRange('bg', 30); await setRange('ln', 50);
            const op = await p.evaluate(() => { const m = document.querySelector('.mtr-plan-dlg[open] [data-mtr-pl-map]'); return [getComputedStyle(m.querySelector('.mm-tiles')).opacity, getComputedStyle(m.querySelector('.mm-lines')).opacity]; });
            assert.deepEqual(op, ['0.3', '0.5']);
            assert.match(await p.$eval(`${plan} [data-mtr-pl-opv="bg"]`, e => e.textContent), /30 %/);
            const pr = await p.evaluate(() => JSON.parse(localStorage.getItem('lcnda-metros-plan')));
            assert.deepEqual([pr.bg, pr.ln, pr.trace], [30, 50, 'stops']);
            await setRange('bg', 100); await setRange('ln', 100);
            await p.fill(`${plan} [data-mtr-pl-q]`, 'tille');
            await p.waitForSelector(`${plan} [data-mtr-pl-hit="${ids.tilleuls}"]`);
            await p.click(`${plan} [data-mtr-pl-hit="${ids.tilleuls}"]`);
            await p.waitForFunction(() => /Les Tilleuls/.test(document.querySelector('.mtr-plan-dlg[open] [data-mtr-pl-card]:not([hidden])')?.textContent || ''), null, {timeout: 10000});
            const v = await p.evaluate(() => window.LCNDA_EXT.miniMapOf(document.querySelector('.mtr-plan-dlg[open] [data-mtr-pl-map]')).getView());
            assert.ok(Math.abs(v.lat - 45.115) < 0.002 && v.zoom >= 16, JSON.stringify(v));
            assert.match(await p.$eval(`${plan} [data-mtr-pl-card]`, el => el.textContent), /Métro 2/);
        });
        await t('📊 En faire un diagramme : le plan de métro des lignes montrées', async () => {
            await p.click(`${plan} [data-mtr-pl-row="${ids.l1}"]`);
            await waitDraw(l1 => document.querySelector('.mtr-plan-dlg[open] [data-mtr-pl-map]').dataset.mtrLines === l1, ids.l1);
            await p.click(`${plan} [data-mtr-pl-diagram]`);
            await p.waitForFunction(() => /Plan de métro : 1 ligne/.test(document.querySelector('dialog.h-dg-dlg[open] [data-dg-preview] svg desc')?.textContent || ''), null, {timeout: 20000});
            assert.equal(await p.$(plan), null, 'le plan est fermé');
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); }));
        });
        await t('ouvert depuis la fiche d’une ligne (cette ligne seule), d’une station (choisie), la liste des villes', async () => {
            await p.evaluate(a => window.LCNDA_EXT.metros.lineCard(a[0], a[1]), [PK, ids.l2]);
            await p.waitForSelector('dialog[open] .mtr-linecard [data-mtr-network]');
            await p.click('dialog[open] .mtr-linecard [data-mtr-network]');
            await p.waitForSelector(`${plan} .mtr-pl-map [data-mm-ready] .mm-lines polyline`, {timeout: 20000});
            await waitDraw(l2 => document.querySelector('.mtr-plan-dlg[open] [data-mtr-pl-map]').dataset.mtrLines === l2, ids.l2);
            assert.equal(await p.$('dialog.mtr-card-dlg[open]'), null, 'la fiche s’est fermée');
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            await p.evaluate(a => window.LCNDA_EXT.metros.stationCard(a[0], a[1]), [PK, ids.mzStation]);
            await p.waitForSelector('dialog[open] .mtr-card [data-mtr-network]');
            await p.click('dialog[open] .mtr-card [data-mtr-network]');
            await p.waitForFunction(() => /Mazaud/.test(document.querySelector('.mtr-plan-dlg[open] [data-mtr-pl-card]:not([hidden])')?.textContent || ''), null, {timeout: 20000});
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            await p.evaluate(() => window.LCNDA_EXT.metros.catalogDialog());
            await p.waitForSelector(`dialog[open] .mtr-cat-row [data-mtr-network^="${PK}|"]`);
            await p.click(`dialog[open] .mtr-cat-row [data-mtr-network^="${PK}|"]`);
            await p.waitForSelector(`${plan} .mtr-pl-map [data-mm-ready] .mm-lines polyline`, {timeout: 20000});
            assert.equal(await p.$('.mtr-cat-dlg[open]'), null);
        });
        await t('1440 et 390 px, clair et sombre : rien ne déborde ; la barre tient sur une ligne en grand', async () => {
            const oneLine = () => p.$eval(`${plan} [data-bar-key="metros-plan"]`, b => { const rs = [...b.children].filter(x => x.offsetParent).map(x => x.getBoundingClientRect()); return rs.every(r => r.top < rs[0].bottom && r.bottom > rs[0].top) ? true : JSON.stringify(rs.map(r => [r.left, r.top, r.width, r.height])); });
            for (const [w, h] of [[1440, 900], [390, 844]]) {
                await p.setViewportSize({width: w, height: h});
                for (const theme of ['light', 'dark']) {
                    await p.evaluate(th => { if (th === 'dark') document.documentElement.setAttribute('data-theme', 'dark'); else document.documentElement.removeAttribute('data-theme'); }, theme);
                    await sleep(400);
                    assert.ok(await noOverflow(p), `${w} px ${theme}`);
                    if (w > 600) assert.equal(await oneLine(), true, `barre sur une ligne (${theme})`);
                    if (theme === 'dark') assert.notEqual(await p.$eval(`${plan} .mtr-pl-side`, e => getComputedStyle(e).backgroundColor), 'rgb(255, 255, 255)');
                    if (process.env.MTR_SHOTS) await p.screenshot({path: path.join(process.env.MTR_SHOTS, `plan-${w}-${theme}.png`), fullPage: false});
                }
            }
            await p.evaluate(() => document.documentElement.removeAttribute('data-theme'));
            await p.setViewportSize({width: 1440, height: 900});
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        });
        await t('aucune erreur JS ; rien hors de 127.0.0.1 (sauf les tuiles du fond de carte)', async () => {
            assert.deepEqual(errs, []);
            assert.deepEqual(outside.filter(u => !/tile|\/\d+\/\d+\/\d+\.(png|jpg)/.test(u) && !/openstreetmap\.(org|fr)\/[a-z]*\/?\d+\/\d+\/\d+/.test(u)).filter(u => /valombre|mazaud|tu-metro|telech-u|github|wikidata|overpass/i.test(u)), []);
        });
    } finally { await browser.close(); proc.kill(); try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) {} }
}

(async () => {
    try { await main(); } catch (e) { failed++; console.log('✗ ' + (e.stack || e)); }
    try { fs.rmSync(work, {recursive: true, force: true}); } catch (_) {}
    console.log(failed ? `\n${failed} échec(s)` : '\nTout est bon.');
    process.exit(failed ? 1 : 0);
})();
