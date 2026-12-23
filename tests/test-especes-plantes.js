#!/usr/bin/env node
/* 🌱 Plantes et 📚 catalogue des espèces, 📦 pack « photos et aires de répartition » — lib/especes-catalogue.json, lib/especes_pack.php,
 * lib/especes_plantes.php, lib/especes_animales.php, assets/js/heritage-especes-animales.js, assets/css/especes-animales.css,
 * scripts/especes/build_pack.py (le format du pack), .github/workflows/especes-packs.yml.
 *  1. Node : le catalogue livré (assez d'animaux et de plantes, numéros Wikidata uniques, catégories connues), la recherche dans le
 *     catalogue (accents, latin), le workflow (déclenché à la main, licences, rien d'autre que les API officielles).
 *  2. Serveur et écran (php -S + Playwright, base temporaire) — RIEN ne part sur Internet (GENEALOGY_TEST=1 + LCNDA_TEST_ESP_DIR vide :
 *     tout appel serait « hors ligne » et noté dans calls.log ; la page ne peut joindre que 127.0.0.1) :
 *     - sans le pack : chercher une plante dans le catalogue, la fiche courte (textes + liens ↗), « 📦 Installer… » proposé ;
 *     - avec le pack (un tout petit pack ÉCRIT ICI, au format de build_pack.py, posé là où 📦 grands packs l'installe) : la photo et la
 *       carte de répartition, chacune avec auteur, licence ↗ et page Commons ↗ ; les observations du pack sur la carte, sans rien demander ;
 *       une image d'une licence non libre glissée dans le pack n'est pas montrée ; 🗑 retirer le pack (grands packs) → plus de photo ;
 *     - relier une plante à une personne (fenêtre « Relier », ↶ Annuler), à un lieu et à un jardin ; « Plantes de la famille » ; 🗑 + ↶ ;
 *       le bloc « 🌱 Plantes » de la fiche de la personne ;
 *     - mode consultation : rien ne part, rien ne s'écrit, pas de bouton « Relier » ni « Installer » ; la fiche du pack reste visible ;
 *     - 390 px en thème sombre : rien ne dépasse.
 *  Personnes d'essai : Lucie DURAND, Pierre LACOMBE (fictives).
 *   node tests/test-especes-plantes.js   (ESP_SHOTS=<dossier> : y écrire les captures) */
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
const H = require('../assets/js/heritage-especes-animales.js');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/** un PNG d'une couleur (w × h) */
function png(w, h, [r, g, b]) {
    const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td) >>> 0); return Buffer.concat([len, td, crc]); };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
    const raw = Buffer.alloc((w * 3 + 1) * h);
    for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; } }
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const WEBP_1PX = 'UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA=='; // un WebP sans perte de 1 × 1 px
const CAT = JSON.parse(fs.readFileSync(path.join(root, 'lib/especes-catalogue.json'), 'utf8'));
const byFr = (k, fr) => CAT[k].find(x => x.fr === fr);

