#!/usr/bin/env node
/* 🧰 Données → Insee (lib/insee_donnees.php, assets/js/heritage-insee-donnees.js, scripts/insee/build-insee.py).
 * Sans Internet : les fichiers livrés (assets/data/insee-*.json.gz, data/reference/frontieres) et le petit pack d'essai des prénoms
 * (tests/fixtures/prenoms, quelques prénoms avec leurs vrais chiffres), installé à la main dans le dossier de données d'essai.
 *  1. Node : les fichiers livrés (sources, licence), le script, l'atelier GitHub, le sommaire assets/data/manifest.json ;
 *  2. serveur : l'histoire d'une commune (Mourjou → Puycapel, 2019), par son nom ; naissances et décès (une commune d'avant →
 *     celle d'aujourd'hui) ; espérance de vie du Cantal ; les quatre listes (ld_query, ld_facet) ; prénoms : rang et année choisie ;
 *  3. l'écran : la liste des prénoms → la courbe ; l'historique → la frise ; naissances et décès ; espérance de vie ; noms de famille
 *     (lien seulement) ; rien ne part ailleurs que sur le serveur de l'app ; 390 px en sombre : rien ne dépasse.
 *   node tests/test-insee-donnees.js      (INSEE_SHOTS=dossier : les captures d'écran)
 */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const zlib = require('zlib');
