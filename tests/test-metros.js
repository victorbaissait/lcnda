#!/usr/bin/env node
'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🚇 Métros, trams et gares du monde (assets/js/heritage-metros.js, lib/grands_packs.php lot « u », scripts/metros-monde/,
 * assets/data/geo/metros-monde.json, .github/workflows/metros-monde.yml) :
 *     node tests/test-metros.js
 * Un réseau inventé, Valombre (tests/fixtures/metros/valombre-essai.osm : deux lignes de métro qui se croisent à « Gare de Valombre »,
 * un tram, une sortie de métro, une gare fermée, une ancienne voie de tram ; wikidata-essai.json : dates, une image libre et une non
 * libre, une gare disparue, deux réseaux de tram d'autrefois), passé par les VRAIS scripts (sources.sh avec osmium, build.js).
 * 1. Sans serveur : le pack de la ville et celui du pays (lignes dans l'ordre, couleurs, correspondance, quais fondus, sorties,
 *    image libre seulement, gare fermée de Wikidata, anciennes voies, réseaux de tram), le sommaire (taille, sha256), l'index ;
 *    l'index livré, le catalogue, les licences, l'atelier (déclenché seulement à la main ; l'envoi ne fait que l'enregistrer).
 * 2. Serveur (php -S, port 20930) et navigateur (Playwright, sinon sauté) : la version GitHub remplacée par un dossier local ;
 *    🧰 Données → liste pas installée → 📦 → « ⤓ Télécharger le métro et le tram de Valombre (≈ …) » → installé (vérifié, rangé) ;
 *    la liste et ses filtres (ville, ligne, année d'ouverture, fermée) ; la fiche d'une station (dates, lignes, image et son crédit,
 *    sources ↗) ; le plan de métro « 🚇 Un vrai réseau… » ; « près de chez l'ancêtre » (seulement ce qui était déjà ouvert) ;
 *    🗑 puis ↶ ; consultation : rien ne se télécharge, rien ne part ; 390 px clair et sombre ; aucune erreur JS ; rien hors de 127.0.0.1.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const {spawn, spawnSync} = require('node:child_process');

const root = path.resolve(__dirname, '..');
const FIXD = path.join(__dirname, 'fixtures/metros');
const PORT = Number(process.env.METROS_PORT || 20930);
let failed = 0;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { failed++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split("\n").slice(0, +(process.env.MTR_LINES || 7)).join('\n  ')); } };
const src = f => fs.readFileSync(path.join(root, f), 'utf8');
const B = require('../scripts/metros-monde/build.js');
const WD = require('../scripts/metros-monde/wikidata.js');

/* ── 1. les scripts, sur le réseau inventé ── */
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-metros-')), srcDir = path.join(work, 'src'), out = path.join(work, 'sortie');
const envB = {...process.env, LCNDA_METROS_CATALOGUE: path.join(FIXD, 'catalogue-essai.json'), LCNDA_METROS_LOCAL: path.join(FIXD, 'valombre-essai.osm'), LCNDA_METROS_DATE: '2026-12-05'};
let ville = null, pays = null, osmiumOk = !spawnSync('osmium', ['--version']).error;

