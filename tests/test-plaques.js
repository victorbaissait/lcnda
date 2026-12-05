'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🚘 Lire une plaque, ⚓ une coque, ✈ un avion (assets/js/heritage-enquete-photo-plaques.js + heritage-enquete-photo-plaques-data.js ; pack tv-plates) :
 *   node tests/test-plaques.js            (SHOTS=dossier pour garder des captures)
 *  1. Sans navigateur :
 *     - la lecture de plaques partielles : FR 1901, 1928, 1950-2009 (« 75 » seul, « ? 1234 AB », un « ? » dans un groupe), SIV ;
 *       un code de Kreis allemand (avec les codes du pack) ; la lettre d'âge britannique ; un État américain d'après son dessin ;
 *       l'avertissement « voiture de collection » ; un port de pêche ; un préfixe d'avion ;
 *     - les dessins SVG (couleurs, bande bleue, rien d'extérieur) ; les filtres (pays, année, couleur, sorte de véhicule) ;
 *     - chaque fait a sa source ↗ ; aucune recherche de propriétaire, aucun appel réseau dans le module ;
 *     - le fabricant (scripts/telech-v/build_galeries.py, famille plates) hors ligne (TV_FIXTURE) : codes P395, licences triées, « mock » ;
 *       le workflow et la galerie connaissent « plates » ; les textes traduits dans les 7 premières langues.
 *  2. Navigateur (port 20950) : la question « Les objets » → 🚘 Lire une plaque ; résultats, dessin, filtres ; ＋ Indice (pas avant /
 *     pas après ; une vieille plaque : seulement « pas avant » tant que la photo n'est pas dite d'époque) ; installer tv-plates (pack inventé
 *     servi comme une version GitHub) → le Kreis « M » devient « Munich » ; 🇺🇸 dessin ; ⚓ ; ✈ ; le guide 🚲 Véhicules a son bouton ;
 *     mode consultation : aucune requête, ni ＋ Indice ni 📦 Installer ; 390 px clair et sombre : rien ne déborde ; aucune erreur JS.
 * Noms inventés seulement (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const PORT = 20950;
let chromium = null;
try { ({ chromium } = require('playwright')); } catch (_) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const FILES = ['assets/js/heritage-enquete-photo-plaques-data.js', 'assets/js/heritage-enquete-photo-plaques.js'];

/* le module sans navigateur : une fenêtre factice (la galerie : un faux « load » qui rend les codes du pack) */
function loadModule(codes = null) {
    const w = { LCNDA_EXT: {}, addEventListener() {} };
    const doc = { body: { classList: { contains: () => false } }, addEventListener() {} };
    if (codes) w.LCNDA_EXT.enquetePhotoGalleries = { load: async () => ({ installed: true, rows: [], meta: { codes } }) };
    for (const f of FILES) new Function('window', 'document', src(f))(w, doc);
    return { P: w.LCNDA_EXT.enquetePhotoPlaques, D: w.LCNDA_EXT.plaquesData };
}
const CODES = [['M', 'Munich', 'de', null, null, 'Q1726', 'lieu'], ['K', 'Cologne', 'de', null, null, 'Q365', 'lieu'], ['MI', 'Milan', 'it', null, null, 'Q490', 'lieu'], ['VD', 'Vaud', 'ch', null, null, 'Q12771', 'lieu']];

function packFixture() {
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNoAAAAggCBd81ytgAAAABJRU5ErkJggg==';
    return { source: 'essai', licence: 'Données CC0 1.0 (Wikidata) ; images voir chaque image', url: 'https://www.wikidata.org/wiki/Wikidata:Copyright', built: '2026-12-05', family: 'plates', title: 'Plaques d’immatriculation du monde',
        cols: ['q', 'nom', 'cat', 'de', 'a', 'lieu', 'pays', 'fichier', 'desc', 'iso', 'periodes'],
        rows: [['', 'Plaque de Valombre', 'plaque', null, null, '', 'fr', 'Plaque Valombre essai.png', 'License plates of France', '', []]],
        imgs: { 'Plaque Valombre essai.png': [png, 'CC BY-SA 4.0', 'Photographe fictif (LACOMBE)', 'https://creativecommons.org/licenses/by-sa/4.0'] }, cats: { plaque: 1 }, skipped: {},
        codes: CODES, codes_cols: ['code', 'nom', 'pays', 'de', 'a', 'q', 'sorte'] };
}

async function browserPart(out) {
    const phpPath = findPhp([devBundledPhp()]);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-plaques-'));
    const dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const gpDir = path.join(tmp, 'gp'); fs.mkdirSync(gpDir, { recursive: true });
    const pack = zlib.gzipSync(Buffer.from(JSON.stringify(packFixture())));
    fs.writeFileSync(path.join(gpDir, 'tv-plates.json.gz'), pack);
    fs.writeFileSync(path.join(gpDir, 'telech-v-manifest.json'), JSON.stringify({ version: '2026-12-05', packs: { 'tv-plates': { name: 'tv-plates.json.gz', size: pack.length,
        sha256: crypto.createHash('sha256').update(pack).digest('hex'), built: '2026-12-05', rows: 1, licence: 'CC0 + Commons', source: 'essai' } } }));
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1', LCNDA_TEST_GP_DIR: gpDir };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const seed = JSON.parse(php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Paul','MAZAUD','male','deceased',1)");
$im = imagecreatetruecolor(400, 200); imagefilledrectangle($im, 0, 0, 399, 199, imagecolorallocate($im, 90, 90, 90)); imagepng($im, MEDIA_DIR . '/voiture.png');
$pdo->prepare("INSERT INTO media(title, media_type, filename, thumbnail) VALUES(?, 'image', ?, ?)")->execute(['La voiture de l’oncle DURAND', 'voiture.png', 'voiture.png']);
echo json_encode(['m' => (int) $pdo->lastInsertId()]);`));
    const base = `http://127.0.0.1:${PORT}/`;
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${PORT}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const browser = await chromium.launch();
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        const p = await ctx.newPage(); const errs = [], reqs = [];
        p.on('pageerror', e => errs.push(e.message));
        p.on('request', r => reqs.push({ url: r.url(), method: r.method() }));
        await p.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_EXT?.enquetePhoto && window.LCNDA_EXT?.enquetePhotoPlaques && window.LCNDA_EXT?.grandsPacks && window.LCNDA_APP?.state?.csrf, null, { timeout: 30000 });
        const post = (op, b = {}) => p.evaluate(([o, x]) => window.LCNDA_APP.api('ep_write', {}, { method: 'POST', body: { op: o, ...x } }), [op, b]);
        const shot = async n => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await p.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        const Q = 'dialog.pq-dlg[open]';
        const q = await post('create', { media_ids: [seed.m], title: 'La voiture de l’oncle DURAND' });
        await p.evaluate(id => window.LCNDA_EXT.enquetePhoto.open(id), q.id); await p.waitForSelector('dialog.ep-dlg .ep-chip', { timeout: 15000 }); await sleep(400);

        /* la question « Les objets » → 🚘 Lire une plaque */
        await p.evaluate(() => { const t = window.LCNDA_EXT.enquetePhoto.current; t.st.panel = 'questions'; t.st.openQ = 'objets'; t.renderSide(); });
        out.stepBtns = await p.evaluate(() => ['plaque', 'coque', 'avion'].filter(k => document.querySelector(`dialog.ep-dlg [data-ep-aide="${k}"]`)));
        await p.click('dialog.ep-dlg [data-ep-aide="plaque"]'); await p.waitForSelector(`${Q} [data-pq-q]`, { timeout: 8000 });
        const before = reqs.length;
        const read = async v => { await p.fill(`${Q} [data-pq-q]`, v); await sleep(250); return p.evaluate(s => [...document.querySelectorAll(`${s} .pq-res`)].map(li => ({ text: li.textContent.replace(/\s+/g, ' '), svg: !!li.querySelector('svg.pq-svg'), coll: !!li.querySelector('.pq-coll'), add: !!li.querySelector('[data-pq-add]') })), Q); };
        out.r75 = await read('1234 AB 75');
        out.rOld = await read('3178 ZA1');
        out.rKreisNoPack = await read('M AB 1234');
        out.netWhileReading = reqs.slice(before).filter(r => !r.url.startsWith(base) || r.method !== 'GET').map(r => r.method + ' ' + r.url);
        await shot('plaques-lecture.png');
        /* les filtres : « AB-123-CD » est français (2009) ou italien (1994) ; filtre Italie → seulement l'Italie */
        await read('AB-123-CD');
        await p.selectOption(`${Q} select[data-pq-f="cc"]`, 'it'); await sleep(200);
        out.filterIt = await p.$$eval(`${Q} .pq-res`, ls => ls.map(l => l.textContent.replace(/\s+/g, ' ')));
        await p.selectOption(`${Q} select[data-pq-f="cc"]`, ''); await sleep(150);
        /* ＋ Indice : une vieille plaque (1928-1950) → seulement « pas avant » ; cochée « d'époque » → les deux */
        await read('3178 ZA1');
        await p.click(`${Q} [data-pq-add="0"]`);
        await p.waitForSelector('dialog.h-modal[open] [name="date_to"]', { timeout: 8000 }); await sleep(200);
        out.clueOld = await p.evaluate(() => { const f = document.querySelector('dialog.h-modal[open]'); return { text: f.querySelector('[name="text"]').value, from: f.querySelector('[name="date_from"]').value, to: f.querySelector('[name="date_to"]').value }; });
        await p.click('dialog.h-modal[open] button[type="submit"]'); await sleep(1200);
        await p.click('dialog.ep-dlg [data-ep-aide="plaque"]'); await p.waitForSelector(`${Q} [data-pq-q]`);
        await read('3178 ZA1'); await p.check(`${Q} [data-pq-period="0"]`); await p.click(`${Q} [data-pq-add="0"]`);
        await p.waitForSelector('dialog.h-modal[open] [name="date_to"]', { timeout: 8000 }); await sleep(200);
        out.clueOldOk = await p.evaluate(() => { const f = document.querySelector('dialog.h-modal[open]'); return { from: f.querySelector('[name="date_from"]').value, to: f.querySelector('[name="date_to"]').value }; });
        await p.click('dialog.h-modal[open] button[type="submit"]'); await sleep(1200);
        const got = await p.evaluate(id => window.LCNDA_APP.api('ep', { op: 'get', id }), q.id);
        out.clues = got.inquiry.clues.filter(c => /3178 ZA1/.test(c.text)).map(c => [c.kind, c.date_from, c.date_to, c.certainty]);

        /* installer le pack (servi comme une version GitHub) : le Kreis « M » devient Munich */
        await p.click('dialog.ep-dlg [data-ep-aide="plaque"]'); await p.waitForSelector(`${Q} [data-pq-q]`);
        out.offer = await p.evaluate(s => !!document.querySelector(`${s} [data-gp-install="tv-plates"]`), Q);
        await p.click(`${Q} [data-gp-install="tv-plates"]`);
        await p.waitForFunction(s => /Pack des plaques installé/.test(document.querySelector(`${s} [data-pq-pack]`)?.textContent || ''), Q, { timeout: 30000 })
            .catch(async e => { throw new Error(e.message + ' — ' + await p.evaluate(async () => JSON.stringify(await window.LCNDA_APP.api('gp_status')))); });
        out.packLine = await p.$eval(`${Q} [data-pq-pack]`, e => e.textContent);
        out.rKreis = await read('M AB 1234');
        /* 🇺🇸 dessin d'un État ; ⚓ ; ✈ */
        await p.click(`${Q} [data-pq-tab="dessin"]`); await sleep(150);
        await p.selectOption(`${Q} select[data-pq-d="bg"]`, 'blanc'); await p.selectOption(`${Q} select[data-pq-d="fg"]`, 'vert');
        await p.fill(`${Q} input[data-pq-d="slogan"]`, 'live free'); await sleep(250);
        out.design = await p.$$eval(`${Q} .pq-res b`, bs => bs.map(b => b.textContent).slice(0, 3));
        await p.click(`${Q} [data-pq-tab="coque"]`); await p.fill(`${Q} [data-pq-boat]`, 'CC 123456'); await sleep(250);
        out.boat = await p.$$eval(`${Q} .pq-res`, ls => ls.map(l => l.textContent.replace(/\s+/g, ' ')));
        await p.click(`${Q} [data-pq-tab="avion"]`); await p.fill(`${Q} [data-pq-air]`, 'F-BHAB'); await sleep(250);
        out.air = await p.$$eval(`${Q} .pq-res`, ls => ls.map(l => l.textContent.replace(/\s+/g, ' ')));
        await p.click(`${Q} [data-pq-tab="tous"]`); await sleep(200);
        out.all = await p.$$eval(`${Q} .pq-res svg.pq-svg`, s => s.length);
        await p.evaluate(s => document.querySelector(s).close(), Q);

        /* le guide 🚲 Véhicules et le guide 🚘 ont le bouton ; la grille des aides */
        await p.evaluate(() => window.LCNDA_EXT.enquetePhotoAides.guide('vehicules', window.LCNDA_EXT.enquetePhoto.current.api())); await sleep(300);
        out.vehBtn = await p.evaluate(() => !!document.querySelector('dialog.h-modal[open] [data-ep-plate="plaque"]'));
        await p.click('dialog.h-modal[open] [data-ep-plate="plaque"]'); await p.waitForSelector(Q, { timeout: 5000 }); out.vehOpens = true;
        await p.evaluate(s => document.querySelector(s).close(), Q);
        await p.evaluate(() => window.LCNDA_EXT.enquetePhotoAides.guide('immatriculation', window.LCNDA_EXT.enquetePhoto.current.api())); await sleep(300);
        out.guide = await p.evaluate(() => ({ btn: !!document.querySelector('dialog.h-modal[open] [data-ep-plate]'), items: document.querySelectorAll('dialog.h-modal[open] .ep-guide li').length }));
        await p.evaluate(() => document.querySelectorAll('dialog.h-modal[open]').forEach(d => d.close()));
        await p.evaluate(() => { const t = window.LCNDA_EXT.enquetePhoto.current; t.st.panel = 'aides'; t.renderSide(); });
        out.aides = await p.evaluate(() => ['plaque', 'coque', 'avion', 'g:immatriculation'].filter(k => document.querySelector(`dialog.ep-dlg [data-ep-aidek="${k}"]`)));

        /* 390 px, clair puis sombre : rien ne déborde */
        await p.setViewportSize({ width: 390, height: 844 });
        out.narrow = {};
        for (const theme of ['light', 'dark']) {
            await p.emulateMedia({ colorScheme: theme }); await sleep(200);
            /* le thème de l'app pose ses couleurs en style en ligne sur <html> (app-designs.js) : on les met de côté le temps du mode sombre */
            await p.evaluate(th => { const r = document.documentElement; if (th === 'dark') { window.__pqStyle = r.getAttribute('style') || ''; r.removeAttribute('style'); } r.dataset.theme = th; window.LCNDA_EXT.enquetePhotoPlaques.open('plaque', window.LCNDA_EXT.enquetePhoto.current.api()); }, theme);
            await p.waitForSelector(`${Q} [data-pq-q]`); await read('3178 ZA1');
            const m = async () => p.evaluate(s => { const d = document.querySelector(s), bad = [...d.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1); }).map(e => e.className?.baseVal ?? e.className ?? e.tagName).slice(0, 5);
                return { page: document.documentElement.scrollWidth <= window.innerWidth, dlg: d.scrollWidth <= d.clientWidth + 1, bad, bg: getComputedStyle(d.querySelector('.pq-res')).backgroundColor, theme: document.documentElement.dataset.theme }; }, Q);
            const a = await m();
            await p.click(`${Q} [data-pq-tab="dessin"]`); await p.fill(`${Q} input[data-pq-d="slogan"]`, 'potatoes'); await sleep(200);
            const b = await m();
            out.narrow[theme] = { a, b };
            await shot(`plaques-390-${theme}.png`);
            await p.evaluate(s => document.querySelector(s).close(), Q);
        }
        await p.emulateMedia({ colorScheme: 'light' }); await p.evaluate(() => { const r = document.documentElement; r.dataset.theme = 'light'; if (window.__pqStyle) r.setAttribute('style', window.__pqStyle); });
        await p.setViewportSize({ width: 1280, height: 900 });

        /* mode consultation : on lit, rien ne part, ni ＋ Indice ni 📦 Installer */
        await p.evaluate(() => { document.body.classList.add('is-kiosk'); window.LCNDA_EXT.enquetePhotoPlaques.open('plaque', window.LCNDA_EXT.enquetePhoto.current.api()); });
        await p.waitForSelector(`${Q} [data-pq-q]`);
        const k0 = reqs.length;
        const rk = await read('1234 AB 75');
        await p.click(`${Q} [data-pq-tab="avion"]`); await p.fill(`${Q} [data-pq-air]`, 'G-EBAB'); await sleep(200);
        out.kiosk = { results: rk.length, add: rk.some(r => r.add), install: await p.evaluate(s => !!document.querySelector(`${s} [data-gp-install]`), Q), aadd: await p.evaluate(s => !!document.querySelector(`${s} [data-pq-aadd]`), Q),
            // les tuiles de carte hors ligne de la page derrière (servies par l'app elle-même, sans rapport avec la lecture) ne comptent pas
            reqs: reqs.slice(k0).filter(r => !(r.method === 'GET' && r.url.startsWith(base) && /action=offline_tile/.test(r.url))).map(r => r.method + ' ' + r.url) };
        await p.evaluate(s => document.querySelector(s).close(), Q);
        await p.evaluate(() => { document.body.classList.remove('is-kiosk'); window.LCNDA_GUEST = { name: 'invité' }; window.LCNDA_EXT.enquetePhotoPlaques.open('plaque', window.LCNDA_EXT.enquetePhoto.current.api()); });
        await p.waitForSelector(`${Q} [data-pq-q]`);
        const rg = await read('1234 AB 75');
        out.guest = { results: rg.length, add: rg.some(r => r.add), install: await p.evaluate(s => !!document.querySelector(`${s} [data-gp-install]`), Q) };
        out.errs = errs;
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
}

