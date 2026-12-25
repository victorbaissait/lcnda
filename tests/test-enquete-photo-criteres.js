'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔎 Enquête photo : les critères de « 👁 Ce que je vois » d'après Wikidata (assets/js/heritage-enquete-photo-voir.js) et les maisons
 * (assets/js/heritage-enquete-photo-maisons.js) :   node tests/test-enquete-photo-criteres.js      (SHOTS=dossier pour garder des captures)
 *  1. Sans navigateur : l'année (« une année », « entre … et … », « sans date »), le département lu dans la description Wikidata,
 *     les critères de chaque famille.
 *  2. Navigateur, des petits packs inventés déjà installés :
 *     🚗 véhicules (tv-vehicles + tv-vehicles_cars, publié avec « ville » pour sorte → des automobiles) : sorte (pastilles et nombres),
 *     marque (liste à propositions, la plus fréquente d'abord), pays du constructeur, année (une année, entre, sans date), avec une couleur,
 *     « il reste N sur M », « Tout effacer » ; ⛪ églises (département lu dans la description, « France » partout → pas de critère lieu) ;
 *     📮 timbres (pays émetteur, année) ; 🎖 décorations (pays qui la décerne) ; 🏡 maisons (sorte, région ou pays, matériau, époque,
 *     🧬 près de chez mes ancêtres, la fiche « 📍 Où on la trouve » : carte, zone approximative, ↗ Wikidata), le guide « 🏡 Les maisons »
 *     de l'étape « lieu », « 🏡 Maisons typiques de cette région » (🔎 Ce qui concerne ce lieu) ; mode consultation ; 390 px sombre ;
 *     aucune erreur JS.
 * Noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const zlib = require('node:zlib');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
let chromium = null;
try { ({ chromium } = require('playwright')); } catch (_) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const svg = (a, b) => 'data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="60" height="40" viewBox="0 0 3 2"><rect width="3" height="2" fill="${a}"/><rect width="1.5" height="2" fill="${b}"/></svg>`).toString('base64');
const COLS = ['q', 'nom', 'cat', 'de', 'a', 'lieu', 'pays', 'fichier', 'desc', 'iso', 'periodes'];
const packOf = (family, rows, imgs, cols = COLS) => ({ source: 'essai', licence: 'CC0 + Commons', url: 'https://www.wikidata.org/wiki/Wikidata:Copyright', built: '2026-12-04', family, cols, rows, imgs, cats: {}, skipped: {} });
const IMG = (pairs, who) => Object.fromEntries(Object.entries(pairs).map(([f, [a, b]]) => [f, [svg(a, b), 'CC0', who, '']]));
const FIX = {
    'tv-vehicles': packOf('vehicles', [
        ['Q940001', 'Torpédo VALOMBRE 10 CV', 'auto', 1912, 1920, 'Ateliers VALOMBRE', 'fr', 'V1.svg', 'automobile', '', []],
        ['Q940002', 'VALOMBRE Type B', 'auto', 1925, 1931, 'Ateliers VALOMBRE', 'fr', 'V2.svg', 'automobile', '', []],
        ['Q940003', 'Moto DURAND 350', 'moto', 1930, null, 'DURAND Frères', 'de', 'V3.svg', 'motocyclette', '', []],
        ['Q940004', 'Camion LACOMBE', 'camion', 1905, 1914, 'LACOMBE Motori', 'it', 'V4.svg', 'camion', '', []],
        ['Q940005', 'Autobus', 'bus', null, null, 'France', 'fr', 'V5.svg', 'sorte de véhicule', '', []],
        ['Q940006', 'Vélo MAZAUD', 'velo', 1895, null, 'Cycles MAZAUD', 'fr', 'V6.svg', 'bicyclette', '', []]],
    IMG({ 'V1.svg': ['#cc0000', '#000000'], 'V2.svg': ['#0033aa', '#ffcc00'], 'V3.svg': ['#000000', '#ffffff'], 'V4.svg': ['#008800', '#808080'], 'V5.svg': ['#7b2fbe', '#ff8800'], 'V6.svg': ['#0033aa', '#808080'] }, 'Dessinateur fictif')),
    // publié avec « ville » pour sorte (le fabricant reprenait la sorte « auto » des drapeaux) : la galerie y lit des automobiles
    'tv-vehicles_cars': packOf('vehicles', [
        ['Q940011', 'Berline DURAND 8', 'ville', 1928, 1934, 'DURAND Frères', 'de', 'C1.svg', 'automobile', '', []],
        ['Q940012', 'Cabriolet LACOMBE', 'ville', null, null, 'LACOMBE Motori', 'it', 'C2.svg', 'automobile', '', []]],
    IMG({ 'C1.svg': ['#cc0000', '#ffffff'], 'C2.svg': ['#c0a040', '#7a4a1e'] }, 'Dessinateur fictif')),
    'tv-churches': packOf('churches', [
        ['Q950001', 'Église Saint-Martin de VALOMBRE', 'eglise', 1150, null, 'France', 'fr', 'E1.svg', 'église située dans le Bas-Rhin', '', []],
        ['Q950002', 'Calvaire de LACOMBE', 'calvaire', 1820, null, 'France', 'fr', 'E2.svg', 'calvaire dans la Corrèze', '', []],
        ['Q950003', 'Clocher de DURAND', 'clocher', null, null, 'France', 'fr', 'E3.svg', 'clocher en Corrèze', '', []],
        ['Q950004', 'Église de MAZAUD', 'eglise', 1890, null, 'France', 'fr', 'E4.svg', 'église du département de la Côte-d’Or', '', []]],
    IMG({ 'E1.svg': ['#808080', '#ffffff'], 'E2.svg': ['#808080', '#000000'], 'E3.svg': ['#7a4a1e', '#ffffff'], 'E4.svg': ['#808080', '#0033aa'] }, 'Photographe fictif')),
    'tv-stamps': packOf('stamps', [
        ['Q960001', 'Timbre VALOMBRE 10 c', 'timbre', 1900, null, 'France', 'fr', 'S1.svg', '', '', []],
        ['Q960002', 'Timbre LACOMBE 25 c', 'timbre', 1925, null, 'Belgique', 'be', 'S2.svg', '', '', []],
        ['Q960003', 'Timbre DURAND 5 c', 'timbre', 1932, null, 'Suisse', 'ch', 'S3.svg', '', '', []],
        ['Q960004', 'Timbre MAZAUD', 'timbre', null, null, 'France', 'fr', 'S4.svg', '', '', []]],
    IMG({ 'S1.svg': ['#cc0000', '#ffffff'], 'S2.svg': ['#008800', '#ffffff'], 'S3.svg': ['#0033aa', '#ffffff'], 'S4.svg': ['#7a4a1e', '#ffffff'] }, 'Graveur fictif')),
    'tv-decorations': packOf('decorations', [
        ['Q970001', 'Ordre de VALOMBRE', 'ordre', 1802, null, 'France', 'fr', 'D1.svg', '', '', []],
        ['Q970002', 'Médaille de LACOMBE', 'medaille', 1870, null, 'France', 'fr', 'D2.svg', '', '', []],
        ['Q970003', 'Croix DURAND', 'militaire', 1915, 1918, 'Belgique', 'be', 'D3.svg', '', '', []]],
    IMG({ 'D1.svg': ['#cc0000', '#ffffff'], 'D2.svg': ['#c0a040', '#ffffff'], 'D3.svg': ['#008800', '#cc0000'] }, 'Orfèvre fictif')),
    // 🏡 la colonne « plus » (build_galeries.py, house_plus) : z [qid, nom, propriété, code, lat, lon], mat, pts [lat, lon, n], np ; un exemple : k, kl, pt
    'tv-houses': packOf('houses', [
        ['Q980001', 'Mas', 'sorte', 1600, null, '', 'fr', 'H1.svg', 'ferme de Provence', '', [], { z: [['Q980101', 'Provence-Alpes-Côte d’Azur', 'P2341', 'reg:93', null, null], ['Q980102', 'Gard', 'P131', 'dep:30', null, null]], mat: [['Q980201', 'pierre']], pts: [[43.5, 4.5, 3], [43.9, 5.1, 2], [43.7, 3.9, 1]], np: 6 }],
        ['Q980002', 'Chalet', 'sorte', null, null, '', '', 'H2.svg', 'maison de montagne', '', [], { z: [['Q980103', 'Suisse', 'P17', 'cc:ch', null, null], ['Q980104', 'Savoie', 'P131', 'dep:73', null, null]], mat: [['Q980202', 'bois']] }],
        ['Q980003', 'Longère', 'sorte', 1700, 1950, '', 'fr', 'H3.svg', 'maison basse', '', [], { z: [['Q980105', 'Bretagne', 'P131', 'reg:53', null, null]], mat: [['Q980201', 'pierre']] }],
        ['Q980004', 'Isba', 'sorte', null, null, '', '', 'H4.svg', 'maison de rondins', '', [], { z: [['Q980106', 'Russie', 'P495', 'cc:ru', null, null]], mat: [['Q980202', 'bois']] }],
        ['Q980005', 'Rorbu', 'sorte', null, null, '', '', 'H5.svg', 'cabane de pêcheur', '', [], { z: [['Q980107', 'Lofoten', 'P276', '', 68.2, 14.0]], mat: [['Q980202', 'bois']] }],
        ['Q980010', 'Mas de VALOMBRE', 'exemple', 1780, null, 'Valombre', 'fr', 'H6.svg', 'mas', '', [], { k: 'Q980001', kl: 'Mas', pt: [43.65, 4.62], z: [['Q980108', 'Bouches-du-Rhône', 'P131', 'dep:13', null, null]], mat: [['Q980201', 'pierre']] }],
        ['Q980011', 'Chalet LACOMBE', 'exemple', 1850, null, 'Lacombe', 'fr', 'H7.svg', 'chalet', '', [], { k: 'Q980002', kl: 'Chalet', pt: [45.9, 6.6] }]],
    IMG({ 'H1.svg': ['#c0a040', '#cc0000'], 'H2.svg': ['#7a4a1e', '#ffffff'], 'H3.svg': ['#808080', '#000000'], 'H4.svg': ['#7a4a1e', '#000000'], 'H5.svg': ['#cc0000', '#ffffff'], 'H6.svg': ['#c0a040', '#808080'], 'H7.svg': ['#7a4a1e', '#008800'] }, 'Photographe fictif'),
    [...COLS, 'plus']),
};

function nodePart() {
    const w = { LCNDA_EXT: {} };
    new Function('window', 'document', fs.readFileSync(path.join(appRoot, 'assets/js/heritage-enquete-photo-voir.js'), 'utf8'))(w, {});
    return w.LCNDA_EXT.enquetePhotoVoir;
}

async function browserPart(out) {
    const phpPath = findPhp([devBundledPhp()]);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-epc-'));
    const dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const inst = path.join(dir, 'grands-packs'); fs.mkdirSync(inst, { recursive: true });
    const gpDir = path.join(tmp, 'gp'); fs.mkdirSync(gpDir, { recursive: true });
    fs.writeFileSync(path.join(gpDir, 'telech-v-manifest.json'), JSON.stringify({ version: '2026-12-04', packs: {} }));
    for (const [id, j] of Object.entries(FIX)) {
        const gz = zlib.gzipSync(Buffer.from(JSON.stringify(j)));
        fs.writeFileSync(path.join(inst, `${id}.json.gz`), gz);
        fs.writeFileSync(path.join(inst, `${id}.json.gz.meta`), JSON.stringify({ pack: id, built: '2026-12-04', rows: j.rows.length, size: gz.length, licence: 'CC0 + Commons', source: 'essai' }));
    }
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1', LCNDA_TEST_GP_DIR: gpDir };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    // un ancêtre né à Valombre (un lieu inventé, placé près d'Arles : Bouches-du-Rhône, Provence-Alpes-Côte d'Azur)
    const seed = JSON.parse(php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Jean','MAZAUD','male','deceased',1)");
$pdo->exec("INSERT INTO places(id,name,country,latitude,longitude) VALUES(1,'Valombre','France',43.68,4.63)");
$t = (int) ($pdo->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT'")->fetchColumn() ?: $pdo->query('SELECT min(id) FROM event_types')->fetchColumn());
$pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES('person',1,?,'1880',1880,1)")->execute([$t]);
$im = imagecreatetruecolor(400, 200); imagefill($im, 0, 0, imagecolorallocate($im, 150, 150, 150)); imagepng($im, MEDIA_DIR . '/maison.png');
$pdo->prepare("INSERT INTO media(title, media_type, filename, thumbnail) VALUES(?, 'image', ?, ?)")->execute(['La maison de VALOMBRE', 'maison.png', 'maison.png']);
echo json_encode(['m' => (int) $pdo->lastInsertId()]);`));
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const browser = await chromium.launch();
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        const p = await ctx.newPage(); const errs = [];
        p.on('pageerror', e => errs.push(e.message));
        await p.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_EXT?.enquetePhoto && window.LCNDA_EXT?.enquetePhotoVoir && window.LCNDA_EXT?.enquetePhotoGalleries && window.LCNDA_EXT?.enquetePhotoDonnees && window.LCNDA_EXT?.enquetePhotoMaisons && window.LCNDA_APP?.state?.csrf, null, { timeout: 30000 });
        await sleep(500);
        const shot = async n => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await p.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        const q = await p.evaluate(m => window.LCNDA_APP.api('ep_write', {}, { method: 'POST', body: { op: 'create', media_ids: [m], title: 'La maison de VALOMBRE' } }), seed.m);
        await p.evaluate(id => window.LCNDA_EXT.enquetePhoto.open(id), q.id); await p.waitForSelector('dialog.ep-dlg .ep-chip', { timeout: 15000 }); await sleep(400);

        const sel = fam => `dialog[data-epg="${fam}"]`;
        const openGal = async fam => { await p.evaluate(f => window.LCNDA_EXT.enquetePhotoGalleries.open(f, { api: window.LCNDA_EXT.enquetePhoto.current.api() }), fam); await p.waitForSelector(`${sel(fam)} [data-epg-it]`, { timeout: 15000 }); };
        const closeGals = () => p.evaluate(() => document.querySelectorAll('dialog[data-epg]').forEach(d => d.close()));
        const openPanel = async g => { if (!(await p.$eval(`${g} details.epv`, d => d.open))) await p.click(`${g} details.epv > summary`); await p.waitForFunction(x => document.querySelector(`${x} details.epv`)?.open, g); };
        const names = async g => (await p.$$eval(`${g} .epg-name`, bs => bs.map(b => b.textContent))).sort();
        const count = g => p.$eval(`${g} [data-epv-count]`, e => e.textContent);
        const waitIdle = async g => { await p.waitForFunction(s => !/j’examine/.test(document.querySelector(`${s} [data-epv-count]`)?.textContent || 'j’examine'), g, { timeout: 20000 }); await sleep(150); };
        const tap = async (g, s) => { await p.click(`${g} ${s}`); await waitIdle(g); };
        /* les critères montrés : {clé: {mode, chips: [[valeur, texte]]}} */
        const facets = g => p.evaluate(s => Object.fromEntries([...document.querySelectorAll(`${s} [data-epv-fac]`)].filter(e => !e.hidden).map(e => [e.dataset.epvFac, {
            mode: e.dataset.mode, label: e.querySelector('.pk-lab')?.textContent.trim() || '',
            chips: [...e.querySelectorAll('[data-epv-fv]')].map(b => [b.dataset.v, b.textContent.replace(/\s+/g, ' ').trim()]),
            opts: [...e.querySelectorAll('datalist option')].map(o => o.value), toks: [...e.querySelectorAll('[data-epv-fx]')].map(b => b.dataset.v),
            ym: [...e.querySelectorAll('[data-epv-ym]')].map(b => [b.dataset.epvYm, b.textContent.replace(/\s+/g, ' ').trim()]) }])), g);
        const fv = (k, v) => `[data-epv-fac="${k}"] [data-epv-fv][data-v="${v}"]`;
        const srcLinks = g => p.$$eval(`${g} [data-epv-fsrc] a`, as => as.map(a => a.textContent.replace(/\s+/g, ' ').trim()));

        /* 🚗 véhicules */
        const V = sel('vehicles');
        await openGal('vehicles'); await openPanel(V); await waitIdle(V);
        // la galerie se remplit paquet après paquet : on attend les 8 véhicules et leurs nombres (les vérifications sont plus bas)
        await p.waitForFunction(s => document.querySelectorAll(`${s} .epg-name`).length >= 8 && /\(4\)/.test(document.querySelector(`${s} [data-epv-fac="sorte"] [data-epv-fv][data-v="auto"]`)?.textContent || ''), V, { timeout: 20000 }).catch(() => {}); await waitIdle(V);
        out.vFacets = await facets(V); out.vSrc = await srcLinks(V); out.vAll = (await names(V)).length;
        await tap(V, fv('sorte', 'auto')); out.vAuto = await names(V); out.vAutoCount = await count(V);
        out.vFacetsAuto = await facets(V);
        await tap(V, fv('sorte', 'auto'));
        await p.fill(`${V} [data-epv-fin="marque"]`, 'DURAND Frères'); await p.press(`${V} [data-epv-fin="marque"]`, 'Enter'); await waitIdle(V);
        out.vDurand = await names(V); out.vDurandToks = (await facets(V)).marque?.toks;
        await tap(V, '[data-epv-color="rouge"]'); out.vDurandRouge = await names(V); out.vDurandRougeCount = await count(V);
        await tap(V, '[data-epv-color="rouge"]');
        await tap(V, `[data-epv-fac="marque"] [data-epv-fx]`); out.vNoMarque = (await names(V)).length;
        await p.fill(`${V} [data-epv-fin="marque"]`, 'Pas une marque'); await p.press(`${V} [data-epv-fin="marque"]`, 'Enter'); await waitIdle(V);
        out.vBadMarque = (await names(V)).length;
        await tap(V, '[data-epv-ym="un"]'); await p.fill(`${V} [data-epv-y="y"]`, '1928'); await p.press(`${V} [data-epv-y="y"]`, 'Enter'); await waitIdle(V);
        out.vYear = await names(V);
        await tap(V, fv('sorte', 'auto')); out.vYearAuto = await names(V); await tap(V, fv('sorte', 'auto'));
        await tap(V, '[data-epv-ym="entre"]'); await p.fill(`${V} [data-epv-y="a"]`, '1900'); await p.fill(`${V} [data-epv-y="b"]`, '1910'); await p.press(`${V} [data-epv-y="b"]`, 'Enter'); await waitIdle(V);
        out.vEntre = await names(V);
        await tap(V, '[data-epv-ym="sans"]'); out.vSans = await names(V); out.vSansFacet = (await facets(V)).an;
        await tap(V, fv('pays', 'de')); out.vSansDe = await names(V);
        await shot('criteres-vehicules.png');
        await tap(V, '[data-epv-clear]');
        out.vCleared = { n: (await names(V)).length, on: await p.$$eval(`${V} .epv-f.is-on, ${V} [data-epv-fx]`, x => x.length), ym: await p.$eval(`${V} [data-epv-ym=""]`, b => b.getAttribute('aria-checked')), count: await count(V) };
        await closeGals();

        /* ⛪ églises : le département lu dans la description */
        const E = sel('churches');
        await openGal('churches'); await openPanel(E); await waitIdle(E);
        out.eFacets = await facets(E);
        await tap(E, fv('dep', '19')); out.eCorreze = await names(E); out.eCorrezeCount = await count(E);
        await tap(E, '[data-epv-clear]'); await closeGals();

        /* 📮 timbres : pays émetteur, année */
        const S = sel('stamps');
        await openGal('stamps'); await openPanel(S); await waitIdle(S);
        out.sFacets = await facets(S);
        await tap(S, fv('lieu', 'france')); out.sFrance = await names(S);
        await tap(S, '[data-epv-ym="un"]'); await p.fill(`${S} [data-epv-y="y"]`, '1925'); await p.press(`${S} [data-epv-y="y"]`, 'Enter'); await waitIdle(S);
        out.sFrance1925 = await names(S);
        await tap(S, '[data-epv-clear]'); await closeGals();

        /* 🎖 décorations : qui la décerne */
        const D = sel('decorations');
        await openGal('decorations'); await openPanel(D); await waitIdle(D);
        out.dFacets = await facets(D);
        await tap(D, fv('lieu', 'belgique')); out.dBelgique = await names(D);
        await tap(D, '[data-epv-clear]'); await closeGals();

        /* 🏡 maisons : les critères, près de chez mes ancêtres */
        const H = sel('houses');
        await openGal('houses'); await openPanel(H); await waitIdle(H);
        out.hFacets = await facets(H); out.hSrc = await srcLinks(H);
        await tap(H, fv('zone', 'reg:93')); out.hPaca = await names(H);
        await tap(H, fv('zone', 'reg:93'));
        await tap(H, fv('mat', 'Q980202')); out.hBois = await names(H);
        await tap(H, fv('sorte', 'Q980002')); out.hBoisChalet = await names(H);
        await tap(H, '[data-epv-clear]');
        await tap(H, '[data-epv-pres]');
        await p.waitForFunction(s => /\(\d+\)/.test(document.querySelector(`${s} [data-epv-pres]`)?.textContent || ''), H, { timeout: 20000 }); await waitIdle(H);
        out.hPres = await names(H); out.hPresNote = await p.$eval(`${H} [data-epv-fac="pres"] .epv-fhint`, e => e.textContent);
        await tap(H, '[data-epv-clear]');
        /* « 📍 Où on la trouve » */
        const pick = async n => { await p.evaluate(([s, n]) => [...document.querySelectorAll(`${s} [data-epg-it]`)].find(b => b.querySelector('.epg-name')?.textContent === n).click(), [H, n]);
            await p.waitForSelector(`${H} [data-epg-detail] [data-epm-where] h4 + *:not(p.muted)`, { timeout: 15000 }).catch(() => {});
            await p.waitForFunction(s => { const w = document.querySelector(`${s} [data-epg-detail] [data-epm-where]`); return w && !/Chargement/.test(w.textContent); }, H, { timeout: 15000 });
            return p.evaluate(s => { const w = document.querySelector(`${s} [data-epg-detail] [data-epm-where]`); return { title: w.querySelector('h4')?.textContent, map: !!w.querySelector('svg[data-epm-map]'),
                hi: w.querySelectorAll('.epm-hi').length, pts: w.querySelectorAll('.epm-pt').length, ex: w.querySelectorAll('.epm-pt.is-ex').length, hull: !!w.querySelector('.epm-hull'), marks: w.querySelectorAll('.epm-mark').length,
                approx: w.querySelector('[data-epm-approx]')?.textContent || '', zones: [...w.querySelectorAll('.epm-zones li')].map(li => li.textContent.replace(/\s+/g, ' ').trim()),
                wd: [...w.querySelectorAll('a')].filter(a => /wikidata\.org\/wiki\/Q/.test(a.href)).length, off: w.querySelectorAll('.epm-zones li.is-off').length,
                src: [...w.querySelectorAll('.epm-src a')].map(a => a.textContent.replace(/\s+/g, ' ').trim()) }; }, H); };
        out.wMas = await pick('Mas');
        await shot('maisons-ou.png');
        out.wRorbu = await pick('Rorbu');
        out.wEx = await pick('Mas de VALOMBRE');
        out.wChalet = await pick('Chalet');
        /* 390 px, sombre : la galerie des maisons (fiche ouverte, critères) et celle des véhicules (liste des marques) */
        const overflow = s0 => p.evaluate(s => { const d = [...document.querySelectorAll(s)].pop(); const bad = [...d.querySelectorAll('*')].filter(e => !(e.closest('svg') && e.tagName.toLowerCase() !== 'svg')).filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1); }).map(e => e.className?.baseVal ?? e.className ?? e.tagName).slice(0, 5);
            return { page: document.documentElement.scrollWidth <= window.innerWidth, dlg: d.scrollWidth <= d.clientWidth + 1, bad }; }, s0);
        await p.setViewportSize({ width: 390, height: 844 }); await p.emulateMedia({ colorScheme: 'dark' }); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await sleep(400);
        out.narrowHouses = await overflow(H);
        out.darkMap = await p.$eval(`${H} .epm-mapbox`, e => { const c = getComputedStyle(e); return { radius: c.borderRadius, border: c.borderTopWidth, shadow: c.boxShadow }; });
        await shot('maisons-390-sombre.png');
        await closeGals();
        await openGal('vehicles'); await openPanel(V); await waitIdle(V); await tap(V, '[data-epv-ym="entre"]');
        out.narrowVehicles = await overflow(V);
        await shot('vehicules-390-sombre.png');
        await tap(V, '[data-epv-ym=""]'); await closeGals();
        await p.setViewportSize({ width: 1280, height: 900 }); await p.emulateMedia({ colorScheme: 'light' }); await p.evaluate(() => { delete document.documentElement.dataset.theme; });

        /* le guide « 🏡 Les maisons » : dans l'étape « lieu », sa grille « 🖼 Mes images téléchargées » a les critères */
        out.step = await p.evaluate(() => { const Gd = window.LCNDA_EXT.enquetePhotoGuides; Gd._state.open.lieu = 'maisons'; const h = Gd.stepHtml('lieu', window.LCNDA_EXT.enquetePhoto.current.api()); Gd._state.open.lieu = '';
            const D2 = window.LCNDA_EXT.enquetePhotoDonnees; return { group: /data-ep-tg="maisons"/.test(h), gal: /data-ep-tgal="houses"/.test(h), items: (h.match(/data-ep-ti=/g) || []).length, fams: D2.GUIDE_FAMS.maisons, lieu: D2.STEP_FAMS?.lieu }; });
        await p.evaluate(() => window.LCNDA_EXT.enquetePhotoAides.guide('maisons', window.LCNDA_EXT.enquetePhoto.current.api()));
        const GR = 'dialog[open] [data-epd-grid][data-epd-fam="houses"]';
        await p.waitForSelector(GR, { state: 'attached', timeout: 20000 });
        out.guide = await p.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].pop(); return { title: d.querySelector('h2, .dlg-title, header')?.textContent || '', items: d.querySelectorAll('.ep-guide > li').length }; });
        await p.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'center' }), GR);
        await p.waitForFunction(s => document.querySelector(s)?.querySelector('[data-epd-gfoot]')?.textContent.trim(), GR, { timeout: 15000 });
        await openPanel(GR); await waitIdle(GR);
        out.gridFacets = Object.keys(await facets(GR));
        await tap(GR, fv('mat', 'Q980201'));
        out.gridPierre = await p.evaluate(s => [...document.querySelectorAll(`${s} .epd-tnc b`)].map(b => b.textContent).sort(), GR);
        await tap(GR, '[data-epv-clear]');
        await p.evaluate(() => document.querySelectorAll('dialog[open]:not(.ep-dlg)').forEach(d => d.close()));

        /* bonus : « 🏡 Maisons typiques de cette région » (🔎 Ce qui concerne ce lieu) */
        out.typ = await p.evaluate(async () => { const d = (window.LCNDA_EXT.dataSources || []).find(x => x.id === 'maisons_lieu'); if (!d) return null; const host = document.createElement('div'); document.body.appendChild(host);
            const inst = await d.installed(), ok = await d.run({ place: { name: 'Valombre', latitude: 43.68, longitude: 4.63 } }, host), txt = host.textContent.replace(/\s+/g, ' ');
            const host2 = document.createElement('div'); const none = await d.run({ place: { name: 'Sans coordonnées' } }, host2); host.remove();
            return { inst, ok, txt, open: host.querySelectorAll('[data-epm-open]').length, wd: host.querySelectorAll('a[href*="wikidata.org/wiki/Q"]').length, none, noneTxt: host2.textContent, online: d.online, needs: d.needs }; });

        /* mode consultation : les critères marchent (lecture seule) */
        await p.evaluate(() => document.body.classList.add('is-kiosk'));
        await openGal('vehicles'); await openPanel(V); await waitIdle(V);
        await tap(V, fv('sorte', 'moto'));
        out.kiosk = { names: await names(V), clue: await p.$$eval(`${V} [data-epg-clue]`, x => x.length) };
        await tap(V, '[data-epv-clear]'); await closeGals();
        await p.evaluate(() => document.body.classList.remove('is-kiosk'));
        out.errs = errs;
    } finally { await browser.close().catch(() => {}); proc.kill(); }
}

(async () => {
    const results = [];
    const t = (name, fn) => { try { fn(); results.push(['✓', name]); } catch (e) { results.push(['✗', name, e.message]); } };
    const V = nodePart();
    t('📅 l’année : une année (en service), entre … et … (la période touche), sans date', () => {
        const r = (from, to) => ({ from, to }), ok = (year, row) => V.yearOk({ year }, row);
        assert.equal(ok({ mode: 'un', y: 1928 }, r(1925, 1931)), true); assert.equal(ok({ mode: 'un', y: 1928 }, r(1895, null)), true, 'de seul : en service depuis');
        assert.equal(ok({ mode: 'un', y: 1928 }, r(1930, null)), false); assert.equal(ok({ mode: 'un', y: 1928 }, r(1912, 1920)), false); assert.equal(ok({ mode: 'un', y: 1928 }, r(null, null)), false);
        assert.equal(ok({ mode: 'un', y: 1928 }, r(null, 1930)), false, 'a seul : pas de date de début, pas retenu');
        assert.equal(ok({ mode: 'entre', a: 1900, b: 1910 }, r(1905, 1914)), true); assert.equal(ok({ mode: 'entre', a: 1900, b: 1910 }, r(1895, null)), true);
        assert.equal(ok({ mode: 'entre', a: 1900, b: 1910 }, r(1912, 1920)), false); assert.equal(ok({ mode: 'entre', a: 1900, b: 1910 }, r(1850, 1890)), false);
        assert.equal(ok({ mode: 'sans' }, r(null, null)), true); assert.equal(ok({ mode: 'sans' }, r(1900, null)), false);
        assert.equal(ok({ mode: 'un' }, r(null, null)), true, 'pas encore d’année tapée : tout passe');
    });
    t('📍 le département lu dans la description Wikidata (le plus long nom d’abord, apostrophes, article)', () => {
        const d = desc => V.depOf({ desc });
        assert.equal(d('calvaire situé dans le Bas-Rhin'), '67'); assert.equal(d('commune française du département de la Côte-d\'Or'), '21'); assert.equal(d('église du département de la Côte-d’Or'), '21');
        assert.equal(d('chapelle dans la Haute-Loire'), '43'); assert.equal(d('chapelle dans la Loire'), '42'); assert.equal(d('église en Corrèze'), '19'); assert.equal(d('lavoir dans l’Ain'), '01');
        assert.equal(d('église à Paris'), ''); assert.equal(d('édifice religieux en France'), ''); assert.equal(V.depOf({ desc: '', plus: { dep: '2A' } }), '2A');
    });
    t('🧭 chaque famille a ses critères (seulement ceux de ses données)', () => {
        const k = f => V.facetsOf(f).map(d => d.k).join(',');
        assert.equal(k('vehicles'), 'sorte,marque,pays,an'); assert.equal(V.facetsOf('vehicles')[1].list, true, 'la marque : une liste à propositions');
        assert.equal(k('uniforms'), 'sorte,lieu,an'); assert.equal(k('decorations'), 'sorte,lieu,an'); assert.equal(k('stamps'), 'lieu,an'); assert.equal(k('churches'), 'sorte,dep,lieu,an');
        assert.equal(k('houses'), 'sorte,zone,mat,an,pres'); assert.equal(k('coiffes'), 'sorte,lieu'); assert.equal(k('processes'), 'sorte,an');
        for (const f of Object.keys(V.FAM_FACETS)) for (const d of V.facetsOf(f)) assert.match(d.p, /^P\d+$/, `${f}.${d.k} : sa propriété Wikidata`);
    });
    if (!chromium) results.push(['⚠', 'navigateur absent : partie navigateur sautée']);
    else {
        const out = {}; let err = null;
        for (let i = 0; i < 4; i++) {
            err = null; for (const k of Object.keys(out)) delete out[k];
            try { await browserPart(out); break; } catch (e) { err = e; if (!/closed|Target page|browser has been|database is locked/i.test(String(e.message))) break; await sleep(1500); }
        }
        t('navigateur : tout a tourné', () => { if (err) throw err; });
        if (!err) {
            const n = s => String(s).replace(/\s/g, '');
            const chips = f => Object.fromEntries(f.chips.map(([v, l]) => [v, l]));
            t('🚗 véhicules : sorte (pastilles avec leur nombre ; « ville » de tv-vehicles_cars lu comme automobile), marque en liste (la plus fréquente d’abord), pays du constructeur, année ; ↗ Wikidata', () => {
                const f = out.vFacets; assert.deepEqual(Object.keys(f), ['sorte', 'marque', 'pays', 'an'], JSON.stringify(f));
                assert.equal(out.vAll, 8);
                assert.match(n(chips(f.sorte).auto), /Automobiles\(4\)/); assert.ok(!('ville' in chips(f.sorte)), 'pas de sorte « ville »'); assert.match(n(chips(f.sorte).moto), /\(1\)/);
                assert.equal(f.marque.mode, 'list'); assert.equal(f.marque.opts.length, 4, JSON.stringify(f.marque.opts)); assert.ok(!f.marque.opts.includes('France'), 'une sorte (pays) n’est pas une marque');
                assert.equal(f.marque.opts[3], 'Cycles MAZAUD', 'la moins fréquente en dernier');
                assert.deepEqual(Object.keys(chips(f.pays)).sort(), ['de', 'fr', 'it']); assert.match(n(chips(f.pays).fr), /\(4\)/);
                assert.deepEqual(f.an.ym.map(x => x[0]), ['', 'un', 'entre', 'sans']); assert.match(n(f.an.ym[3][1]), /Sansdate\(2\)/);
                assert.ok(['P31', 'P176', 'P17', 'P571'].every(x => out.vSrc.some(s => s.includes(x))), JSON.stringify(out.vSrc));
            });
            t('🚗 les choix se combinent : sorte, marque (liste, « Pas dans la liste »), couleur, année ; les nombres suivent ; « il reste N sur M » ; « Tout effacer »', () => {
                assert.deepEqual(out.vAuto, ['Berline DURAND 8', 'Cabriolet LACOMBE', 'Torpédo VALOMBRE 10 CV', 'VALOMBRE Type B']); assert.match(n(out.vAutoCount), /Ilreste4imagessur8/);
                assert.match(n(chips(out.vFacetsAuto.pays).de), /\(1\)/, 'les nombres d’un critère comptent avec les autres choix');
                assert.deepEqual(out.vDurand, ['Berline DURAND 8', 'Moto DURAND 350']); assert.deepEqual(out.vDurandToks, ['durand freres']);
                assert.deepEqual(out.vDurandRouge, ['Berline DURAND 8']); assert.match(n(out.vDurandRougeCount), /Ilreste1imagesur8/);
                assert.equal(out.vNoMarque, 8); assert.equal(out.vBadMarque, 8, 'un nom hors liste ne filtre pas');
                assert.deepEqual(out.vYear, ['Berline DURAND 8', 'VALOMBRE Type B', 'Vélo MAZAUD']); assert.deepEqual(out.vYearAuto, ['Berline DURAND 8', 'VALOMBRE Type B']);
                assert.deepEqual(out.vEntre, ['Camion LACOMBE', 'Vélo MAZAUD']);
                assert.deepEqual(out.vSans, ['Autobus', 'Cabriolet LACOMBE']); assert.deepEqual(out.vSansDe, []);
                assert.equal(out.vCleared.n, 8); assert.equal(out.vCleared.on, 0); assert.equal(out.vCleared.ym, 'true', '« Toutes » de nouveau'); assert.match(n(out.vCleared.count), /^8images/);
            });
            t('⛪ églises : le département lu dans la description ; « France » partout → pas de critère « lieu »', () => {
                const f = out.eFacets; assert.ok(f.dep && !f.lieu, JSON.stringify(Object.keys(f)));
                assert.match(n(chips(f.dep)['19']), /Corrèze\(19\)\(2\)/); assert.match(n(chips(f.dep)['67']), /Bas-Rhin\(67\)\(1\)/); assert.match(n(chips(f.dep)['21']), /Côte-d’Or\(21\)\(1\)/);
                assert.deepEqual(out.eCorreze, ['Calvaire de LACOMBE', 'Clocher de DURAND']); assert.match(n(out.eCorrezeCount), /Ilreste2imagessur4/);
            });
            t('📮 timbres : pays émetteur et année (pas de « sorte » : une seule) ; 🎖 décorations : pays qui la décerne', () => {
                assert.deepEqual(Object.keys(out.sFacets), ['lieu', 'an']); assert.match(out.sFacets.lieu.label, /Pays émetteur/); assert.match(n(chips(out.sFacets.lieu).france), /France\(2\)/);
                assert.deepEqual(out.sFrance, ['Timbre MAZAUD', 'Timbre VALOMBRE 10 c']); assert.deepEqual(out.sFrance1925, ['Timbre VALOMBRE 10 c']);
                assert.ok(out.dFacets.lieu && out.dFacets.sorte, JSON.stringify(Object.keys(out.dFacets))); assert.match(out.dFacets.lieu.label, /Pays qui la décerne/);
                assert.deepEqual(out.dBelgique, ['Croix DURAND']);
            });
            t('🏡 maisons : sorte (l’exemple compte avec sa sorte), région ou pays, matériau, époque, 🧬 près de chez mes ancêtres', () => {
                const f = out.hFacets; assert.deepEqual(Object.keys(f), ['sorte', 'zone', 'mat', 'an', 'pres'], JSON.stringify(Object.keys(f)));
                assert.match(n(chips(f.sorte).Q980001), /Mas\(2\)/); assert.match(n(chips(f.mat).Q980202), /bois\(3\)/); assert.match(n(chips(f.zone)['reg:93']), /Provence-Alpes-Côted’Azur\(1\)/);
                assert.ok(chips(f.zone).Q980107, 'une zone sans code (Lofoten) reste un choix');
                assert.ok(['P279', 'P2341', 'P186', 'P571'].every(x => out.hSrc.some(s => s.includes(x))), JSON.stringify(out.hSrc));
                assert.deepEqual(out.hPaca, ['Mas']); assert.deepEqual(out.hBois, ['Chalet', 'Isba', 'Rorbu']); assert.deepEqual(out.hBoisChalet, ['Chalet']);
                assert.deepEqual(out.hPres, ['Mas', 'Mas de VALOMBRE'], 'Valombre (près d’Arles) : région de Provence et maisons à moins de 40 km');
                assert.match(out.hPresNote, /Comparé à 1 lieu de ta généalogie/);
            });
            t('📍 « Où on la trouve » : carte (fonds livrés), régions surlignées, points et zone approximative « d’après N exemples », ↗ Wikidata', () => {
                const m = out.wMas; assert.match(m.title, /Où on la trouve/); assert.ok(m.map, JSON.stringify(m)); assert.ok(m.hi >= 2, `régions surlignées : ${m.hi}`);
                assert.equal(m.pts, 4); assert.equal(m.ex, 1); assert.ok(m.hull); assert.match(m.approx, /Zone approximative d’après 6 exemples localisés dans Wikidata/);
                assert.equal(m.zones.length, 2); assert.match(m.zones[0], /Provence-Alpes-Côte d’Azur.*P2341/); assert.ok(m.wd >= 3, `liens Wikidata : ${m.wd}`); assert.equal(m.off, 0);
                assert.ok(m.src.some(s => /Natural Earth/.test(s)) && m.src.some(s => /IGN/.test(s)), JSON.stringify(m.src));
                assert.ok(out.wRorbu.map && out.wRorbu.marks === 1 && out.wRorbu.approx === '', JSON.stringify(out.wRorbu));
                assert.ok(out.wEx.map && out.wEx.zones.length === 3 && out.wEx.pts === 4, JSON.stringify(out.wEx));
                assert.ok(out.wChalet.map && out.wChalet.hi >= 2 && /1 exemple localisé(?!s)/.test(out.wChalet.approx), JSON.stringify(out.wChalet));
            });
            t('🏡 le guide « Les maisons » : dans l’étape « lieu » (avec 🖼 la galerie), sa grille a les critères ; « Maisons typiques de cette région »', () => {
                assert.deepEqual(out.step, { group: true, gal: true, items: 8, fams: ['houses'], lieu: ['houses', 'churches', 'buildings', 'arms'] });
                assert.equal(out.guide.items, 20, JSON.stringify(out.guide));
                assert.deepEqual(out.gridFacets, ['sorte', 'zone', 'mat', 'an', 'pres']);
                assert.ok(out.gridPierre.includes('Mas') && out.gridPierre.includes('Longère') && !out.gridPierre.includes('Chalet'), JSON.stringify(out.gridPierre));
                const y = out.typ; assert.ok(y, 'la source « maisons_lieu »'); assert.equal(y.inst, true); assert.equal(y.ok, true); assert.match(y.txt, /Mas/); assert.doesNotMatch(y.txt, /Chalet|Isba/);
                assert.equal(y.online, false); assert.deepEqual(y.needs, ['place']); assert.equal(y.none, false); assert.match(y.noneTxt, /pas de coordonnées/);
            });
            t('mode consultation : les critères marchent, toujours pas de ＋ Indice', () => {
                assert.deepEqual(out.kiosk.names, ['Moto DURAND 350']); assert.equal(out.kiosk.clue, 0);
            });
            t('390 px, sombre : rien ne déborde (maisons avec la carte, véhicules avec la marque et l’année) ; bords nets ; aucune erreur JS', () => {
                for (const [k, o] of Object.entries({ houses: out.narrowHouses, vehicles: out.narrowVehicles })) assert.ok(o.page && o.dlg && !o.bad.length, `${k} : ${JSON.stringify(o)}`);
                assert.equal(out.darkMap.radius, '0px'); assert.notEqual(out.darkMap.shadow, 'none');
                assert.deepEqual(out.errs, []);
            });
        }
    }
    for (const r of results) console.log(r.join(' '));
    const bad = results.filter(r => r[0] === '✗');
    console.log(bad.length ? `\n${bad.length} échec(s)` : `\n✓ ${results.length} vérifications`);
    process.exit(bad.length ? 1 : 0);
})();
