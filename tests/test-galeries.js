'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🖼 Les galeries d'images de l'Enquête photo (assets/js/heritage-enquete-photo-galeries.js ; packs tv-* du lot V) :
 *   node tests/test-galeries.js            (SHOTS=dossier pour garder des captures)
 *  1. Sans navigateur : les rendus (« Comme sur une photo ancienne » : un rouge pur sort plus sombre qu'un bleu pur ; « Noir et blanc » :
 *     l'inverse) ; les familles annoncées = celles du fabricant (scripts/telech-v/build_galeries.py) et celles des étapes guidées ;
 *     le tri des licences de Commons (domaine public, CC0, CC BY, CC BY-SA seulement) ; scripts/grands-packs.js range tous les tv-*.
 *  2. Navigateur (un petit pack inventé, servi comme une version GitHub) : 🚩 Drapeaux ouvre la galerie ; les drapeaux des pays sont là
 *     sans rien installer ; pas installé → « 📦 Installer » (aussi pour les décorations) ; installer → les drapeaux d'autrefois ;
 *     sortes, recherche, pays ; Noir et blanc / photo ancienne changent le rendu ; ⚖ comparer avec un morceau découpé de la photo
 *     (même rendu) ; ＋ Indice → « Supposé » avec pas avant / pas après ; mode consultation : ni Installer ni ＋ Indice ; 390 px : rien
 *     ne déborde ; aucune erreur JS.
 *  3. 🕘 Les versions (index livré assets/vendor/flag-icons/versions.json pour les pays ; lignes datées du pack pour les autres) :
 *     badge « N versions » ; « 🕘 Toutes les versions (N) » → la frise (de la plus ancienne à la plus récente, « 1830–1958 », « 2020–… ») ;
 *     sans pack : une place vide + « ↗ Voir sur Wikimedia Commons » ; avec le pack : l'image (même nom de fichier Commons) ;
 *     un propriétaire inventé à 3 versions dont une dépréciée ; les rendus ; ＋ Indice (pas avant / pas après = ses années) ;
 *     la phrase sur les changements de nuance ; mode consultation ; 390 px.
 *  4. 🚩 tous les drapeaux, un pack par partie du monde (tv-flags_<partie>) : une offre par pack (« 📦 Installer les drapeaux des
 *     Amériques (≈ N Mo) »…) ; installer tv-flags_americas (inventé) → ses lignes rejoignent la galerie, sans doublon (même élément et
 *     même fichier que tv-flags : une carte), le continent (Amérique du Nord / du Sud) et le pays filtrent ; la frise 🕘 de la France
 *     trouve une image d'ancienne version dans ce pack ; les familles du fabricant = la galerie + ces packs = la matrice du workflow.
 * Noms inventés (Valombre, Pré-Vert, Clairmont, Brumecourt, Roche-Bleue, Nouvelle-Aurore, Pinheiro-Claro).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
let chromium = null;
try { ({ chromium } = require('playwright')); } catch (_) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* le module, chargé sans navigateur (seulement ce qui ne touche pas à la page) */
function loadModule() {
    const w = { LCNDA_EXT: {}, addEventListener() {} };
    const src = fs.readFileSync(path.join(appRoot, 'assets/js/heritage-enquete-photo-galeries.js'), 'utf8');
    new Function('window', 'document', src)(w, { body: { classList: { contains: () => false } }, addEventListener() {} });
    return w.LCNDA_EXT.enquetePhotoGalleries;
}
const svg = (a, b) => 'data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3 2"><rect width="3" height="2" fill="${a}"/><rect width="1.5" height="2" fill="${b}"/></svg>`).toString('base64');
function fixturePack() {
    const imgs = {
        'Flag of Valombre (1814-1830).svg': [svg('#ffffff', '#ff0000'), 'Public domain', 'Atelier fictif', ''],
        'Flag of Pre-Vert.svg': [svg('#0000ff', '#ffff00'), 'CC BY-SA 4.0', 'Dessinateur fictif', 'https://creativecommons.org/licenses/by-sa/4.0'],
        'Flag of Clairmont.svg': [svg('#00aa00', '#ffffff'), 'CC0', 'Graveur fictif', ''],
        'Flag of Brumecourt (1600-1700).svg': [svg('#ff0000', '#ffffff'), 'Public domain', 'Héraut fictif', ''],
        'Flag of Brumecourt (1700-1789).svg': [svg('#ff0000', '#0000ff'), 'Public domain', 'Héraut fictif', ''],
        'Flag of Brumecourt.svg': [svg('#0000ff', '#ffffff'), 'CC0', 'Héraut fictif', ''],
        'Flag of France (1790–1794).svg': [svg('#ffffff', '#0000ff'), 'Public domain', 'Atelier fictif', ''],
    };
    const rows = [['Q900001', 'Drapeau de Valombre', 'historique', 1814, 1830, 'Valombre', 'fr', 'Flag of Valombre (1814-1830).svg', 'drapeau d’un royaume inventé'],
        ['Q900002', 'Bannière de Pré-Vert', 'region', null, null, 'Pré-Vert', 'fr', 'Flag of Pre-Vert.svg', ''],
        ['Q900003', 'Drapeau de Clairmont', 'ville', 1901, null, 'Clairmont', 'be', 'Flag of Clairmont.svg', ''],
        ['Q900004', 'Sans image gardée', 'ville', null, null, '', 'fr', 'Missing.svg', ''],
        // les colonnes ajoutées pour les versions (iso, périodes) : un propriétaire inventé à 3 versions (une dépréciée), et une ancienne version d'un pays
        ['Q900005', 'Drapeau de Brumecourt', 'region', 1600, 1700, 'Brumecourt', 'lu', 'Flag of Brumecourt (1600-1700).svg', '', '', [[1600, 1700, 'n']]],
        ['Q900005', 'Drapeau de Brumecourt', 'region', 1700, 1789, 'Brumecourt', 'lu', 'Flag of Brumecourt (1700-1789).svg', '', '', [[1700, 1789, 'd']]],
        ['Q900005', 'Drapeau de Brumecourt', 'region', 1960, null, 'Brumecourt', 'lu', 'Flag of Brumecourt.svg', '', '', [[1960, null, 'p']]],
        ['Q142', 'France', 'autre', 1790, 1794, '', 'fr', 'Flag of France (1790–1794).svg', '', 'fr', [[1790, 1794, 'n']]]];
    return { source: 'essai', licence: 'Données CC0 1.0 (Wikidata) ; images voir chaque image', url: 'https://www.wikidata.org/wiki/Wikidata:Copyright', built: '2026-11-28',
        family: 'flags', cols: ['q', 'nom', 'cat', 'de', 'a', 'lieu', 'pays', 'fichier', 'desc', 'iso', 'periodes'], rows, imgs, cats: {}, skipped: {} };
}

/* tv-flags_americas : un comté et une ville inventés, et Clairmont (même élément, même fichier que tv-flags : une seule carte) ;
 * + l'image d'une ancienne version du drapeau de la France (sans ligne) : la frise la trouve dans n'importe quel pack des drapeaux */
function americasPack() {
    const imgs = {
        'Flag of Roche-Bleue County.svg': [svg('#3366cc', '#ffffff'), 'CC0', 'Vexillologue fictif', ''],
        'Flag of Pinheiro-Claro.svg': [svg('#009933', '#ffcc00'), 'Public domain', 'Prefeitura fictícia', ''],
        'Flag of Clairmont.svg': [svg('#00aa00', '#ffffff'), 'CC0', 'Graveur fictif', ''],
        'Flag of France (1814–1830).svg': [svg('#ffffff', '#eeeeee'), 'Public domain', 'Atelier fictif', ''],
    };
    const rows = [['Q900201', 'Drapeau du comté de Roche-Bleue', 'region', 1850, null, 'État de Nouvelle-Aurore', 'us', 'Flag of Roche-Bleue County.svg', 'comté inventé', '', []],
        ['Q900202', 'Drapeau de Pinheiro-Claro', 'ville', 1890, null, 'Serra Fictícia', 'br', 'Flag of Pinheiro-Claro.svg', '', '', []],
        ['Q900003', 'Drapeau de Clairmont', 'ville', 1901, null, 'Clairmont', 'be', 'Flag of Clairmont.svg', '', '', []]];
    return { source: 'essai', licence: 'Données CC0 1.0 (Wikidata) ; images voir chaque image', url: 'https://www.wikidata.org/wiki/Wikidata:Copyright', built: '2026-11-29',
        family: 'flags_americas', title: 'Drapeaux : Amériques', cols: ['q', 'nom', 'cat', 'de', 'a', 'lieu', 'pays', 'fichier', 'desc', 'iso', 'periodes'], rows, imgs, cats: {}, skipped: {} };
}

async function browserPart(out) {
    const phpPath = findPhp([devBundledPhp()]);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-gal-'));
    const dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const gpDir = path.join(tmp, 'gp'); fs.mkdirSync(gpDir, { recursive: true });
    const pack = zlib.gzipSync(Buffer.from(JSON.stringify(fixturePack())));
    fs.writeFileSync(path.join(gpDir, 'tv-flags.json.gz'), pack);
    const am = zlib.gzipSync(Buffer.from(JSON.stringify(americasPack())));
    fs.writeFileSync(path.join(gpDir, 'tv-flags_americas.json.gz'), am);
    // 🚲 tv-vehicles_cars (inventé) : deux modèles d'automobile, l'un daté, l'autre non (rien d'inventé : pas de « pas avant »)
    const cars = zlib.gzipSync(Buffer.from(JSON.stringify({ source: 'essai', licence: 'CC0 + Commons', url: 'https://www.wikidata.org/wiki/Wikidata:Copyright', built: '2026-12-02', family: 'vehicles_cars',
        cols: ['q', 'nom', 'cat', 'de', 'a', 'lieu', 'pays', 'fichier', 'desc', 'iso', 'periodes'],
        rows: [['Q900301', 'Valombre Torpédo 12 CV', 'auto', 1925, 1931, 'Automobiles Valombre', 'fr', 'Valombre Torpedo.svg', 'modèle d’automobile inventé', '', []],
            ['Q900302', 'Brumecourt Cabriolet', 'auto', null, null, 'Brumecourt Motors', 'be', 'Brumecourt Cabriolet.svg', '', '', []]],
        imgs: { 'Valombre Torpedo.svg': [svg('#222222', '#cc0000'), 'CC0', 'Photographe fictif', ''], 'Brumecourt Cabriolet.svg': [svg('#336699', '#eeeeee'), 'Public domain', 'Photographe fictif', ''] }, cats: { auto: 2 }, skipped: {} })));
    fs.writeFileSync(path.join(gpDir, 'tv-vehicles_cars.json.gz'), cars);
    // 🖼 tv-vehicles_other en deux tailles (inventées) : petites (comme avant) et grandes (tv-vehicles_other-grand.json.gz, dans « variants » du sommaire)
    const otherPack = (taille, color) => zlib.gzipSync(Buffer.from(JSON.stringify({ source: 'essai', licence: 'CC0 + Commons', url: 'https://www.wikidata.org/wiki/Wikidata:Copyright', built: '2026-12-03', family: 'vehicles_other', taille,
        cols: ['q', 'nom', 'cat', 'de', 'a', 'lieu', 'pays', 'fichier', 'desc', 'iso', 'periodes'],
        rows: [['Q900401', 'Locomotive Valombre 230', 'train', 1908, 1950, 'Chemins de fer de Valombre', 'fr', 'Valombre 230.svg', 'locomotive inventée', '', []]],
        imgs: { 'Valombre 230.svg': [svg(color, '#000000'), 'CC0', 'Photographe fictif', ''] }, cats: { train: 1 }, skipped: {}, pad: taille === 'grand' ? 'x'.repeat(4000) : '' })));
    const other = otherPack('petit', '#aaaaaa'), otherBig = otherPack('grand', '#bbbbbb');
    fs.writeFileSync(path.join(gpDir, 'tv-vehicles_other.json.gz'), other); fs.writeFileSync(path.join(gpDir, 'tv-vehicles_other-grand.json.gz'), otherBig);
    out.otherSizes = { petit: other.length, grand: otherBig.length, grandSha: crypto.createHash('sha256').update(otherBig).digest('hex') };
    fs.writeFileSync(path.join(gpDir, 'telech-v-manifest.json'), JSON.stringify({ version: '2026-11-28', packs: { 'tv-vehicles_cars': { name: 'tv-vehicles_cars.json.gz', size: cars.length,
        sha256: crypto.createHash('sha256').update(cars).digest('hex'), built: '2026-12-02', rows: 2, licence: 'CC0 + Commons', source: 'essai' }, 'tv-flags': { name: 'tv-flags.json.gz', size: pack.length,
        sha256: crypto.createHash('sha256').update(pack).digest('hex'), built: '2026-11-28', rows: 4, licence: 'CC0 + Commons', source: 'essai' },
        'tv-flags_americas': { name: 'tv-flags_americas.json.gz', size: am.length, sha256: crypto.createHash('sha256').update(am).digest('hex'), built: '2026-11-29', rows: 3, licence: 'CC0 + Commons', source: 'essai' },
        'tv-vehicles_other': { name: 'tv-vehicles_other.json.gz', size: other.length, sha256: crypto.createHash('sha256').update(other).digest('hex'), built: '2026-12-03', rows: 1, licence: 'CC0 + Commons', source: 'essai',
            variants: { grand: { name: 'tv-vehicles_other-grand.json.gz', size: otherBig.length, sha256: out.otherSizes.grandSha, built: '2026-12-03', rows: 1, licence: 'CC0 + Commons', source: 'essai' } } } } }));
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1', LCNDA_TEST_GP_DIR: gpDir };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    // une photo : la moitié gauche rouge pur, la droite bleu pur
    const seed = JSON.parse(php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Jean','VALOMBRE','male','deceased',1)");
$im = imagecreatetruecolor(400, 200); imagefilledrectangle($im, 0, 0, 199, 199, imagecolorallocate($im, 255, 0, 0)); imagefilledrectangle($im, 200, 0, 399, 199, imagecolorallocate($im, 0, 0, 255)); imagepng($im, MEDIA_DIR . '/mairie.png');
$pdo->prepare("INSERT INTO media(title, media_type, filename, thumbnail) VALUES(?, 'image', ?, ?)")->execute(['Le drapeau de la mairie', 'mairie.png', 'mairie.png']);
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
        await p.waitForFunction(() => window.LCNDA_EXT?.enquetePhoto && window.LCNDA_EXT?.enquetePhotoGalleries && window.LCNDA_EXT?.grandsPacks && window.LCNDA_APP?.state?.csrf, null, { timeout: 30000 });
        const post = (op, b = {}) => p.evaluate(([o, x]) => window.LCNDA_APP.api('ep_write', {}, { method: 'POST', body: { op: o, ...x } }), [op, b]);
        const shot = async n => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await p.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        const G = 'dialog[data-epg]';
        const q = await post('create', { media_ids: [seed.m], title: 'Le drapeau de la mairie' });
        out.inqId = q.id;
        await p.evaluate(id => window.LCNDA_EXT.enquetePhoto.open(id), q.id); await p.waitForSelector('dialog.ep-dlg .ep-chip', { timeout: 15000 }); await sleep(500);

        /* 🚩 Drapeaux → la galerie ; pas installé : les pays, et « 📦 Installer » */
        await p.evaluate(() => { const t = window.LCNDA_EXT.enquetePhoto.current; t.st.panel = 'questions'; t.st.openQ = 'objets'; t.renderSide(); });
        await p.click('dialog.ep-dlg [data-ep-guide="drapeaux"]'); // le guide (ses faits sûrs + « 🖼 Mes images téléchargées ») → la galerie
        await p.waitForSelector('dialog[open] section.epd [data-epd-open="flags"]', { timeout: 15000 }); await p.click('dialog[open] section.epd [data-epd-open="flags"]');
        await p.waitForSelector(`${G} [data-epg-it]`, { timeout: 15000 });
        out.before = await p.evaluate(g => ({ fam: document.querySelector(g).dataset.epg, cards: document.querySelectorAll(`${g} [data-epg-it]`).length, total: document.querySelector(`${g} [data-epg-more]`).textContent,
            offer: !!document.querySelector(`${g} [data-epg-offer] [data-gp-install="tv-flags"]`), france: [...document.querySelectorAll(`${g} .epg-name`)].some(b => b.textContent === 'France'),
            frSrc: document.querySelector(`${g} [data-epg-it="fi-fr"] img`)?.getAttribute('src') || '' }), G);
        await shot('gal-avant.png');

        /* 🕘 les versions, sans pack : le badge, « Toutes les versions (N) », la frise (places vides + ↗ Commons ; aujourd'hui : le drapeau livré) */
        const TL = 'dialog[data-epg-versions][open]';
        const readTl = () => p.evaluate(s => { const d = document.querySelector(s); return { key: d.dataset.epgVersions, title: d.querySelector('h2').textContent,
            items: [...d.querySelectorAll('[data-epg-v]')].map(li => ({ i: Number(li.dataset.epgV), when: li.querySelector('[data-epg-when]').textContent, img: li.querySelector('.epg-tl-img img')?.getAttribute('src') || '',
                filter: li.querySelector('.epg-tl-img img')?.style.filter || '', ph: !!li.querySelector('[data-epg-ph]'), phLink: li.querySelector('[data-epg-ph] a')?.getAttribute('href') || '', phText: li.querySelector('[data-epg-ph]')?.textContent || '',
                dep: li.classList.contains('is-deprecated') && !!li.querySelector('[data-epg-dep]'), links: [...li.querySelectorAll('.epg-tl-links a')].map(a => a.getAttribute('href')), clue: !!li.querySelector('[data-epg-vclue]'), text: li.textContent })),
            shade: d.querySelector('[data-epg-shade]')?.textContent || '', hint: d.textContent }; }, TL);
        out.vBadges = await p.evaluate(g => ({ fr: document.querySelector(`${g} [data-epg-it="fi-fr"] [data-epg-nv]`)?.textContent || '', n: document.querySelectorAll(`${g} [data-epg-nv]`).length, cards: document.querySelectorAll(`${g} [data-epg-it]`).length }), G);
        await p.click(`${G} [data-epg-it="fi-fr"]`); await p.waitForSelector(`${G} [data-epg-vers]`);
        out.vBtn = await p.$eval(`${G} [data-epg-vers]`, b => b.textContent);
        await p.click(`${G} [data-epg-vers]`); await p.waitForSelector(TL);
        out.vFr = await readTl();
        await shot('gal-versions-sans-pack.png');
        await p.evaluate(s => document.querySelector(s).close(), TL);
        out.vIndex = JSON.parse(fs.readFileSync(path.join(appRoot, 'assets/vendor/flag-icons/versions.json'), 'utf8')).fr;

        /* installer le pack (servi par le dossier des essais, comme une version GitHub) */
        await p.click(`${G} [data-gp-install="tv-flags"]`);
        await p.waitForSelector(`${G} [data-epg-cat="historique"]`, { timeout: 30000 }) // la galerie s'est rechargée : les sortes du pack sont là
            .catch(async e => { throw new Error(e.message + ' — ' + await p.evaluate(async () => [...document.querySelectorAll('.toast, [class*="toast"]')].map(t => t.textContent).join(' | ') + JSON.stringify(await window.LCNDA_APP.api('gp_status')) + JSON.stringify(await window.LCNDA_APP.api('gp_dl_info')) + (await fetch('assets/data/tv-flags.json.gz')).status)); });
        out.status = await p.evaluate(() => window.LCNDA_APP.api('gp_status')).then(s => s.packs['tv-flags']?.rows);
        out.installedLine = await p.$eval(`${G} [data-epg-pack]`, e => e.textContent);
        out.installedDir = fs.existsSync(path.join(dir, 'grands-packs/tv-flags.json.gz'));
        out.notShipped = !fs.existsSync(path.join(appRoot, 'assets/data/tv-flags.json.gz'));

        /* sortes, recherche, pays */
        const names = () => p.$$eval(`${G} .epg-name`, bs => bs.map(b => b.textContent));
        out.cats = await p.$$eval(`${G} [data-epg-cat]`, bs => bs.map(b => b.dataset.epgCat));
        await p.click(`${G} [data-epg-cat="historique"]`); await sleep(150);
        out.hist = await names();
        out.histWhen = await p.$eval(`${G} .epg-when`, e => e.textContent);
        await p.click(`${G} [data-epg-cat=""]`); await sleep(100);
        await p.fill(`${G} [data-epg-q]`, 'clairmont'); await sleep(150);
        out.search = await names();
        await p.fill(`${G} [data-epg-q]`, ''); await sleep(100);
        await p.click(`${G} [data-epg-cat="region"]`); await p.selectOption(`${G} [data-epg-where]`, 'cc:fr'); await sleep(150);
        out.region = await names();
        await p.selectOption(`${G} [data-epg-where]`, ''); await p.click(`${G} [data-epg-cat="historique"]`); await sleep(100);

        /* 🕘 avec le pack : l'ancienne version de la France prend son image (même fichier Commons) ; Brumecourt : 3 versions, une dépréciée */
        await p.click(`${G} [data-epg-cat=""]`); await p.fill(`${G} [data-epg-q]`, ''); await sleep(100);
        await p.click(`${G} [data-epg-it="fi-fr"]`); await p.click(`${G} [data-epg-vers]`); await p.waitForSelector(TL);
        out.vFrPack = await readTl();
        await p.evaluate(s => document.querySelector(s).close(), TL);
        await p.fill(`${G} [data-epg-q]`, 'brumecourt'); await sleep(150);
        out.vBrBadges = await p.$$eval(`${G} [data-epg-it]`, bs => bs.map(b => b.querySelector('[data-epg-nv]')?.textContent || ''));
        await p.click(`${G} [data-epg-it]`); await p.click(`${G} [data-epg-vers]`); await p.waitForSelector(TL);
        out.vBr = await readTl();
        await p.click(`${TL} [data-epg-mode="bw"]`); out.vBrBw = (await readTl()).items.map(x => x.filter);
        await p.click(`${TL} [data-epg-mode="ortho"]`); out.vBrOrtho = (await readTl()).items.map(x => x.filter);
        out.vBrWhy = await p.$eval(`${TL} [data-epg-why]`, e => !e.hidden);
        await p.click(`${TL} [data-epg-mode="color"]`);
        await shot('gal-versions.png');
        await p.evaluate(s => document.querySelector(s).close(), TL);
        await p.fill(`${G} [data-epg-q]`, ''); await p.click(`${G} [data-epg-cat="historique"]`); await sleep(100); // comme avant : Historiques

        /* les rendus : la grille (filtre SVG) et le canevas (le même calcul) */
        const filt = () => p.$eval(`${G} [data-epg-it] img`, i => i.style.filter || '');
        out.fColor = await filt();
        await p.click(`${G} [data-epg-mode="bw"]`); await sleep(100); out.fBw = await filt();
        await p.click(`${G} [data-epg-mode="ortho"]`); await sleep(100); out.fOrtho = await filt();
        out.why = await p.$eval(`${G} [data-epg-why]`, e => !e.hidden && e.textContent.length > 40);
        out.pixels = await p.evaluate(() => { const G2 = window.LCNDA_EXT.enquetePhotoGalleries, px = m => { const c = document.createElement('canvas'); c.width = 2; c.height = 1; const g = c.getContext('2d'); g.fillStyle = '#ff0000'; g.fillRect(0, 0, 1, 1); g.fillStyle = '#0000ff'; g.fillRect(1, 0, 1, 1); G2.renderCanvas(c, m); const d = g.getImageData(0, 0, 2, 1).data; return [d[0], d[4]]; }; return { ortho: px('ortho'), bw: px('bw'), color: px('color') }; });
        // le rendu vu à l'écran (la grille, filtre SVG) : la moitié rouge du drapeau de Valombre plus sombre que sa moitié blanche… et qu'un bleu
        await shot('gal-ortho.png');

        /* choisir, ⚖ comparer avec un morceau découpé (la moitié rouge de la photo), ＋ Indice */
        await p.evaluate(() => { const t = window.LCNDA_EXT.enquetePhoto.current; t.img.layers = (t.img.layers || []).filter(l => l.id !== 'crops'); t.img.layers.push({ id: 'crops', name: '✂', visible: true, locked: false, shapes: [{ id: 'cx1', t: 'crop', x: 0.05, y: 0.1, w: 0.4, h: 0.8 }] }); });
        await p.click(`${G} [data-epg-it]`); await p.waitForSelector(`${G} [data-epg-detail]:not([hidden]) [data-epg-cmp]`);
        out.attr = await p.$eval(`${G} .epg-attr`, e => ({ t: e.textContent, links: [...e.querySelectorAll('a')].map(a => a.getAttribute('href')) }));
        await p.click(`${G} [data-epg-cmp]`);
        await p.waitForSelector(`${G} [data-epg-cmp-photo] canvas`, { timeout: 10000 });
        const cmpPx = () => p.evaluate(g => { const [a, b] = [...document.querySelectorAll(`${g} .epg-pair canvas`)]; const at = (c, fx) => [...c.getContext('2d').getImageData(Math.floor(c.width * fx), Math.floor(c.height / 2), 1, 1).data].slice(0, 3); return { photo: at(a, 0.5), size: [a.width, a.height], ref: at(b, 0.2), refWhite: at(b, 0.8) }; }, G);
        out.cmpOrtho = await cmpPx();
        await p.click(`${G} [data-epg-mode="color"]`); await sleep(200);
        out.cmpColor = await cmpPx();
        await p.click(`${G} [data-epg-mode="ortho"]`); await sleep(150);
        await shot('gal-comparer.png');
        await p.click(`${G} [data-epg-clue]`);
        await p.waitForSelector('dialog.h-modal[open] [name="date_to"]', { timeout: 8000 }); await sleep(200);
        out.clueForm = await p.evaluate(() => { const f = document.querySelector('dialog.h-modal[open]'); return { text: f.querySelector('[name="text"]').value, from: f.querySelector('[name="date_from"]').value, to: f.querySelector('[name="date_to"]').value, kind: f.querySelector('[name="kind"]')?.value, cert: f.querySelector('[data-ep-cert].is-active, [data-ep-cert][aria-pressed="true"]')?.dataset.epCert || '' }; });
        await p.click('dialog.h-modal[open] button[type="submit"]'); await sleep(1300);
        const got = await p.evaluate(id => window.LCNDA_APP.api('ep', { op: 'get', id }), q.id);
        out.clue = got.inquiry.clues.map(c => [c.text, c.certainty, c.date_from, c.date_to]).find(c => /Valombre/.test(c[0])) || null;

        /* ＋ Indice depuis une version : la 1re de Brumecourt (1600–1700) ; la galerie et la frise se ferment */
        await p.evaluate(() => window.LCNDA_EXT.enquetePhotoGalleries.open('flags', { filter: { q: 'Brumecourt' }, api: window.LCNDA_EXT.enquetePhoto.current.api() }));
        await p.waitForSelector(`${G} [data-epg-it]`); await p.click(`${G} [data-epg-it]`); await p.click(`${G} [data-epg-vers]`); await p.waitForSelector(TL);
        await p.click(`${TL} [data-epg-v="1"] [data-epg-vclue]`);
        await p.waitForSelector('dialog.h-modal[open] [name="date_to"]', { timeout: 8000 }); await sleep(200);
        out.vClueForm = await p.evaluate(() => { const f = document.querySelector('dialog.h-modal[open]'); return { text: f.querySelector('[name="text"]').value, from: f.querySelector('[name="date_from"]').value, to: f.querySelector('[name="date_to"]').value,
            galOpen: document.querySelectorAll('dialog[data-epg][open], dialog[data-epg-versions][open]').length }; });
        await p.click('dialog.h-modal[open] button[type="submit"]'); await sleep(1300);
        const got2 = await p.evaluate(id => window.LCNDA_APP.api('ep', { op: 'get', id }), q.id);
        out.vClue = got2.inquiry.clues.map(c => [c.text, c.certainty, c.date_from, c.date_to]).find(c => /Brumecourt/.test(c[0])) || null;

        /* 🚲 les véhicules : deux packs en plus (automobiles ; locomotives, avions, bateaux), une offre chacun ; installer les automobiles → la galerie les montre */
        await p.evaluate(() => window.LCNDA_EXT.enquetePhotoGalleries.open('vehicles', { api: window.LCNDA_EXT.enquetePhoto.current.api() }));
        await p.waitForSelector(`${G} [data-epg-more-packs]`); await sleep(200);
        out.veBefore = await p.evaluate(g => { const box = document.querySelector(`${g} [data-epg-more-packs]`);
            return { ids: [...box.querySelectorAll('[data-gp-install]')].map(b => b.dataset.gpInstall), labels: [...box.querySelectorAll('[data-gp-install]')].map(b => b.textContent.trim()), hint: box.querySelector('small')?.textContent || '' }; }, G);
        await p.click(`${G} [data-gp-install="tv-vehicles_cars"]`);
        await p.waitForSelector(`${G} [data-epg-pk="tv-vehicles_cars"].is-on`, { timeout: 30000 });
        await p.waitForSelector(`${G} [data-epg-it]`); await sleep(200);
        out.veAfter = await p.evaluate(g => { const d = document.querySelector(g); return { on: d.querySelector('[data-epg-pk="tv-vehicles_cars"]').textContent, names: [...d.querySelectorAll('.epg-name')].map(b => b.textContent),
            whens: [...d.querySelectorAll('[data-epg-it]')].map(c => c.querySelector('.epg-when')?.textContent || ''), cats: [...d.querySelectorAll('[data-epg-cat]')].map(b => b.textContent.trim()) }; }, G);

        /* 🖼 deux tailles : tv-vehicles_other a des grandes images en ligne → la fenêtre du choix (les deux poids) ; grandes → installé en grand ;
         *  « ↔ Changer la taille » → petites ; tv-vehicles_cars (sans grandes en ligne) : installé tout de suite, badge « Petites images » */
        const CH = 'dialog[data-gp-choice="tv-vehicles_other"][open]';
        const readChoice = () => p.evaluate(s => { const d = document.querySelector(s); return { opts: [...d.querySelectorAll('[data-gp-taille-pick]')].map(b => ({ t: b.dataset.gpTaillePick, on: b.classList.contains('is-active'), txt: b.textContent.trim() })),
            seg: !!d.querySelector('.segmented'), hint: d.textContent }; }, CH);
        out.carsBadge = await p.evaluate(async g => { for (let i = 0; i < 40 && document.querySelector(`${g} [data-gp-taille="tv-vehicles_cars"]`)?.hidden !== false; i++) await new Promise(r => setTimeout(r, 50));
            const el = document.querySelector(`${g} [data-gp-taille="tv-vehicles_cars"]`); return { txt: el?.textContent || '', badge: !!el?.classList.contains('ui-badge'), sw: !!document.querySelector(`${g} [data-gp-switch="tv-vehicles_cars"]`) }; }, G);
        await p.click(`${G} [data-gp-install="tv-vehicles_other"]`);
        await p.waitForSelector(CH, { timeout: 15000 });
        out.ch1 = await readChoice();
        await p.click(`${CH} [data-gp-taille-pick="grand"]`); await p.click(`${CH} button[type=submit]`);
        await p.waitForSelector(`${G} [data-epg-pk="tv-vehicles_other"].is-on`, { timeout: 30000 })
            .catch(async e => { throw new Error(e.message + ' — ' + await p.evaluate(async () => [...document.querySelectorAll('.toast, [class*="toast"]')].map(t => t.textContent).join(' | ') + JSON.stringify(await window.LCNDA_APP.api('gp_dl_info')))); });
        out.big = await p.evaluate(async g => { for (let i = 0; i < 40 && document.querySelector(`${g} [data-gp-taille="tv-vehicles_other"]`)?.hidden !== false; i++) await new Promise(r => setTimeout(r, 50));
            const st = await window.LCNDA_APP.api('gp_status'); return { taille: st.packs['tv-vehicles_other']?.taille, carsTaille: st.packs['tv-vehicles_cars']?.taille, size: st.packs['tv-vehicles_other']?.size,
                badge: document.querySelector(`${g} [data-gp-taille="tv-vehicles_other"]`)?.textContent || '', names: [...document.querySelectorAll(`${g} .epg-name`)].map(b => b.textContent) }; }, G);
        out.bigFile = crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, 'grands-packs/tv-vehicles_other.json.gz'))).digest('hex');
        await p.click(`${G} [data-gp-switch="tv-vehicles_other"]`);
        await p.waitForSelector(CH, { timeout: 15000 });
        out.ch2 = await readChoice();
        await p.click(`${CH} button[type=submit]`);
        await p.evaluate(async () => { for (let i = 0; i < 100; i++) { if ((await window.LCNDA_APP.api('gp_status')).packs['tv-vehicles_other']?.taille === 'petit') return; await new Promise(r => setTimeout(r, 300)); } });
        out.small = await p.evaluate(async () => ({...(await window.LCNDA_APP.api("gp_status")).packs["tv-vehicles_other"], toasts: [...document.querySelectorAll(".toast, [class*=toast]")].map(t => t.textContent).join(" | ")}));
        out.smallFile = fs.readFileSync(path.join(dir, 'grands-packs/tv-vehicles_other.json.gz')).length;
        out.badSize = await p.evaluate(() => window.LCNDA_APP.api('gp_dl_start', {}, { method: 'POST', body: { id: 'tv-vehicles_other', taille: 'enorme' } }).then(r => JSON.stringify(r), e => 'refusé : ' + e.message));
        out.noBig = await p.evaluate(() => window.LCNDA_APP.api('gp_dl_start', {}, { method: 'POST', body: { id: 'tv-vehicles_cars', taille: 'grand' } }).then(r => JSON.stringify(r), e => 'refusé : ' + e.message));
        await p.evaluate(() => document.querySelectorAll('dialog[data-epg]').forEach(d => d.close()));

        /* 🚩 les packs des parties du monde : une offre chacun ; installer tv-flags_americas → ses lignes, sans doublon ; continent et pays */
        await p.evaluate(() => window.LCNDA_EXT.enquetePhotoGalleries.open('flags', { api: window.LCNDA_EXT.enquetePhoto.current.api() }));
        await p.waitForSelector(`${G} [data-epg-it]`); await sleep(200);
        out.amBefore = await p.evaluate(g => { const d = document.querySelector(g), box = d.querySelector('[data-epg-more-packs]');
            return { ids: [...(box?.querySelectorAll('[data-gp-install]') || [])].map(b => b.dataset.gpInstall), labels: [...(box?.querySelectorAll('[data-gp-install]') || [])].map(b => b.textContent.trim()),
                cards: d.querySelectorAll('[data-epg-it]').length, main: d.querySelector('[data-epg-pack] .epg-src')?.textContent || '' }; }, G);
        const namesNow = () => p.$$eval(`${G} .epg-name`, bs => bs.map(b => b.textContent));
        await p.click(`${G} [data-gp-install="tv-flags_americas"]`);
        await p.waitForSelector(`${G} [data-epg-pk="tv-flags_americas"].is-on`, { timeout: 30000 })
            .catch(async e => { throw new Error(e.message + ' — ' + await p.evaluate(async () => [...document.querySelectorAll('.toast, [class*="toast"]')].map(t => t.textContent).join(' | ') + JSON.stringify(await window.LCNDA_APP.api('gp_status')))); });
        await sleep(200);
        out.amAfter = await p.evaluate(g => { const d = document.querySelector(g); return { on: d.querySelector('[data-epg-pk="tv-flags_americas"]').textContent, left: d.querySelectorAll('[data-epg-more-packs] [data-gp-install]').length,
            installedDir: true, conts: [...d.querySelectorAll('[data-epg-where] option')].map(o => o.value).filter(v => v.startsWith('cont:')) }; }, G);
        out.amFile = fs.existsSync(path.join(dir, 'grands-packs/tv-flags_americas.json.gz'));
        await p.fill(`${G} [data-epg-q]`, 'roche-bleue'); await sleep(150);
        out.amRoche = await p.evaluate(g => [...document.querySelectorAll(`${g} [data-epg-it]`)].map(c => ({ name: c.querySelector('.epg-name').textContent, place: c.querySelector('.epg-place')?.textContent || '', when: c.querySelector('.epg-when')?.textContent || '' })), G);
        await p.fill(`${G} [data-epg-q]`, 'clairmont'); await sleep(150);
        out.amClair = await namesNow();
        await p.fill(`${G} [data-epg-q]`, 'drapeau'); await p.selectOption(`${G} [data-epg-where]`, 'cont:Amérique du Sud'); await sleep(150);
        out.amSouth = await namesNow();
        await p.selectOption(`${G} [data-epg-where]`, 'cont:Amérique du Nord'); await sleep(150);
        out.amNorth = await namesNow();
        await p.selectOption(`${G} [data-epg-where]`, 'cont:Europe'); await sleep(150);
        out.amEurope = await namesNow();
        await p.fill(`${G} [data-epg-q]`, ''); await p.click(`${G} [data-epg-cat="region"]`); await p.selectOption(`${G} [data-epg-where]`, 'cc:us'); await sleep(150);
        out.amUs = await namesNow();
        await p.selectOption(`${G} [data-epg-where]`, ''); await p.click(`${G} [data-epg-cat=""]`); await sleep(100);
        await p.click(`${G} [data-epg-it="fi-fr"]`); await p.click(`${G} [data-epg-vers]`); await p.waitForSelector(TL);
        out.amVfr = await readTl();
        await p.evaluate(s => document.querySelector(s).close(), TL);
        await p.evaluate(() => document.querySelectorAll('dialog[data-epg]').forEach(d => d.close()));

        /* une autre famille, pas installée : « 📦 Installer » et un état vide ; le choix d'une étape (filter = clé du groupe) */
        await p.evaluate(() => window.LCNDA_EXT.enquetePhotoGalleries.open('decorations', { api: window.LCNDA_EXT.enquetePhoto.current.api() }));
        await p.waitForSelector('dialog[data-epg="decorations"] [data-epg-offer]', { timeout: 10000 }); await sleep(300);
        out.deco = await p.evaluate(() => { const d = document.querySelector('dialog[data-epg="decorations"]'); return { offer: !!d.querySelector('[data-gp-install="tv-decorations"]'), empty: d.querySelector('[data-epg-grid]').textContent.trim().length > 0, cards: d.querySelectorAll('[data-epg-it]').length }; });
        await p.evaluate(() => document.querySelector('dialog[data-epg="decorations"]').close());
        out.families = await p.evaluate(() => window.LCNDA_EXT.enquetePhotoGalleries.families);
        await p.evaluate(() => window.LCNDA_EXT.enquetePhotoGalleries.open('flags', { filter: 'drapeaux', api: window.LCNDA_EXT.enquetePhoto.current.api() }));
        await sleep(600);
        out.stepOpen = await p.evaluate(() => document.querySelectorAll('dialog[data-epg="flags"][open]').length);
        await p.evaluate(() => document.querySelectorAll('dialog[data-epg]').forEach(d => d.close()));

        /* 390 px, sombre : rien ne déborde */
        await p.setViewportSize({ width: 390, height: 844 }); await p.emulateMedia({ colorScheme: 'dark' }); await sleep(300);
        await p.evaluate(() => window.LCNDA_EXT.enquetePhotoGalleries.open('flags', window.LCNDA_EXT.enquetePhoto.current.api()));
        await p.waitForSelector(`${G} [data-epg-it]`); await p.click(`${G} [data-epg-cat="historique"]`); await p.click(`${G} [data-epg-it]`); await p.click(`${G} [data-epg-cmp]`); await sleep(800);
        out.narrow = await p.evaluate(g => { const d = document.querySelector(g), bad = [...d.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1); }).map(e => e.className || e.tagName).slice(0, 5);
            return { page: document.documentElement.scrollWidth <= window.innerWidth, dlg: d.scrollWidth <= d.clientWidth + 1, bad }; }, G);
        await shot('gal-390.png');
        await p.evaluate(() => document.querySelectorAll('dialog[data-epg]').forEach(d => d.close()));
        out.narrowTl = [];
        for (const key of ['cc:fr', 'q:Q900005']) {
            await p.evaluate(k => window.LCNDA_EXT.enquetePhotoGalleries.openVersions(k, { api: window.LCNDA_EXT.enquetePhoto.current.api() }), key); await p.waitForSelector(TL); await sleep(300);
            out.narrowTl.push(await p.evaluate(s => { const d = document.querySelector(s), bad = [...d.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1); }).map(e => e.className || e.tagName).slice(0, 5);
                return { page: document.documentElement.scrollWidth <= window.innerWidth, dlg: d.scrollWidth <= d.clientWidth + 1, bad }; }, TL));
            if (key === 'cc:fr') await shot('gal-versions-390.png');
            await p.evaluate(s => document.querySelector(s).close(), TL);
        }
        await p.evaluate(() => window.LCNDA_EXT.enquetePhotoGalleries.openHub(window.LCNDA_EXT.enquetePhoto.current.api())); await sleep(400);
        out.hub = await p.evaluate(() => ({ tiles: document.querySelectorAll('dialog[open] [data-epg-fam]').length, over: document.documentElement.scrollWidth > window.innerWidth }));
        await p.evaluate(() => document.querySelectorAll('dialog[open]:not(.ep-dlg)').forEach(d => d.close()));

        /* mode consultation : on regarde ; ni « 📦 Installer » ni « ＋ Indice » */
        await p.setViewportSize({ width: 1280, height: 900 });
        await p.evaluate(() => { document.body.classList.add('is-kiosk'); window.LCNDA_EXT.enquetePhotoGalleries.open('decorations', window.LCNDA_EXT.enquetePhoto.current.api()); });
        await p.waitForSelector('dialog[data-epg="decorations"] [data-epg-offer]'); await sleep(200);
        out.kioskDeco = await p.evaluate(() => ({ install: !!document.querySelector('dialog[data-epg="decorations"] [data-gp-install]'), note: document.querySelector('dialog[data-epg="decorations"] [data-epg-offer]').textContent }));
        await p.evaluate(() => document.querySelectorAll('dialog[data-epg]').forEach(d => d.close()));
        await p.evaluate(() => window.LCNDA_EXT.enquetePhotoGalleries.open('flags', window.LCNDA_EXT.enquetePhoto.current.api()));
        await p.waitForSelector(`${G} [data-epg-it]`); await p.click(`${G} [data-epg-it]`); await sleep(200);
        out.kioskFlags = await p.evaluate(g => ({ clue: !!document.querySelector(`${g} [data-epg-clue]`), cmp: !!document.querySelector(`${g} [data-epg-cmp]`), remove: !!document.querySelector(`${g} [data-gp-remove]`) }), G);
        await p.evaluate(() => window.LCNDA_EXT.enquetePhotoGalleries.openVersions('q:Q900005', { api: window.LCNDA_EXT.enquetePhoto.current.api() })); await p.waitForSelector(TL);
        out.kioskTl = await p.evaluate(s => ({ n: document.querySelectorAll(`${s} [data-epg-v]`).length, clue: !!document.querySelector(`${s} [data-epg-vclue]`) }), TL);
        await p.evaluate(s => document.querySelector(s).close(), TL);
        out.errs = errs;
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
}