(async () => {
    const results = [];
    const t = async (name, fn) => { try { await fn(); results.push(['✓', name]); } catch (e) { results.push(['✗', name, e.message]); } };
    const { P, D } = loadModule();
    const top = (q, f) => P.readPlate(q, f).list[0];

    await t('France : « 1234 AB 75 » (1950-2009) → Seine puis Paris (le nom a changé en 1968)', () => {
        const r = top('1234 AB 75'); assert.equal(r.sys.id, 'fr-fni'); assert.equal(r.from, 1950); assert.equal(r.to, 2009);
        assert.deepEqual(r.places.map(p => [p.n, p.from, p.to]), [['Seine (Paris et sa proche banlieue)', null, 1968], ['Paris', 1968, null]]);
        assert.equal(r.partial, false); assert.equal(r.coll, false);
    });
    await t('France, lue en partie : « 75 » seul (au milieu), « ? 1234 AB », « 12?4 AB 19 » (un caractère illisible)', () => {
        const a = P.readPlate('75'); assert.ok(a.implicit); assert.equal(a.list[0].sys.id, 'fr-fni'); assert.ok(a.list[0].partial); assert.ok(a.list[0].places.some(p => p.n === 'Paris'));
        const b = P.readPlate('? 1234 AB'); assert.ok(b.list.length > 0); assert.ok(b.list.every(x => x.partial), 'un « ? » tapé : lu en partie');
        const c = top('12?4 AB 19'); assert.equal(c.sys.id, 'fr-fni'); assert.equal(c.places[0].n, 'Corrèze');
        const d = top('1234 A? 75'); assert.equal(d.sys.id, 'fr-fni');
    });
    await t('France ancienne : « 456 M » (1901-1928, Marseille), « 3178 ZA1 » (1928-1950, Vaucluse) ; « AB-123-CD » (SIV, depuis 2009)', () => {
        const a = top('456 M'); assert.equal(a.sys.id, 'fr-1901'); assert.equal(a.places[0].n, 'Marseille'); assert.equal(a.from, 1901); assert.equal(a.to, 1928);
        const b = top('3178 ZA1'); assert.equal(b.sys.id, 'fr-1928'); assert.equal(b.places[0].n, 'Vaucluse'); assert.equal(b.from, 1928); assert.equal(b.to, 1950);
        const c = top('AB-123-CD'); assert.equal(c.sys.id, 'fr-siv'); assert.equal(c.from, 2009); assert.equal(c.to, null);
        assert.ok(P.readPlate('AB123CD').list.some(x => x.sys.id === 'it-1994'), 'aussi l’Italie (1994)');
    });
    await t('voiture de collection : une plaque d’un système fini depuis longtemps (ou une plaque « H », « O », noire de collection) est signalée', () => {
        assert.equal(top('3178 ZA1').coll, true); assert.equal(top('456 M').coll, true); assert.equal(top('1234 AB 75').coll, false); assert.equal(top('AB-123-CD').coll, false);
        assert.equal(top('K AA 100H').sys.id, 'de-h'); assert.equal(top('K AA 100H').coll, true);
        for (const cc of ['fr', 'us', 'gb', 'de', 'it', 'be', 'ch']) assert.ok(D.COLLECTION.some(c => c.cc === cc && /^https:\/\/(fr|en)\.wikipedia\.org\//.test(c.w)), `collection : ${cc}`);
        assert.ok(D.COLLECTION_CLUES.recent.length >= 5 && D.COLLECTION_CLUES.old.length >= 4);
    });
    await t('Allemagne : « M AB 1234 » — sans le pack, code pas vérifié ; avec les codes du pack (Wikidata P395) → Munich', async () => {
        const a = top('M AB 1234'); assert.equal(a.sys.id, 'de-1956'); assert.equal(a.shape, true); assert.equal(a.places.length, 0);
        const { P: P2 } = loadModule(CODES); await P2.packCodes(true);
        const b = P2.readPlate('M AB 1234').list[0]; assert.equal(b.sys.id, 'de-1956'); assert.equal(b.shape, false); assert.equal(b.places[0].n, 'Munich');
        assert.equal(P2.readPlate('X AB 1234').list.filter(x => x.sys.id === 'de-1956').length, 0, 'un code absent du pack : pas allemand');
        assert.equal(P2.readPlate('VD 123456').list[0].places[0].n, 'Vaud');
        assert.equal(P2.readPlate('IA 1234').list[0].sys.id, 'de-1906', 'I = Prusse (1906-1945)');
    });
    await t('Royaume-Uni : la lettre d’âge dit l’année de la première immatriculation (« ABC 123D » → pas avant 1966 ; « AB51 CDE » → 2001)', () => {
        const a = top('ABC 123D'); assert.equal(a.sys.id, 'uk-1963'); assert.equal(a.age, 1966); assert.equal(a.from, 1966);
        const b = top('AB51 CDE'); assert.equal(b.sys.id, 'uk-2001'); assert.equal(b.age, 2001); assert.equal(b.places[0].n, 'Anglia');
    });
    await t('États-Unis : l’État d’après le dessin (fond, caractères, devise, place du nom, image)', () => {
        const a = P.matchDesigns({ bg: 'blanc', fg: 'vert', slogan: 'live free' }); assert.equal(a[0].d.st, 'New Hampshire'); assert.ok(a[0].d.from >= 1971);
        const b = P.matchDesigns({ slogan: 'potatoes' }); assert.equal(b[0].d.st, 'Idaho');
        const c = P.matchDesigns({ img: 'homard' }); assert.equal(c[0].d.st, 'Maine'); assert.equal(c[0].d.from, 1987);
        const d = P.matchDesigns({ slogan: 'je me souviens' }); assert.equal(d[0].d.st, 'Québec');
        assert.equal(P.matchDesigns({}).length, 0);
        assert.ok(D.DESIGNS.length >= 30 && D.DESIGNS.every(x => x.st && /^https:\/\/en\.wikipedia\.org\//.test(x.w)));
    });
    await t('⚓ bateau de pêche : « CC 123456 » → Concarneau ; ENI à 8 chiffres ; ✈ préfixes (F-B… après 1945, G-EAAA 1919-1928, NC avant 1948, O-B… Belgique avant 1929)', () => {
        assert.equal(P.readBoat('CC 123456')[0].p.n, 'Concarneau'); assert.equal(P.readBoat('GV')[0].p.n, 'Le Guilvinec'); assert.equal(P.readBoat('01234567').some(x => x.kind === 'eni'), true);
        const a = P.readAir('F-BHAB')[0]; assert.equal(a.a.cc, 'fr'); assert.equal(a.from, 1945);
        const b = P.readAir('G-EBAB')[0]; assert.equal(b.a.cc, 'gb'); assert.equal(b.to, 1928);
        const c = P.readAir('NC1234')[0]; assert.equal(c.a.cc, 'us'); assert.equal(c.to, 1948);
        const d = P.readAir('O-BAFH')[0]; assert.equal(d.a.cc, 'be'); assert.equal(d.to, 1929);
        assert.equal(P.readAir('CF-ABC')[0].a.cc, 'ca'); assert.ok(D.AIR_MIL.some(m => /Ballon/.test(m.n)));
    });
    await t('les dessins SVG : les couleurs du système, la bande bleue (sans étoiles), le texte lu ; rien d’extérieur (pas d’image, pas de lien)', () => {
        const siv = D.SYSTEMS.find(s => s.id === 'fr-siv'), old = D.SYSTEMS.find(s => s.id === 'fr-1928'), be = D.SYSTEMS.find(s => s.id === 'be-2010'), moto = D.SYSTEMS.find(s => s.id === 'fr-cyclo');
        const a = P.drawPlate(siv, 'AB-123-CD', { dep: '75' }); assert.match(a, /^<svg class="pq-svg"/); assert.match(a, /fill="#f4f4ef"/); assert.match(a, /fill="#1d4aa0"/); assert.match(a, />AB-123-CD</); assert.match(a, />75</);
        const b = P.drawPlate(old, '3178 ZA1'); assert.match(b, /fill="#161616"/); assert.doesNotMatch(b, /#1d4aa0/);
        assert.match(P.drawPlate(be), /fill="#c0261f"/); assert.match(P.drawPlate(moto), /is-two/);
        assert.match(P.drawDesign(D.DESIGNS.find(d => d.id === 'nh-1999')), /LIVE FREE OR DIE/);
        for (const s of [...D.SYSTEMS.map(x => P.drawPlate(x)), ...D.DESIGNS.map(x => P.drawDesign(x))]) { assert.doesNotMatch(s, /<image|href=|url\(|<script|<foreignObject/i); assert.match(s, /<\/svg>$/); }
    });
    await t('les filtres : pays, année, couleur, sorte de véhicule (chaque système a sa sorte)', () => {
        const ids = f => P.filterSystems(f).map(s => s.id);
        const fr60 = ids({ cc: 'fr', year: 1960 }); assert.ok(fr60.includes('fr-fni')); assert.ok(!fr60.includes('fr-siv')); assert.ok(!fr60.includes('fr-1928'));
        assert.ok(ids({ color: 'rouge' }).includes('be-2010')); assert.ok(ids({ kind: 'tracteur' }).includes('de-gruen')); assert.ok(!ids({ kind: 'tracteur' }).includes('uk-2001'));
        assert.ok(ids({ kind: 'collection' }).length >= 5); assert.ok(ids({ kind: 'moto' }).length > 5);
        assert.equal(P.readPlate('AB-123-CD', { cc: 'it' }).list[0].sys.id, 'it-1994');
        assert.ok(P.readPlate('1234 AB 75', { year: 2015 }).list.every(x => x.sys.id !== 'fr-fni'));
        for (const s of D.SYSTEMS) { assert.ok(Array.isArray(s.kinds) && s.kinds.length && s.kinds.every(k => D.KINDS[k]), s.id); assert.ok(D.COLORS[s.bg] && D.COLORS[s.fg], s.id); P.parseShape(s.s); }
        for (const k of ['moto', 'camion', 'remorque', 'bus', 'taxi', 'tracteur', 'cyclo']) assert.ok(ids({ kind: k }).length, k);
    });
    await t('chaque fait a sa source ↗ (Wikipédia) ; les sources et licences documentées (docs/telechargements-plaques.md)', () => {
        const all = [...D.SYSTEMS, ...D.COLLECTION, ...D.SPECIAL, ...D.BOATS, ...D.BOAT_PORTS, ...D.AIR, ...D.AIR_OLD, ...D.AIR_MIL, ...D.OVALS];
        for (const x of all) assert.match(x.w || '', /^https:\/\/(fr|en)\.wikipedia\.org\/wiki\/\S+$/, JSON.stringify(x).slice(0, 80));
        const doc = src('docs/telechargements-plaques.md'); assert.match(doc, /CC BY-SA 4\.0/); assert.match(doc, /CC0/); assert.match(doc, /P395/); assert.match(doc, /propriétaire/);
    });
    await t('aucune recherche de propriétaire, aucun appel réseau dans le module (seulement des liens ↗ vers Wikipédia, Wikidata, Commons)', () => {
        for (const f of FILES) {
            const js = src(f);
            assert.doesNotMatch(js, /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|import\(/, f);
            assert.doesNotMatch(js, /histovec|siv\.interieur|immatriculation\.ants|dvla|vehicle-?enquiry|carfax|vin ?decoder|whois|registry\.faa|faa\.gov|owner ?(search|lookup)|chercher le propriétaire|rechercher le propriétaire|trouver le propriétaire/i, f);
            const urls = js.match(/https?:\/\/[^\s'"`)]+/g) || [];
            for (const u of urls) assert.match(u, /^https:\/\/((fr|en)\.wikipedia\.org|www\.wikidata\.org|commons\.wikimedia\.org)\//, `${f} : ${u}`);
        }
        assert.match(src(FILES[1]), /ne cherche jamais à qui appartenait/);
        const py = src('scripts/telech-v/build_galeries.py'); const part = py.slice(py.indexOf('class CommonsCat'), py.indexOf('FAMILIES = {'));
        assert.doesNotMatch(part, /owner|P127|propriétaire|registre/i, 'le fabricant ne lit que les codes de lieu et les photos');
    });
    await t('le fabricant hors ligne (TV_FIXTURE) : codes P395, seules les licences libres, pack « mock » ; workflow, galerie et grands packs connaissent « plates »', () => {
        const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-plates-fab-')), fx = path.join(tmp, 'fix.json');
        fs.writeFileSync(fx, JSON.stringify({ codes: CODES, files: { 'Category:License plates of France': ['File:Plaque essai MAZAUD.jpg', 'File:Plaque essai NC.jpg'], 'Category:License plates of Germany': ['File:Kennzeichen essai.png'] },
            subcats: { 'Category:License plates of France': ['Category:Old license plates of France'] }, info: { 'Plaque essai MAZAUD.jpg': { lic: 'CC BY-SA 4.0', author: 'VALOMBRE' }, 'Plaque essai NC.jpg': { lic: 'CC BY-NC 4.0', author: 'DURAND' }, 'Kennzeichen essai.png': { lic: 'Public domain', author: 'LACOMBE' } } }));
        const r = spawnSync('python3', ['-I', path.join(appRoot, 'scripts/telech-v/build_galeries.py'), path.join(tmp, 'out'), 'plates'], { encoding: 'utf8', env: { ...process.env, TV_FIXTURE: fx, TL_RAW: path.join(tmp, 'raw') }, timeout: 60000 });
        try {
            assert.equal(r.status, 0, r.stderr + r.stdout); assert.match(r.stdout, /essai hors ligne/);
            const j = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(tmp, 'out/tv-plates.json.gz'))));
            assert.equal(j.family, 'plates'); assert.equal(j.mock, true); assert.deepEqual(j.codes, CODES); assert.deepEqual(j.codes_cols, ['code', 'nom', 'pays', 'de', 'a', 'q', 'sorte']);
            assert.deepEqual(j.rows.map(x => x[7]).sort(), ['Kennzeichen essai.png', 'Plaque essai MAZAUD.jpg']); assert.equal(j.skipped.licence, 1);
            assert.ok(j.rows.every(x => Object.keys(j.imgs).includes(x[7]) && ['plaque', 'moto', 'ancienne'].includes(x[2]) && /^[a-z]{2}$/.test(x[6])));
        } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
        const wf = src('.github/workflows/telech-v.yml'); assert.match(wf, /ALL="[^"]*\bplates\b/); assert.match(wf, /famille: \[[^\]]*\bplates\b/);
        const gal = src('assets/js/heritage-enquete-photo-galeries.js'); assert.match(gal, /plates: F\('🚘'/);
        const gp = src('assets/js/app-grands-packs.js'); assert.match(gp, /'tv-plates': '/); assert.match(gp, /'tv-plates': \d/);
    });
    await t('chargé par l’app (index.php, ?v=) : les faits, puis le module, avant l’Enquête photo ; la CSS', () => {
        const idx = src('index.php');
        const a = idx.indexOf('heritage-enquete-photo-plaques-data.js?v='), b = idx.indexOf('heritage-enquete-photo-plaques.js?v='), c = idx.indexOf('heritage-enquete-photo.js?v=');
        assert.ok(a > 0 && b > a && c > b, `${a} ${b} ${c}`); assert.match(idx, /enquete-photo-plaques\.css\?v=\d+/);
    });
    await t('textes traduits dans les 7 premières langues (i18n-extract : le module, et chaque texte des faits montré à l’écran)', () => {
        const X = require('../scripts/i18n-extract.js'), B = require('../scripts/i18n-build.js');
        const LEAD = /^[\s\p{Extended_Pictographic}\p{So}\p{Sm}️‍⃣·•]+/u, TRAIL = /[\s…:▾▸→↗]+$/u;
        const has = (dict, s0) => { const s = String(s0); if (dict[s] != null) return true; const lead = (s.match(LEAD) || [''])[0], rest = s.slice(lead.length), trail = (rest.match(TRAIL) || [''])[0], core = rest.slice(0, rest.length - trail.length); return dict[rest] != null || dict[core] != null || dict[lead + core] != null; };
        const shown = new Set();
        const add = s => { if (s && /\p{L}{2}/u.test(s)) shown.add(s); };
        D.SYSTEMS.forEach(s => { add(s.n); add(s.t); (s.alt || []).forEach(x => add(x.t)); }); D.DESIGNS.forEach(d => add(d.t));
        D.COLLECTION.forEach(c => { add(c.n); add(c.t); }); [...D.COLLECTION_CLUES.recent, ...D.COLLECTION_CLUES.old].forEach(add);
        [...D.SPECIAL, ...D.BOATS, ...D.AIR_MIL].forEach(x => { add(x.n); add(x.t); }); [...D.AIR, ...D.AIR_OLD].forEach(a => { add(a.t); (a.eras || []).forEach(e => add(e.n)); });
        Object.values(D.KINDS).forEach(add); Object.values(D.COLORS).forEach(c => add(c[0])); Object.values(D.OLD_CC).forEach(add);
        for (const l of B.CORE) {
            const dict = X.loadDict(l), miss = [];
            const f = path.join(appRoot, FILES[1]);
            X.tCalls(f).forEach(x => { if (!/^[a-z_0-9.]+$/.test(x.text) && dict[x.text] == null) miss.push(`${x.line} ${x.text}`); });
            X.textsOfFile(f).forEach(x => { if (!has(dict, x.text)) miss.push(`${x.line} « ${x.text} »`); });
            shown.forEach(s => { if (!has(dict, s)) miss.push(`faits : « ${s} »`); });
            assert.deepEqual([...new Set(miss)], [], `${l} :\n${[...new Set(miss)].slice(0, 30).join('\n')}`);
        }
        const tsv = src('assets/i18n/src/plaques.tsv').split('\n'); assert.equal(tsv[0].trim(), 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        tsv.slice(1).filter(l => l.trim() && !l.startsWith('#')).forEach(l => assert.equal(l.split(' ¦ ').length, 8, 'huit colonnes : ' + l.slice(0, 60)));
    });

    if (!chromium) results.push(['⚠', 'navigateur absent : partie navigateur sautée']);
    else {
        const out = {}; let err = null;
        try { await browserPart(out); } catch (e) { err = e; }
        await t('navigateur : tout a tourné', () => { if (err) throw err; });
        if (!err) {
            await t('« Les objets » → 🚘 ⚓ ✈ ; « 1234 AB 75 » : le dessin, Seine puis Paris, 1950-2009 ; « 3178 ZA1 » : l’avertissement « voiture de collection » ; rien ne part en ligne', () => {
                assert.deepEqual(out.stepBtns, ['plaque', 'coque', 'avion']);
                assert.ok(out.r75[0].svg); assert.match(out.r75[0].text, /Paris/); assert.match(out.r75[0].text, /1950 à 2009/); assert.equal(out.r75[0].coll, false); assert.ok(out.r75[0].add);
                assert.ok(out.rOld[0].coll); assert.match(out.rOld[0].text, /Peut être une voiture de collection photographiée récemment/); assert.match(out.rOld[0].text, /Vaucluse/);
                assert.match(out.rKreisNoPack[0].text, /Code de lieu pas vérifié/);
                assert.deepEqual(out.netWhileReading, []);
            });
            await t('filtre « Italie » : seulement le système italien', () => { assert.ok(out.filterIt.length >= 1); assert.ok(out.filterIt.every(x => /Italie/.test(x)), JSON.stringify(out.filterIt)); });
            await t('＋ Indice : une vieille plaque → seulement « pas avant » ; « la photo est d’époque » → pas avant ET pas après ; gardé dans la base locale', () => {
                assert.match(out.clueOld.text, /3178 ZA1/); assert.equal(out.clueOld.from, '1928'); assert.equal(out.clueOld.to, '');
                assert.equal(out.clueOldOk.from, '1928'); assert.equal(out.clueOldOk.to, '1950');
                assert.equal(out.clues.length, 2); assert.ok(out.clues.every(c => c[0] === 'texte' && c[1] === 1928)); assert.deepEqual(out.clues.map(c => c[2]).sort(), [1950, null].sort());
            });
            await t('installer tv-plates (📦) → le Kreis « M » devient Munich (codes Wikidata du pack)', () => {
                assert.ok(out.offer); assert.match(out.packLine, /4 codes de lieu/); assert.match(out.rKreis[0].text, /Munich/); assert.doesNotMatch(out.rKreis[0].text, /pas vérifié/);
            });
            await t('🇺🇸 dessin → New Hampshire ; ⚓ CC → Concarneau ; ✈ F-BHAB → France ; 📚 tous les systèmes dessinés', () => {
                assert.match(out.design[0], /New Hampshire/); assert.match(out.boat[0], /Concarneau/); assert.match(out.air[0], /France/); assert.match(out.air[0], /depuis 1945/);
                assert.ok(out.all >= 40, String(out.all));
            });
            await t('le guide 🚲 Véhicules et le guide 🚘 ont « 🚘 Lire une plaque » ; la grille des aides', () => {
                assert.ok(out.vehBtn); assert.ok(out.vehOpens); assert.ok(out.guide.btn); assert.ok(out.guide.items >= 5);
                assert.deepEqual(out.aides, ['plaque', 'coque', 'avion', 'g:immatriculation']);
            });
            await t('390 px, clair et sombre : rien ne déborde (lecture et dessin d’un État) ; le fond suit le thème', () => {
                for (const th of ['light', 'dark']) for (const k of ['a', 'b']) { const n = out.narrow[th][k]; assert.equal(n.page, true, `${th}/${k}`); assert.equal(n.dlg, true, `${th}/${k}`); assert.deepEqual(n.bad, [], `${th}/${k}`); }
                assert.notEqual(out.narrow.light.a.bg, out.narrow.dark.a.bg, JSON.stringify(out.narrow));
            });
            await t('mode consultation et invité du réseau : on lit ; aucune requête, ni ＋ Indice ni 📦 Installer', () => {
                assert.ok(out.kiosk.results > 0); assert.equal(out.kiosk.add, false); assert.equal(out.kiosk.install, false); assert.equal(out.kiosk.aadd, false); assert.deepEqual(out.kiosk.reqs, []);
                assert.ok(out.guest.results > 0); assert.equal(out.guest.add, false); assert.equal(out.guest.install, false);
            });
            await t('aucune erreur JS', () => assert.deepEqual(out.errs, []));
        }
    }
    let fail = 0;
    for (const [s, n, m] of results) { console.log(`${s} ${n}${m ? '\n    ' + m : ''}`); if (s === '✗') fail++; }
    console.log(`\n${results.filter(r => r[0] === '✓').length} ✓, ${fail} ✗`);
    process.exit(fail ? 1 : 0);
})();
