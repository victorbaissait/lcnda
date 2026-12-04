#!/usr/bin/env node
/* 🐾 Espèces animales — assets/js/heritage-especes-animales.js, lib/especes_animales.php, assets/css/especes-animales.css,
 * bouton « 🐾 L'espèce » de la fiche d'un animal (heritage-pets.js, lib/pets.php : taxon_qid, taxon_label).
 *  1. Node : les mesures (« 0,35 – 0,5 m »), les codes UICN.
 *  2. Serveur et écran (php -S + Playwright, base temporaire) : RIEN ne part sur Internet (GENEALOGY_TEST=1 + LCNDA_TEST_ESP_DIR :
 *     les réponses sont lues dans un dossier ; leur format est celui des API — Wikidata, Wikipédia, Commons, GBIF — mais les valeurs
 *     sont ÉCRITES ICI, réduites ; les images sont de petits carrés de couleur fabriqués ici).
 *     Recherche en français et en latin, fiche (noms, faits, classification, UICN, domestication), photos SEULEMENT CC0 / PD / CC BY /
 *     CC BY-SA (auteur, licence, lien), observations GBIF SEULEMENT CC0 / CC BY 4.0, hors ligne (gardé + message), mode consultation
 *     (rien ne part), l'espèce d'un animal (↶ Annuler), la carte « 🐾 Espèces animales » de 🧰 Données, captures 1440 et 390 sombre.
 *  Animal d'essai : « Roux » (renard), maître Jean MAZAUD.
 *   node tests/test-especes-animales.js   (ESP_SHOTS=<dossier> : y écrire les captures) */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const zlib = require('zlib');
const crypto = require('crypto');
const {spawn, spawnSync} = require('child_process');
let chromium; try { ({chromium} = require('playwright')); } catch (_) { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); }
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
const H = require('../assets/js/heritage-especes-animales.js');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const sha12 = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);

/** un PNG d'une couleur (w × h), avec un dégradé pour qu'on voie l'image */
function png(w, h, [r, g, b]) {
    const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td) >>> 0); return Buffer.concat([len, td, crc]); };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
    const raw = Buffer.alloc((w * 3 + 1) * h);
    for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3, k = 0.6 + 0.4 * (x + y) / (w + h); raw[o] = r * k; raw[o + 1] = g * k; raw[o + 2] = b * k; } }
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