(async () => {
    const G = loadModule();
    const results = [];
    const t = (name, fn) => { try { fn(); results.push(['✓', name]); } catch (e) { results.push(['✗', name, e.message]); } };
    t('les rendus : photo ancienne (orthochromatique) → un rouge pur plus sombre qu’un bleu pur ; noir et blanc (panchromatique) → l’inverse ; couleur inchangée', () => {
        const [r] = G.tone(255, 0, 0, 'ortho'), [b] = G.tone(0, 0, 255, 'ortho'); assert.ok(r < 30 && b > 200 && r < b, `${r} ${b}`);
        const [r2] = G.tone(255, 0, 0, 'bw'), [b2] = G.tone(0, 0, 255, 'bw'); assert.ok(r2 > b2, `${r2} ${b2}`);
        assert.deepEqual(G.tone(12, 34, 56, 'color'), [12, 34, 56]); assert.deepEqual(G.tone(255, 255, 255, 'ortho'), [255, 255, 255]);
    });
    t('les familles : celles des étapes guidées (heritage-enquete-photo-guides.js) existent toutes ; les mêmes que le fabricant ; les alias mènent au bon pack', () => {
        const guides = fs.readFileSync(path.join(appRoot, 'assets/js/heritage-enquete-photo-guides.js'), 'utf8');
        const used = [...new Set([...guides.matchAll(/'[a-z]+\.[a-z]+': '([a-z]+)'/g)].map(m => m[1]))];
        assert.ok(used.length >= 10, used.join(','));
        for (const k of used) assert.ok(G.families.includes(k), `famille manquante : ${k}`);
        const py = spawnSync('python3', ['-I', '-c', 'import sys,json; sys.path.insert(0, "scripts/telech-v"); import build_galeries as b; print(json.dumps({"keys": list(b.FAMILIES), "ok": [b.lic_ok(x) for x in ["Public domain", "CC0", "CC BY 4.0", "CC BY-SA 3.0", "CC BY-SA 3.0 de", "PD-old", "CC BY-NC 2.0", "CC BY-NC-SA 4.0", "CC BY-ND 4.0", "GFDL", "Fair use", "All rights reserved", ""]]}))'], { cwd: appRoot, encoding: 'utf8' });
        assert.equal(py.status, 0, py.stderr);
        const j = JSON.parse(py.stdout);
        // le fabricant : les familles de la galerie + les packs en plus (🚩 un par partie du monde : FLAG_PACKS ; 🚲 automobiles, trains-avions-bateaux :
        //   VEHICLE_PACKS) ; le workflow : les mêmes (matrice et liste admise)
        const morePacks = G.KEYS.flatMap(k => G.FAMILIES[k].more || []);
        assert.deepEqual(morePacks.map(m => m.key).sort(), [...G.FLAG_PACKS, ...G.VEHICLE_PACKS].map(m => m.key).sort(), 'seuls les drapeaux et les véhicules ont des packs en plus');
        assert.deepEqual([...j.keys].sort(), [...G.KEYS, ...morePacks.map(m => m.key)].sort());
        assert.ok(G.FLAG_PACKS.length >= 5 && G.FLAG_PACKS.every(m => /^flags_[a-z]+(_[a-z]+)?$/.test(m.key) && m.id === 'tv-' + m.key), JSON.stringify(G.FLAG_PACKS));
        assert.deepEqual(G.packsOf('drapeaux'), ['tv-flags', ...G.FLAG_PACKS.map(m => m.id)]); assert.deepEqual(G.packsOf('arms'), ['tv-arms']);
        const wf = spawnSync('python3', ['-I', '-c', 'import yaml,json; d=yaml.safe_load(open(".github/workflows/telech-v.yml")); print(json.dumps({"m": d["jobs"]["galerie"]["strategy"]["matrix"]["famille"], "p": d["jobs"]["galerie"]["strategy"]["max-parallel"], "run": d["jobs"]["plan"]["steps"][0]["run"]}))'], { cwd: appRoot, encoding: 'utf8' });
        assert.equal(wf.status, 0, wf.stderr);
        const w = JSON.parse(wf.stdout), all = (w.run.match(/ALL="([^"]+)"/) || [])[1] || '';
        assert.deepEqual([...w.m].sort(), [...j.keys].sort()); assert.deepEqual(all.split(' ').sort(), [...j.keys].sort()); assert.equal(w.p, 2);
        assert.match(w.run, /\[!a-z_\\ \]/, 'le tiret bas est admis dans la liste des familles');
        assert.deepEqual(j.ok, [true, true, true, true, true, true, false, false, false, false, false, false, false]);
        assert.equal(G.packOf('drapeaux'), 'tv-flags'); assert.equal(G.packOf('insignes'), 'tv-decorations'); assert.equal(G.keyOf('inconnu'), '');
    });
    t('🚲 les véhicules : trois packs (route, automobiles, trains-avions-bateaux), chaque sorte du fabricant a son nom dans la galerie, noms et tailles des packs connus', () => {
        assert.deepEqual(G.packsOf('vehicules'), ['tv-vehicles', 'tv-vehicles_cars', 'tv-vehicles_other']); assert.deepEqual(G.packsOf('automobiles'), G.packsOf('vehicles'));
        assert.ok(G.VEHICLE_PACKS.every(m => /^vehicles_[a-z]{2,8}$/.test(m.key) && m.id === 'tv-' + m.key && m.label && /^tv-[a-z]+(_[a-z]{2,8}){0,2}$/.test(m.id)), JSON.stringify(G.VEHICLE_PACKS));
        const py = spawnSync('python3', ['-I', '-c', 'import sys,json; sys.path.insert(0, "scripts/telech-v"); import build_galeries as b; print(json.dumps({k: sorted({c for c, _ in v["parts"]}) for k, v in b.FAMILIES.items() if not k.startswith("flags")}))'], { cwd: appRoot, encoding: 'utf8' });
        assert.equal(py.status, 0, py.stderr);
        const cats = JSON.parse(py.stdout);
        // chaque sorte fabriquée a un nom dans sa galerie (un pack en plus : dans la galerie qui le réunit)
        const famOf = k => G.KEYS.find(f => f === k || (G.FAMILIES[f].more || []).some(m => m.key === k));
        for (const [k, list] of Object.entries(cats)) { const f = famOf(k); assert.ok(f, k); for (const c of list) assert.ok(G.FAMILIES[f].cats[c], `${k} : sorte « ${c} » sans nom dans la galerie ${f}`); }
        assert.deepEqual(cats.vehicles_cars, ['auto']); assert.deepEqual(cats.vehicles_other, ['avion', 'bateau', 'train']);
        for (const c of ['moto', 'camion', 'bus', 'tracteur', 'tram', 'velo', 'attelage']) assert.ok(cats.vehicles.includes(c), c);
        assert.ok(!cats.vehicles.includes('auto'), 'les automobiles sont dans leur pack');
        for (const c of ['ecrire', 'horloge', 'appareil']) assert.ok(cats.household.includes(c), c);
        // le fabricant : les modèles jusqu'en 1990, triés après coup (rien d'inventé : sans date, pas de « pas avant »)
        const k2 = spawnSync('python3', ['-I', '-c', 'import sys,json; sys.path.insert(0, "scripts/telech-v"); import build_galeries as b; q = b.FAMILIES["vehicles_cars"]["parts"][0][1]; o = b.FAMILIES["vehicles_other"]["parts"][0][1]; ' +
            'B = lambda **kw: {k: {"value": v} for k, v in kw.items()}; ' +
            'print(json.dumps([q.keep(B(**{"from": "1955-01-01T00:00:00Z"})), q.keep(B(**{"from": "1995-01-01T00:00:00Z"})), q.keep(B()), q.keep(B(mf="2003-01-01T00:00:00Z")), q.keep(B(mf="1810-01-01T00:00:00Z")), o.keep(B()), o.keep(B(**{"from": "1930-01-01T00:00:00Z"})), q.pre(B(**{"from": "1999-01-01T00:00:00Z"})), "LIMIT" in q.core and "FILTER" not in q.core]))'], { cwd: appRoot, encoding: 'utf8' });
        assert.equal(k2.status, 0, k2.stderr);
        assert.deepEqual(JSON.parse(k2.stdout), [true, false, true, false, true, false, true, false, true]);
        // les noms et les tailles des packs (📦 grands packs)
        const gp = fs.readFileSync(path.join(appRoot, 'assets/js/app-grands-packs.js'), 'utf8');
        for (const m of G.VEHICLE_PACKS) { assert.ok(gp.includes(`'${m.id}': '`), `nom de ${m.id}`); assert.match(gp, new RegExp(`'${m.id}': \\d`), `taille de ${m.id}`); }
        const GP = require('../scripts/grands-packs.js');
        for (const m of G.VEHICLE_PACKS) assert.equal(GP.isBig('v', `${m.id}.json.gz`, 10), true, m.id);
        assert.match(fs.readFileSync(path.join(appRoot, 'lib/grands_packs_route.php'), 'utf8'), /GP_ID_RE = '\/\^t\[kluvwy\]-\[a-z\]\+\(_\[a-z\]\{2,8\}\)\{0,2\}\$\/'/, 'le même motif côté serveur');
        assert.ok(gp.includes('const ID_RE = /^t[kluvwy]-[a-z]+(_[a-z]{2,8}){0,2}$/;'), 'le même motif côté app'); // lot W : 🏘 les communes du monde (tw-communes_de)
    });
    t('les packs du lot V ne sont jamais livrés : scripts/grands-packs.js les range tous dans la version ; les drapeaux des pays sont livrés (MIT, LICENSE lue)', () => {
        const GP = require('../scripts/grands-packs.js');
        assert.equal(GP.isBig('v', 'tv-flags.json.gz', 10), true); assert.equal(GP.isBig('v', 'tk-langues.json.gz', 10), false); assert.equal(GP.isBig('k', 'tv-flags.json.gz', 10), false);
        for (const m of G.FLAG_PACKS) assert.equal(GP.isBig('v', `${m.id}.json.gz`, 10), true, m.id); // tv-flags_europe_west… : aussi dans la version
        assert.match(fs.readFileSync(path.join(appRoot, 'assets/vendor/flag-icons/LICENSE'), 'utf8'), /The MIT License/);
        const list = JSON.parse(fs.readFileSync(path.join(appRoot, 'assets/vendor/flag-icons/countries.json'), 'utf8'));
        assert.ok(list.length > 250 && list.every(([c]) => fs.existsSync(path.join(appRoot, `assets/vendor/flag-icons/4x3/${c}.svg`))));
        const size = fs.readdirSync(path.join(appRoot, 'assets/vendor/flag-icons/4x3')).reduce((n, f) => n + fs.statSync(path.join(appRoot, 'assets/vendor/flag-icons/4x3', f)).size, 0);
        assert.ok(size < 3e6, `${size}`);
        for (const f of fs.readdirSync(path.join(appRoot, 'assets/vendor/flag-icons/4x3'))) assert.doesNotMatch(fs.readFileSync(path.join(appRoot, 'assets/vendor/flag-icons/4x3', f), 'utf8'), /<script|javascript:/i, f);
        assert.ok(!fs.readdirSync(path.join(appRoot, 'assets/data')).some(f => /^tv-/.test(f)), 'aucun tv-* livré');
    });

    t('🖼 deux tailles : le fabricant (TV_TAILLE=grand ou --grand → vignettes de 330 px, tv-<famille>-grand.json.gz ; une vignette trop lourde → celle de 120 px) ; scripts/grands-packs.js range les grandes dans « variants » sans rien perdre ; le workflow sait fabriquer les deux', () => {
        const code = 'import sys,json; sys.path.insert(0, "scripts/telech-v"); import build_galeries as b; ' +
            'calls = []; b._img = lambda u, a: (calls.append(u), b"\\xff\\xd8" + b"0" * (300 * 1024 if "/330px-" in u else 2000))[1]; b._speed_up = lambda: None; ' +
            'info = {"mime": "image/jpeg", "size": 5000000, "url": "https://upload.wikimedia.org/wikipedia/commons/a/ab/X.jpg", "thumb": "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/X.jpg/%dpx-X.jpg" % b.THUMB}; ' +
            'd = b.image_data(info); print(json.dumps({"t": b.TAILLE, "thumb": b.THUMB, "sfx": b.SUFFIX, "svg": b.SVG_MAX, "raster": b.RASTER_MAX, "calls": calls, "len": len(d or "")}))';
        const run = (env, args = []) => { const r = spawnSync('python3', ['-I', '-c', code, ...args], { cwd: appRoot, encoding: 'utf8', env: { ...process.env, TV_IMAGES: '', TV_TAILLE: '', ...env } }); assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout); };
        const small = run({}), big = run({ TV_TAILLE: 'grand' }), big2 = run({}, ['--grand']);
        assert.deepEqual([small.t, small.thumb, small.sfx, small.svg, small.raster], ['petit', 120, '', 12 * 1024, 24 * 1024]);
        assert.deepEqual(small.calls, ['https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/X.jpg/120px-X.jpg']); assert.ok(small.len > 2000);
        assert.deepEqual([big.t, big.thumb, big.sfx], ['grand', 330, '-grand']); assert.ok(big.svg > small.svg && big.raster > small.raster);
        // 330 px trop lourde (300 Ko, inventée) : la vignette standard de 120 px à la place (rien d'autre n'est demandé)
        assert.deepEqual(big.calls, ['https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/X.jpg/330px-X.jpg', 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/X.jpg/120px-X.jpg']); assert.ok(big.len > 2000);
        assert.equal(big2.t, 'grand');
        // scripts/grands-packs.js v : les grandes d'abord, puis les petites refaites → la ligne garde « variants » ; et l'inverse
        const GP = require('../scripts/grands-packs.js');
        assert.deepEqual(GP.variantOf('v', 'tv-vehicles_cars-grand.json.gz'), { id: 'tv-vehicles_cars', taille: 'grand' }); assert.equal(GP.variantOf('v', 'tv-flags.json.gz'), null); assert.equal(GP.variantOf('k', 'tv-flags-grand.json.gz'), null);
        assert.equal(GP.isBig('v', 'tv-flags-grand.json.gz', 10), false, 'jamais pris pour un pack à lui seul');
        const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-gpv-')), src = path.join(tmp, 'src'), outDir = path.join(tmp, 'out'); fs.mkdirSync(src);
        const pk = (n, taille) => zlib.gzipSync(Buffer.from(JSON.stringify({ built: '2026-12-03', licence: 'CC0', source: 'essai', rows: Array.from({ length: n }, (_, i) => ['Q' + (900500 + i)]), imgs: {}, taille })));
        const runGp = () => { const r = spawnSync(process.execPath, [path.join(appRoot, 'scripts/grands-packs.js'), 'v', outDir], { encoding: 'utf8', env: { ...process.env, LCNDA_GP_SRC: src } }); assert.equal(r.status, 0, r.stderr); return JSON.parse(fs.readFileSync(path.join(outDir, 'telech-v-manifest.json'), 'utf8')); };
        fs.writeFileSync(path.join(src, 'tv-arms.json.gz'), pk(2, 'petit')); fs.writeFileSync(path.join(src, 'tv-arms-grand.json.gz'), pk(2, 'grand'));
        let m = runGp();
        assert.equal(m.packs['tv-arms'].name, 'tv-arms.json.gz'); assert.equal(m.packs['tv-arms'].variants.grand.name, 'tv-arms-grand.json.gz'); assert.equal(m.packs['tv-arms'].variants.grand.rows, 2);
        assert.ok(fs.existsSync(path.join(outDir, 'tv-arms-grand.json.gz')) && !fs.existsSync(path.join(src, 'tv-arms-grand.json.gz')));
        fs.writeFileSync(path.join(src, 'tv-arms.json.gz'), pk(3, 'petit')); m = runGp(); // les petites refaites seules
        assert.equal(m.packs['tv-arms'].rows, 3); assert.equal(m.packs['tv-arms'].variants.grand.rows, 2);
        fs.writeFileSync(path.join(src, 'tv-arms-grand.json.gz'), pk(4, 'grand')); m = runGp(); // les grandes refaites seules
        assert.equal(m.packs['tv-arms'].rows, 3); assert.equal(m.packs['tv-arms'].name, 'tv-arms.json.gz'); assert.equal(m.packs['tv-arms'].variants.grand.rows, 4);
        fs.rmSync(tmp, { recursive: true, force: true });
        // le workflow : une entrée « taille » (petites, grandes, les deux), la matrice par taille, le fichier et l'artefact « -grand »
        const wf = spawnSync('python3', ['-I', '-c', 'import yaml,json; d=yaml.safe_load(open(".github/workflows/telech-v.yml")); g=d["jobs"]["galerie"]; print(json.dumps({"in": d[True]["workflow_dispatch"]["inputs"]["taille"], "m": g["strategy"]["matrix"]["taille"], "steps": json.dumps(g["steps"], ensure_ascii=False), "ua": g["env"]["TL_UA_CONTACT"]}))'], { cwd: appRoot, encoding: 'utf8' });
        assert.equal(wf.status, 0, wf.stderr);
        const w = JSON.parse(wf.stdout);
        assert.deepEqual(w.in.options, ['petites', 'grandes', 'les deux']); assert.equal(w.in.default, 'petites'); assert.deepEqual(w.m, ['petites', 'grandes']);
        assert.match(w.steps, /TV_TAILLE=grand/); assert.match(w.steps, /tv-\$\{\{ matrix\.famille \}\}\$\{\{ env\.SFX \}\}\.json\.gz/); assert.match(w.ua, /github\.repository/);
    });

    const out = {};
    if (!chromium) results.push(['–', 'navigateur : playwright absent, partie sautée']);
    else {
        try { await browserPart(out); } catch (e) { results.push(['✗', 'navigateur', e.stack || e.message]); }
        const b = (name, fn) => t(name, fn);
        b('🚩 Drapeaux ouvre la galerie ; sans rien installer : les drapeaux des pays (livrés), et « 📦 Installer » pour le reste', () => {
            assert.equal(out.before.fam, 'flags'); assert.ok(out.before.cards >= 100, String(out.before.cards)); assert.match(out.before.total, /Voir plus/);
            assert.equal(out.before.offer, true); assert.equal(out.before.france, true); assert.equal(out.before.frSrc, 'assets/vendor/flag-icons/4x3/fr.svg');
        });
        b('📦 installer le pack : rangé dans le dossier des données (pas dans l’app) ; la galerie se recharge avec les drapeaux d’autrefois', () => {
            assert.equal(out.status, 4); assert.equal(out.installedDir, true); assert.equal(out.notShipped, true); assert.match(out.installedLine, /Pack installé/);
            assert.ok(['pays', 'region', 'ville', 'historique'].every(c => out.cats.includes(c)), out.cats.join(','));
        });
        b('sortes, recherche et pays : Historiques → Valombre (1814–1830) ; « clairmont » ; Régions + France → Pré-Vert', () => {
            assert.deepEqual(out.hist, ['Drapeau de Valombre']); assert.equal(out.histWhen, '1814–1830');
            assert.deepEqual(out.search, ['Drapeau de Clairmont']); assert.deepEqual(out.region, ['Bannière de Pré-Vert']);
        });
        b('Couleur / Noir et blanc / Comme sur une photo ancienne : le rendu change (filtre de la grille, pixels du canevas : rouge plus sombre que bleu en ancienne)', () => {
            assert.equal(out.fColor, ''); assert.match(out.fBw, /epg-bw/); assert.match(out.fOrtho, /epg-ortho/); assert.equal(out.why, true);
            assert.ok(out.pixels.ortho[0] < out.pixels.ortho[1], JSON.stringify(out.pixels)); assert.ok(out.pixels.bw[0] > out.pixels.bw[1], JSON.stringify(out.pixels)); assert.deepEqual(out.pixels.color, [255, 0]);
        });
        b('⚖ comparer : le morceau découpé de la photo (rouge) et le drapeau, côte à côte, dans le même rendu ; licence, auteur et liens ↗', () => {
            const { photo, ref, refWhite, size } = out.cmpOrtho;
            assert.ok(photo[0] < 30 && photo[0] === photo[1] && photo[1] === photo[2], JSON.stringify(out.cmpOrtho)); // rouge → presque noir, en gris
            assert.ok(ref[0] < 30 && refWhite[0] > 240, JSON.stringify(out.cmpOrtho)); assert.ok(size[0] < size[1] * 2, 'seulement le morceau découpé (pas toute la photo, 2:1)');
            assert.ok(out.cmpColor.photo[0] > 240 && out.cmpColor.photo[2] < 20, JSON.stringify(out.cmpColor));
            assert.match(out.attr.t, /Atelier fictif/); assert.match(out.attr.t, /Public domain/);
            assert.ok(out.attr.links.some(u => /commons\.wikimedia\.org\/wiki\/File:Flag_of_Valombre/.test(u)) && out.attr.links.some(u => /wikidata\.org\/wiki\/Q900001/.test(u)), out.attr.links.join(' '));
        });
        b('＋ Indice : « Supposé », « drapeau ressemblant : …, en usage 1814–1830 », pas avant 1814, pas après 1830', () => {
            assert.match(out.clueForm.text, /^Drapeau ressemblant : Drapeau de Valombre, en usage 1814–1830$/); assert.equal(out.clueForm.from, '1814'); assert.equal(out.clueForm.to, '1830');
            assert.ok(out.clue, 'indice enregistré'); assert.equal(out.clue[1], 'supposed'); assert.equal(out.clue[2], 1814); assert.equal(out.clue[3], 1830);
        });
        b('une autre famille pas installée (décorations) : « 📦 Installer » et un état vide ; open(famille, {filter, api}) des étapes ; toutes les familles annoncées', () => {
            assert.equal(out.deco.offer, true); assert.equal(out.deco.cards, 0); assert.equal(out.deco.empty, true);
            assert.equal(out.stepOpen, 1); assert.ok(out.families.length >= 12 && out.families.includes('stamps') && out.families.includes('flags'));
        });
        b('390 px, sombre : la galerie, le détail et la comparaison ne débordent pas ; les galeries (15 tuiles, avec 🏡 les maisons et 🚘 les plaques)', () => {
            assert.equal(out.narrow.page, true); assert.equal(out.narrow.dlg, true, JSON.stringify(out.narrow)); assert.deepEqual(out.narrow.bad, []);
            assert.equal(out.hub.tiles, 15); assert.equal(out.hub.over, false); // 15 : une galerie de plus (🚘 plaques d'immatriculation, tv-plates)
        });
        b('mode consultation : on regarde et on compare ; ni « 📦 Installer », ni ＋ Indice, ni 🗑', () => {
            assert.equal(out.kioskDeco.install, false); assert.match(out.kioskDeco.note, /Mode consultation/);
            assert.equal(out.kioskFlags.clue, false); assert.equal(out.kioskFlags.cmp, true); assert.equal(out.kioskFlags.remove, false);
        });
        const yearsOf = w => w.split('–').map(x => (x === '…' ? null : Number(x)));
        b('🕘 sans pack : badge « N versions » sur la France (pas sur toutes les cartes), « Toutes les versions (N) », la frise de la plus ancienne à la plus récente (« 1830–1958 », « 2020–… »)', () => {
            const N = out.vIndex.v.length; assert.ok(N >= 3, String(N));
            assert.equal(out.vBadges.fr, `🕘 ${N} versions`); assert.ok(out.vBadges.n > 10 && out.vBadges.n < out.vBadges.cards, JSON.stringify(out.vBadges));
            assert.equal(out.vBtn, `🕘 Toutes les versions (${N})`);
            assert.equal(out.vFr.key, 'cc:fr'); assert.match(out.vFr.title, /France/); assert.equal(out.vFr.items.length, N);
            assert.deepEqual(out.vFr.items.map(x => x.i), out.vFr.items.map((_, i) => i + 1));
            const firsts = out.vFr.items.map(x => yearsOf(x.when)[0] ?? yearsOf(x.when)[1]); assert.deepEqual(firsts, [...firsts].sort((a, b) => a - b), 'de la plus ancienne à la plus récente');
            assert.deepEqual(out.vFr.items.map(x => x.when), out.vIndex.v.map(([f, t]) => (f != null && t != null ? `${f}–${t}` : f != null ? `${f}–…` : `…–${t}`)));
            assert.ok(out.vFr.items.some(x => x.when === '1830–1958'), 'la version 1830–1958'); assert.equal(out.vFr.items.at(-1).when, '2020–…');
            assert.match(out.vFr.items[0].text, /version 1 sur \d+/);
        });
        b('🕘 sans pack : une place vide avec « ↗ Voir sur Wikimedia Commons » (adresse du fichier) ; la version d’aujourd’hui : le drapeau livré ; la phrase sur les nuances', () => {
            const ph = out.vFr.items.filter(x => x.ph); assert.equal(ph.length, out.vFr.items.length - 1);
            const v1815 = out.vFr.items.find(x => x.when === '1815–1830'); assert.ok(v1815 && v1815.ph && !v1815.img, JSON.stringify(v1815));
            assert.match(v1815.phText, /↗ Voir sur Wikimedia Commons/); assert.equal(v1815.phLink, 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent('Flag_of_France_(1814–1830).svg'));
            assert.ok(ph.every(x => /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(x.phLink)));
            assert.equal(out.vFr.items.at(-1).img, 'assets/vendor/flag-icons/4x3/fr.svg'); assert.ok(out.vFr.items.at(-1).links.includes('https://www.wikidata.org/wiki/Q142'));
            assert.match(out.vFr.shade, /changement de nuance/); assert.match(out.vFr.hint, /pack des drapeaux/);
        });
        b('🕘 avec le pack : l’image d’une ancienne version (même nom de fichier Commons) ; Brumecourt : 3 versions, dans l’ordre, la dépréciée signalée, ↗ Commons et ↗ Wikidata', () => {
            const v = out.vFrPack.items.find(x => x.when === '1790–1794'); assert.ok(v && !v.ph && /^data:image\/svg\+xml;base64,/.test(v.img), JSON.stringify(v)); assert.match(v.text, /Atelier fictif/);
            assert.ok(v.links.some(h => /commons\.wikimedia\.org\/wiki\/File:Flag_of_France_\(1790%E2%80%931794\)\.svg/.test(h)), v.links.join(' '));
            assert.equal(out.vFrPack.items.find(x => x.when === '1815–1830').ph, true, 'pas dans le pack : toujours la place vide');
            assert.deepEqual(out.vBrBadges, ['🕘 3 versions', '🕘 3 versions', '🕘 3 versions']);
            assert.equal(out.vBr.key, 'q:Q900005'); assert.deepEqual(out.vBr.items.map(x => x.when), ['1600–1700', '1700–1789', '1960–…']);
            assert.ok(out.vBr.items.every(x => /^data:image\/svg\+xml;base64,/.test(x.img) && !x.ph));
            assert.deepEqual(out.vBr.items.map(x => x.dep), [false, true, false]); assert.match(out.vBr.items[1].text, /déprécié/);
            assert.ok(out.vBr.items.every(x => x.links.includes('https://www.wikidata.org/wiki/Q900005') && x.links.some(h => /Flag_of_Brumecourt/.test(h))));
        });
        b('🕘 la frise suit les rendus : Noir et blanc / Comme sur une photo ancienne (filtres de la galerie), et l’explication', () => {
            assert.ok(out.vBrBw.every(f => /epg-bw/.test(f)), out.vBrBw.join()); assert.ok(out.vBrOrtho.every(f => /epg-ortho/.test(f))); assert.equal(out.vBrWhy, true);
        });
        b('🕘 ＋ Indice depuis une version : pas avant 1600, pas après 1700, « Supposé » ; la galerie et la frise se ferment', () => {
            assert.equal(out.vClueForm.text, 'Drapeau ressemblant : Drapeau de Brumecourt, en usage 1600–1700'); assert.equal(out.vClueForm.from, '1600'); assert.equal(out.vClueForm.to, '1700'); assert.equal(out.vClueForm.galOpen, 0);
            assert.ok(out.vClue, 'indice enregistré'); assert.equal(out.vClue[1], 'supposed'); assert.equal(out.vClue[2], 1600); assert.equal(out.vClue[3], 1700);
        });
        b('🕘 390 px, sombre : la frise ne déborde pas (France, Brumecourt) ; mode consultation : la frise se lit, sans ＋ Indice', () => {
            for (const n of out.narrowTl) { assert.equal(n.page, true); assert.equal(n.dlg, true, JSON.stringify(n)); assert.deepEqual(n.bad, []); }
            assert.equal(out.narrowTl.length, 2); assert.equal(out.kioskTl.n, 3); assert.equal(out.kioskTl.clue, false);
        });
        b('🚲 véhicules : une offre par pack en plus (automobiles, locomotives-avions-bateaux) ; les automobiles installées rejoignent la galerie, datées seulement quand Wikidata le dit', () => {
            assert.deepEqual(out.veBefore.ids, ['tv-vehicles_cars', 'tv-vehicles_other']);
            assert.ok(out.veBefore.labels.includes('📦 Installer : Automobiles (modèles jusqu’en 1990) (≈ 47 Mo)'), out.veBefore.labels.join(' | '));
            assert.ok(out.veBefore.labels.some(l => /^📦 Installer : Locomotives, avions et bateaux \(≈ \d+ Mo\)$/.test(l)), out.veBefore.labels.join(' | '));
            assert.match(out.veBefore.hint, /Plus de véhicules/);
            assert.match(out.veAfter.on, /Automobiles \(modèles jusqu’en 1990\) · 2 images/);
            assert.deepEqual([...out.veAfter.names].sort(), ['Brumecourt Cabriolet', 'Valombre Torpédo 12 CV']);
            assert.ok(out.veAfter.whens.includes('1925–1931') && out.veAfter.whens.includes(''), out.veAfter.whens.join(','));
        });
        b('🖼 deux tailles d’images : la fenêtre du choix (petites / grandes, avec leur poids du sommaire) ; grandes installées (le fichier des grandes, sous le même nom) ; ↔ Changer la taille → petites ; sans grandes en ligne : tout de suite, en petites', () => {
            assert.deepEqual(out.carsBadge, { txt: 'Petites images', badge: true, sw: true });
            assert.equal(out.ch1.seg, true); assert.deepEqual(out.ch1.opts.map(o => [o.t, o.on]), [['petit', true], ['grand', false]]);
            const ko = n => `${Math.max(1, Math.round(n / 1e3))} Ko`;
            assert.match(out.ch1.opts[0].txt, new RegExp(`^Petites images · ${ko(out.otherSizes.petit)}$`)); assert.match(out.ch1.opts[1].txt, new RegExp(`^Grandes images · ${ko(out.otherSizes.grand)}$`));
            assert.match(out.ch1.hint, /4 à 5 fois plus lourd/);
            assert.equal(out.big.taille, 'grand'); assert.equal(out.big.carsTaille, 'petit'); assert.equal(out.big.size, out.otherSizes.grand); assert.equal(out.bigFile, out.otherSizes.grandSha);
            assert.equal(out.big.badge, 'Grandes images'); assert.ok(out.big.names.includes('Locomotive Valombre 230'), out.big.names.join(','));
            assert.deepEqual(out.ch2.opts.map(o => [o.t, o.on]), [['petit', true], ['grand', false]]); assert.match(out.ch2.opts[1].txt, /· installé$/);
            assert.equal(out.small.taille, 'petit', JSON.stringify(out.small)); assert.equal(out.smallFile, out.otherSizes.petit);
            assert.match(out.badSize, /refusé|error/i); assert.match(out.noBig, /refusé|error|pas encore en ligne/i);
        });
        b('🚩 packs des parties du monde : une offre chacun (« 📦 Installer les drapeaux des Amériques (≈ 54 Mo) »…) ; tv-flags_americas installé → ses lignes, sans doublon, continent et pays ; la frise trouve l’image d’une ancienne version de la France dans ce pack', () => {
            const ids = loadModule().FLAG_PACKS.map(m => m.id);
            assert.deepEqual(out.amBefore.ids, ids); assert.ok(out.amBefore.labels.includes('📦 Installer les drapeaux des Amériques (≈ 54 Mo)'), out.amBefore.labels.join(' | '));
            assert.ok(out.amBefore.labels.some(l => /^📦 Installer les drapeaux d’Europe de l’Ouest \(≈ \d+ Mo\)$/.test(l)), out.amBefore.labels.join(' | '));
            assert.match(out.amBefore.main, /Pack installé · 7 images/);
            assert.match(out.amAfter.on, /Drapeaux des Amériques · 2 images/); assert.equal(out.amAfter.left, ids.length - 1); assert.equal(out.amFile, true);
            assert.ok(['cont:Amérique du Nord', 'cont:Amérique du Sud', 'cont:Europe'].every(c => out.amAfter.conts.includes(c)), out.amAfter.conts.join(','));
            assert.deepEqual(out.amRoche, [{ name: 'Drapeau du comté de Roche-Bleue', place: 'État de Nouvelle-Aurore', when: '1850–…' }]);
            assert.deepEqual(out.amClair, ['Drapeau de Clairmont'], 'même élément, même fichier : une seule carte');
            assert.deepEqual(out.amSouth, ['Drapeau de Pinheiro-Claro']); assert.deepEqual(out.amNorth, ['Drapeau du comté de Roche-Bleue']);
            assert.ok(out.amEurope.includes('Drapeau de Valombre') && out.amEurope.includes('Drapeau de Clairmont') && !out.amEurope.includes('Drapeau de Pinheiro-Claro'), out.amEurope.join(','));
            assert.deepEqual(out.amUs, ['Drapeau du comté de Roche-Bleue']);
            const v = out.amVfr.items.find(x => x.when === '1815–1830'); assert.ok(v && !v.ph && /^data:image\/svg\+xml;base64,/.test(v.img), JSON.stringify(v));
        });
        b('aucune erreur JS', () => assert.deepEqual(out.errs, []));
    }
    for (const r of results) console.log(r[0], r[1], r[2] ? '\n   ' + r[2] : '');
    const bad = results.filter(r => r[0] === '✗').length;
    console.log(`\n${results.filter(r => r[0] === '✓').length} réussi(s), ${bad} raté(s)`);
    process.exit(bad ? 1 : 0);
})();