async function scripts() {
    await t('sources.sh (osmium) puis build.js : le pack de Valombre et celui de la France ; le sommaire et l’index', async () => {
        if (!osmiumOk) { console.log('  … osmium absent : OPL d’essai pris tel quel'); }
        for (const [k, id] of [['ville', 'valombre'], ['pays', 'FR']]) {
            const d = path.join(srcDir, `${k}-${id}`); fs.mkdirSync(d, {recursive: true});
            if (osmiumOk) { const r = spawnSync('bash', [path.join(root, 'scripts/metros-monde/sources.sh'), k, id, srcDir], {env: envB, encoding: 'utf8'}); assert.equal(r.status, 0, r.stderr + r.stdout); assert.match(r.stdout, /OpenStreetMap/); }
            else fs.copyFileSync(path.join(FIXD, `${k}-essai.opl`), path.join(d, 'osm.opl'));
            const j = JSON.parse(fs.readFileSync(path.join(FIXD, 'wikidata-essai.json'), 'utf8'));
            fs.writeFileSync(path.join(d, 'wd.json'), JSON.stringify(j.wd)); fs.writeFileSync(path.join(d, 'img.json'), JSON.stringify(j.img));
            const r = spawnSync(process.execPath, [path.join(root, 'scripts/metros-monde/build.js'), k, id, srcDir, out], {env: envB, encoding: 'utf8'});
            assert.equal(r.status, 0, r.stderr + r.stdout);
        }
        ville = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(out, 'tu-metro_fr_valombre.json.gz'))));
        pays = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(out, 'tu-gares_fr.json.gz'))));
        const m = JSON.parse(fs.readFileSync(path.join(out, 'telech-u-manifest.json'), 'utf8'));
        for (const id of ['tu-metro_fr_valombre', 'tu-gares_fr']) { const buf = fs.readFileSync(path.join(out, id + '.json.gz'));
            assert.deepEqual([m.packs[id].size, m.packs[id].sha256, m.packs[id].name], [buf.length, crypto.createHash('sha256').update(buf).digest('hex'), id + '.json.gz']);
            assert.match(m.packs[id].licence, /ODbL 1\.0.*CC0.*Commons/); assert.equal(m.packs[id].built, '2026-12-05'); }
        const ix = JSON.parse(fs.readFileSync(path.join(out, 'metros-monde.json'), 'utf8'));
        const e = ix.villes.find(x => x.p === 'valombre'); assert.ok(e.size > 0 && e.stations === ville.rows.length && e.lines === 3, JSON.stringify(e)); assert.deepEqual(e.modes, ['subway', 'tram']);
        assert.equal(ix.pays.find(x => x.c === 'FR').systems, 2);
    });
    await t('la ville : lignes dans l’ordre, couleurs, correspondance, quais de tram fondus, sortie comptée, arrêt sans station, dates', () => {
        const F = ville.fields, row = n => ville.rows.filter(r => r[F.indexOf('name')] === n).map(r => Object.fromEntries(F.map((k, i) => [k, r[i]])));
        const L = Object.fromEntries(ville.lines.map(l => [l.ref, l])), name = id => ville.rows.find(r => r[0] === id)[1];
        assert.deepEqual(L['1'].stops.map(name), ['Mazaud', 'Lacombe', 'Gare de Valombre', 'Durand'], 'route_master : la plus longue des deux directions');
        assert.deepEqual(L['2'].stops.map(name), ['Les Tilleuls', 'Place Lacombe', 'Gare de Valombre', 'Valombre-Sud']);
        assert.deepEqual(L['1'].geo, [[[45.1, 4.18], [45.102, 4.195], [45.1, 4.21]]], 'le tracé : deux voies mises bout à bout (la 2e à l’envers), le point presque aligné retiré');
        assert.equal(L['2'].geo, undefined, 'pas de voie dans la relation : pas de tracé');
        const mzId = ville.rows.find(r => r[1] === 'Mazaud' && r[2] === 'metro')[0];
        assert.deepEqual(ville.exits[mzId], [[45.1002, 4.1801, '1', '', '', '', 0, 'node/310'], [45.0998, 4.1799, '2', 'Place Mazaud', 'y', 'lift', 1, 'node/311']], 'les sorties : numéro, nom, fauteuil, ascenseur, sortie seulement');
        assert.deepEqual(L.T1.stops.map(name), ['Mazaud', 'Hôtel de Ville', 'Les Tilleuls']);
        assert.deepEqual([L['1'].colour, L['2'].colour, L.T1.colour], ['#ffcd00', '#0055a4', '#e3000f'], 'colour= (et « blue » → #0055a4)');
        assert.deepEqual([L['1'].opened, L['2'].opened, L.T1.opened, L['1'].wd], [1902, 1911, 2001, 'Q90000010']);
        const g = row('Gare de Valombre'); assert.equal(g.length, 2, 'la station de métro et la grande gare');
        assert.deepEqual(g.find(x => x.kind === 'metro').lines.sort(), ['r100', 'r110'], 'correspondance des lignes 1 et 2');
        assert.deepEqual([g.find(x => x.kind === 'gare').opened, g.find(x => x.kind === 'gare').wd], [1857, 'Q90000002']);
        const mz = row('Mazaud'); assert.equal(mz.length, 2, 'métro + tram (les deux quais du tram fondus)');
        const mm = mz.find(x => x.kind === 'metro'); assert.deepEqual([mm.opened, mm.entrances, mm.img, mm.wd], [1902, 2, 'Station Mazaud.jpg', 'Q90000001']);
        assert.equal(row('Hôtel de Ville')[0]?.kind, 'tram', 'un arrêt sans station dessinée devient la station');
        const sr = row('Valombre-Saint-Roch')[0]; assert.deepEqual([sr.state, sr.opened, sr.closed, sr.src], ['closed', 1870, 1938, ['wd']], 'gare disparue, seulement dans Wikidata');
        assert.equal(row('Lacombe-les-Bois').length, 0, 'hors du cercle de la ville');
        assert.deepEqual(Object.keys(ville.images), ['Station Mazaud.jpg'], 'seulement l’image à licence libre');
        assert.match(ville.images['Station Mazaud.jpg'].d, /^data:image\/png;base64,/); assert.equal(ville.images['Station Mazaud.jpg'].a, 'Jean DURAND'); assert.equal(ville.images['Station Mazaud.jpg'].l, 'CC BY-SA 4.0');
        assert.deepEqual(ville.old.map(o => [o.name, o.from, o.to, o.km > 2, o.osm.length]), [['Ancien tramway de Valombre', 1898, 1934, true, 2]], 'les deux chemins de l’ancienne voie réunis');
        assert.match(ville.attribution, /contributeurs d’OpenStreetMap/); assert.match(ville.licence, /ODbL/);
        assert.ok(!/logo/i.test(JSON.stringify(ville)), 'pas de logo');
    });
    await t('le pays : gares ouvertes et fermées (OSM et Wikidata), lignes de Wikidata, réseaux de tram d’autrefois', () => {
        const F = pays.fields, get = n => { const r = pays.rows.find(x => x[F.indexOf('name')] === n); return r && Object.fromEntries(F.map((k, i) => [k, r[i]])); };
        assert.deepEqual([get('Valombre-Faubourg').state, get('Valombre-Faubourg').opened, get('Valombre-Faubourg').closed], ['closed', 1870, 1939], 'disused:railway=station');
        assert.deepEqual([get('Lacombe-les-Bois').kind, get('Lacombe-les-Bois').lines], ['halte', ['Q90000011']]);
        assert.deepEqual(pays.lines.map(l => l.name).sort(), ['Ligne de Valombre à Lacombe-les-Bois', 'Métro 1 de Valombre']);
        assert.deepEqual(pays.systems.map(s => [s.name, s.opened, s.closed]), [['Tramway à chevaux de Lacombe', 1880, 1912], ['Tramway de Valombre', 1898, 1934]]);
        assert.equal(pays.systems[1].place, 'Valombre');
    });
    await t('petites fonctions : années, licences libres (NC/ND refusées), requêtes Wikidata (classes vérifiées), noms des packs', () => {
        assert.deepEqual(['1900-07-19', '~1900', '1900s', 'before 1910', 'x', ''].map(B.yearOf), [1900, 1900, 1900, 1910, null, null]);
        for (const ok of ['CC BY-SA 4.0', 'CC BY 2.0', 'CC0', 'Public domain', 'PD-old', 'CC BY-SA 3.0 de']) assert.equal(WD.openLicence(ok), true, ok);
        for (const no of ['CC BY-NC 4.0', 'CC BY-ND 2.0', 'CC BY-NC-SA 3.0', 'Fair use', '', 'All rights reserved']) assert.equal(WD.openLicence(no), false, no);
        const q = WD.queries('ville', {lat: 45.1, lon: 4.2, r: 5}); for (const c of ['Q55488', 'Q928830', 'Q2175765', 'Q4663385', 'P1619', 'P3999', 'P18', 'P81', 'wikibase:box']) assert.ok(q.stations.includes(c) || q.lines.includes(c), c);
        const qp = WD.queries('pays', {c: 'FR', wd: 'Q142'}); assert.ok(qp.systems.includes('wd:Q12162186') && !qp.systems.includes('Q5639'), 'réseau de tramway = Q12162186 (Q5639 est le trolleybus)');
        assert.equal(WD.fileOf('http://commons.wikimedia.org/wiki/Special:FilePath/Gare%20de%20X.jpg'), 'Gare de X.jpg');
        assert.equal(B.packOf('ville', 'paris', 'FR'), 'tu-metro_fr_paris'); assert.equal(B.packOf('pays', 'FR'), 'tu-gares_fr');
    });
    await t('l’index livré, le catalogue, les licences, la doc ; aucun pack tu-* livré ; l’atelier ne fabrique rien à l’envoi', () => {
        const cat = JSON.parse(src('scripts/metros-monde/villes.json')), ix = JSON.parse(src('assets/data/geo/metros-monde.json'));
        assert.ok(cat.villes.length >= 60 && cat.pays.length >= 15);
        for (const v of cat.villes) { assert.match(v.p, /^[a-z]{2,8}$/); assert.ok(ix.villes.some(e => e.pack === `tu-metro_${v.c.toLowerCase()}_${v.p}` && e.n === v.n), v.p); assert.match(`tu-metro_${v.c.toLowerCase()}_${v.p}`, /^t[kluvw]-[a-z]+(_[a-z]{2,8}){0,2}$/); }
        for (const p of cat.pays) assert.ok(ix.pays.some(e => e.pack === `tu-gares_${p.c.toLowerCase()}`), p.c);
        assert.ok(ix.villes.some(e => e.n === 'Paris') && ix.pays.some(e => e.n === 'France'));
        assert.deepEqual(fs.readdirSync(path.join(root, 'assets/data')).filter(f => /^tu-/.test(f)), [], 'aucun pack tu-* livré');
        const lic = src('assets/data/geo/LICENCES.txt'); for (const w of ['metros-monde.json', 'tu-metro_', 'ODbL 1.0', 'CC0', 'Commons:Licensing', 'Citylines', 'Mobility Database', 'lien seulement']) assert.ok(lic.includes(w), w);
        const doc = src('docs/telechargements-metros.md'); for (const w of ['telech-u-metros', 'Q12162186', 'lien seulement', 'Citylines', 'Mobility Database', 'trainline']) assert.ok(doc.includes(w), w);
        const wf = src('.github/workflows/metros-monde.yml');
        assert.match(wf, /workflow_dispatch:/); assert.match(wf, /if: github\.event_name != 'push'/, 'l’envoi ne fait que l’enregistrer'); assert.match(wf, /paths: \['\.github\/workflows\/metros-monde\.yml'\]/);
        assert.match(wf, /telech-u-metros/); assert.ok(!/schedule:/.test(wf), 'jamais lancé tout seul');
        assert.match(src('lib/grands_packs.php'), /'u' => 'telech-u-metros'/); assert.match(src('lib/grands_packs_route.php'), /t\[kluvw\]/);
        assert.match(src('index.php'), /<script src="assets\/js\/heritage-metros\.js\?v=\d+" defer><\/script>/); assert.match(src('index.php'), /assets\/css\/metros\.css\?v=\d+/);
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) { const d = JSON.parse(src(`assets/i18n/${l}.json`)); for (const k of ['Stations de métro, arrêts de tram et gares (téléchargés)', 'Télécharger {w} (≈ {s})', '🚇 Un vrai réseau (métro, tram) d’une ville téléchargée…', 'Pendant sa vie, près de {p} :']) assert.ok(d[k], `${l} : ${k}`); }
    });
}