(async () => {
    /* ═════════ 1. Node ═════════ */
    await t('catalogue livré : ≥ 150 animaux et ≥ 150 plantes, numéros Wikidata uniques, catégories connues, races et variétés', async () => {
        assert.ok(CAT.animal.length >= 150, String(CAT.animal.length)); assert.ok(CAT.plante.length >= 150, String(CAT.plante.length));
        for (const k of ['animal', 'plante']) {
            const cats = new Set(CAT.cats[k].map(c => c[0]));
            assert.ok(cats.size >= 6);
            const qs = CAT[k].map(x => x.q); assert.strictEqual(new Set(qs).size, qs.length, k + ' : numéros en double');
            CAT[k].forEach(x => { assert.match(x.q, /^Q[1-9]\d*$/); assert.ok(x.fr, x.q); assert.ok(cats.has(x.cat), x.q + ' ' + x.cat); });
            cats.forEach(c => assert.ok(CAT[k].some(x => x.cat === c), 'catégorie vide : ' + c));
        }
        const all = [...CAT.animal, ...CAT.plante].map(x => x.q); assert.strictEqual(new Set(all).size, all.length, 'un animal et une plante avec le même numéro');
        ['chien', 'chat', 'vache', 'cheval', 'poule', 'abeille domestique', 'renard roux'].forEach(n => assert.ok(byFr('animal', n), n));
        ['pommier', 'tomate', 'tilleul à petites feuilles', 'chêne pédonculé', 'vigne', 'lavande vraie'].forEach(n => assert.ok(byFr('plante', n), n));
        assert.ok(CAT.animal.filter(x => x.sorte === 'race').length >= 20, 'races de France'); assert.ok(CAT.plante.filter(x => x.sorte === 'variete').length >= 10, 'variétés anciennes');
        assert.strictEqual(CAT.licence, 'CC0 1.0');
    });
    await t('recherche dans le catalogue : français sans accents, latin, catégorie', async () => {
        const f = (q, cat) => H.filterCatalog(CAT.plante, q, cat).map(x => x.fr);
        assert.ok(f('tilleul').includes('tilleul à petites feuilles')); assert.ok(f('Tilia cordata').includes('tilleul à petites feuilles'));
        assert.ok(f('chene').includes('chêne pédonculé'), 'sans accent'); assert.ok(f('', 'verger').includes('pommier')); assert.ok(!f('', 'verger').includes('tomate'));
        assert.ok(H.filterCatalog(CAT.animal, 'goupil').length === 0 && H.filterCatalog(CAT.animal, 'vulpes').some(x => x.fr === 'renard roux'));
        assert.deepStrictEqual(Object.keys(H.KIND), ['animal', 'plante']); assert.strictEqual(H.KIND.plante.pack, 'tv-especes_plantes'); assert.strictEqual(H.PET_CAT.cheval, 'ferme');
    });
    await t('workflow : lancé à la main seulement, deux packs, API officielles, licences relues, rien de fabriqué à l’envoi', async () => {
        const wf = spawnSync('python3', ['-I', '-c', 'import yaml,json; d=yaml.safe_load(open(".github/workflows/especes-packs.yml")); print(json.dumps({"on": list(d[True]), "inp": d[True]["workflow_dispatch"]["inputs"], "jobs": d["jobs"], "c": d["concurrency"]}, ensure_ascii=False))'], {cwd: root, encoding: 'utf8'});
        assert.strictEqual(wf.status, 0, wf.stderr); const w = JSON.parse(wf.stdout);
        assert.deepStrictEqual(w.on.sort(), ['push', 'workflow_dispatch']); assert.deepStrictEqual(w.inp.packs.options, ['les deux', 'animaux', 'plantes']);
        assert.match(w.jobs.pack.if, /github\.event_name != 'push'/); assert.strictEqual(w.c.group, 'telech-v-donnees');
        assert.deepStrictEqual(w.jobs.pack.strategy.matrix.sorte, ['animaux', 'plantes']); assert.ok(w.jobs.pack.env.TL_UA_CONTACT);
        const steps = JSON.stringify(w.jobs);
        assert.match(steps, /scripts\/especes\/build_pack\.py/); assert.match(steps, /scripts\/grands-packs\.js v/); assert.match(steps, /telech-v-donnees/);
        const py = fs.readFileSync(path.join(root, 'scripts/especes/build_pack.py'), 'utf8');
        assert.match(py, /license=CC0_1_0&license=CC_BY_4_0/); assert.match(py, /licence_check\(/); assert.match(py, /cc0\|pd\|cc-pd\|public domain\|cc-by\(-sa\)\?/);
        assert.ok(py.includes('non-?commercial'), 'NC refusé'); assert.ok(!/iucnredlist\.org\/api|apiv3\.iucnredlist|api\.inaturalist|v2\/map\/occurrence/.test(py), 'UICN, iNaturalist, cartes GBIF : liens seulement');
        // le même pack que l'app attend : « tv-especes_<sorte> » est un nom de pack du lot V que les grands packs savent ranger
        const gp = require('../scripts/grands-packs.js'); assert.ok(gp.isBig('v', 'tv-especes_animaux.json.gz', 1) && gp.isBig('v', 'tv-especes_plantes.json.gz', 1));
        const py2 = spawnSync('python3', ['-I', '-m', 'py_compile', 'scripts/especes/build_pack.py', 'scripts/especes/catalogue.py'], {cwd: root, encoding: 'utf8'}); assert.strictEqual(py2.status, 0, py2.stderr);
    });

    /* ═════════ 2. le serveur, une base d'essai, un petit pack ═════════ */
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-espp-'));
    const net0 = path.join(tmp, 'net'); fs.mkdirSync(net0); // vide : Internet « coupé », chaque essai d'appel est noté
    const calls = () => { try { return fs.readFileSync(path.join(net0, 'calls.log'), 'utf8').trim().split('\n').filter(Boolean); } catch (_) { return []; } };
    const pommier = byFr('plante', 'pommier'), tilleul = byFr('plante', 'tilleul à petites feuilles'), chien = byFr('animal', 'chien');
    const credit = (f, title, lic, author, licurl = '') => ({f, title, lic, licurl, author, page: 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(title.replace(/ /g, '_'))});
    const packOf = (kind, rows, imgs) => zlib.gzipSync(JSON.stringify({built: '2026-12-01', family: 'especes_' + (kind === 'animal' ? 'animaux' : 'plantes'), kind, title: 'essai', thumb: 320,
        source: 'Wikidata ; Wikimedia Commons ; GBIF.org', licence: 'Données CC0 1.0 ; images CC0, PD, CC BY, CC BY-SA ; observations CC0 et CC BY 4.0', url: 'https://www.wikidata.org/wiki/Wikidata:Copyright', rows, imgs, skipped: {}}));
    const pq = pommier.q.toLowerCase();
    const plantesPack = packOf('plante', [
        {q: pommier.q, fr: 'pommier', la: 'Malus domestica', cat: 'verger', photo: credit(`${pq}-photo.webp`, 'Pommier essai.jpg', 'CC BY-SA 4.0', 'Photographe Essai', 'https://creativecommons.org/licenses/by-sa/4.0'),
            range: credit(`${pq}-range.png`, 'Malus carte essai.svg', 'Public domain', 'Cartographe Essai'), gbif: 3001068, inat: '54767',
            occ: {points: [[45, 1, 12], [48, 2, 5], [-33, 151, 1]], countries: [['FR', 900], ['DE', 300]], total: 52000, shown: 18, licences: {'CC BY 4.0': 15, 'CC0 1.0': 3}, datasets: 4, date: '2026-12-01',
                url: 'https://www.gbif.org/occurrence/search?taxon_key=3001068&license=CC0_1_0&license=CC_BY_4_0'}},
        {q: tilleul.q, fr: 'tilleul à petites feuilles', la: 'Tilia cordata', cat: 'arbres', photo: credit(`${tilleul.q.toLowerCase()}-photo.png`, 'Tilleul interdit.jpg', 'CC BY-NC 2.0', 'Auteur interdit'), range: null, occ: null},
    ], {
        [`${pq}-photo.webp`]: ['data:image/webp;base64,' + WEBP_1PX, 'CC BY-SA 4.0', 'Photographe Essai', 'https://creativecommons.org/licenses/by-sa/4.0', ''],
        [`${pq}-range.png`]: ['data:image/png;base64,' + png(64, 40, [60, 150, 80]).toString('base64'), 'Public domain', 'Cartographe Essai', '', ''],
        // une image qui se ferait passer pour une autre (pas une vraie PNG) : jamais rangée
        [`${tilleul.q.toLowerCase()}-photo.png`]: ['data:image/png;base64,' + Buffer.from('<svg onload=alert(1)>').toString('base64'), 'CC BY-NC 2.0', 'Auteur interdit', '', ''],
        '../evil.png': ['data:image/png;base64,' + png(4, 4, [0, 0, 0]).toString('base64'), 'CC0', 'x', '', ''],
    });
    const animauxPack = packOf('animal', [{q: chien.q, fr: 'chien', la: 'Canis lupus familiaris', cat: 'compagnie', photo: credit(`${chien.q.toLowerCase()}-photo.png`, 'Chien essai.jpg', 'CC0', 'Auteur Chien'), range: null, occ: null}],
        {[`${chien.q.toLowerCase()}-photo.png`]: ['data:image/png;base64,' + png(48, 36, [200, 90, 40]).toString('base64'), 'CC0', 'Auteur Chien', '', '']});
    const gpDir = path.join(tmp, 'grands-packs');
    const install = () => { fs.mkdirSync(gpDir, {recursive: true}); fs.writeFileSync(path.join(gpDir, 'tv-especes_plantes.json.gz'), plantesPack); fs.writeFileSync(path.join(gpDir, 'tv-especes_animaux.json.gz'), animauxPack);
        fs.writeFileSync(path.join(gpDir, 'tv-especes_plantes.json.gz.meta'), JSON.stringify({pack: 'tv-especes_plantes', built: '2026-12-01', rows: 2, size: plantesPack.length, licence: 'essai', source: 'essai'})); };

    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1', LCNDA_TEST_ESP_DIR: net0};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Lucie','DURAND','female','living',1)");
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(2,'Pierre','LACOMBE','male','deceased')");
$pdo->exec("INSERT INTO places(id,name,country) VALUES(1,'Valombre','France')");
echo json_encode(['ok' => 1]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/"ok"/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [], outside = [];
    const shots = process.env.ESP_SHOTS || '';
    const db = sql => JSON.parse(spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `$p=new PDO('sqlite:${tmp}/genealogy.sqlite');echo json_encode($p->query(${JSON.stringify(sql)})->fetchAll(PDO::FETCH_ASSOC));`], {encoding: 'utf8'}).stdout || '[]');
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => { outside.push(r.request().url()); return r.abort(); }); // pas d'Internet dans l'essai
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.plantes && window.LCNDA_EXT?.grandsPacks, null, {timeout: 30000});
        const closeAll = () => p.evaluate(() => document.querySelectorAll('dialog.esp-dialog, dialog.h-modal').forEach(d => { if (d.open) d.close(); d.remove(); }));
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const post = (a, b) => p.evaluate(async ([x, y]) => { try { const r = await window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}); return r.result || r; } catch (e) { return {error: e.message}; } }, [a, b]);

        await t('serveur : le catalogue des plantes (catégories, filtre), et la recherche marche SANS Internet', async () => {
            const c = await api('esp_catalog', {kind: 'plante', cat: 'verger'});
            assert.strictEqual(c.ok, true); assert.ok(c.cats.length >= 6); assert.ok(c.rows.some(x => x.qid === pommier.q)); assert.ok(c.rows.every(x => x.cat === 'verger'));
            assert.strictEqual(c.pack.installed, false); assert.strictEqual(c.pack.id, 'tv-especes_plantes');
            const s = await api('esp_search', {q: 'tilleul', kind: 'plante'});
            assert.ok(s.rows.some(x => x.qid === tilleul.q && x.catalog), JSON.stringify(s.rows.slice(0, 3))); assert.strictEqual(s.offline, true, 'Internet coupé : le catalogue répond quand même');
            const a = await api('esp_search', {q: 'percheron'}); assert.ok(a.rows.some(x => x.sorte === 'race' && /percheron/i.test(x.fr)), 'une race de France');
            assert.ok(!(await api('esp_search', {q: 'pommier'})).rows.some(x => x.qid === pommier.q), 'pas une plante dans les animaux');
            assert.ok(calls().every(l => /^wd-search/.test(l) && !/DURAND|LACOMBE|Valombre/i.test(l)), calls().join('\n'));
        });
        await t('sans le pack : la fiche courte (textes + liens ↗), « 📦 Installer les photos et aires de répartition » proposé', async () => {
            const r = await api('esp_card', {qid: pommier.q, kind: 'plante'});
            assert.strictEqual(r.ok, false); assert.ok(r.fallback, JSON.stringify(r)); assert.strictEqual(r.fallback.minimal, true);
            assert.deepStrictEqual(r.fallback.photos, []); assert.ok(!r.fallback.pack);
            assert.ok(['Wikidata', 'Wikipédia', 'GBIF', 'iNaturalist', 'Commons'].every(l => r.fallback.links.some(x => x.label === l && /^https:\/\//.test(x.url))), JSON.stringify(r.fallback.links));
            await p.evaluate(() => window.LCNDA_EXT.dataLists.find(x => x.id === 'link_especes_plantes').link());
            const dlg = p.locator('dialog.esp-dialog'); await dlg.waitFor();
            await dlg.locator('[data-esp-cat="verger"]').click(); await dlg.locator(`[data-esp-hit="${pommier.q}"]`).click();
            await dlg.locator('.esp-card').waitFor(); await dlg.locator('[data-esp-packbar] [data-gp-install]').waitFor();
            const txt = await dlg.innerText();
            assert.match(txt, /Fiche courte/); assert.match(txt, /Sans le pack, les fiches montrent les textes et les liens/); assert.match(txt, /Installer les photos et aires de répartition/);
            assert.strictEqual(await dlg.locator('.esp-card img').count(), 0);
            assert.strictEqual(await dlg.locator('[data-gp-install]').getAttribute('data-gp-install'), 'tv-especes_plantes');
            const links = await dlg.locator('.esp-links a').evaluateAll(a => a.map(x => [x.href, x.target, x.textContent.trim()]));
            assert.ok(links.length >= 5 && links.every(([h, tg, tx]) => /^https:\/\//.test(h) && tg === '_blank' && /↗$/.test(tx)), JSON.stringify(links));
            await closeAll();
        });
        await t('avec le pack (📦 grands packs) : photo et carte de répartition créditées (auteur, licence ↗, Commons ↗), observations sans Internet', async () => {
            install();
            const st = await api('gp_status'); assert.ok(st.packs['tv-especes_plantes'], 'le pack est vu par les grands packs');
            const info = await api('esp_pack_info'); assert.strictEqual(info.packs.plante.installed, true); assert.strictEqual(info.packs.plante.photos, 1); assert.strictEqual(info.packs.plante.ranges, 1);
            const n0 = calls().length;
            const m = await api('esp_map', {qid: pommier.q}); assert.strictEqual(m.from_pack, true); assert.strictEqual(m.shown, 18); assert.deepStrictEqual(m.countries[0], ['FR', 900]);
            assert.strictEqual(calls().length, n0, 'la carte du pack ne demande rien');
            const bad = await p.evaluate(async () => Promise.all(['../genealogy.sqlite', '..%2Fevil.png', 'q1-photo.svg'].map(async f => (await fetch('api.php?action=esp_pimg&k=plante&f=' + f)).status)));
            assert.deepStrictEqual(bad, [404, 404, 404]);
            assert.ok(!fs.readdirSync(path.join(tmp, 'cache/especes-animales/pack-plante/img')).some(f => /tilleul|q\d+-photo\.png/.test(f) && f.startsWith(tilleul.q.toLowerCase())), 'la fausse image n’est pas rangée');
            await p.evaluate(q => window.LCNDA_EXT.plantes.openCard(q), pommier.q);
            const dlg = p.locator('dialog.esp-dialog'); await dlg.locator('.esp-card .esp-photos img').waitFor(); await dlg.locator('.esp-map .person-map-stage, .esp-map p.esp-src').first().waitFor();
            const txt = await dlg.locator('.esp-card').innerText();
            ['Photographe Essai', 'CC BY-SA 4.0', 'Cartographe Essai', 'Public domain', 'Commons ↗', 'du pack, sur cet ordinateur', 'GBIF.org'].forEach(s => assert.ok(txt.includes(s), s));
            const imgs = await dlg.locator('.esp-card .esp-fig img').evaluateAll(a => Promise.all(a.map(async i => [i.getAttribute('src'), (await fetch(i.getAttribute('src'))).status, (await fetch(i.getAttribute('src'))).headers.get('content-type')])));
            assert.deepStrictEqual(imgs.map(x => x.slice(1)), [[200, 'image/webp'], [200, 'image/png']], JSON.stringify(imgs)); assert.ok(imgs.every(([s]) => /^api\.php\?action=esp_pimg&k=plante&f=q\d+-(photo|range)\.(webp|png)$/.test(s)));
            const cap = await dlg.locator('.esp-fig figcaption a').evaluateAll(a => a.map(x => [x.href, x.target, x.textContent.trim()]));
            assert.ok(cap.some(([h, , tx]) => /creativecommons\.org\/licenses\/by-sa\/4\.0/.test(h) && tx === 'CC BY-SA 4.0 ↗')); assert.ok(cap.filter(([h, tg, tx]) => /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(h) && tg === '_blank' && tx === 'Commons ↗').length === 2);
            assert.match(await dlg.locator('[data-esp-packbar]').innerText(), /installées \(2026-12-01\) : 1 photo, 1 carte(?!s)/);
            if (shots) { fs.mkdirSync(shots, {recursive: true}); await p.screenshot({path: path.join(shots, 'plantes-pack-1440.png')}); }
            // le tilleul : sa « photo » n'était pas une vraie image (et sous licence NC) → pas de photo
            await dlg.locator('[data-esp-back]').click(); await dlg.locator('[data-esp-q]').fill('tilleul'); await dlg.locator('[data-esp-q]').press('Enter');
            await dlg.locator(`[data-esp-hit="${tilleul.q}"]`).click(); await dlg.locator('.esp-card').waitFor();
            assert.strictEqual(await dlg.locator('.esp-card img').count(), 0); assert.ok(!(await dlg.innerText()).includes('Auteur interdit'));
            await closeAll();
            // l'animal aussi : la catégorie « compagnie » montre la vignette du pack
            const ca = await api('esp_catalog', {kind: 'animal', cat: 'compagnie'}); assert.ok(ca.rows.find(x => x.qid === chien.q).pimg);
        });
        await t('🗑 retirer le pack (grands packs, ↶ possible) : plus de photo ; le remettre : elle revient', async () => {
            const r = await post('gp_pack_remove', {id: 'tv-especes_plantes'}); assert.ok(!r.error, JSON.stringify(r));
            let c = await api('esp_card', {qid: pommier.q, kind: 'plante'}); assert.ok(!c.fallback.pack); assert.strictEqual((await api('esp_pack_info')).packs.plante.installed, false);
            await post('gp_pack_restore', {id: 'tv-especes_plantes'});
            c = await api('esp_card', {qid: pommier.q, kind: 'plante'}); assert.strictEqual(c.fallback.photos[0].author, 'Photographe Essai');
        });

        let linkId = 0;
        await t('relier une plante à une personne (fenêtre « Relier », ↶ Annuler), puis à un lieu et à un jardin', async () => {
            await p.evaluate(q => window.LCNDA_EXT.plantes.openCard(q, {personId: 2, personName: 'Pierre LACOMBE'}), pommier.q);
            const dlg = p.locator('dialog.esp-dialog'); await dlg.locator('[data-esp-linkplant]').click();
            const f = p.locator('dialog.h-modal:not(.esp-dialog)').last(); await f.waitFor();
            assert.match(await f.innerText(), /Relier : Pommier/);
            await f.locator('input[name="garden"]').fill('le verger derrière la grange'); await f.locator('input[name="since"]').fill('1931');
            await p.waitForFunction(() => [...document.querySelectorAll('dialog.h-modal input[name="person_id"]')].some(i => i.value === '2'), null, {timeout: 5000});
            await f.locator('button[type="submit"]').click(); await f.waitFor({state: 'detached'});
            let rows = db('SELECT * FROM plant_links'); assert.strictEqual(rows.length, 1); assert.strictEqual(rows[0].person_id, 2); assert.strictEqual(rows[0].qid, pommier.q); assert.strictEqual(rows[0].garden, 'le verger derrière la grange');
            await p.locator('.toast.undo .ui-toast-btn:visible').last().evaluate(b => b.click()); await sleep(700);
            assert.strictEqual(db('SELECT * FROM plant_links').length, 0, '↶ Annuler');
            await closeAll();
            const s = await post('esp_plant_save', {qid: tilleul.q, label: 'tilleul à petites feuilles', la: 'Tilia cordata', person_id: 1, place_id: 1, since: '1990', note: 'planté pour une naissance'});
            assert.strictEqual(s.ok, true, JSON.stringify(s)); linkId = s.row.id; assert.strictEqual(s.row.place_name, 'Valombre'); assert.strictEqual(s.row.person_name, 'Lucie DURAND');
            const g = await post('esp_plant_save', {qid: pommier.q, label: 'pommier', garden: 'le potager de la Borie'}); assert.strictEqual(g.ok, true);
            assert.ok((await post('esp_plant_save', {qid: pommier.q, label: 'pommier'})).error, 'au moins une personne, un lieu, une maison ou un jardin');
            assert.ok((await post('esp_plant_save', {qid: pommier.q, label: 'pommier', person_id: 999})).error, 'personne inconnue refusée');
            assert.deepStrictEqual((await api('esp_plants', {person_id: 1})).rows.map(x => x.label), ['tilleul à petites feuilles']);
        });
        await t('« Plantes de la famille » : la liste, 🗑 retirer puis ↶ Annuler (même numéro)', async () => {
            await p.evaluate(() => window.LCNDA_EXT.plantes.openFamily());
            const dlg = p.locator('dialog.esp-dialog'); await dlg.locator(`[data-esp-plantrow="${linkId}"]`).waitFor();
            const txt = await dlg.locator('.esp-family').innerText();
            ['Tilleul à petites feuilles', 'Lucie DURAND', 'Valombre', 'depuis 1990', 'Pommier', 'le potager de la Borie'].forEach(s => assert.ok(txt.includes(s), s));
            await dlg.locator(`[data-esp-plantdel="${linkId}"]`).click(); await sleep(500);
            assert.strictEqual(db(`SELECT * FROM plant_links WHERE id=${linkId}`).length, 0);
            await p.locator('.toast.undo .ui-toast-btn:visible').last().evaluate(b => b.click()); await sleep(700);
            assert.strictEqual(db(`SELECT * FROM plant_links WHERE id=${linkId}`).length, 1, 'remis avec son numéro');
            await dlg.locator(`[data-esp-plantrow="${linkId}"]`).waitFor();
            await closeAll();
        });
        await t('fiche de la personne : le bloc « 🌱 Plantes » montre ses plantes ; ⋯ « Relier une plante »', async () => {
            await p.evaluate(() => window.LCNDA_APP.openPersonById(1)); await p.waitForSelector('#workspace .person-page'); await p.evaluate(() => window.LCNDA_SHEET_LAZY?.showAll?.()); // les blocs loin de l'écran arrivent (app-fiche-lazy.js)
            const blk = p.locator('#workspace [data-esp-plants-person="1"] [data-esp-open-plant]').first(); await blk.waitFor({timeout: 15000});
            assert.match(await blk.innerText(), /Tilleul à petites feuilles/);
            const more = await p.evaluate(() => (window.LCNDA_EXT.personMoreItems || []).map(f => { try { return f({person: {id: 1, first_name: 'Lucie', last_name: 'DURAND'}}); } catch (_) { return null; } }).filter(Boolean).map(x => x.label));
            assert.ok(more.includes('Relier une plante'), JSON.stringify(more));
            await blk.click(); await p.locator('dialog.esp-dialog .esp-card').waitFor(); await closeAll();
        });
        await t('390 px, thème sombre : la fenêtre des plantes (catalogue, fiche avec le pack, plantes de la famille) ne dépasse pas', async () => {
            await p.setViewportSize({width: 390, height: 844}); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const check = async () => p.evaluate(() => { const d = document.querySelector('dialog.esp-dialog'); const out = []; d.querySelectorAll('*').forEach(el => { const r = el.getBoundingClientRect(); if (r.width && r.right > window.innerWidth + 1 && !el.closest('.esp-photos, .esp-range, .person-map-stage')) out.push(el.className || el.tagName); }); return [out.slice(0, 5), document.documentElement.scrollWidth]; });
            await p.evaluate(() => window.LCNDA_EXT.plantes.openSearch('')); const dlg = p.locator('dialog.esp-dialog'); await dlg.locator('[data-esp-cat="verger"]').waitFor(); await dlg.locator('.esp-hit').first().waitFor();
            let o = await check(); assert.deepStrictEqual(o[0], []); assert.ok(o[1] <= 391, String(o[1]));
            if (shots) await p.screenshot({path: path.join(shots, 'plantes-catalogue-390-sombre.png')});
            await dlg.locator(`[data-esp-hit="${pommier.q}"]`).first().click(); await dlg.locator('.esp-card .esp-photos img').waitFor(); await sleep(300);
            o = await check(); assert.deepStrictEqual(o[0], []); assert.ok(o[1] <= 391, String(o[1]));
            const bg = await dlg.locator('.esp-card').evaluate(el => getComputedStyle(el).backgroundColor); assert.notStrictEqual(bg, 'rgb(255, 255, 255)', 'sombre');
            if (shots) await p.screenshot({path: path.join(shots, 'plantes-fiche-390-sombre.png')});
            await dlg.locator('[data-esp-tab="family"]').click(); await dlg.locator('.esp-family').waitFor();
            o = await check(); assert.deepStrictEqual(o[0], []); assert.ok(o[1] <= 391, String(o[1]));
            await closeAll(); await p.setViewportSize({width: 1440, height: 900}); await p.evaluate(() => document.documentElement.removeAttribute('data-theme'));
        });
        await t('mode consultation : rien ne part, rien ne s’écrit, pas de « Relier » ni d’« Installer » ; la fiche du pack reste visible', async () => {
            const kin = await post('kiosk_enter', {password: 'secret-1234'}); assert.ok(!kin.error, JSON.stringify(kin));
            await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.plantes && document.body.classList.contains('is-kiosk'), null, {timeout: 30000});
            const n0 = calls().length;
            const s = await api('esp_search', {q: 'chêne', kind: 'plante'}); assert.strictEqual(s.no_net, true); assert.ok(s.rows.some(x => /chêne/.test(x.fr)));
            const c = await api('esp_card', {qid: pommier.q, kind: 'plante'}); assert.strictEqual(c.kiosk, true); assert.strictEqual(c.fallback.photos[0].author, 'Photographe Essai');
            const m = await api('esp_map', {qid: pommier.q}); assert.strictEqual(m.from_pack, true);
            assert.ok((await post('esp_plant_save', {qid: pommier.q, label: 'pommier', garden: 'x'})).error, 'écriture refusée');
            assert.ok((await post('esp_plant_delete', {id: linkId})).error, 'retrait refusé');
            await p.evaluate(q => window.LCNDA_EXT.plantes.openCard(q), pommier.q);
            const dlg = p.locator('dialog.esp-dialog'); await dlg.locator('.esp-card .esp-photos img').waitFor(); await dlg.locator('[data-esp-packbar]').filter({hasText: /installées/}).waitFor();
            assert.strictEqual(await dlg.locator('[data-esp-linkplant], [data-gp-install], [data-gp-remove], [data-esp-fresh]').count(), 0);
            assert.match(await dlg.locator('.esp-card').innerText(), /Photographe Essai/);
            await dlg.locator('[data-esp-tab="family"]').click(); await dlg.locator('.esp-family').waitFor(); assert.strictEqual(await dlg.locator('[data-esp-plantdel]').count(), 0);
            assert.strictEqual(calls().length, n0, calls().slice(n0).join('\n'));
            await closeAll();
            await post('kiosk_exit', {password: 'secret-1234'});
        });
        await t('aucune erreur JavaScript, aucune adresse extérieure demandée par la page (hors fonds de carte)', async () => {
            assert.deepStrictEqual(errs, []);
            assert.deepStrictEqual(outside.filter(u => !/tile|basemap|carto|openstreetmap|arcgis|ign\.fr|opentopomap/i.test(u)), []);
        });
    } finally {
        await browser.close(); proc.kill();
        try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) {}
    }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})();
