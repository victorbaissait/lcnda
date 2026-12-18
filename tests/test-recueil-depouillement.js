#!/usr/bin/env node
/* 📚 Recueil ↔ 📑 Dépouillements (maquette docs/design/recueil-depouillement.html ; lib/recueil_depouillement.php,
 * assets/js/heritage-recueil-depouillement.js) :
 *  - un recueil de feuilles SANS numérotation (aucun nom de page) : « vues 1–6 », jamais un numéro imprimé ;
 *  - la bande grise → sélection → « 📑 Dépouiller ces pages… » crée un dépouillement (photos reliées, pas copiées), ↶ Annuler ;
 *  - « Ajouter à » un dépouillement, « 🔗 Relier un dépouillement existant… », l'avertissement de pages en double (sans blocage) ;
 *  - la bande, les pastilles ↗, les liens dans les deux sens (recueil → page du dépouillement → « Voir dans le recueil » → page du recueil) ;
 *  - Listes › Dépouillements : « 📚 recueil, vues a–b ↗ » ou « 🔗 Relier à un recueil… » ; délier, ↶ Annuler ;
 *  - mode consultation : rien à modifier, jamais le nom d'une fiche confidentielle ; 390 px sans débordement ; aucune erreur.
 *   node tests/test-recueil-depouillement.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const {spawn, spawnSync} = require('child_process');
let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');

let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); } };

(async () => {
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    if (!pw) { console.log('— Playwright absent : sauté'); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-recueil-dp-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    for (let i = 1; i <= 6; i++) fs.writeFileSync(path.join(tmp, 'media', `feuille${i}.png`), png);
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES('Jean','MAZAUD','male','deceased',0)");
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES('Catherine','VALOMBRE','female','deceased',1)");
$p = null; require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO recueils(title,reference,place_text,date_text) VALUES('Feuilles LACOMBE','DURAND 7','Valombre','1921')");
$rid = (int) $pdo->lastInsertId();
$pdo->exec("INSERT INTO recueil_versions(recueil_id,name) VALUES($rid,'Photos 2026')"); $vid = (int) $pdo->lastInsertId();
for ($i = 1; $i <= 6; $i++) {
    $pdo->exec("INSERT INTO recueil_pages(recueil_id,position,label) VALUES($rid,$i,'')"); $pid = (int) $pdo->lastInsertId();
    $pdo->exec("INSERT INTO media(title,media_type,filename,thumbnail) VALUES('Feuille $i','image','feuille$i.png','feuille$i.png')"); $mid = (int) $pdo->lastInsertId();
    $pdo->exec("INSERT INTO recueil_images(recueil_id,version_id,page_id,media_id,role,position) VALUES($rid,$vid,$pid,$mid,'page',$i)");
}
// un dépouillement de décès déjà là (page « 3 », deux personnes relevées, dont une fiche confidentielle) et un autre jamais relié
$pdo->exec("INSERT INTO archive_digest_entries(city_name,record_type,year_text,status,pages_json) VALUES('Valombre','deces','1922','todo','[{\"number\":\"3\",\"status\":\"todo\",\"content_type\":\"acts\",\"act_from\":\"\",\"act_to\":\"\",\"note\":\"\"}]')");
$d = (int) $pdo->lastInsertId();
$pdo->exec("INSERT INTO archive_digest_people(archive_digest_id,person_id,first_name,last_name,age_text,page_number,household_key) VALUES($d,1,'Jean','MAZAUD','42','3','3')");
$pdo->exec("INSERT INTO archive_digest_people(archive_digest_id,person_id,first_name,last_name,page_number,household_key) VALUES($d,2,'Catherine','VALOMBRE','3','3')");
$pdo->exec("INSERT INTO archive_digest_transcription_lines(archive_digest_id,page_number,line_number,content) VALUES($d,'3',1,'DURAND Pierre')");
$pdo->exec("INSERT INTO archive_digest_entries(city_name,record_type,year_text,status,pages_json) VALUES('Valombre','mariage','1930','todo','[]')");
echo json_encode(['rid' => $rid, 'deces' => $d, 'mariage' => (int) $pdo->lastInsertId()]);`], {cwd: root, encoding: 'utf8', env});
    if (r.status !== 0) { console.error(r.stderr || r.stdout); process.exit(1); }
    const ids = JSON.parse(r.stdout.trim().split('\n').pop());
    const php = code => { const x = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (x.status !== 0) throw new Error(x.stderr || x.stdout); return JSON.parse(x.stdout.trim().split('\n').pop() || 'null'); };
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await pw.chromium.launch();
    const errs = [];
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        const page = await ctx.newPage();
        page.on('pageerror', e => errs.push(e.message));
        page.on('dialog', d => { errs.push('dialogue natif : ' + d.message()); d.dismiss(); });
        page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|favicon|tile|openstreetmap|40[34]/i.test(m.text())) errs.push(m.text()); });
        const boot = async () => { await page.goto(base + '#dashboard', {waitUntil: 'load'}); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.recueilDepouillement && window.LCNDA_EXT?.openRecueil && window.LCNDA_EXT?.openDepouillement && window.LCNDA_EXT?.openDialog, null, {timeout: 30000}); };
        const api = (a, q = {}) => page.evaluate(([a, q]) => window.LCNDA_APP.api(a, q), [a, q]);
        const apiPost = (a, b) => page.evaluate(([a, b]) => window.LCNDA_APP.api(a, {}, {method: 'POST', body: b}), [a, b]);
        const openPages = async () => {
            await page.evaluate(id => window.LCNDA_EXT.openRecueil(id), ids.rid);
            await page.waitForSelector('#workspace [data-rc-tab="pages"]', {timeout: 20000});
            await page.click('#workspace [data-rc-tab="pages"]');
            await page.waitForSelector('#workspace .rcdp-bar .rcdp-strip', {timeout: 20000});
            await page.waitForTimeout(400);
        };
        const segs = () => page.$$eval('#workspace .rcdp-seg', bs => bs.map(b => ({cls: b.className, text: b.textContent.trim()})));
        // Échap : l'appli demande « Fermer sans enregistrer ? » quand on a touché à la fenêtre → « Fermer »
        const closeDlg = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(250); const c = page.locator('dialog[open].confirm-box-dialog button.danger'); if (await c.count()) await c.first().click(); await page.waitForFunction(() => !document.querySelector('dialog[open]'), null, {timeout: 5000}); };
        const toastUndo = async re => { const tl = page.locator('.toast', {hasText: re}).first(); await tl.waitFor({timeout: 10000}); await tl.locator('button', {hasText: 'Annuler'}).first().click(); await page.waitForTimeout(800); };
        await boot();

        await t('des feuilles sans numéro : la bande dit « vues 1–6 », grise ; aucune table créée en lecture', async () => {
            await openPages();
            const s = await segs();
            assert.equal(s.length, 1); assert.match(s[0].cls, /rcdp-none/); assert.equal(s[0].text, 'vues 1–6');
            const r = await api('rcdp_recueil', {id: ids.rid}); assert.deepStrictEqual(r.digests, []);
            assert.equal(await page.$$eval('#workspace .rcdp-pas', x => x.length), 0);
        });

        let created = 0;
        await t('le gris sélectionne ; « Dépouiller ces pages… » vues 1–3 → nouveau dépouillement, photos reliées (mêmes médias), ↶ Annuler le retire', async () => {
            await page.click('#workspace .rcdp-seg.rcdp-none');
            assert.equal(await page.$$eval('#workspace .h-rc-page.is-rcdp-sel', x => x.length), 6);
            assert.match(await page.textContent('#workspace [data-rcdp-selc]'), /vues 1–6/);
            await page.click('#workspace [data-rcdp-make]');
            const dlg = page.locator('dialog[open]');
            await dlg.locator('[name=from]').waitFor();
            assert.match(await dlg.textContent(), /La commune, le service d’archives et la cote viennent du recueil/);
            assert.match(await dlg.textContent(), /✓ simple.*✗ un de plus/);
            const fromOpts = await dlg.locator('[name=from] option').allTextContents();
            assert.deepStrictEqual(fromOpts, ['vue 1', 'vue 2', 'vue 3', 'vue 4', 'vue 5', 'vue 6'], 'des vues, pas de numéro imprimé');
            const pid = await page.evaluate(() => window.LCNDA_APP.state.hRecueil && null);
            void pid;
            await dlg.locator('[name=to]').selectOption({index: 2});
            await dlg.locator('[name=record_type]').selectOption('recensement');
            assert.match(await dlg.locator('[data-rcdp-note]').textContent(), /3 photos sont reliées, pas copiées/);
            await dlg.locator('button[type=submit]').click();
            await page.locator('.toast', {hasText: 'Dépouillement créé : vues 1–3'}).first().waitFor({timeout: 10000});
            await page.waitForFunction(() => document.querySelectorAll('#workspace .rcdp-pas').length === 3, null, {timeout: 10000});
            const rr = await api('rcdp_recueil', {id: ids.rid});
            assert.equal(rr.digests.length, 1); created = rr.digests[0].id;
            assert.deepStrictEqual(rr.digests[0].pages.map(x => x[1]), ['1', '2', '3']);
            const dd = await api('archive_digest_search', {id: created});
            const row = dd.rows[0];
            assert.equal(row.city_name, 'Valombre'); assert.equal(row.archive_reference, 'DURAND 7'); assert.equal(row.record_type, 'recensement');
            assert.deepStrictEqual(row.media.map(m => m.filename).sort(), ['feuille1.png', 'feuille2.png', 'feuille3.png']);
            const nMedia = await page.evaluate(async () => (await window.LCNDA_APP.api('recueil', {id: window.LCNDA_APP.state.hRecueil.id})).images.length);
            assert.equal(nMedia, 6, 'rien de recopié');
            const s = await segs(); assert.match(s[0].cls, /rcdp-c0/); assert.equal(s[0].text, 'vues 1–3'); assert.equal(s[1].text, 'vues 4–6');
            await toastUndo('Dépouillement créé');
            await page.waitForFunction(() => document.querySelectorAll('#workspace .rcdp-pas').length === 0, null, {timeout: 10000});
            const gone = await api('archive_digest_search', {id: created});
            assert.equal((gone.rows || []).length, 0, 'le dépouillement vide repart');
        });

        await t('recréer (vues 1–3), puis « Ajouter à » ce dépouillement vues 4–5 : il continue à la page 4', async () => {
            await apiPost('rcdp_create', {recueil_id: ids.rid, from_page_id: 0, to_page_id: 0}).catch(e => e); // refusé : pas de pages
            const pages = await page.evaluate(async id => (await window.LCNDA_APP.api('recueil', {id})).pages.map(p => p.id), ids.rid);
            const res = await apiPost('rcdp_create', {recueil_id: ids.rid, from_page_id: pages[0], to_page_id: pages[2], mode: 'new', record_type: 'recensement', year_text: '1921'});
            created = res.result.archive_digest_id;
            await openPages();
            await page.click('#workspace [data-rcdp-make]');
            const dlg = page.locator('dialog[open]');
            await dlg.locator('[name=from]').waitFor();
            await dlg.locator('[name=from]').selectOption({index: 3}); await dlg.locator('[name=to]').selectOption({index: 4});
            await dlg.locator('[name=archive_digest_id]').selectOption(String(created));
            await page.waitForFunction(() => document.querySelector('dialog[open] [name=start_page]').value === '4', null, {timeout: 5000});
            assert.match(await dlg.textContent(), /✓ tout au même endroit · ✗ il faut qu’il parle bien des mêmes années/);
            await dlg.locator('button[type=submit]').click();
            await page.locator('.toast', {hasText: 'Pages ajoutées au dépouillement : vues 4–5'}).first().waitFor({timeout: 10000});
            await page.waitForFunction(() => document.querySelectorAll('#workspace .rcdp-pas').length === 5, null, {timeout: 10000});
            const rr = await api('rcdp_recueil', {id: ids.rid});
            assert.deepStrictEqual(rr.digests[0].pages.map(x => x[1]), ['1', '2', '3', '4', '5']);
            assert.equal(rr.digests[0].parts.length, 1, 'une seule plage');
        });

        await t('⚠ des pages déjà dans un recensement : un avertissement écrit, rien de bloqué', async () => {
            await page.click('#workspace [data-rcdp-make]');
            const dlg = page.locator('dialog[open]');
            await dlg.locator('[name=from]').waitFor();
            await dlg.locator('[name=from]').selectOption({index: 1}); await dlg.locator('[name=to]').selectOption({index: 5});
            await dlg.locator('[name=record_type]').selectOption('recensement');
            const w = dlg.locator('[data-rcdp-warn]');
            await w.waitFor({state: 'visible'});
            assert.match(await w.textContent(), /Les pages vues 2–5 sont déjà dans Recensement · 1921/);
            await dlg.locator('[name=record_type]').selectOption('mariage');
            assert.equal(await w.isVisible(), false, 'pas pour un autre type');
            assert.equal(await dlg.locator('button[type=submit]').isEnabled(), true);
            await closeDlg();
        });

        await t('« 🔗 Relier un dépouillement existant… » : la vue 6 → page « 3 » des décès (les personnes y sont déjà)', async () => {
            await page.click('#workspace [data-rcdp-linkdlg]');
            const dlg = page.locator('dialog[open]');
            await dlg.locator('[name=archive_digest_id]').waitFor();
            await dlg.locator('[name=archive_digest_id]').selectOption(String(ids.deces));
            await dlg.locator('[name=from]').selectOption({index: 5}); await dlg.locator('[name=to]').selectOption({index: 5});
            await page.waitForFunction(() => document.querySelector('dialog[open] [name=start_page]').value === '3', null, {timeout: 5000});
            await dlg.locator('button[type=submit]').click();
            await page.locator('.toast', {hasText: 'Relié : vue 6 → page 3'}).first().waitFor({timeout: 10000});
            await page.waitForFunction(() => document.querySelectorAll('#workspace .rcdp-pas').length === 6, null, {timeout: 10000});
            const s = await segs(); assert.equal(s.length, 2); assert.match(s[1].cls, /rcdp-c1/);
        });

        await t('liens dans les deux sens : pastille → page 1 du dépouillement → « Voir dans le recueil, vue 1 » → page du recueil ; personnes → fiche', async () => {
            await page.locator('#workspace .h-rc-page').first().locator('.rcdp-pas').click();
            await page.waitForFunction(id => window.LCNDA_APP.state.hDigest?.id === id && window.LCNDA_APP.state.hDigest?.page === '1' && document.querySelector('#workspace [data-rcdp-dpage]:not([hidden])'), created, {timeout: 20000});
            assert.match(await page.textContent('#workspace [data-rcdp-dpage]'), /Voir dans le recueil, vue 1 ↗/);
            assert.match(await page.textContent('#workspace [data-rcdp-dpage]'), /Photo 1\/1 → dans le recueil \(vue 1\)/);
            assert.match(await page.textContent('#workspace [data-rcdp-dhead]'), /Feuilles LACOMBE, vues 1–5 → pages 1–5/);
            await page.locator('#workspace [data-rcdp-dpage] .rcdp-from').first().click();
            await page.waitForFunction(() => window.LCNDA_APP.state.hRecueil?.page > 0 && document.querySelector('#workspace .rcdp-rpage'), null, {timeout: 20000});
            assert.match(await page.textContent('#workspace [data-rcdp-rpage]'), /Relevée dans Recensement · 1921 · page 1 ↗/);
            // la vue 6, reliée aux décès : les personnes relevées, le foyer, la transcription
            await page.evaluate(id => window.LCNDA_EXT.openRecueil(id, 0), ids.rid);
            const last = await page.evaluate(async id => (await window.LCNDA_APP.api('recueil', {id})).pages[5].id, ids.rid);
            await page.evaluate(([id, p]) => window.LCNDA_EXT.openRecueil(id, p), [ids.rid, last]);
            await page.waitForSelector('#workspace .rcdp-rpage', {timeout: 20000});
            const txt = await page.textContent('#workspace [data-rcdp-rpage]');
            assert.match(txt, /Décès · 1922 · page 3/); assert.match(txt, /Jean MAZAUD, 42 ans/); assert.match(txt, /Foyer n° 3/); assert.match(txt, /transcription de la page \(1 ligne\)/);
            assert.match(txt, /Catherine VALOMBRE/, 'hors consultation, la fiche confidentielle se voit');
            await page.locator('#workspace [data-rcdp-rpage] [data-rcdp-person="1"]').click();
            await page.waitForFunction(() => window.LCNDA_APP.state.module === 'personnes' && window.LCNDA_APP.state.currentPersonId === 1, null, {timeout: 20000});
        });

        await t('Listes › Dépouillements : « 📚 Feuilles LACOMBE, vues 1–5 ↗ » sur la carte, « 🔗 Relier à un recueil… » sur l’autre', async () => {
            await page.evaluate(() => { const A = window.LCNDA_APP; A.state.hDigest = {id: 0, page: '', tab: 'pages', q: '', type: '', status: '', image: 0}; A.state.listType = 'depouillements'; A.setModule('listes'); });
            await page.waitForSelector('#workspace [data-dp-card] .rcdp-chips', {timeout: 20000});
            assert.match(await page.textContent(`#workspace [data-dp-card="${created}"] .rcdp-chips`), /📚 Feuilles LACOMBE, vues 1–5 ↗/);
            assert.match(await page.textContent(`#workspace [data-dp-card="${ids.mariage}"] .rcdp-chips`), /Relier à un recueil…/);
            await page.click(`#workspace [data-dp-card="${created}"] .rcdp-from`);
            await page.waitForFunction(() => window.LCNDA_APP.state.hRecueil?.page > 0 && document.querySelector('#workspace .h-rc-one'), null, {timeout: 20000});
        });

        await t('depuis un dépouillement : « Relier à un recueil… » (mariages → vue 6), puis délier dans le recueil et ↶ Annuler', async () => {
            await page.evaluate(id => window.LCNDA_EXT.openDepouillement(id), ids.mariage);
            await page.waitForSelector('#workspace [data-rcdp-dhead] [data-rcdp-linkto]', {timeout: 20000});
            await page.click('#workspace [data-rcdp-dhead] [data-rcdp-linkto]');
            const dlg = page.locator('dialog[open]');
            await dlg.locator('[name=recueil_id]').selectOption(String(ids.rid));
            await dlg.locator('[name=from]').waitFor();
            await dlg.locator('[name=from]').selectOption({index: 5}); await dlg.locator('[name=to]').selectOption({index: 5});
            await page.waitForFunction(() => document.querySelector('dialog[open] [name=start_page]').value === '6', null, {timeout: 5000});
            await dlg.locator('button[type=submit]').click();
            await page.locator('.toast', {hasText: 'Relié : vue 6 → page 6'}).first().waitFor({timeout: 10000});
            await page.waitForFunction(() => /Feuilles LACOMBE, vue 6 → page 6/.test(document.querySelector('#workspace [data-rcdp-dhead]')?.textContent || ''), null, {timeout: 10000});
            await openPages();
            assert.equal(await page.$$eval('#workspace .rcdp-leg [data-rcdp-unlink]', x => x.length), 3);
            await page.click(`#workspace [data-rcdp-unlink="${ids.mariage}"]`);
            await page.waitForFunction(() => document.querySelectorAll('#workspace .rcdp-leg [data-rcdp-unlink]').length === 2, null, {timeout: 10000});
            await toastUndo('délié');
            await page.waitForFunction(() => document.querySelectorAll('#workspace .rcdp-leg [data-rcdp-unlink]').length === 3, null, {timeout: 10000});
        });

        await t('renuméroter une page du dépouillement : le lien suit', async () => {
            await apiPost('save_archive_digest_page', {archive_digest_id: ids.mariage, old_number: '6', number: '6 bis'});
            const rr = await api('rcdp_recueil', {id: ids.rid});
            assert.deepStrictEqual(rr.digests.find(d => d.id === ids.mariage).pages.map(x => x[1]), ['6 bis']);
        });

        const pageIds = () => page.evaluate(async id => (await window.LCNDA_APP.api('recueil', {id})).pages.map(p => p.id), ids.rid);
        const openRPage = async pid => { await page.evaluate(id => window.LCNDA_EXT.openRecueil(id, 0), ids.rid); await page.evaluate(([id, p]) => window.LCNDA_EXT.openRecueil(id, p), [ids.rid, pid]); await page.waitForSelector('#workspace .rcdp-rpage', {timeout: 20000}); await page.waitForTimeout(300); };

        await t('＋ Relever ici : une personne relevée sur la vue 1 va dans le recensement, page 1 ; ↶ Annuler ; deux dépouillements → on choisit', async () => {
            const P = await pageIds();
            await openRPage(P[0]);
            await page.click('#workspace [data-rcdp-addhere]');
            const dlg = page.locator('dialog[open]');
            await dlg.locator('[name=first_name]').waitFor();
            assert.equal(await dlg.locator('[name=entry]').count(), 0, 'un seul dépouillement : pas de choix');
            await dlg.locator('[name=first_name]').fill('Louis'); await dlg.locator('[name=last_name]').fill('LACOMBE'); await dlg.locator('[name=age_text]').fill('30');
            await dlg.locator('button[type=submit]').click();
            await page.locator('.toast', {hasText: 'Louis LACOMBE relevé(e) dans Recensement · 1921 · page 1'}).first().waitFor({timeout: 10000});
            await page.waitForFunction(() => /Louis LACOMBE, 30 ans/.test(document.querySelector('#workspace [data-rcdp-rpage]')?.textContent || ''), null, {timeout: 10000});
            const row = (await api('archive_digest_search', {id: created})).rows[0];
            assert.ok(row.people.some(x => x.last_name === 'LACOMBE' && String(x.page_number) === '1'), JSON.stringify(row.people));
            await toastUndo('relevé(e)');
            await page.waitForFunction(() => !/Louis LACOMBE/.test(document.querySelector('#workspace [data-rcdp-rpage]')?.textContent || ''), null, {timeout: 10000});
            assert.ok(!(await api('archive_digest_search', {id: created})).rows[0].people.some(x => x.last_name === 'LACOMBE'));
            await openRPage(P[5]);
            await page.click('#workspace [data-rcdp-addhere]');
            assert.equal(await page.locator('dialog[open] [name=entry] option').count(), 2, 'décès et mariages');
            await closeDlg();
        });

        await t('✍️ une seule transcription : reprendre celle du dépouillement, ↶ Annuler ; deux textes différents → les deux, on choisit ; le dépouillement montre celle du recueil', async () => {
            const P = await pageIds();
            await openRPage(P[5]);
            const box = page.locator('#workspace [data-rcdp-tx="0"]');
            assert.match(await box.textContent(), /Le dépouillement a déjà la transcription de cette page :\s*DURAND Pierre/);
            await box.locator('[data-rcdp-keep="digest"]').click();
            await page.locator('.toast', {hasText: 'La page du recueil reprend la transcription du dépouillement'}).first().waitFor({timeout: 10000});
            await page.waitForFunction(() => document.querySelector('#workspace [data-rc-field=transcription]')?.value === 'DURAND Pierre', null, {timeout: 10000});
            await page.waitForFunction(() => /Même transcription/.test(document.querySelector('#workspace [data-rcdp-tx="0"]')?.textContent || ''), null, {timeout: 10000});
            assert.match(await page.textContent('#workspace [data-rcdp-tx="1"]'), /Le dépouillement montre la transcription de cette page/, 'les mariages (sans lignes) la montrent');
            await toastUndo('La page du recueil reprend');
            await page.waitForFunction(() => document.querySelector('#workspace [data-rc-field=transcription]')?.value === '', null, {timeout: 10000});
            // deux textes différents : rien n'est écrasé sans choix
            await apiPost('save_recueil_page', {id: P[5], transcription: 'DURAND Pierre\nMAZAUD Jean'});
            await openRPage(P[5]);
            await page.waitForFunction(() => /Les deux transcriptions sont différentes/.test(document.querySelector('#workspace [data-rcdp-tx="0"]')?.textContent || ''), null, {timeout: 10000});
            const both = await page.textContent('#workspace [data-rcdp-tx="0"]');
            assert.match(both, /DURAND Pierre\s*MAZAUD Jean/); assert.match(both, /Garder celle du recueil/); assert.match(both, /Garder celle du dépouillement/);
            assert.equal((await api('rcdp_rpage', {page_id: P[5]})).entries[0].lines_text, 'DURAND Pierre', 'rien d’écrasé à l’affichage');
            await page.click('#workspace [data-rcdp-tx="0"] [data-rcdp-keep="recueil"]');
            await page.locator('.toast', {hasText: 'Les lignes du dépouillement reprennent la transcription du recueil'}).first().waitFor({timeout: 10000});
            assert.equal((await api('rcdp_rpage', {page_id: P[5]})).entries[0].lines_text, 'DURAND Pierre\nMAZAUD Jean');
            await page.evaluate(id => window.LCNDA_EXT.openDepouillement(id, '3'), ids.deces);
            await page.waitForFunction(() => /Même transcription/.test(document.querySelector('#workspace [data-rcdp-dtx]')?.textContent || ''), null, {timeout: 20000});
            // une page du dépouillement sans lignes : elle montre la transcription de la page du recueil
            await apiPost('save_recueil_page', {id: P[1], transcription: 'MAZAUD Jean, 42'});
            await page.evaluate(id => window.LCNDA_EXT.openDepouillement(id, '2'), created);
            await page.waitForFunction(() => /La transcription, depuis la page du recueil/.test(document.querySelector('#workspace [data-rcdp-dtx]')?.textContent || ''), null, {timeout: 20000});
            assert.match(await page.textContent('#workspace [data-rcdp-dtx]'), /MAZAUD Jean, 42/);
        });

        await t('🖼 la meilleure photo de la page du recueil vient d’abord dans la page du dépouillement', async () => {
            fs.writeFileSync(path.join(tmp, 'media', 'feuille2b.png'), png);
            const mid = php(`$p = $pdo->query("SELECT id FROM recueil_pages WHERE recueil_id=${ids.rid} ORDER BY position, id LIMIT 1 OFFSET 1")->fetchColumn();
                $v = $pdo->query("SELECT id FROM recueil_versions WHERE recueil_id=${ids.rid} LIMIT 1")->fetchColumn();
                $pdo->exec("INSERT INTO media(title,media_type,filename,thumbnail) VALUES('Feuille 2 (nette)','image','feuille2b.png','feuille2b.png')"); $m = (int) $pdo->lastInsertId();
                $pdo->exec("INSERT INTO recueil_images(recueil_id,version_id,page_id,media_id,role,position) VALUES(${ids.rid},$v,$p,$m,'page',9)"); $i = (int) $pdo->lastInsertId();
                $pdo->exec("UPDATE recueil_pages SET best_image_id=$i WHERE id=$p");
                $pdo->exec("INSERT INTO archive_digest_media(archive_digest_id,media_id,page_number) VALUES(${created},$m,'2')"); echo json_encode($m);`);
            await page.evaluate(() => window.LCNDA_EXT.openDepouillement(0));
            await page.evaluate(id => window.LCNDA_EXT.openDepouillement(id, '2'), created);
            await page.waitForFunction(m => Number(document.querySelector('#workspace .h-rc-strip [data-dp-pick]')?.dataset.dpPick) === m, mid, {timeout: 20000});
        });

        await t('pages absentes hachurées ; Listes › Recueils : « 📑 100 % dépouillé » et la mini-bande', async () => {
            php(`recueil_etat_ensure($pdo); $pdo->exec("INSERT INTO recueil_pages(recueil_id,position,label,absent) VALUES(${ids.rid},7,'','perdue')"); echo 1;`);
            await openPages();
            const s = await segs();
            assert.match(s[s.length - 1].cls, /rcdp-abs/); assert.equal(s[s.length - 1].text, 'vue 7');
            assert.match(await page.textContent('#workspace .rcdp-legend'), /1 page absente/);
            await page.click('#workspace .rcdp-seg.rcdp-abs');
            assert.equal(await page.$$eval('#workspace .h-rc-page.is-rcdp-sel', x => x.length), 0, 'une page absente ne se sélectionne pas');
            await page.evaluate(() => { const A = window.LCNDA_APP; A.state.hRecueil = {...(A.state.hRecueil || {}), id: 0, page: 0}; A.state.listType = 'recueils'; A.setModule('listes'); });
            await page.waitForSelector('#workspace .rcdp-mini', {timeout: 20000});
            assert.match(await page.textContent('#workspace .rcdp-mini'), /📑 100 % dépouillé/);
            assert.equal(await page.$$eval('#workspace .rcdp-ministrip .rcdp-abs', x => x.length), 1);
            const r = await api('rcdp_rcards'); assert.equal(r.recueils[ids.rid].pct, 100);
        });

        await t('Sommaire : « 📑 Dépouiller ce morceau… » ouvre la fenêtre déjà remplie (vues 1–2, naissances, 1921)', async () => {
            const P = await pageIds();
            await apiPost('save_recueil_toc', {recueil_id: ids.rid, kind: 'chapter', title: 'Naissances 1921', page_from: P[0], page_to: P[1], act_kind: 'naissance', year_from: 1921});
            await page.evaluate(id => window.LCNDA_EXT.openRecueil(id), ids.rid);
            await page.waitForSelector('#workspace [data-rc-tab="sommaire"]', {timeout: 20000});
            await page.click('#workspace [data-rc-tab="sommaire"]');
            await page.waitForSelector('#workspace [data-rs-menu]', {timeout: 20000});
            await page.click('#workspace [data-rs-menu]');
            await page.getByText('Dépouiller ce morceau…').first().click();
            const dlg = page.locator('dialog[open]');
            await dlg.locator('[name=from]').waitFor();
            assert.match(await dlg.textContent(), /Dépouiller « Naissances 1921 »/);
            assert.equal(Number(await dlg.locator('[name=from]').inputValue()), P[0]); assert.equal(Number(await dlg.locator('[name=to]').inputValue()), P[1]);
            assert.equal(await dlg.locator('[name=record_type]').inputValue(), 'naissance'); assert.equal(await dlg.locator('[name=year_text]').inputValue(), '1921');
            await closeDlg();
        });

        await t('↩ Reprendre où j’en étais (sur cet appareil) : dans le recueil et dans le dépouillement', async () => {
            const P = await pageIds();
            await openRPage(P[3]);
            await openPages();
            assert.match(await page.textContent('#workspace [data-rcdp-here]'), /Reprendre où j’en étais : vue 4/);
            await page.click('#workspace [data-rcdp-here]');
            await page.waitForFunction(p => window.LCNDA_APP.state.hRecueil?.page === p, P[3], {timeout: 10000});
            await page.evaluate(id => window.LCNDA_EXT.openDepouillement(id), created);
            await page.waitForFunction(() => /Reprendre où j’en étais : page 2/.test(document.querySelector('#workspace [data-rcdp-dhead]')?.textContent || ''), null, {timeout: 20000});
        });

        await t('🔎 chercher « mazaud » dans le recueil trouve aussi la personne relevée dans les décès, avec la vue 6', async () => {
            await openPages();
            await page.fill('#workspace [data-rc-q2]', 'mazaud');
            await page.waitForFunction(() => /Jean MAZAUD/.test(document.querySelector('#workspace [data-rcdp-found]')?.textContent || ''), null, {timeout: 20000});
            const txt = await page.textContent('#workspace [data-rcdp-found]');
            assert.match(txt, /Décès · 1922 · page 3/); assert.match(txt, /vue 6/);
            const h = (await api('rcdp_search', {recueil_id: ids.rid, q: 'valombre'})).hits; assert.equal(h.length, 1, 'hors consultation, la fiche confidentielle se trouve');
            await page.fill('#workspace [data-rc-q2]', '');
            await page.waitForFunction(() => document.querySelector('#workspace [data-rcdp-found]')?.hidden !== false, null, {timeout: 10000});
            await page.waitForTimeout(500);
        });

        await t('⇆ côte à côte : la meilleure photo de la vue 2 à gauche, le relevé à droite ; « Page suivante » tourne aussi le recueil, la vue d’avant aussi le dépouillement', async () => {
            await page.evaluate(id => window.LCNDA_EXT.openDepouillement(id, '2'), created);
            await page.waitForSelector('#workspace [data-rcdp-dpage] [data-rcdp-sbs]', {timeout: 20000});
            await page.click('#workspace [data-rcdp-dpage] [data-rcdp-sbs]');
            await page.waitForSelector('#workspace .rcdp-sbs .rcdp-sbsimg img', {timeout: 20000});
            assert.match(await page.getAttribute('#workspace .rcdp-sbsimg img', 'src'), /feuille2b\.png/);
            assert.match(await page.textContent('#workspace .rcdp-sbsimg figcaption'), /Feuilles LACOMBE, vue 2/);
            await page.locator('#workspace [data-rcdp-sbsgo]', {hasText: 'Page suivante'}).click();
            await page.waitForFunction(() => /vue 3/.test(document.querySelector('#workspace .rcdp-sbsimg figcaption')?.textContent || '') && /page 3/.test(document.querySelector('#workspace .rcdp-sbs h2')?.textContent || ''), null, {timeout: 10000});
            assert.match(await page.getAttribute('#workspace .rcdp-sbsimg img', 'src'), /feuille3\.png/);
            await page.locator('#workspace [data-rcdp-sbsgo]', {hasText: '‹ vue 2'}).click();
            await page.waitForFunction(() => /vue 2/.test(document.querySelector('#workspace .rcdp-sbsimg figcaption')?.textContent || '') && /page 2/.test(document.querySelector('#workspace .rcdp-sbs h2')?.textContent || ''), null, {timeout: 10000});
            await page.setViewportSize({width: 390, height: 844}); await page.waitForTimeout(300);
            const lay = await page.evaluate(() => ({over: document.documentElement.scrollWidth > innerWidth + 1, img: document.querySelector('.rcdp-sbsimg').getBoundingClientRect().top, form: document.querySelector('.rcdp-sbsform').getBoundingClientRect().top}));
            assert.equal(lay.over, false, 'pas de débordement à 390 px'); assert.ok(lay.form > lay.img, 'l’un sous l’autre');
            await page.setViewportSize({width: 1440, height: 900});
        });

        await t('👤 « Jean MAZAUD ? peut-être ta fiche » : rien ne se relie seul ; « ✓ C’est sa fiche » relie, ↶ Annuler délie', async () => {
            const f = page.locator('#workspace [data-rcdp-sbsadd]');
            await f.locator('[name=first_name]').fill('Jean'); await f.locator('[name=last_name]').fill('MAZAUD');
            await f.locator('button[type=submit]').click();
            await page.waitForFunction(() => /Jean MAZAUD \? peut-être ta fiche/.test(document.querySelector('#workspace .rcdp-sbsform')?.textContent || ''), null, {timeout: 10000});
            const who = () => api('archive_digest_search', {id: created}).then(r => r.rows[0].people.find(x => x.last_name === 'MAZAUD' && String(x.page_number) === '2'));
            assert.ok(!(await who()).person_id, 'pas relié tout seul');
            await page.click('#workspace .rcdp-sbsform [data-rcdp-maybe]');
            await page.locator('.toast', {hasText: 'Reliée à sa fiche'}).first().waitFor({timeout: 10000});
            assert.equal(Number((await who()).person_id), 1);
            await toastUndo('Reliée à sa fiche');
            assert.ok(!(await who()).person_id, '↶ Annuler délie');
        });

        await t('🏠 un foyer qui continue sur la page suivante reste un seul foyer, relié aux deux pages', async () => {
            const f = () => page.locator('#workspace [data-rcdp-sbsadd]');
            await f().locator('[name=first_name]').fill('Pierre'); await f().locator('[name=last_name]').fill('DURAND'); await f().locator('[name=household_key]').fill('12');
            await f().locator('button[type=submit]').click();
            await page.waitForFunction(() => /Pierre DURAND/.test(document.querySelector('#workspace .rcdp-sbsform')?.textContent || ''), null, {timeout: 10000});
            await page.locator('#workspace [data-rcdp-sbsgo]', {hasText: 'Page suivante'}).click();
            await page.waitForFunction(() => /page 3/.test(document.querySelector('#workspace .rcdp-sbs h2')?.textContent || ''), null, {timeout: 10000});
            assert.match(await f().textContent(), /Suite du foyer n° 12 de la page 2/);
            await f().locator('[name=suite]').check();
            assert.equal(await f().locator('[name=household_key]').inputValue(), '12');
            await f().locator('[name=first_name]').fill('Marie'); await f().locator('[name=last_name]').fill('DURAND');
            await f().locator('button[type=submit]').click();
            await page.waitForFunction(() => /Marie DURAND.*Foyer n° 12.*aussi.*page 2/s.test(document.querySelector('#workspace .rcdp-sbsform')?.textContent || ''), null, {timeout: 10000});
            const ppl = (await api('archive_digest_search', {id: created})).rows[0].people.filter(x => x.last_name === 'DURAND');
            assert.equal(ppl.length, 2); assert.equal(ppl[0].household_uid, ppl[1].household_uid, 'le même foyer');
        });

        await t('🏛 la cote du recueil changée → bandeau « Mettre aussi la cote… dans 3 dépouillements reliés ? » → mise à jour, ↶ Annuler', async () => {
            await page.evaluate(id => window.LCNDA_EXT.openRecueil(id), ids.rid);
            await page.waitForSelector('#workspace [data-rc-edit]', {timeout: 20000});
            await page.click('#workspace [data-rc-edit]');
            const dlg = page.locator('dialog[open]');
            await dlg.locator('[name=reference]').fill('DURAND 8');
            await dlg.locator('button[type=submit]').click();
            await page.waitForSelector('#workspace .rcdp-refban', {timeout: 20000});
            assert.match(await page.textContent('#workspace .rcdp-refban'), /Mettre aussi la cote « DURAND 8 » dans 3 dépouillements relié\(s\) \?/);
            await page.click('#workspace [data-rcdp-refyes]');
            await page.locator('.toast', {hasText: 'Cote mise à jour dans 3 dépouillements'}).first().waitFor({timeout: 10000});
            assert.equal((await api('archive_digest_search', {id: created})).rows[0].archive_reference, 'DURAND 8');
            await toastUndo('Cote mise à jour');
            assert.equal((await api('archive_digest_search', {id: created})).rows[0].archive_reference, 'DURAND 7');
        });

        await t('🏘️ la fiche du village : « 1 recueil · 3 dépouillements · 100 % dépouillé » avec les liens', async () => {
            const key = php(`$pdo->exec("INSERT INTO places(name,county,country) VALUES('Valombre','Corrèze','France')"); $pl = (int) $pdo->lastInsertId();
                $t = (int) $pdo->query("SELECT id FROM event_types WHERE scope='person' ORDER BY id LIMIT 1")->fetchColumn();
                $pdo->exec("INSERT INTO events(scope,person_id,event_type_id,date_text,place_id) VALUES('person',1,$t,'1850',$pl)");
                $r = $pdo->query("SELECT id, name, county, admin4_code FROM places WHERE id=$pl")->fetch(PDO::FETCH_ASSOC); echo json_encode(village_key($r));`);
            await page.evaluate(k => { const A = window.LCNDA_APP; A.state.hVillage = k; A.state.listType = 'villages'; A.setModule('listes'); }, key);
            await page.waitForSelector('#workspace .rcdp-village', {timeout: 30000});
            const txt = await page.textContent('#workspace .rcdp-village');
            assert.match(txt, /1 recueil · 3 dépouillements · 100 % dépouillé/);
            assert.match(txt, /Feuilles LACOMBE/); assert.match(txt, /Décès · 1922/);
            await page.click('#workspace .rcdp-village [data-open-recueil]');
            await page.waitForSelector('#workspace .h-rc-one', {timeout: 20000});
        });

        await t('🔁 pages à revoir des deux côtés · 🗓 années · ⚠ relevé deux fois · 📊 chiffres', async () => {
            php(`$d = $pdo->query("SELECT pages_json FROM archive_digest_entries WHERE id=${created}")->fetchColumn(); $j = json_decode($d, true);
                foreach ($j as &$pg) { if ((string) $pg['number'] === '4') { $pg['status'] = 'review'; } } unset($pg);
                $pdo->prepare('UPDATE archive_digest_entries SET pages_json=? WHERE id=?')->execute([json_encode($j), ${created}]);
                recueil_etat_ensure($pdo); $pdo->exec("UPDATE recueil_pages SET redo=1 WHERE id=(SELECT id FROM recueil_pages WHERE recueil_id=${ids.rid} ORDER BY position, id LIMIT 1 OFFSET 4)"); echo 1;`);
            await apiPost('save_archive_digest_person', {archive_digest_id: created, page_number: '4', person_mode: 'manual', first_name: 'Pierre', last_name: 'DURAND'});
            await openPages();
            await page.waitForSelector('#workspace [data-rcdp-more] .rcdp-rev', {timeout: 20000});
            const t1 = await page.textContent('#workspace [data-rcdp-more]');
            assert.match(t1, /Pages à revoir \(2\)/); assert.match(t1, /vue 4.*Recensement · 1921 · page 4.*À revoir \(dépouillement\)/s); assert.match(t1, /vue 5.*Photo à refaire \(recueil\)/s);
            assert.match(t1, /3 années sur 10 dans un dépouillement/);
            assert.equal(await page.$$eval('#workspace .rcdp-y.is-done', x => x.map(y => y.textContent).join(',')), '1921,1922,1930');
            assert.match(t1, /Peut-être relevé deux fois.*Pierre DURAND.*page 2.*page 4/s);
            assert.match(t1, /Ce que disent les dépouillements : \d+ personnes relevées/);
            await page.click('#workspace .rcdp-stats summary');
            assert.match(await page.textContent('#workspace .rcdp-stats'), /Plus grands foyers.*Foyer n° 12 \(2\)/s);
            // de l'autre côté : la page « photo à refaire » du recueil se voit dans le dépouillement
            await page.evaluate(id => window.LCNDA_EXT.openDepouillement(id), created);
            await page.waitForFunction(() => /Photo à refaire \(recueil\)/.test(document.querySelector('#workspace [data-rcdp-drev]')?.textContent || ''), null, {timeout: 20000});
        });

        await t('⚖ comparer deux recensements du recueil : partis, arrivés, métier changé', async () => {
            const P = await pageIds();
            const res = await apiPost('rcdp_create', {recueil_id: ids.rid, from_page_id: P[5], to_page_id: P[5], mode: 'new', record_type: 'recensement', year_text: '1926', start_page: '1'});
            const r26 = res.result.archive_digest_id;
            await apiPost('save_archive_digest_person', {archive_digest_id: r26, page_number: '1', person_mode: 'manual', first_name: 'Jean', last_name: 'MAZAUD', occupation: 'cultivateur'});
            await apiPost('save_archive_digest_person', {archive_digest_id: r26, page_number: '1', person_mode: 'manual', first_name: 'Louise', last_name: 'LACOMBE'});
            await openPages();
            await page.waitForSelector('#workspace [data-rcdp-cmp]', {timeout: 20000});
            await page.click('#workspace [data-rcdp-cmp]');
            const dlg = page.locator('dialog[open]');
            await dlg.locator('[name=b]').selectOption(String(r26));
            await page.waitForFunction(() => /Ont changé de métier · 1/.test(document.querySelector('dialog[open] [data-rcdp-cmpout]')?.textContent || ''), null, {timeout: 10000});
            const out = await dlg.locator('[data-rcdp-cmpout]').textContent();
            assert.match(out, /Partis.*· 2.*Pierre DURAND/s); assert.match(out, /Arrivés.*· 1.*Louise LACOMBE/s); assert.match(out, /Jean MAZAUD : — → cultivateur/);
            await closeDlg();
        });

        await t('🖨 feuille vierge pour les archives et ⤓ le relevé avec les photos : la fenêtre « Imprimer » de l’app', async () => {
            php(`$pdo->exec("INSERT INTO recueil_pages(recueil_id,position,label) VALUES(${ids.rid},8,'')"); echo 1;`); // une vue pas encore dépouillée
            await openPages();
            await page.waitForSelector('#workspace [data-rcdp-blank]', {timeout: 20000});
            await page.click('#workspace [data-rcdp-blank]');
            await page.waitForSelector('dialog[open].k-print', {timeout: 15000});
            await page.waitForTimeout(800);
            await page.click('dialog[open].k-print [data-k-x]'); await page.waitForTimeout(300);
            await page.evaluate(id => window.LCNDA_EXT.openDepouillement(id), created);
            await page.waitForSelector('#workspace [data-rcdp-pdf]', {timeout: 20000});
            const sheet = await api('rcdp_sheet', {id: created});
            assert.ok(sheet.pages.length >= 5); assert.match(sheet.pages[1].recueil.image.filename, /feuille2b\.png/);
            await page.click('#workspace [data-rcdp-pdf]');
            await page.waitForSelector('dialog[open].k-print', {timeout: 15000});
            await page.waitForTimeout(800);
            await page.click('dialog[open].k-print [data-k-x]'); await page.waitForTimeout(300);
        });

        await t('390 px : pas de débordement sur la page des pages ni dans la fenêtre', async () => {
            await page.setViewportSize({width: 390, height: 844});
            await openPages();
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'page');
            await page.click('#workspace [data-rcdp-make]');
            await page.locator('dialog[open] [name=from]').waitFor();
            assert.ok(await page.evaluate(() => { const d = document.querySelector('dialog[open]'); return d.scrollWidth <= d.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1; }), 'fenêtre');
            await closeDlg();
            await page.setViewportSize({width: 1440, height: 900});
        });

        await t('mode consultation : lecture seule, et la fiche confidentielle sans nom', async () => {
            await apiPost('kiosk_enter', {password: 'abcd1234'});
            await page.reload({waitUntil: 'load'}); await boot();
            await page.waitForFunction(() => document.body.classList.contains('is-kiosk'), null, {timeout: 20000});
            await openPages();
            assert.equal(await page.$$eval('#workspace [data-rcdp-make], #workspace [data-rcdp-linkdlg], #workspace .rcdp-x', x => x.length), 0, 'pas de bouton qui écrit');
            assert.equal(await page.$$eval('#workspace .rcdp-pas', x => x.length), 7, 'les pastilles restent (lecture) : vues 1–5 + la vue 6 deux fois');
            const last = await page.evaluate(async id => (await window.LCNDA_APP.api('recueil', {id})).pages[5].id, ids.rid);
            await page.evaluate(([id, p]) => window.LCNDA_EXT.openRecueil(id, p), [ids.rid, last]);
            await page.waitForSelector('#workspace .rcdp-rpage', {timeout: 20000});
            const txt = await page.textContent('#workspace [data-rcdp-rpage]');
            assert.match(txt, /Personne confidentielle/); assert.ok(!/VALOMBRE|Catherine/.test(txt), txt);
            assert.deepStrictEqual((await api('rcdp_search', {recueil_id: ids.rid, q: 'valombre'})).hits, [], 'en consultation, la fiche confidentielle ne se trouve pas');
            assert.equal(await page.$$eval('#workspace [data-rcdp-addhere], #workspace [data-rcdp-keep]', x => x.length), 0, 'ni relever, ni choisir une transcription');
            const sb = await api('rcdp_sbs', {id: ids.deces, page: '3'});
            assert.ok(!/VALOMBRE/.test(JSON.stringify(sb)), 'côte à côte : pas de nom caché'); assert.ok(sb.people.every(x => !(x.maybe || []).length), 'aucune suggestion de fiche en consultation');
            assert.ok(!/VALOMBRE Catherine|Catherine VALOMBRE/.test(JSON.stringify(await api('rcdp_insights', {recueil_id: ids.rid}))), 'chiffres et doublons sans fiche cachée');
            const raw = JSON.stringify(await api('rcdp_rpage', {page_id: last}));
            assert.ok(!/VALOMBRE/.test(raw), 'rien dans la réponse non plus');
            await page.evaluate(id => window.LCNDA_EXT.openDepouillement(id, '3'), ids.deces);
            await page.waitForSelector('#workspace [data-rcdp-dpage]:not([hidden])', {timeout: 20000});
            const dp = await page.textContent('#workspace [data-rcdp-dpage]');
            assert.ok(!/VALOMBRE/.test(dp), dp); assert.match(dp, /Personne confidentielle/);
            assert.equal(await page.$$eval('#workspace [data-rcdp-dhead] [data-rcdp-linkto], #workspace [data-rcdp-dhead] .rcdp-x', x => x.length), 0);
            const w = await apiPost('rcdp_unlink', {recueil_id: ids.rid, archive_digest_id: ids.deces}).then(() => 'écrit', e => e.message);
            assert.match(w, /consultation/i, 'le serveur refuse');
            await apiPost('kiosk_exit', {password: 'abcd1234'});
        });

        await t('aucune erreur dans la page, aucune fenêtre native', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        await browser.close(); proc.kill();
        try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) {}
    }
    console.log(`\n${count} réussi(s), ${fails} échec(s)`);
    process.exit(fails ? 1 : 0);
})();