/* ── 2. serveur et navigateur ── */
async function serverPart() {
    let chromium = null; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) {} }
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    if (!chromium) { console.log('… navigateur absent : partie 2 sautée'); return; }
    if (!ville) { failed++; console.log('✗ pas de pack fabriqué : partie 2 impossible'); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-mtr-')), gpDir = path.join(tmp, 'gp'); fs.mkdirSync(gpDir);
    for (const f of ['tu-metro_fr_valombre.json.gz', 'tu-gares_fr.json.gz', 'telech-u-manifest.json']) fs.copyFileSync(path.join(out, f), path.join(gpDir, f));
    const testIndex = fs.readFileSync(path.join(out, 'metros-monde.json'), 'utf8');
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1', LCNDA_TEST_GP_DIR: gpDir};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Pierre','MAZAUD','male','deceased',1),(2,'Anne','LACOMBE','female','deceased',0)");
$pdo->exec("INSERT INTO places(id,name,country,latitude,longitude) VALUES(1,'Valombre','France',45.1,4.2)");
$t = static fn($g) => (int) $pdo->query("SELECT id FROM event_types WHERE scope='person' AND gedcom_tag='$g' LIMIT 1")->fetchColumn();
$e = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,place_id,date_text,year,sort_date) VALUES('person',?,?,1,?,?,?)");
foreach ([[1,'BIRT',1880],[1,'DEAT',1950],[2,'BIRT',1820],[2,'DEAT',1850]] as [$p,$g,$y]) { $e->execute([$p, $t($g), (string) $y, $y, "$y-01-01"]); }
echo json_encode(['ok' => 1]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/"ok"/.test(seed.stdout)) throw new Error(seed.stderr || seed.stdout);
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${PORT}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${PORT}/`;
    for (let i = 0; i < 150; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch(), errs = [], outside = [];
    const noOverflow = pg => pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1 && [...document.querySelectorAll('dialog[open]')].every(d => d.getBoundingClientRect().right <= window.innerWidth + 1));
    try {
        const ctx = await browser.newContext({viewport: {width: 1280, height: 900}});
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-premier-vu', '1'); localStorage.setItem('genealogie-visite-guidee', JSON.stringify({seen: true})); } catch (_) {} });
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => { outside.push(r.request().url()); return r.abort(); });
        // l'index d'essai (Valombre) à la place de l'index livré
        await ctx.route(/assets\/data\/geo\/metros-monde\.json/, r => r.fulfill({status: 200, contentType: 'application/json', body: testIndex}));
        const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
        await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.metros && window.LCNDA_EXT?.grandsPacks && window.LCNDA_EXT?.dataListsEngine, null, {timeout: 60000});
        const txt = sel => p.$eval(sel, el => el.textContent.replace(/\s+/g, ' ').trim());
        const openList = id => p.evaluate(id => window.LCNDA_EXT.dataListsEngine.open(id), id);

        await t('🧰 Données : pas installé → 📦 Installer → « ⤓ Télécharger le métro et le tram de Valombre (≈ …) » → vérifié, rangé, servi par le routeur', async () => {
            assert.equal(await p.evaluate(async () => (await fetch('assets/data/tu-metro_fr_valombre.json.gz')).status), 404, 'pas servi avant');
            await openList('metros_stations');
            await p.waitForSelector('.ld-page[data-ld-missing] [data-ld-install]', {timeout: 20000});
            await p.click('.ld-page [data-ld-install]');
            await p.waitForSelector('dialog[open] [data-mtr-install="tu-metro_fr_valombre"]', {timeout: 10000});
            assert.match(await txt('dialog[open] [data-mtr-install="tu-metro_fr_valombre"]'), /Télécharger le métro et le tram de Valombre \(≈ [\d,]+ (Ko|Mo)\)/);
            assert.match(await txt('dialog[open]'), /Citylines/); assert.match(await txt('dialog[open]'), /Mobility Database/);
            if (process.env.MTR_DEBUG) console.log(await p.evaluate(() => { const b = document.querySelector('dialog[open] [data-mtr-install="tu-metro_fr_valombre"]'), r = b.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return [JSON.stringify(r), e?.outerHTML?.slice(0, 300), getComputedStyle(b).pointerEvents, getComputedStyle(b).display, b.parentElement.outerHTML.slice(0, 600)]; }));
            await p.click('dialog[open] [data-mtr-install="tu-metro_fr_valombre"]');
            await p.waitForFunction(() => window.LCNDA_EXT.metros.isInstalled('tu-metro_fr_valombre'), null, {timeout: 30000});
            const st = await p.evaluate(async () => (await window.LCNDA_APP.api('gp_status')).packs['tu-metro_fr_valombre']);
            assert.equal(st.rows, ville.rows.length); assert.match(st.licence, /ODbL/);
            assert.ok(fs.existsSync(path.join(tmp, 'grands-packs/tu-metro_fr_valombre.json.gz')), 'rangé dans le dossier des données');
            assert.equal(await p.evaluate(async () => (await fetch('assets/data/tu-metro_fr_valombre.json.gz')).headers.get('x-lcnda-donnees')), 'grand-pack');
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            // le pays aussi (par l'API : le même chemin)
            await p.evaluate(() => window.LCNDA_EXT.metros.install('tu-gares_fr'));
            assert.ok(await p.evaluate(() => window.LCNDA_EXT.metros.isInstalled('tu-gares_fr')));
        });
        await t('la liste (moteur commun) : lignes des deux packs ; filtres ville, ligne, année d’ouverture, fermée ; barre « Installés »', async () => {
            await openList('metros_stations');
            await p.waitForSelector('.ld-page:not([data-ld-missing]) .ld-table tbody tr', {timeout: 20000});
            assert.match(await txt('.ld-page [data-mtr-bar]'), /Installés : Valombre France/);
            const r = await p.evaluate(async () => { const E = window.LCNDA_EXT.dataListsEngine, d = E.list().find(x => x.id === 'metros_stations'), S = c => ({...E.blank(), crit: c});
                const n = async c => (await E.fetchPage(d, S(c), 0, 500)).rows;
                return {all: (await n([])).length, val: (await n([{key: 'where', kind: 'enum', values: ['Valombre']}])).length, ligne2: (await n([{key: 'lines', kind: 'enum', values: ['Métro 2']}])).map(x => x.name).sort(),
                    old: (await n([{key: 'opened', kind: 'range', from: '', to: 1880}])).map(x => x.name).sort(), closed: (await n([{key: 'state', kind: 'enum', values: ['Fermée']}])).map(x => `${x.name}/${x.where}`).sort()}; });
            assert.equal(r.all, ville.rows.length + pays.rows.length); assert.equal(r.val, ville.rows.length);
            assert.deepEqual(r.ligne2, ['Gare de Valombre', 'Les Tilleuls', 'Place Lacombe', 'Valombre-Sud']);
            assert.deepEqual(r.old, ['Gare de Valombre', 'Gare de Valombre', 'Valombre-Faubourg', 'Valombre-Saint-Roch', 'Valombre-Saint-Roch']);
            assert.deepEqual(r.closed, ['Valombre-Faubourg/France', 'Valombre-Saint-Roch/France', 'Valombre-Saint-Roch/Valombre']);
            const lines = await p.evaluate(async () => (await window.LCNDA_EXT.metros.lineRows()).map(x => `${x.line}|${x.where}|${x.opened}`).sort());
            assert.ok(lines.includes('Métro 1|Valombre|1902') && lines.includes('Tram T1|Valombre|2001'), lines.join(' ; '));
            const old = await p.evaluate(async () => (await window.LCNDA_EXT.metros.oldRows()).map(x => `${x.name}|${x.from}|${x.to}`));
            assert.ok(old.includes('Tramway de Valombre|1898|1934') && old.includes('Ancien tramway de Valombre|1898|1934'), old.join(' ; '));
        });
        await t('la fiche d’une station : dates, lignes (couleur), sorties, image et son crédit (auteur, licence), sources ↗ ; 390 px sombre', async () => {
            await p.fill('.ld-page [data-ld-q]', 'Mazaud'); await sleep(700);
            await p.waitForFunction(() => [...document.querySelectorAll('.ld-table tbody tr')].length >= 1 && [...document.querySelectorAll('.ld-table tbody tr')].every(tr => /Mazaud/.test(tr.textContent)), null, {timeout: 10000});
            const i = await p.evaluate(() => [...document.querySelectorAll('.ld-table tbody tr')].findIndex(tr => /Métro/.test(tr.textContent)));
            await p.click(`.ld-table tbody tr:nth-child(${i + 1}) [data-ld-open]`);
            await p.waitForSelector('dialog[open] .mtr-card', {timeout: 10000});
            const c = await txt('dialog[open] .mtr-card');
            assert.match(c, /Ouverte en 1902/); assert.match(c, /Sorties\s*2/); assert.match(c, /Photo : Jean DURAND — ↗ CC BY-SA 4\.0/); assert.match(c, /Métro 1/);
            assert.match(await p.$eval('dialog[open] .mtr-card img', im => im.getAttribute('src')), /^data:image\/png;base64,/, 'image lue dans le pack (rien sur Internet)');
            const hrefs = await p.$$eval('dialog[open] .mtr-card a', as => as.map(a => [a.href, a.target]));
            for (const h of ['https://www.openstreetmap.org/node/1', 'https://www.wikidata.org/wiki/Q90000001', 'https://commons.wikimedia.org/wiki/File:Station_Mazaud.jpg', 'https://creativecommons.org/licenses/by-sa/4.0']) assert.ok(hrefs.some(([x, tg]) => x === h && tg === '_blank'), h + ' ' + JSON.stringify(hrefs));
            assert.equal(await p.$eval('dialog[open] .mtr-line i', el => getComputedStyle(el).backgroundColor), 'rgb(255, 205, 0)');
            await p.setViewportSize({width: 390, height: 844}); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await sleep(200);
            assert.ok(await noOverflow(p), 'la fiche tient dans 390 px (sombre)');
            if (process.env.MTR_SHOTS) await p.screenshot({path: path.join(process.env.MTR_SHOTS, 'fiche-station-390-sombre.png')});
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            assert.ok(await noOverflow(p), 'la liste tient dans 390 px (sombre)');
            await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await sleep(100);
            assert.ok(await noOverflow(p), 'la liste tient dans 390 px (clair)');
            await p.evaluate(() => window.LCNDA_EXT.metros.catalogDialog()); await p.waitForSelector('dialog[open] [data-mtr-cat-search]');
            assert.ok(await noOverflow(p), 'la liste des réseaux tient dans 390 px (clair)');
            if (process.env.MTR_SHOTS) await p.screenshot({path: path.join(process.env.MTR_SHOTS, 'reseaux-390-clair.png')});
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            await p.setViewportSize({width: 1280, height: 900});
        });
        await t('la fiche d’une ligne : bandeau de couleur, terminus, chiffres, correspondances, arrêts dans l’ordre, « 📊 Créer le diagramme » clair ; 390 px clair et sombre', async () => {
            const lid = await p.evaluate(async () => (await window.LCNDA_EXT.metros.load('tu-metro_fr_valombre')).lines.find(l => l.stops.length === 4 && /1/.test(l.ref || l.name)).id);
            await p.evaluate(id => window.LCNDA_EXT.metros.lineCard('tu-metro_fr_valombre', id), lid);
            await p.waitForSelector('dialog[open] .mtr-linecard', {timeout: 10000});
            const c = await txt('dialog[open] .mtr-linecard');
            assert.match(c, /Mazaud\s*⇄/); assert.match(c, /Durand/); assert.match(c, /4\s*arrêts/); assert.match(c, /≈ [\d,]+ km/); assert.match(c, /Ouverte/);
            assert.deepEqual(await p.$$eval('dialog[open] .mtr-route .mtr-stop', b => b.map(x => x.textContent)), ['Mazaud', 'Lacombe', 'Gare de Valombre', 'Durand']);
            assert.match(c, /Correspondances/); assert.ok(await p.$('dialog[open] .mtr-route li .mtr-stop-conn'), 'une correspondance sur un arrêt');
            assert.match(await txt('dialog[open] .mtr-cta'), /En faire un diagramme.*nouveau diagramme « Plan de métro » dans l’onglet Diagrammes.*Créer le diagramme →/s);
            assert.equal(await p.$eval('dialog[open] .mtr-cta-btn', b => b.dataset.mtrLines), lid);
            await p.setViewportSize({width: 390, height: 844}); await sleep(150);
            assert.ok(await noOverflow(p), 'la fiche de ligne tient dans 390 px (clair)');
            if (process.env.MTR_SHOTS) await p.screenshot({path: path.join(process.env.MTR_SHOTS, 'fiche-ligne-390-clair.png')});
            await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await sleep(150);
            assert.ok(await noOverflow(p), 'la fiche de ligne tient dans 390 px (sombre)');
            await p.evaluate(() => { document.documentElement.removeAttribute('data-theme'); document.querySelectorAll('dialog[open]').forEach(d => d.close()); });
            await p.setViewportSize({width: 1280, height: 900});
        });
        await t('🚇 plan de métro : « Partir des données » → « 🚇 Un vrai réseau… » → Valombre, lignes cochées → arrêts, correspondance, source', async () => {
            await p.evaluate(() => { window.__ed = window.LCNDA_EXT.openDiagramEditor(null, {kind: 'metro'}); });
            await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg', {timeout: 20000});
            await p.click('[data-dg-tab="app"]');
            await p.waitForSelector('[data-dg-kapp] option[value="net:real"]', {state: 'attached', timeout: 10000});
            await p.selectOption('[data-dg-kapp]', 'net:real'); await p.click('[data-dg-kappgo]');
            await p.waitForSelector('dialog[open] [data-mtr-pick-lines] input[name=ln]', {timeout: 10000});
            const boxes = await p.$$eval('dialog[open] [data-mtr-pick-lines] input[name=ln]', els => els.map(i => [i.value, i.checked]));
            assert.deepEqual(boxes, [['r100', true], ['r110', true], ['r120', false]], 'les lignes de métro cochées, le tram au choix');
            await p.check('dialog[open] input[name=ln][value="r120"]');
            await p.click('dialog[open] .modal-actions [type=submit]');
            await p.waitForFunction(() => /Plan de métro : 3 lignes/.test(document.querySelector('dialog.h-dg-dlg[open] [data-dg-preview] svg desc')?.textContent || ''), null, {timeout: 20000});
            const svg = await p.$eval('dialog.h-dg-dlg[open] [data-dg-preview] svg', s => s.outerHTML);
            for (const w of ['Mazaud', 'Gare de Valombre', 'Valombre-Sud', 'Hôtel de Ville', 'OpenStreetMap']) assert.ok(svg.includes(w), w);
            assert.match(svg, /stroke="#ffcd00"/i); assert.match(svg, /1902/);
            assert.match(svg, /correspondances?/, 'des correspondances');
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); }));
        });
        await t('près de chez l’ancêtre : Pierre MAZAUD (1880–1950, Valombre) → la gare (1857) et le métro ; Anne LACOMBE (1820–1850) → rien d’ouvert', async () => {
            const near = await p.evaluate(async () => { const M = window.LCNDA_EXT.metros, list = await M.loadAll(); return [M.nearPlace(list, 45.1, 4.2, 1880, 1950, {max: 20}).map(h => `${h.name}:${h.y}`), M.nearPlace(list, 45.1, 4.2, 1820, 1850).length]; });
            assert.ok(near[0].includes('Gare de Valombre:1857') && near[0].includes('Tramway de Valombre:1898') && near[0].includes('Mazaud:1902'), near[0].join(' ; '));
            assert.ok(!near[0].some(x => /Tram T1|Hôtel de Ville|Les Tilleuls:2001/.test(x)), 'pas le tram de 2001'); assert.equal(near[1], 0, 'rien n’était ouvert avant 1850');
            await p.evaluate(async () => { window.LCNDA_SHEET_LAZY_OFF = true; const A = window.LCNDA_APP; A.state.currentPersonId = 1; await A.setModule('personnes'); });
            await p.waitForSelector('[data-world-host] [data-mtr-line]', {timeout: 30000});
            const line = await txt('[data-world-host] [data-mtr-line]');
            assert.match(line, /Pendant sa vie, près de Valombre : .*(Gare|Métro) .*\(ouverte en 18|19/); assert.match(line, /Tout voir \(\d+\)/);
            await p.click('[data-world-host] [data-mtr-near-all]'); await p.waitForSelector('dialog[open] .mtr-near');
            assert.match(await txt('dialog[open]'), /Tramway de Valombre/);
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            await p.evaluate(async () => { const A = window.LCNDA_APP; A.state.currentPersonId = 2; await A.setModule('personnes'); }); await sleep(2500);
            assert.equal(await p.$('[data-world-host] [data-mtr-line]'), null, 'rien pour Anne LACOMBE');
        });
        await t('🗑 désinstaller (plus servi) puis ↶ remettre', async () => {
            await p.evaluate(() => window.LCNDA_EXT.metros.remove('tu-metro_fr_valombre'));
            assert.equal(await p.evaluate(async () => (await fetch('assets/data/tu-metro_fr_valombre.json.gz')).status), 404);
            assert.ok(!(await p.evaluate(() => window.LCNDA_EXT.metros.isInstalled('tu-metro_fr_valombre'))));
            await p.evaluate(async () => { await window.LCNDA_APP.api('gp_pack_restore', {}, {method: 'POST', body: {id: 'tu-metro_fr_valombre'}}); window.dispatchEvent(new Event('lcnda:installs-changed')); });
            await p.waitForFunction(() => window.LCNDA_EXT.metros.isInstalled('tu-metro_fr_valombre'), null, {timeout: 20000});
        });
        await t('consultation : sommaire en ligne pas lu, aucun téléchargement, pas de bouton ; les packs installés restent lisibles ; rien hors de 127.0.0.1 ; aucune erreur', async () => {
            const before = outside.length;
            fs.writeFileSync(path.join(tmp, 'consultation.json'), JSON.stringify({hash: 'x', since: '2026-12-05'}));
            const k = await ctx.newPage(); k.on('pageerror', e => errs.push(e.message));
            await k.goto(base); await k.waitForFunction(() => window.LCNDA_EXT?.metros && window.LCNDA_EXT?.grandsPacks, null, {timeout: 60000});
            const r = await k.evaluate(async () => { const M = window.LCNDA_EXT.metros; const info = await window.LCNDA_APP.api('gp_dl_info'); let start = null;
                try { start = await window.LCNDA_APP.api('gp_dl_start', {}, {method: 'POST', body: {id: 'tu-metro_fr_valombre'}}); } catch (e) { start = {error: String(e.message || e)}; }
                await M.index(); await M.refresh(); const ok = await M.install('tu-metro_fr_valombre');
                return [info, start, M.offerHtml('tu-metro_fr_valombre'), M.offerHtml('tu-gares_fr'), (await M.load('tu-metro_fr_valombre')).stations.length, ok]; });
            assert.ok(r[0].kiosk && !Object.keys(r[0].packs || {}).length, JSON.stringify(r[0])); assert.ok(!r[1]?.id, 'pas de téléchargement : ' + JSON.stringify(r[1]));
            assert.doesNotMatch(r[2] + r[3], /data-mtr-install|data-mtr-remove/); assert.equal(r[4], ville.rows.length); assert.equal(r[5], false);
            await k.evaluate(() => window.LCNDA_EXT.metros.catalogDialog()); await k.waitForSelector('dialog[open] [data-mtr-cat-search]');
            assert.match(await k.$eval('dialog[open]', d => d.textContent), /Mode consultation : rien ne se télécharge/); assert.equal(await k.$('dialog[open] [data-mtr-install]'), null);
            await k.close(); fs.unlinkSync(path.join(tmp, 'consultation.json'));
            // en consultation : aucune requête hors de l'ordinateur (sauf les tuiles de la carte de la fiche encore ouverte) ; ailleurs, rien de ce qui touche aux métros (les tuiles du fond de
            // carte et les vignettes des pièces de monnaie de la fiche viennent d'autres modules de l'app, et sont bloquées ici)
            assert.deepEqual(outside.slice(before).filter(u => !/^https:\/\/tile\.openstreetmap\.org\//.test(u)), [], 'rien sur Internet en consultation');
            assert.deepEqual(outside.filter(u => /valombre|mazaud|lacombe|durand|Q9000|tu-metro|tu-gares|telech-u|github|wikidata\.org|geofabrik|overpass|citylines|mobilitydatabase/i.test(u)), [], 'rien sur Internet pour les métros'); assert.deepEqual(errs, [], 'aucune erreur JS');
        });
    } finally { await browser.close(); proc.kill(); try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) {} }
}

(async () => {
    await scripts();
    try { await serverPart(); } catch (e) { failed++; console.log('✗ serveur : ' + (e.stack || e)); }
    try { fs.rmSync(work, {recursive: true, force: true}); } catch (_) {}
    console.log(failed ? `\n${failed} échec(s)` : '\nTout est bon.');
    process.exit(failed ? 1 : 0);
})();