(async () => {
    /* ═════════ 1. Node ═════════ */
    await t('mesures et UICN', async () => {
        assert.strictEqual(H.fmtFact({v: 0.425, lo: 0.35, hi: 0.5, unit: 'm'}), '0,35 – 0,5 m (moy. 0,43)');
        assert.strictEqual(H.fmtFact({v: 5, lo: null, hi: null, unit: 'ans'}), '5 ans');
        assert.strictEqual(H.iucnCode('Q211005'), 'LC'); assert.strictEqual(H.iucnCode('Q219127'), 'CR'); assert.strictEqual(H.iucnCode('Q1'), '');
    });

    /* ═════════ 2. les réponses des API (format réel, valeurs écrites ici) ═════════ */
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-esp-'));
    const net0 = path.join(tmp, 'net'); fs.mkdirSync(net0);
    const W = (f, j) => fs.writeFileSync(path.join(net0, f), typeof j === 'string' || Buffer.isBuffer(j) ? j : JSON.stringify(j));
    const calls = () => { try { return fs.readFileSync(path.join(net0, 'calls.log'), 'utf8').trim().split('\n').filter(Boolean); } catch (_) { return []; } };
    const item = (id, en, fr, desc, claims = {}) => ({id, labels: {fr: {value: fr}, en: {value: en}}, descriptions: {fr: {value: desc}}, claims});
    const snak = (v, q = {}) => ({mainsnak: {datavalue: {value: v}}, rank: 'normal', qualifiers: q});
    const ent = id => ({'entity-type': 'item', id});
    const taxon = {P31: [snak(ent('Q16521'))], P225: [snak('Vulpes vulpes')]};
    W('wd-search-renard-roux.json', {search: [{id: 'Q8332', label: 'renard roux'}, {id: 'Q900001', label: 'Renard roux (film)'}, {id: 'Q900002', label: 'renard rose'}]});
    W('wd-search-ent-renard-roux.json', {entities: {Q8332: item('Q8332', 'red fox', 'renard roux', 'espèce de mammifère', taxon), Q900001: item('Q900001', 'Red fox (film)', 'Renard roux', 'film de 1999'),
        Q900002: item('Q900002', 'fox rose', 'renard rose', 'espèce de plante', {P31: [snak(ent('Q16521'))], P225: [snak('Rosa vulpina')]})}});
    W('wd-search-vulpes-vulpes.json', {search: [{id: 'Q8332', label: 'renard roux', match: {type: 'alias', text: 'Vulpes vulpes'}}]});
    W('wd-search-ent-vulpes-vulpes.json', {entities: {Q8332: item('Q8332', 'red fox', 'renard roux', 'espèce de mammifère', taxon)}});
    const P18 = 'Renard essai portrait.png', P181 = 'Vulpes vulpes carte essai.png';
    W('wd-entity-q8332.json', {entities: {Q8332: {id: 'Q8332', labels: {fr: {value: 'renard roux'}, en: {value: 'red fox'}}, descriptions: {fr: {value: 'espèce de mammifère'}},
        aliases: {fr: [{value: 'Vulpes vulpes'}, {value: 'goupil'}]}, sitelinks: {frwiki: {title: 'Renard roux'}},
        claims: {...taxon, P105: [snak(ent('Q7432'))], P171: [snak(ent('Q185194'))], P141: [snak(ent('Q211005'))], P627: [snak('23062')], P846: [snak('5219243')], P3151: [snak('42069')], P373: [snak('Vulpes vulpes')],
            P1843: [snak({text: 'renard commun', language: 'fr'}), snak({text: 'Rotfuchs', language: 'de'})],
            P2048: [snak({amount: '+0.425', unit: 'http://www.wikidata.org/entity/Q11573', upperBound: '+0.500', lowerBound: '+0.350'})],
            P2067: [snak({amount: '+6.5', unit: 'http://www.wikidata.org/entity/Q11570'}, {P21: [{datavalue: {value: ent('Q44148')}}]})],
            P2250: [snak({amount: '+5', unit: 'http://www.wikidata.org/entity/Q577'})], P18: [snak(P18)], P181: [snak(P181)]}}}});
    W('wd-labels-q8332.json', {entities: {Q7432: {labels: {fr: {value: 'espèce'}}}, Q185194: {labels: {fr: {value: 'Vulpes'}}}, Q211005: {labels: {fr: {value: 'préoccupation mineure'}}},
        Q16521: {labels: {fr: {value: 'taxon'}}}, Q44148: {labels: {fr: {value: 'mâle'}}}}});
    W('gbif-species-5219243.json', {key: 5219243, nubKey: 5219243, kingdom: 'Animalia', phylum: 'Chordata', class: 'Mammalia', order: 'Carnivora', family: 'Canidae', genus: 'Vulpes',
        kingdomKey: 1, phylumKey: 44, classKey: 359, orderKey: 732, familyKey: 9701, genusKey: 5219234});
    W('wp-extract-q8332.json', {query: {pages: [{title: 'Renard roux', extract: 'Le Renard roux est une espèce de canidés (texte d’essai).\n\nIl vit en Europe, en Asie et en Amérique du Nord.'}]}});
    const page = (i, title, lic, short, artist, ext = 'png') => ({index: i, title: 'File:' + title, imageinfo: [{mime: 'image/' + (ext === 'jpg' ? 'jpeg' : 'png'), thumburl: `https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/${encodeURIComponent(title)}/480px-${encodeURIComponent(title)}`,
        thumbwidth: 480, thumbheight: 360, extmetadata: {License: {value: lic}, LicenseShortName: {value: short}, Artist: {value: `<a href="https://commons.wikimedia.org/wiki/User:Essai">${artist}</a>`},
            LicenseUrl: {value: lic === 'pd' ? '' : 'https://creativecommons.org/licenses/by-sa/4.0'}, ImageDescription: {value: 'Image d’essai'}}}]});
    W('commons-files-q8332.json', {query: {pages: [page(1, P18, 'cc-by-sa-4.0', 'CC BY-SA 4.0', 'Photographe Essai'), page(2, P181, 'pd', 'Public domain', 'Cartographe Essai')]}});
    const DEP = [['Renard essai neige.png', 'cc-by-4.0', 'CC BY 4.0'], ['Renard essai interdit.png', 'cc-by-nc-sa-2.0', 'CC BY-NC-SA 2.0'], ['Renard essai inconnu.png', '', 'Attribution'],
        ['Renard essai libre.png', 'cc0', 'CC0'], ['Renard essai gfdl.png', 'gfdl', 'GFDL']];
    W('commons-depicts-q8332.json', {query: {pages: DEP.map(([f, l, s], i) => page(i + 1, f, l, s, 'Auteur ' + (i + 1)))}});
    const COL = [[200, 90, 40], [70, 120, 200], [60, 150, 80], [180, 150, 60], [120, 80, 160]];
    [P18, P181, ...DEP.map(d => d[0])].forEach((f, i) => W(`img-q8332-${sha12(f)}.png`, png(96, 72, COL[i % COL.length])));
    W('gbif-occ-5219243.json', {count: 1600269, results: [
        {license: 'http://creativecommons.org/licenses/by/4.0/legalcode', decimalLatitude: 45.83, decimalLongitude: 1.49, datasetKey: 'd1'},
        {license: 'http://creativecommons.org/publicdomain/zero/1.0/legalcode', decimalLatitude: 45.9, decimalLongitude: 1.3, datasetKey: 'd2'},
        {license: 'http://creativecommons.org/licenses/by/4.0/legalcode', decimalLatitude: 51.5, decimalLongitude: -0.12, datasetKey: 'd1'},
        {license: 'http://creativecommons.org/licenses/by-nc/4.0/legalcode', decimalLatitude: 40.4, decimalLongitude: -3.7, datasetKey: 'd3'}],
        facets: [{field: 'COUNTRY_CODE', counts: [{name: 'FR', count: 900}, {name: 'GB', count: 700}]}]});

    /* ═════════ 3. le serveur ═════════ */
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1', LCNDA_TEST_ESP_DIR: net0};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Jean','MAZAUD','male','deceased',1)");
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
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => { outside.push(r.request().url()); return r.abort(); }); // pas d'Internet dans l'essai
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.especes, null, {timeout: 30000});
        const closeAll = () => p.evaluate(() => document.querySelectorAll('dialog.esp-dialog').forEach(d => d.close()));
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const post = (a, b) => p.evaluate(async ([x, y]) => { try { const r = await window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}); return r.result || r; } catch (e) { return {error: e.message}; } }, [a, b]);

        await t('serveur : chercher en français → le renard roux (pas le film, pas la plante) ; seul le nom tapé part', async () => {
            const r = await api('esp_search', {q: 'renard roux'});
            assert.strictEqual(r.ok, true, JSON.stringify(r)); assert.deepStrictEqual(r.rows.map(x => x.qid), ['Q8332']);
            assert.strictEqual(r.rows[0].la, 'Vulpes vulpes');
            const c = calls(); assert.strictEqual(c.length, 2); assert.ok(c.every(l => /^wd-search/.test(l) && /search=renard\+roux|ids=Q8332/.test(l) && !/MAZAUD/i.test(l)), c.join('\n'));
            assert.ok(c.every(l => / https:\/\/www\.wikidata\.org\/w\/api\.php\?/.test(l)));
        });
        await t('serveur : chercher en latin (Vulpes vulpes) → la même espèce', async () => {
            const r = await api('esp_search', {q: 'Vulpes vulpes'}); assert.deepStrictEqual(r.rows.map(x => x.qid), ['Q8332']);
        });
        await t('serveur : la fiche — noms, mesures, classification GBIF, UICN, Wikipédia, photos libres seulement', async () => {
            const r = await api('esp_card', {qid: 'Q8332'}); assert.strictEqual(r.ok, true, JSON.stringify(r)); const c = r.card;
            assert.strictEqual(c.names.fr, 'renard roux'); assert.strictEqual(c.names.la, 'Vulpes vulpes'); assert.deepStrictEqual(c.names.other, ['goupil', 'renard commun']);
            assert.strictEqual(c.status.label, 'préoccupation mineure'); assert.strictEqual(c.status.qid, 'Q211005'); assert.strictEqual(c.animal, true); assert.strictEqual(c.rank, 'espèce');
            assert.deepStrictEqual(c.classification.map(x => x.name), ['Animalia', 'Chordata', 'Mammalia', 'Carnivora', 'Canidae', 'Vulpes']);
            const f = Object.fromEntries(c.facts.map(x => [x.p, x])); assert.strictEqual(f.P2048.unit, 'm'); assert.strictEqual(f.P2048.lo, 0.35); assert.strictEqual(f.P2067.sex, 'mâle'); assert.strictEqual(f.P2250.unit, 'ans');
            assert.match(c.wikipedia.text, /canidés/); assert.strictEqual(c.wikipedia.url, 'https://fr.wikipedia.org/wiki/Renard_roux');
            assert.deepStrictEqual(c.photos.map(x => x.licence), ['CC BY-SA 4.0', 'CC BY 4.0', 'CC0'], 'NC, GFDL seule et licence inconnue écartées');
            assert.strictEqual(c.refused, 3); assert.strictEqual(c.range.length, 1); assert.strictEqual(c.range[0].licence, 'Public domain');
            assert.ok(c.photos.every(x => x.author && /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(x.page) && /^q8332-[a-f0-9]{12}\.png$/.test(x.file)));
            assert.ok(['Wikidata', 'Wikipédia', 'GBIF', 'iNaturalist', 'Liste rouge UICN', 'Commons'].every(l => c.links.some(x => x.label === l && /^https:\/\//.test(x.url))));
            assert.ok(!calls().some(l => /^img-.*interdit|gfdl|inconnu/.test(l)), 'les images refusées ne sont pas téléchargées');
            const img = await p.evaluate(async f => { const r = await fetch('api.php?action=esp_img&f=' + f); return [r.status, r.headers.get('content-type')]; }, c.photos[0].file);
            assert.deepStrictEqual(img, [200, 'image/png']);
            const bad = await p.evaluate(async () => (await fetch('api.php?action=esp_img&f=../genealogy.sqlite')).status); assert.strictEqual(bad, 404);
        });
        await t('serveur : la carte — observations GBIF CC0 et CC BY 4.0 seulement (demandé ET relu)', async () => {
            const r = await api('esp_map', {qid: 'Q8332'}); assert.strictEqual(r.ok, true, JSON.stringify(r));
            assert.match(calls().at(-1), /^gbif-occ-5219243\.json https:\/\/api\.gbif\.org\/v1\/occurrence\/search\?taxonKey=5219243.*&license=CC0_1_0&license=CC_BY_4_0$/);
            assert.strictEqual(r.shown, 3, 'l’observation CC BY-NC est écartée'); assert.deepStrictEqual(r.licences, {'CC BY 4.0': 2, 'CC0 1.0': 1});
            assert.ok(r.points.some(x => x.lat === 46 && x.lon === 1 && x.n === 2)); assert.deepStrictEqual(r.countries[0], ['FR', 900]); assert.match(r.url, /^https:\/\/www\.gbif\.org\/occurrence\/search\?/);
        });
        await t('serveur : hors ligne — la fiche gardée revient (sans rien demander), une espèce jamais vue → message honnête', async () => {
            const n0 = calls().length;
            const r = await api('esp_card', {qid: 'Q8332'}); assert.strictEqual(r.cached, true); assert.strictEqual(calls().length, n0);
            const r2 = await api('esp_card', {qid: 'Q1234567'}); assert.strictEqual(r2.ok, false); assert.strictEqual(r2.offline, true); assert.match(r2.message, /connexion/);
            const s = await api('esp_search', {q: 'goupil'}); assert.ok(s.rows.some(x => x.qid === 'Q8332' && x.cached), 'retrouvée par un autre nom, sans Internet'); assert.strictEqual(s.offline, true);
            const g = await api('esp_cached'); assert.deepStrictEqual(g.rows.map(x => x.qid), ['Q8332']);
        });

        await t('fenêtre : 🧰 Données → carte « 🐾 Espèces animales » (thème 🌾), chercher, ouvrir la fiche, photos créditées, carte', async () => {
            const d = await p.evaluate(() => { const d = window.LCNDA_EXT.dataLists.find(x => x.id === 'link_especes_animales'); return d && [d.theme, typeof d.link, d.icon]; });
            assert.deepStrictEqual(d, ['terre', 'function', '🐾']);
            await p.evaluate(() => window.LCNDA_EXT.dataLists.find(x => x.id === 'link_especes_animales').link());
            const dlg = p.locator('dialog.esp-dialog'); await dlg.waitFor();
            await dlg.locator('[data-esp-q]').fill('renard roux'); await dlg.locator('[data-esp-q]').press('Enter');
            await dlg.locator('[data-esp-hit="Q8332"]').click();
            await dlg.locator('.esp-card').waitFor(); await dlg.locator('.esp-map .person-map-stage, .esp-map p.esp-src').first().waitFor();
            const txt = await dlg.locator('.esp-card').innerText();
            ['Renard roux', 'Vulpes vulpes', 'goupil', 'LC', 'préoccupation mineure', '0,35 – 0,5 m', 'Canidae', 'Photographe Essai', 'CC BY-SA 4.0', 'CC0', 'Cartographe Essai', 'Wikipédia', 'GBIF.org'].forEach(s => assert.ok(txt.includes(s), s));
            assert.ok(!txt.includes('Auteur 2') && !txt.includes('GFDL'), 'images non libres absentes');
            const imgs = await dlg.locator('.esp-photos img').evaluateAll(a => Promise.all(a.map(async i => [i.getAttribute('src'), (await fetch(i.getAttribute('src'))).status])));
            assert.ok(imgs.length === 3 && imgs.every(([s, st]) => /^api\.php\?action=esp_img/.test(s) && st === 200), JSON.stringify(imgs));
            const links = await dlg.locator('.esp-card a').evaluateAll(a => a.filter(x => !x.querySelector('img') && !x.closest('.person-map-stage')).map(x => [x.href, x.target, x.textContent]));
            assert.ok(links.length > 8 && links.every(([h, tg, tx]) => /^https:\/\//.test(h) && tg === '_blank' && /↗$/.test(tx.trim())), JSON.stringify(links.filter(([h, tg, tx]) => !(/^https:\/\//.test(h) && tg === '_blank' && /↗$/.test(tx.trim())))));
            if (shots) { fs.mkdirSync(shots, {recursive: true}); await p.screenshot({path: path.join(shots, 'especes-1440.png')}); }
            await dlg.locator('[data-esp-back]').click(); await dlg.locator('[data-esp-hit="Q8332"]').waitFor();
            await closeAll();
        });

        let pet = 0, petPerson = 0;
        await t('animal de la base : « 🐾 L’espèce… » → choisir le renard roux → ↶ Annuler ; puis « 🐾 L’espèce : renard roux » ouvre la fiche', async () => {
            const s = await post('save_pet', {id: 0, data: {name: 'Roux', species: 'sauvage', owners: [{person_id: 1, role: 'propriétaire'}]}, make_person: true});
            pet = Number(s.id); petPerson = Number(s.person_id); assert.ok(pet > 0, JSON.stringify(s));
            await p.evaluate(id => window.LCNDA_EXT.openPet(id), pet);
            const btn = p.locator('[data-esp-choose]:visible').first(); await btn.waitFor({timeout: 15000});
            await btn.click();
            const dlg = p.locator('dialog.esp-dialog'); await dlg.waitFor(); assert.match(await dlg.innerText(), /Choisir l’espèce de Roux/);
            await dlg.locator('[data-esp-q]').fill('renard roux'); await dlg.locator('[data-esp-q]').press('Enter');
            await dlg.locator('[data-esp-setpet="Q8332"]').click(); await dlg.waitFor({state: 'detached'});
            const db = () => JSON.parse(spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `$p=new PDO('sqlite:${tmp}/genealogy.sqlite');echo $p->query('SELECT data_json FROM pets WHERE id=${pet}')->fetchColumn();`], {encoding: 'utf8'}).stdout);
            assert.strictEqual(db().taxon_qid, 'Q8332'); assert.strictEqual(db().taxon_label, 'renard roux');
            await p.locator('button:has-text("↶ Annuler")').last().click({timeout: 5000}); await sleep(700);
            assert.strictEqual(db().taxon_qid, '');
            const r = await post('esp_pet_set', {pet_id: pet, qid: 'Q8332', label: 'renard roux'}); assert.strictEqual(r.ok, true);
            // le formulaire de l'animal garde l'espèce (save_pet avec les champs taxon)
            const keep = await post('save_pet', {id: pet, data: {...db(), name: 'Roux'}}); assert.ok(keep.id); assert.strictEqual(db().taxon_qid, 'Q8332');
            await p.evaluate(id => window.LCNDA_EXT.openPet(id), pet);
            const open = p.locator('[data-esp-open="Q8332"]:visible').first(); await open.waitFor({timeout: 15000});
            assert.match(await open.innerText(), /renard roux/);
            await open.click(); await p.locator('dialog.esp-dialog .esp-card').waitFor();
            assert.match(await p.locator('dialog.esp-dialog .esp-petbar').innerText(), /C’est l’espèce de Roux/);
            await closeAll();
            void petPerson;
        });
        await t('390 px, thème sombre : rien ne dépasse', async () => {
            await p.setViewportSize({width: 390, height: 844}); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            await p.evaluate(() => window.LCNDA_EXT.especes.openCard('Q8332')); const dlg = p.locator('dialog.esp-dialog'); await dlg.locator('.esp-card').waitFor(); await sleep(400);
            const over = await p.evaluate(() => { const d = document.querySelector('dialog.esp-dialog'); const out = []; d.querySelectorAll('.esp-card *').forEach(el => { const r = el.getBoundingClientRect(); if (r.width && r.right > window.innerWidth + 1 && !el.closest('.esp-photos, .esp-range, .person-map-stage')) out.push(el.className || el.tagName); }); return [out.slice(0, 5), document.documentElement.scrollWidth]; });
            assert.deepStrictEqual(over[0], []); assert.ok(over[1] <= 391, String(over[1]));
            const bg = await dlg.locator('.esp-card').evaluate(el => getComputedStyle(el).backgroundColor); assert.notStrictEqual(bg, 'rgb(255, 255, 255)', 'sombre');
            if (shots) { await p.screenshot({path: path.join(shots, 'especes-390-sombre.png')}); await dlg.locator('.esp-mapsec').scrollIntoViewIfNeeded(); await p.screenshot({path: path.join(shots, 'especes-390-sombre-carte.png')}); }
            await closeAll(); await p.setViewportSize({width: 1440, height: 900}); await p.evaluate(() => document.documentElement.removeAttribute('data-theme'));
        });
        await t('mode consultation : rien ne part sur Internet (même pour une espèce jamais vue), ce qui est gardé reste visible', async () => {
            const kin = await post('kiosk_enter', {password: 'secret-1234'}); assert.ok(!kin.error, JSON.stringify(kin));
            const n0 = calls().length;
            const a = await api('esp_search', {q: 'loup gris'}); const b = await api('esp_card', {qid: 'Q18498'}); const c = await api('esp_card', {qid: 'Q8332'}); const m = await api('esp_map', {qid: 'Q8332'});
            assert.strictEqual(calls().length, n0, calls().slice(n0).join('\n'));
            assert.strictEqual(a.no_net, true); assert.strictEqual(b.ok, false); assert.strictEqual(b.kiosk, true); assert.match(b.message, /consultation/);
            assert.strictEqual(c.ok, true); assert.strictEqual(m.ok, true);
            const w = await post('esp_pet_set', {pet_id: pet, qid: '', label: ''}); assert.ok(w.error, 'écriture refusée en consultation');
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
