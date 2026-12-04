#!/usr/bin/env node
/* 🌍 Le catalogue des espèces du monde — assets/data/especes-monde.json.gz (scripts/especes/catalogue-monde.py, Wikidata CC0),
 * lib/especes_monde.php (dépliage SQLite, recherche), lib/especes_pack.php (esp_catalog, esp_catalog_entry, fiche courte),
 * assets/js/heritage-especes-animales.js (filtres groupe / pays, recherche en tapant), .github/workflows/especes-catalogue.yml.
 *  1. Node : taille et forme du fichier, nombre par groupe, races de tous les pays (espèce, pays d'origine), noms en 8 langues, titres
 *     frwiki ; le petit catalogue écrit à la main garde ses 181 animaux et 199 plantes, avec les mêmes numéros ; le workflow.
 *  2. Serveur (php -S, base temporaire, Internet coupé) : recherche sans accents, en latin, en anglais / allemand / espagnol, par groupe,
 *     par pays (races du Japon…), rapide ; la fiche courte d'une espèce du monde sans Internet (lien Wikipédia direct).
 *  3. Écran : « 🐾 L'espèce » d'un animal — taper → résultats tout de suite (groupe, pays) ; filtres groupe et pays ; plantes ;
 *     390 px en thème sombre : rien ne dépasse ; aucune erreur JavaScript.
 *  Personnes d'essai : Lucie MAZAUD, Paul VALOMBRE (fictives).
 *   node tests/test-especes-monde.js   (ESP_SHOTS=<dossier> : y écrire les captures) */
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

const FILE = path.join(root, 'assets/data/especes-monde.json.gz');
const RAW = zlib.gunzipSync(fs.readFileSync(FILE)).toString('utf8');
const M = JSON.parse(RAW);
const CAT = JSON.parse(fs.readFileSync(path.join(root, 'lib/especes-catalogue.json'), 'utf8'));
const rows = M.rows.map(r => ({k: r[0], q: 'Q' + r[1], fr: r[2], la: r[3], g: r[4], sl: r[5], w: r[6], esp: r[7], pays: r[8] ? r[8].split(',') : [], names: r[9], alt: r[10]}));
const count = (k, g) => rows.filter(r => r.k === k && r.g === g).length;
const find = (fn) => rows.find(fn);