const {spawn, spawnSync} = require('child_process');
let chromium; try { ({chromium} = require('playwright')); } catch (_) { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); }
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const gz = f => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(root, 'assets/data', f))).toString('utf8'));
const SHOTS = process.env.INSEE_SHOTS || '';

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-insee-'));
    fs.mkdirSync(path.join(tmp, 'media'), {recursive: true});
    // le pack d'essai des prénoms, « installé » (le téléchargement lui-même est essayé par tests/test-prenoms-pays.js)
    const fx = path.join(root, 'tests/fixtures/prenoms'), man = JSON.parse(fs.readFileSync(path.join(fx, 'prenoms-manifest.json'), 'utf8')).packs.pays;
    fs.mkdirSync(path.join(tmp, 'prenoms'));
    fs.writeFileSync(path.join(tmp, 'prenoms/prenoms-pays.sqlite'), zlib.gunzipSync(Buffer.concat(man.parts.map(x => fs.readFileSync(path.join(fx, x.name))))));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1', LCNDA_TEST_PRENOMS_DIR: fx};
    const php = code => spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], {cwd: root, encoding: 'utf8', env});

    await t('Node : les fichiers livrés disent leur source, leur licence et leur date ; le script et l’atelier GitHub', async () => {
        const ec = gz('insee-etat-civil.json.gz'), ev = gz('insee-esperance-vie.json.gz');
        for (const d of [ec, ev]) { assert.match(d.licence, /Licence Ouverte/); assert.match(d.url, /^https:\/\/www\.insee\.fr\//); assert.ok(d.built && d.maj); }
        assert.deepStrictEqual([ec.years[0], ec.years.at(-1)], [2008, 2025]); assert.ok(ec.communes.length > 34000, 'toutes les communes');
        const aur = ec.communes.find(c => c[0] === '15014'); assert.strictEqual(aur[1], 'Aurillac'); assert.strictEqual(aur[2].length, 18);
        assert.strictEqual(ev.years[0], 1975); assert.ok(Object.keys(ev.deps).length >= 100); assert.strictEqual(ev.deps['15'].nom, 'Cantal');
        const py = spawnSync('python3', ['-I', '-m', 'py_compile', path.join(root, 'scripts/insee/build-insee.py')], {encoding: 'utf8'}); assert.strictEqual(py.status, 0, py.stderr);
        fs.rmSync(path.join(root, 'scripts/insee/__pycache__'), {recursive: true, force: true});
        const wf = fs.readFileSync(path.join(root, '.github/workflows/donnees-maj.yml'), 'utf8'); assert.match(wf, /insee:/); assert.match(wf, /build-insee\.py/);
        const m = JSON.parse(fs.readFileSync(path.join(root, 'assets/data/manifest.json'), 'utf8'));
        assert.ok(m.packs['insee-etat-civil'] && m.packs['insee-esperance-vie'], 'dans le sommaire des données');
    });

    await t('serveur : histoire d’une commune, naissances et décès, espérance de vie (PHP)', async () => {
        const r = php(String.raw`require 'lib/paths.php'; $p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; require 'lib/insee_donnees.php';
db()->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES (1,'Marie','MAZAUD','female','deceased',1),(2,'Jean','VALOMBRE','male','deceased',0)");
$h = insee_cog_history(['code' => '15136']); $n = insee_cog_history(['name' => 'Mourjou']); $amb = insee_cog_history(['name' => 'Sainte-Colombe']);
$ec = insee_ec_commune(['code' => '15136']); $ev = insee_ev_dep(['code' => '15']);
echo json_encode(['h' => [$h['now'], $h['names'], array_map(fn($e) => [$e['date'], $e['mod'], $e['ap']['name'], $e['ap']['type']], $h['events'])], 'n' => $n['code'] ?? null, 'amb' => count($amb['choices'] ?? []),
  'ec' => [$ec['name'], $ec['moved'], count($ec['naissances'])], 'ev' => [$ev['name'], $ev['rows'][0], count($ev['france']) > 40], 'about' => insee_about()['noms']], JSON_UNESCAPED_UNICODE);`);
        assert.strictEqual(r.status, 0, r.stderr); const v = JSON.parse(r.stdout.slice(r.stdout.indexOf('{')));
        assert.deepStrictEqual(v.h[0], {code: '15027', name: 'Puycapel', same: false});
        assert.deepStrictEqual(v.h[1], [{from: '1943-01-01', to: '2019-01-01', name: 'Mourjou'}]);
        assert.ok(v.h[2].some(e => e[0] === '2019-01-01' && e[1] === 32 && e[2] === 'Puycapel' && e[3] === 'COM'), JSON.stringify(v.h[2]));
        assert.ok(v.h[2].some(e => e[1] === 32 && e[3] === 'COMD'), 'devenue commune déléguée');
        assert.strictEqual(v.n, '15136'); assert.ok(v.amb > 1, 'un nom porté par plusieurs communes : des choix');
        assert.deepStrictEqual(v.ec, ['Puycapel', {code: '15027', name: 'Puycapel'}, 18]);
        assert.strictEqual(v.ev[0], 'Cantal'); assert.deepStrictEqual(v.ev[1], [1975, 2209, 13.3, 77.2, 68]); assert.ok(v.ev[2]);
        assert.match(v.about.url, /insee\.fr\/fr\/statistiques\/3536630/); assert.strictEqual(v.about.integre, false);
    });

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [], outside = [];
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}, colorScheme: 'dark'});
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        p.on('request', q => { const u = q.url(); if (!u.startsWith(base) && !u.startsWith('data:') && !u.startsWith('blob:')) outside.push(u); });
        await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.inseeDonnees && window.LCNDA_EXT?.dataListsEngine && window.LCNDA_EXT?.prenomsPays, null, {timeout: 30000});
        await p.evaluate(() => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({...(A.readDesignSettings?.() || {}), preset: 'dark'})); A.applyDesign?.(); });
        // ce que l'app demande en s'ouvrant (polices, la petite carte de l'accueil, qui charge ses tuiles quand elle veut) n'est pas notre affaire : on quitte
        // l'accueil, on attend que plus rien ne parte, puis on compte seulement ce que font ces écrans
        await p.evaluate(() => window.LCNDA_APP.setModule('listes')); await sleep(1500);
        for (let k = 0, seen = -1; k < 60 && seen !== outside.length; k++) { seen = outside.length; await sleep(1000); }
        outside.length = 0;
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const ld = (src, query) => api('ld_query', {src, query: JSON.stringify(query)});
        const shot = async name => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, name)}); } };
        const openList = async (id, preset) => { await p.evaluate(([i, pr]) => window.LCNDA_EXT.dataListsEngine.open(i, pr), [id, preset || null]); await p.waitForSelector('#workspace [data-ld-row="0"]', {timeout: 30000}); await sleep(400); };
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));

        await t('listes (serveur) : les quatre sont installées ; prénoms par rang, l’année choisie, « jéan » (accents) ; historique, naissances, espérance de vie', async () => {
            const st = await api('ld_status'); for (const k of ['insee_prenoms', 'insee_cog', 'insee_ec', 'insee_ev']) assert.strictEqual(st.installed[k], true, k);
            const a = await ld('insee_prenoms', {limit: 3}); assert.strictEqual(a.rows[0].name, 'Marie'); assert.strictEqual(a.rows[0].rank, 1); assert.ok(a.rows[0].deps.includes('Cantal'));
            const b = await ld('insee_prenoms', {limit: 5, years: {from: 1912, to: 1912, mode: 'in'}, filters: [{key: 'sex', op: 'in', value: ['fille']}]});
            assert.deepStrictEqual([b.rows[0].name, b.rows[0].n_year, b.rows[0].rank_year], ['Marie', 43695, 1]); assert.ok(b.rows.every(r => r.sex === 'fille'));
            const c = await ld('insee_prenoms', {q: 'jéan', limit: 5}); assert.ok(c.rows.length && c.rows.every(r => /jean/i.test(r.name)), JSON.stringify(c.rows.map(r => r.name)));
            const f = await api('ld_facet', {src: 'insee_prenoms', key: 'sex', query: '{}'}); assert.deepStrictEqual(f.values.map(v => v[0]).sort(), ['fille', 'garçon']);
            const g = await ld('insee_cog', {q: 'mourjou', limit: 5}); assert.strictEqual(g.rows[0].now, 'Puycapel'); assert.strictEqual(g.rows[0].status, 'ancienne commune');
            const h = await ld('insee_ec', {q: 'Aurillac', filters: [{key: 'dep', op: 'in', value: ['15']}], limit: 5}); assert.strictEqual(h.rows[0].n_last, 201); assert.strictEqual(h.rows[0].d_last, 409);
            const i = await ld('insee_ev', {q: 'Cantal', years: {from: 1990, to: 1990, mode: 'in'}, limit: 5}); assert.strictEqual(i.total, 1); assert.strictEqual(i.rows[0].ev_f, 81.3);
        });

        await t('écran : la liste des prénoms (en 1912) → un clic ouvre la courbe ; 390 px sans débordement', async () => {
            await openList('insee_prenoms', {period: {mode: 'in', from: 1912, to: ''}});
            const txt = await p.evaluate(() => document.querySelector('#workspace [data-ld-results]').textContent);
            assert.match(txt, /Marie/); assert.match(txt, /43\s?695/);
            await shot('insee-prenoms-1440-dark.png');
            await p.click('#workspace [data-ld-row="0"] [data-ld-open]');
            await p.waitForSelector('dialog[open] .ppx-chart', {timeout: 15000});
            assert.match(await p.evaluate(() => document.querySelector('dialog[open] h2').textContent), /Marie/);
            await closeDialogs();
            await p.setViewportSize({width: 390, height: 844}); await sleep(500);
            assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'rien ne dépasse à 390 px');
            await p.setViewportSize({width: 1440, height: 900});
        });

        await t('écran : l’historique des communes → Mourjou → la frise (Puycapel 2019) → naissances et décès', async () => {
            await openList('insee_cog', {q: 'Mourjou'});
            await p.click('#workspace [data-ld-row="0"] [data-ld-open]');
            await p.waitForSelector('dialog[open] .ins-timeline', {timeout: 15000});
            const d = await p.evaluate(() => document.querySelector('dialog[open]').textContent);
            assert.match(d, /Puycapel/); assert.match(d, /Création de commune nouvelle/); assert.match(d, /1er janvier 2019/); assert.match(d, /Licence Ouverte/);
            assert.ok(await p.evaluate(() => [...document.querySelectorAll('dialog[open] a[href]')].every(a => a.target === '_blank' && /^https:\/\/www\.insee\.fr\//.test(a.href))), 'liens ↗ vers insee.fr');
            await shot('insee-commune-1440-dark.png');
            await p.setViewportSize({width: 390, height: 844}); await sleep(300);
            assert.ok(await p.evaluate(() => { const b = document.querySelector('dialog[open] .ins-body'); return b.scrollWidth <= b.clientWidth + 1; }), 'la frise tient à 390 px');
            await shot('insee-commune-390-dark.png');
            await p.setViewportSize({width: 1440, height: 900});
            await p.click('dialog[open] [data-ins-ec]');
            await p.waitForFunction(() => /NAISSANCES ET DÉCÈS/i.test(document.querySelector('dialog[open] .eyebrow')?.textContent || ''), null, {timeout: 15000});
            const e = await p.evaluate(() => ({t: document.querySelector('dialog[open]').textContent, svg: !!document.querySelector('dialog[open] svg.ins-chart'), rows: document.querySelectorAll('dialog[open] tbody tr').length}));
            assert.ok(e.svg); assert.strictEqual(e.rows, 18); assert.match(e.t, /n’existe plus|Puycapel/);
            await closeDialogs();
        });

        await t('écran : espérance de vie du Cantal (courbe + tableau, sourcé) ; noms de famille : un lien seulement', async () => {
            await p.evaluate(() => window.LCNDA_EXT.inseeDonnees.openEv('15'));
            await p.waitForSelector('dialog[open] svg.ins-chart', {timeout: 15000});
            const e = await p.evaluate(() => ({t: document.querySelector('dialog[open]').textContent, rows: document.querySelectorAll('dialog[open] tbody tr').length}));
            assert.match(e.t, /Cantal/); assert.ok(e.rows >= 50); assert.match(e.t, /Source : Insee/);
            await shot('insee-ev-1440-dark.png');
            await closeDialogs();
            await p.evaluate(() => window.LCNDA_EXT.inseeDonnees.openNoms());
            const n = await p.evaluate(() => [...document.querySelectorAll('dialog[open] a')].map(a => a.href));
            assert.ok(n.includes('https://www.insee.fr/fr/statistiques/3536630'), JSON.stringify(n));
            await closeDialogs();
            assert.ok(await p.evaluate(() => window.LCNDA_EXT.dataListsEngine.list().some(d => d.id === 'link_insee_noms')));
        });

        await t('rien ne part ailleurs que sur le serveur de l’app ; pas d’erreur JavaScript', async () => {
            assert.deepStrictEqual(outside.filter(u => !/^https:\/\/fonts\./.test(u)), []);
            assert.deepStrictEqual(errs, []);
        });
        await t('fiche d’un village (code INSEE dans l’en-tête) : la ligne « 🏛 Son histoire depuis 1943 · 👶⚰️ Naissances et décès » (après le relevé : d’autres parties de la fiche vont en ligne)', async () => {
            await p.evaluate(() => { document.getElementById('workspace').innerHTML = '<section class="page h-village"><header class="page-header"><h2>Aurillac</h2><p>Cantal · France · code INSEE 15014</p></header><div class="h-village-stats"></div></section>'; });
            await p.waitForSelector('#workspace .ins-village [data-ins-commune="15014"]', {timeout: 10000});
            await p.click('#workspace .ins-village [data-ins-ec]');
            await p.waitForFunction(() => /Aurillac/.test(document.querySelector('dialog[open] h2')?.textContent || ''), null, {timeout: 10000});
            assert.ok(await p.evaluate(() => document.querySelector('dialog[open] tbody').textContent.includes('201')));
            await closeDialogs();
        });

    } finally {
        await browser.close(); proc.kill();
        fs.rmSync(tmp, {recursive: true, force: true});
    }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})();