(async () => {
    /* ═════════ 1. Node ═════════ */
    await t('fichier : gzip de quelques Mo, objet JSON (une espèce par ligne), source Wikidata CC0 ↗, colonnes et groupes', async () => {
        const size = fs.statSync(FILE).size;
        assert.ok(size > 300e3 && size < 3e6, `${size} octets`);
        assert.strictEqual(M.licence, 'CC0 1.0'); assert.match(M.source, /Wikidata/); assert.strictEqual(M.url, 'https://www.wikidata.org/wiki/Wikidata:Licensing');
        assert.match(M.built, /^\d{4}-\d\d-\d\d$/);
        assert.deepStrictEqual(M.langs, ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']);
        assert.deepStrictEqual(M.cols, ['sorte', 'q', 'fr', 'la', 'groupe', 'articles', 'frwiki', 'espece', 'pays', 'noms', 'autres']);
        assert.ok(RAW.split('\n').length > M.rows.length, 'une espèce par ligne (lu ligne à ligne par PHP)');
        const gs = {a: new Set(M.groups.animal.map(g => g[0])), p: new Set(M.groups.plante.map(g => g[0]))};
        const qs = new Set();
        for (const r of rows) {
            assert.ok(r.k === 'a' || r.k === 'p'); assert.match(r.q, /^Q[1-9]\d*$/); assert.ok(gs[r.k].has(r.g), r.q + ' ' + r.g);
            assert.ok(r.fr && r.fr.trim() === r.fr, r.q); assert.ok(Number.isInteger(r.sl) && r.sl >= 0); assert.strictEqual(r.names.length, 7);
            r.pays.forEach(c => assert.match(c, /^[A-Z]{2}$/));
            assert.ok(!qs.has(r.q), 'en double : ' + r.q); qs.add(r.q);
        }
    });
    await t('beaucoup d’espèces, du monde entier : nombre par groupe', async () => {
        const total = rows.length;
        const min = {a: {mammiferes: 1500, oiseaux: 2500, reptiles: 500, amphibiens: 300, poissons: 800, insectes: 800, races: 1500}, p: {arbres: 400, fleurs: 2500, varietes: 300}};
        const got = {};
        for (const k of ['a', 'p']) for (const [g, n] of Object.entries(min[k])) { got[g] = count(k, g); assert.ok(got[g] >= n, `${g} : ${got[g]} < ${n}`); }
        assert.ok(total >= 20000, String(total));
        console.log('   ' + JSON.stringify(Object.fromEntries([...new Set(rows.map(r => r.k + ':' + r.g))].map(g => [g, rows.filter(r => r.k + ':' + r.g === g).length]))));
        // pas qu'en France : des espèces de tous les continents
        for (const la of ['Panthera leo', 'Ailuropoda melanoleuca', 'Phascolarctos cinereus', 'Ursus maritimus', 'Hippopotamus amphibius', 'Aptenodytes forsteri', 'Crocodylus niloticus', 'Danaus plexippus'])
            assert.ok(find(r => r.la === la), la);
        for (const la of ['Sequoiadendron giganteum', 'Adansonia digitata', 'Theobroma cacao', 'Coffea arabica', 'Quercus robur']) assert.ok(find(r => r.la === la), la);
    });
    await t('races domestiques de tous les pays : espèce et pays d’origine', async () => {
        const br = rows.filter(r => r.g === 'races');
        const sp = new Set(br.map(r => r.esp));
        ['chien', 'chat', 'cheval', 'bovin', 'mouton', 'chèvre', 'porc', 'poule', 'lapin'].forEach(s => assert.ok(sp.has(s), s));
        const pays = new Set(br.flatMap(r => r.pays));
        assert.ok(pays.size >= 60, `${pays.size} pays`);
        ['FR', 'GB', 'DE', 'JP', 'US', 'RU', 'CN', 'ES', 'IT', 'IN', 'AR', 'AU', 'MA'].forEach(c => assert.ok(pays.has(c), c));
        assert.ok(br.filter(r => r.pays.includes('FR')).length < br.length / 3, 'pas surtout la France');
        const shiba = find(r => r.g === 'races' && /shiba/i.test(r.fr)); assert.ok(shiba && shiba.esp === 'chien' && shiba.pays.includes('JP'), JSON.stringify(shiba));
        const frise = find(r => r.g === 'races' && r.esp === 'bovin' && r.pays.includes('NL')); assert.ok(frise, 'une race bovine des Pays-Bas');
    });
    await t('noms : français, scientifique, autres langues, titre Wikipédia', async () => {
        const lion = find(r => r.la === 'Panthera leo');
        assert.strictEqual(lion.fr.toLowerCase(), 'lion'); assert.ok(lion.names.includes('Löwe') || lion.names.includes('león') || lion.names.includes('León'), JSON.stringify(lion.names));
        assert.ok(rows.filter(r => r.w).length / rows.length > 0.6, 'la plupart ont un article frwiki');
        // (un nom égal au nom français ou au nom scientifique n'est pas répété : « lion » en anglais)
        assert.ok(rows.filter(r => r.names.some(Boolean)).length / rows.length > 0.5, 'souvent d’autres langues');
        assert.ok(rows.filter(r => r.names.filter(Boolean).length >= 3).length / rows.length > 0.25, 'souvent plusieurs langues');
    });
    await t('le petit catalogue écrit à la main : toujours 181 animaux et 199 plantes, mêmes numéros', async () => {
        assert.strictEqual(CAT.animal.length, 181); assert.strictEqual(CAT.plante.length, 199);
        const old = spawnSync('git', ['show', 'HEAD:lib/especes-catalogue.json'], {cwd: root, encoding: 'utf8', maxBuffer: 1 << 24});
        if (old.status === 0) { const o = JSON.parse(old.stdout); for (const k of ['animal', 'plante']) assert.deepStrictEqual(CAT[k].map(x => x.q), o[k].map(x => x.q), k); }
        assert.strictEqual(CAT.animal.filter(x => x.sorte === 'race').length, 49);
    });
    await t('écran (Node) : drapeau, nom du pays, groupe, nom trouvé dans une autre langue', async () => {
        assert.strictEqual(H.flag('JP'), '🇯🇵'); assert.strictEqual(H.flag('x'), '');
        assert.strictEqual(H.countryName('JP', 'fr'), 'Japon');
        const bits = H.mondeBits({g: 'races', esp: 'chien', pays: ['JP']}, [['races', '🐕', 'Races domestiques', 3]], 'fr');
        assert.deepStrictEqual(bits, ['🐕 Races domestiques', 'chien', '🇯🇵 Japon']);
        assert.strictEqual(H.matchedName({fr: 'renard roux', la: 'Vulpes vulpes', names: {en: 'red fox', de: 'Rotfuchs'}}, 'rotfuchs'), 'Rotfuchs');
        assert.strictEqual(H.matchedName({fr: 'renard roux', la: 'Vulpes vulpes', names: {en: 'red fox'}}, 'renard'), '');
    });
    await t('générateur et workflow : Wikidata (service officiel) seulement, User-Agent descriptif, enregistré dans la branche, pack dans telech-v-donnees', async () => {
        const py = fs.readFileSync(path.join(root, 'scripts/especes/catalogue-monde.py'), 'utf8');
        assert.match(py, /https:\/\/query\.wikidata\.org\/sparql/); assert.match(py, /LCNDA-genealogie\/1\.0 \(catalogue especes; https:\/\/github\.com\/victorbaissait\/lcnda\)/);
        assert.doesNotMatch(py, /qlever|wikipedia\.org\/w\/api|requests\.get\(/i);
        const c = spawnSync('python3', ['-I', '-m', 'py_compile', 'scripts/especes/catalogue-monde.py'], {cwd: root, encoding: 'utf8'}); assert.strictEqual(c.status, 0, c.stderr);
        const wf = spawnSync('python3', ['-I', '-c', 'import yaml,json; d=yaml.safe_load(open(".github/workflows/especes-catalogue.yml")); print(json.dumps({"on": list(d[True]), "jobs": d["jobs"], "c": d["concurrency"], "p": d["permissions"]}, ensure_ascii=False))'], {cwd: root, encoding: 'utf8'});
        assert.strictEqual(wf.status, 0, wf.stderr); const w = JSON.parse(wf.stdout);
        assert.deepStrictEqual(w.on.sort(), ['push', 'workflow_dispatch']); assert.match(w.jobs.catalogue.if, /github\.event_name != 'push'/);
        assert.strictEqual(w.c.group, 'telech-v-donnees'); assert.strictEqual(w.p.contents, 'write');
        const steps = JSON.stringify(w.jobs);
        assert.match(steps, /catalogue-monde\.py/); assert.match(steps, /tv-especes_monde/); assert.match(steps, /git push origin \\"HEAD:\$GITHUB_REF_NAME\\"/); assert.match(steps, /donnees-manifest\.js/);
    });

    /* ═════════ 2. le serveur ═════════ */
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-espm-'));
    const net0 = path.join(tmp, 'net'); fs.mkdirSync(net0); // vide : Internet « coupé »
    const calls = () => { try { return fs.readFileSync(path.join(net0, 'calls.log'), 'utf8').trim().split('\n').filter(Boolean); } catch (_) { return []; } };
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1', LCNDA_TEST_ESP_DIR: net0};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Lucie','MAZAUD','female','living',1)");
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(2,'Paul','VALOMBRE','male','deceased')");
echo json_encode(['ok' => 1]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/"ok"/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [], outside = [];
    const shots = process.env.ESP_SHOTS || '';
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => { outside.push(r.request().url()); return r.abort(); });
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.especes && window.LCNDA_EXT?.grandsPacks, null, {timeout: 30000});
        const closeAll = () => p.evaluate(() => document.querySelectorAll('dialog.esp-dialog, dialog.h-modal').forEach(d => { if (d.open) d.close(); d.remove(); }));
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const post = (a, b) => p.evaluate(async ([x, y]) => { try { const r = await window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}); return r.result || r; } catch (e) { return {error: e.message}; } }, [a, b]);
        const qids = r => (r.rows || []).map(x => x.qid);

        await t('serveur : le catalogue du monde (groupes avec leur nombre, pays, source Wikidata CC0 ↗), sans rien demander à Internet', async () => {
            const c = await api('esp_catalog', {kind: 'animal', cat: '-'});
            assert.ok(c.monde.ok, JSON.stringify(c.monde).slice(0, 300)); assert.ok(c.monde.rows > 10000, String(c.monde.rows));
            assert.ok(c.monde.groups.some(g => g[0] === 'races' && g[3] > 1000)); assert.ok(c.monde.pays.length >= 60);
            assert.strictEqual(c.monde.source.licence, 'CC0 1.0'); assert.match(c.monde.source.url, /^https:\/\/www\.wikidata\.org\//);
            assert.strictEqual(c.monde.full, false); assert.strictEqual(c.monde.pack, 'tv-especes_monde');
            assert.strictEqual(c.rows.length, 0, 'une catégorie inconnue : rien (comme avant)');
            const pl = await api('esp_catalog', {kind: 'plante', cat: '-'}); assert.ok(pl.monde.groups.some(g => g[0] === 'arbres'));
            assert.deepStrictEqual(calls(), []);
        });
        await t('serveur : recherche sans accents, en latin, dans les autres langues ; le nom français qui commence par le mot d’abord', async () => {
            const lion = find(r => r.la === 'Panthera leo');
            let r = await api('esp_catalog', {kind: 'animal', q: 'lion'}); assert.strictEqual(r.rows[0].qid, lion.q, JSON.stringify(r.rows.slice(0, 3)));
            r = await api('esp_catalog', {kind: 'animal', q: 'panthera leo'}); assert.ok(qids(r).includes(lion.q));
            r = await api('esp_catalog', {kind: 'animal', q: 'Löwe'}); assert.ok(qids(r).includes(lion.q), 'allemand');
            const ep = find(r => r.g === 'races' && /^épagneul/i.test(r.fr));
            r = await api('esp_catalog', {kind: 'animal', q: 'EPAGNEUL'}); assert.ok(qids(r).includes(ep.q), 'sans accent, en capitales');
            const koala = find(r => r.la === 'Phascolarctos cinereus');
            r = await api('esp_catalog', {kind: 'animal', q: 'koala'}); assert.ok(qids(r).includes(koala.q));
            const renard = CAT.animal.find(x => x.fr === 'renard roux');
            r = await api('esp_catalog', {kind: 'animal', q: 'red fox'}); assert.ok(qids(r).includes(renard.q), 'anglais, une espèce du petit catalogue');
            r = await api('esp_catalog', {kind: 'animal', q: 'renard'}); assert.strictEqual(r.rows[0].qid, renard.q, 'le petit catalogue d’abord'); assert.ok(r.rows[0].g === 'mammiferes', 'complété par le monde');
            const chene = find(r => r.la === 'Quercus robur');
            r = await api('esp_catalog', {kind: 'plante', q: 'chene'}); assert.ok(qids(r).includes(chene.q) || qids(r).some(q => CAT.plante.find(x => x.q === q && x.la === 'Quercus robur')));
            r = await api('esp_catalog', {kind: 'plante', q: 'Theobroma'}); assert.ok(r.rows.some(x => x.la === 'Theobroma cacao'));
            r = await api('esp_catalog', {kind: 'plante', q: 'lion'}); assert.ok(!qids(r).includes(lion.q), 'un animal n’est pas une plante');
            assert.strictEqual(new Set(qids(r)).size, qids(r).length, 'pas de doublon');
        });
        await t('serveur : races par pays (Japon, Argentine…) et par groupe ; vite', async () => {
            let r = await api('esp_catalog', {kind: 'animal', g: 'races', pays: 'JP'});
            assert.ok(r.rows.length >= 10, String(r.rows.length)); r.rows.forEach(x => { assert.strictEqual(x.g, 'races'); assert.ok(x.pays.includes('JP')); });
            assert.ok(r.rows.filter(x => x.esp).length >= r.rows.length * 0.9, 'l’espèce de presque toutes (Wikidata ne la dit pas toujours)');
            assert.ok(r.rows.some(x => /shiba/i.test(x.fr)));
            r = await api('esp_catalog', {kind: 'animal', g: 'races', pays: 'AR'}); assert.ok(r.rows.length >= 2);
            r = await api('esp_catalog', {kind: 'animal', g: 'oiseaux', q: 'aigle'}); assert.ok(r.rows.length >= 5); r.rows.forEach(x => assert.strictEqual(x.g, 'oiseaux'));
            r = await api('esp_catalog', {kind: 'animal', g: 'races', q: 'chien'}); assert.ok(r.rows.length >= 20, 'chercher « chien » dans les races : leur espèce');
            r = await api('esp_catalog', {kind: 'plante', g: 'varietes', pays: 'FR'}); assert.ok(r.rows.length >= 5);
            const t0 = Date.now(); for (const q of ['ours', 'grenouille', 'Felis', 'cheval', 'rose']) await api('esp_catalog', {kind: 'animal', q}); const dt = (Date.now() - t0) / 5;
            assert.ok(dt < 400, `${dt} ms par recherche`);
            const s = await api('esp_search', {kind: 'animal', q: 'shiba'}); assert.ok(s.rows.some(x => /shiba/i.test(x.fr) && x.monde), 'esp_search : le monde aussi, hors ligne');
        });
        await t('serveur : la fiche courte d’une espèce du monde sans Internet (groupe, pays, autres noms, lien Wikipédia direct ↗)', async () => {
            const shiba = find(r => r.g === 'races' && /shiba/i.test(r.fr));
            const c = await api('esp_card', {qid: shiba.q, kind: 'animal'});
            assert.strictEqual(c.ok, false); const f = c.fallback; assert.ok(f && f.minimal, JSON.stringify(c).slice(0, 300));
            assert.strictEqual(f.names.fr, shiba.fr); assert.match(f.desc, /Races domestiques/); assert.match(f.desc, /chien/); assert.match(f.desc, /Japon|JP/);
            assert.strictEqual(f.catalog.g, 'races'); assert.deepStrictEqual(f.catalog.pays.includes('JP'), true); assert.strictEqual(f.sorte, 'race');
            const wp = f.links.find(l => l.label === 'Wikipédia'); assert.match(wp.url, /^https:\/\/fr\.wikipedia\.org\/wiki\//);
        });

        await t('écran : « 🐾 L’espèce » d’un animal — taper, résultats tout de suite avec groupe et pays ; filtres groupe et pays', async () => {
            await p.evaluate(() => window.LCNDA_EXT.especes.openSearch('', {petId: 0, petName: 'Médor'}));
            const dlg = p.locator('dialog.esp-dialog'); await dlg.locator('[data-esp-g]').waitFor();
            assert.match(await dlg.locator('.esp-mondesrc').innerText(), /Wikidata/); assert.match(await dlg.locator('.esp-mondesrc a').getAttribute('href'), /wikidata\.org/);
            assert.match(await dlg.locator('.esp-mondesrc a').innerText(), /↗/);
            await dlg.locator('[data-esp-q]').fill('shiba');
            await dlg.locator('.esp-hit').filter({hasText: /shiba/i}).first().waitFor({timeout: 5000});
            const txt = await dlg.locator('.esp-hit').filter({hasText: /shiba/i}).first().innerText();
            assert.match(txt, /Races domestiques/); assert.match(txt, /Japon/); assert.match(txt, /chien/);
            await dlg.locator('[data-esp-q]').fill('');
            await dlg.locator('[data-esp-g]').selectOption('races'); await dlg.locator('[data-esp-pays]').selectOption('JP');
            await p.waitForFunction(() => { const h = [...document.querySelectorAll('dialog.esp-dialog .esp-hit')]; return h.length >= 5 && h.every(x => /Japon/.test(x.innerText)); }, null, {timeout: 5000});
            await dlg.locator('[data-esp-q]').fill('akita');
            await p.waitForFunction(() => { const h = [...document.querySelectorAll('dialog.esp-dialog .esp-hit')]; return h.length >= 1 && h.every(x => /akita/i.test(x.innerText)); }, null, {timeout: 5000});
            await dlg.locator('[data-esp-q]').fill('Rotfuchs'); await dlg.locator('[data-esp-g]').selectOption(''); await dlg.locator('[data-esp-pays]').selectOption('');
            await dlg.locator('.esp-hit .esp-alt').filter({hasText: /Rotfuchs/}).first().waitFor({timeout: 5000});
            if (shots) await p.screenshot({path: path.join(shots, 'monde-1440.png')});
            // ouvrir une race (fiche courte, sans Internet) : badges groupe et pays
            await dlg.locator('[data-esp-q]').fill('shiba'); const hit = dlg.locator('.esp-hit').filter({hasText: /shiba/i}).first(); await hit.waitFor(); await sleep(300); await hit.click();
            await dlg.locator('.esp-card .esp-tag.is-monde').first().waitFor(); assert.match(await dlg.locator('.esp-card .esp-badges').innerText(), /Japon/);
            await closeAll();
        });
        await t('écran : plantes — groupe « Arbres et conifères », recherche en latin', async () => {
            await p.evaluate(() => window.LCNDA_EXT.plantes.openSearch(''));
            const dlg = p.locator('dialog.esp-dialog'); await dlg.locator('[data-esp-g]').waitFor();
            await dlg.locator('[data-esp-g]').selectOption('arbres');
            await p.waitForFunction(() => document.querySelectorAll('dialog.esp-dialog .esp-hit').length >= 20, null, {timeout: 5000});
            await dlg.locator('[data-esp-q]').fill('sequoiadendron');
            await dlg.locator('.esp-hit').filter({hasText: /Sequoiadendron/}).first().waitFor({timeout: 5000});
            await closeAll();
        });
        await t('390 px, thème sombre : la fenêtre (filtres, résultats, fiche) ne dépasse pas', async () => {
            await p.setViewportSize({width: 390, height: 844}); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const check = async () => p.evaluate(() => { const d = document.querySelector('dialog.esp-dialog'); const out = []; d.querySelectorAll('*').forEach(el => { const r = el.getBoundingClientRect(); if (r.width && r.right > window.innerWidth + 1 && !el.closest('.esp-photos, .esp-range, .person-map-stage')) out.push(el.className || el.tagName); }); return [out.slice(0, 5), document.documentElement.scrollWidth]; });
            await p.evaluate(() => window.LCNDA_EXT.especes.openSearch(''));
            const dlg = p.locator('dialog.esp-dialog'); await dlg.locator('[data-esp-g]').waitFor();
            await dlg.locator('[data-esp-g]').selectOption('races'); await dlg.locator('[data-esp-pays]').selectOption('GB');
            await p.waitForFunction(() => document.querySelectorAll('dialog.esp-dialog .esp-hit').length >= 5, null, {timeout: 5000}); await sleep(200);
            let o = await check(); assert.deepStrictEqual(o[0], []); assert.ok(o[1] <= 391, String(o[1]));
            const bg = await dlg.locator('[data-esp-g]').evaluate(el => getComputedStyle(el).backgroundColor); assert.notStrictEqual(bg, 'rgb(255, 255, 255)', 'sombre');
            const br = await dlg.locator('[data-esp-g]').evaluate(el => getComputedStyle(el).borderTopLeftRadius); assert.strictEqual(br, '0px', 'coins carrés');
            if (shots) await p.screenshot({path: path.join(shots, 'monde-390-sombre.png')});
            await dlg.locator('.esp-hit').first().click(); await dlg.locator('.esp-card').waitFor(); await sleep(200);
            o = await check(); assert.deepStrictEqual(o[0], []); assert.ok(o[1] <= 391, String(o[1]));
            await closeAll(); await p.setViewportSize({width: 1440, height: 900}); await p.evaluate(() => document.documentElement.removeAttribute('data-theme'));
        });
        await t('mode consultation : la recherche dans le monde marche, rien ne part, pas de bouton « Installer »', async () => {
            const kin = await post('kiosk_enter', {password: 'secret-1234'}); assert.ok(!kin.error, JSON.stringify(kin));
            await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.especes && document.body.classList.contains('is-kiosk'), null, {timeout: 30000});
            const n0 = calls().length;
            const r = await api('esp_search', {kind: 'animal', q: 'koala'}); assert.ok(r.rows.some(x => x.la === 'Phascolarctos cinereus'));
            await p.evaluate(() => window.LCNDA_EXT.especes.openSearch('')); const dlg = p.locator('dialog.esp-dialog'); await dlg.locator('[data-esp-g]').waitFor();
            assert.strictEqual(await dlg.locator('[data-gp-install]').count(), 0);
            assert.strictEqual(calls().length, n0);
            await closeAll(); await post('kiosk_exit', {password: 'secret-1234'});
        });
        await t('aucune erreur JavaScript, aucune adresse extérieure demandée par la page', async () => {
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
