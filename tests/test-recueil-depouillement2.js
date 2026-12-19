#!/usr/bin/env node
/* 📚 Recueil ↔ 📑 Dépouillements, la suite (lib/recueil_depouillement2.php, assets/js/heritage-recueil-depouillement2.js) :
 * un recueil de feuilles SANS numérotation (« vue 3 », jamais un numéro imprimé), un recensement 1921 relevé sur les vues 1–5.
 *  22 📦 colis (vivants seulement avec accord, confidentiel jamais ; aller-retour, ↶ Annuler) · 23 ligne reprise · 24 valeurs proposées
 *  25 🔍 loupe + règle (rien d'animé en « moins d'animations ») · 26 Page↓ / Page↑, ⌨ (pas dans un texte long ni une fenêtre)
 *  27 vue sautée (✕, ↶ Annuler) · 28 vérifier avant « fini » (jamais bloquant) · 29 lignes sur la photo / relevées
 *  30 👪 fiches d'un foyer (cochées une par une, ↶ Annuler retire tout) · 31 ❝ citation · 32 🗺 rues (aucun appel extérieur)
 *  33 ✍ relevée par (nom du profil) · 34 ⤓ CSV (sans vivants ni confidentiels) ; lecture seule en consultation ; 390 px ; aucune erreur.
 * Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.   node tests/test-recueil-depouillement2.js */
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
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-recueil-dp2-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    for (let i = 1; i <= 6; i++) fs.writeFileSync(path.join(tmp, 'media', `feuille${i}.png`), png);
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES('Jean','MAZAUD','male','deceased',0)");
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES('Catherine','VALOMBRE','female','deceased',1)");
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES('Anne','LACOMBE','female','living',0)");
$p = null; require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO recueils(title,reference,place_text,date_text) VALUES('Feuilles DURAND','DURAND 7','Valombre','1921')");
$rid = (int) $pdo->lastInsertId();
$pdo->exec("INSERT INTO recueil_versions(recueil_id,name) VALUES($rid,'Photos 2026')"); $vid = (int) $pdo->lastInsertId();
$pages = [];
for ($i = 1; $i <= 6; $i++) {
    $pdo->exec("INSERT INTO recueil_pages(recueil_id,position,label) VALUES($rid,$i,'')"); $pid = (int) $pdo->lastInsertId(); $pages[] = $pid;
    $pdo->exec("INSERT INTO media(title,media_type,filename,thumbnail) VALUES('Feuille $i','image','feuille$i.png','feuille$i.png')"); $mid = (int) $pdo->lastInsertId();
    $pdo->exec("INSERT INTO recueil_images(recueil_id,version_id,page_id,media_id,role,position) VALUES($rid,$vid,$pid,$mid,'page',$i)");
}
$pdo->exec("INSERT INTO places(name,county,country,admin4_code) VALUES('Valombre','Corrèze','France','77999')"); $pl = (int) $pdo->lastInsertId();
$t = (int) $pdo->query("SELECT id FROM event_types WHERE scope='person' ORDER BY id LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO events(scope,person_id,event_type_id,date_text,place_id) VALUES('person',1,$t,'1880',$pl)");
$pdo->prepare("INSERT INTO addr_points(insee, street_key, house_key, street, house, lat, lon, source, precision, updated_at) VALUES('77999',?,'3','rue Haute','3',45.27,1.77,'manual','house',CURRENT_TIMESTAMP)")->execute([addr_street_key('rue Haute')]);
echo json_encode(['rid' => $rid, 'pages' => $pages, 'place' => $pl]);`], {cwd: root, encoding: 'utf8', env});
    if (r.status !== 0) { console.error(r.stderr || r.stdout); process.exit(1); }
    const ids = JSON.parse(r.stdout.trim().split('\n').pop());
    const php = code => { const x = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (x.status !== 0) throw new Error(x.stderr || x.stdout); return JSON.parse(x.stdout.trim().split('\n').pop() || 'null'); };
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await pw.chromium.launch();
    const errs = [], outside = [];
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}, acceptDownloads: true});
        const page = await ctx.newPage();
        page.on('pageerror', e => errs.push(e.message));
        page.on('dialog', d => { errs.push('dialogue natif : ' + d.message()); d.dismiss(); });
        page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|favicon|tile|openstreetmap|40[34]|422|423/i.test(m.text())) errs.push(m.text()); });
        page.on('request', q => { const u = q.url(); if (!u.startsWith(base) && !/^(data|blob):/.test(u)) outside.push(u); });
        const boot = async () => { await page.goto(base + '#dashboard', {waitUntil: 'load'}); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.recueilDepouillement2 && window.LCNDA_EXT?.openDepouillement && window.LCNDA_EXT?.openDialog && window.LCNDA_EXT?.colis?.type?.('depouillement'), null, {timeout: 30000}); };
        const api = (a, q = {}) => page.evaluate(([a, q]) => window.LCNDA_APP.api(a, q), [a, q]);
        const apiPost = async (a, b) => { for (let i = 0; ; i++) { try { return await page.evaluate(([a, b]) => window.LCNDA_APP.api(a, {}, {method: 'POST', body: b}), [a, b]); } catch (e) { if (i > 20 || !/occupée/.test(e.message)) throw e; await page.waitForTimeout(500); } } }; // la base peut être occupée au démarrage
        const apiErr = (a, q = {}) => page.evaluate(([a, q]) => window.LCNDA_APP.api(a, q).then(() => 'ok', e => e.message), [a, q]);
        const postErr = (a, b) => page.evaluate(([a, b]) => window.LCNDA_APP.api(a, {}, {method: 'POST', body: b}).then(() => 'écrit', e => e.message), [a, b]);
        const closeDlg = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(250); const c = page.locator('dialog[open].confirm-box-dialog button.danger'); if (await c.count()) await c.first().click(); await page.waitForFunction(() => !document.querySelector('dialog[open]'), null, {timeout: 5000}); };
        const toastUndo = async re => { const tl = page.locator('.toast', {hasText: re}).first(); await tl.waitFor({timeout: 10000}); await tl.locator('button', {hasText: 'Annuler'}).first().click(); await page.waitForTimeout(800); };
        const people = async () => (await api('archive_digest_search', {id: did})).rows[0].people;
        const who = async (first, last) => (await people()).find(x => x.first_name === first && x.last_name === last);
        const pageNo = () => page.evaluate(() => (document.querySelector('#workspace .h-dp-peoplehead h3')?.textContent || '').match(/page (\S+)/)?.[1] || '');
        const openDp = async (pg = '1') => {
            await page.evaluate(() => window.LCNDA_EXT.openDepouillement(0));
            await page.evaluate(([id, pg]) => window.LCNDA_EXT.openDepouillement(id, pg), [did, pg]);
            await page.waitForFunction(pg => (document.querySelector('#workspace .h-dp-peoplehead h3')?.textContent || '').includes(`page ${pg}`), pg, {timeout: 20000});
            await page.waitForSelector('#workspace [data-rcdp2-head] .rcdp2-head', {timeout: 20000});
            await page.waitForSelector('#workspace [data-rcdp2-line] [data-rcdp2-cnt]', {timeout: 20000});
            await page.waitForTimeout(300);
        };
        await boot();

        // le recensement 1921 : vues 1–5 du recueil sans numéros
        const made = await apiPost('rcdp_create', {recueil_id: ids.rid, from_page_id: ids.pages[0], to_page_id: ids.pages[4], mode: 'new', record_type: 'recensement', year_text: '1921'});
        const did = made.result.archive_digest_id;
        php(`$pdo->exec("UPDATE archive_digest_entries SET place_id=${ids.place} WHERE id=${did}"); echo 1;`);
        const add = b => apiPost('save_archive_digest_person', {archive_digest_id: did, person_mode: 'manual', ...b});
        const H1 = {page_number: '1', household_key: '1', address: '3 rue Haute', birth_place: 'Valombre', nationality: 'française'};
        await add({...H1, first_name: 'Jean', last_name: 'MAZAUD', age_text: '40', household_position: 'chef', occupation: 'cultivateur'});
        await add({...H1, first_name: 'Marie', last_name: 'MAZAUD', age_text: '38', household_position: 'épouse'});
        await add({...H1, first_name: 'Paul', last_name: 'MAZAUD', age_text: '10', household_position: 'fils'});
        await add({page_number: '2', household_key: '2', first_name: 'Pierre', last_name: 'DURAND', age_text: '130', household_position: 'fils'});
        await add({page_number: '2', household_key: '3', first_name: '', last_name: 'LACOMBE', age_text: '30', household_position: 'chef'});
        await apiPost('save_archive_digest_person', {archive_digest_id: did, page_number: '4', household_key: '4', person_mode: 'existing', person_id: 2, household_position: 'chef', age_text: '50'});
        await apiPost('save_archive_digest_person', {archive_digest_id: did, page_number: '4', household_key: '4', person_mode: 'existing', person_id: 3, household_position: 'fille', age_text: '5'});

        await t('GET ne crée rien : vérifications, valeurs, rues, CSV, colis, citation → pas de table « recueil_digest_page_meta »', async () => {
            for (const [a, q] of [['rcdp_checks', {id: did}], ['rcdp_suggest', {id: did}], ['rcdp_streets', {id: did}], ['rcdp_csv', {id: did}], ['rcdp_colis_people', {id: did}], ['rcdp_colis_export', {id: did}], ['rcdp_cite_preview', {id: did}]]) await api(a, q);
            assert.equal(php(`echo json_encode(db_table_exists($pdo, 'recueil_digest_page_meta'));`), false);
            const c = await api('rcdp_checks', {id: did});
            assert.deepStrictEqual(c.skipped.map(x => [x.page, x.vue.num, x.vue.label]), [['3', 3, '']], 'la vue 3 (sans numéro imprimé)');
            const kinds = c.problems.map(x => `${x.kind}:${x.page}:${x.detail}`).sort();
            assert.deepStrictEqual(kinds, ['age:2:130', 'head:2:2', 'name:2:first']);
            assert.ok(!(await apiErr('rcdp_checks', {id: 999999})).match(/^ok$/), 'id inconnu refusé');
        });

        await t('27 · « vue 3 : rien de relevé, oubli ? » ; ✕ ne la signale plus (la table se crée alors), ↶ Annuler la remet', async () => {
            await openDp('1');
            const sk = await page.textContent('#workspace .rcdp2-skip');
            assert.match(sk, /vue 3 : rien de relevé, oubli \?/); assert.ok(!/page 3/.test(sk), 'nommée par sa vue');
            await page.click('#workspace [data-rcdp2-skok="3"]');
            await page.waitForFunction(() => !document.querySelector('#workspace .rcdp2-skip'), null, {timeout: 10000});
            assert.equal(php(`echo json_encode(db_table_exists($pdo, 'recueil_digest_page_meta'));`), true);
            await toastUndo('vue 3 : ce n’est plus signalé');
            await page.waitForSelector('#workspace .rcdp2-skip [data-rcdp2-skok="3"]', {timeout: 10000});
        });

        await t('28 · « Vérifier avant « fini » » : âge impossible, foyer sans chef, nom incomplet, vue sautée ; « Dépouillée » montre les points sans bloquer', async () => {
            assert.equal((await page.textContent('#workspace [data-rcdp2-check] .rcdp2-badge')).trim(), '3');
            await page.click('#workspace [data-rcdp2-check]');
            const dlg = page.locator('dialog[open]');
            await dlg.locator('.rcdp2-chklist').waitFor();
            const txt = await dlg.textContent();
            assert.match(txt, /Rien n’est bloqué/);
            assert.match(txt, /vue 2 : Pierre DURAND, âge « 130 » impossible/); assert.match(txt, /vue 2 : foyer n° 2 sans chef de ménage/);
            assert.match(txt, /vue 2 : LACOMBE, il manque le prénom/); assert.match(txt, /vue sautée \?.*vue 3 : rien de relevé, oubli \?/s);
            await closeDlg();
            await openDp('2');
            await page.selectOption('#workspace [data-dp-pf="status"]', 'checked');
            await page.waitForSelector('#workspace [data-rcdp2-pchk]', {timeout: 10000});
            assert.match(await page.textContent('#workspace [data-rcdp2-pchk]'), /âge « 130 » impossible.*sans chef/s);
            await page.waitForTimeout(1500);
            const pj = JSON.parse((await api('archive_digest_search', {id: did})).rows[0].pages_json || '[]');
            assert.equal(pj.find(x => String(x.number) === '2')?.status, 'checked', 'l’état est enregistré quand même');
        });

        await t('29 · 📏 « 4 lignes sur la photo, 3 relevées · il en manque 1 ? », gardé', async () => {
            await openDp('1');
            assert.equal((await page.textContent('#workspace [data-rcdp2-cnt]')).trim(), '3 relevées');
            await page.fill('#workspace [data-rcdp2-lc]', '4');
            assert.match(await page.textContent('#workspace [data-rcdp2-cnt]'), /4 lignes sur la photo, 3 relevées · il en manque 1 \?/);
            assert.match(await page.getAttribute('#workspace [data-rcdp2-cnt]', 'class'), /is-warn/);
            await page.waitForTimeout(1200);
            assert.equal((await api('rcdp_checks', {id: did})).meta['1'].line_count, 4);
        });

        await t('23 · 33 · ＋ personne : la ligne reprend nom, lieu de naissance, nationalité (en gris) ; ✍ « Relevée par Louise DURAND »', async () => {
            await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); d.ownerFirst = 'Louise'; d.ownerLast = 'DURAND'; localStorage.setItem('genealogie-design', JSON.stringify(d)); });
            await page.click('#workspace tr[data-dp-hh="k:1"] [data-dp-hhadd]');
            const row = page.locator('#workspace tr[data-dp-i].is-draft').first();
            await row.waitFor();
            assert.equal(await row.locator('[data-dp-k="last_name"]').inputValue(), 'MAZAUD');
            assert.equal(await row.locator('[data-dp-k="birth_place"]').inputValue(), 'Valombre');
            assert.equal(await row.locator('[data-dp-k="nationality"]').inputValue(), 'française');
            assert.match(await row.locator('[data-dp-k="last_name"]').getAttribute('class'), /is-ditto/);
            assert.equal(await row.locator('[data-dp-k="last_name"]').getAttribute('title'), 'Repris de la ligne d’avant');
            assert.equal(await row.locator('[data-dp-k="first_name"]').inputValue(), '', 'le prénom change : pas repris');
            await row.locator('[data-dp-k="first_name"]').fill('Louis');
            await page.waitForFunction(() => /4 lignes sur la photo, 4 relevées ✓/.test(document.querySelector('#workspace [data-rcdp2-cnt]')?.textContent || ''), null, {timeout: 10000});
            const lo = await who('Louis', 'MAZAUD');
            assert.ok(lo, 'enregistré avec le nom repris'); assert.equal(lo.birth_place, 'Valombre'); assert.equal(lo.household_key, '1');
            await page.waitForTimeout(800);
            const m = (await api('rcdp_checks', {id: did})).meta['1'];
            assert.equal(m.done_by, 'Louise DURAND'); assert.match(m.done_at, /^\d{4}-\d\d-\d\d/);
            await openDp('1');
            assert.match(await page.textContent('#workspace .rcdp2-who'), /Relevée par Louise DURAND, le \d\d\/\d\d\/\d{4}/);
        });

        await t('24 · les valeurs déjà relevées proposées (prénoms, noms, métiers, lieux, rues)', async () => {
            await page.waitForSelector('#workspace datalist#rcdp2-dl-occupation', {state: 'attached', timeout: 10000});
            const dl = await page.evaluate(() => Object.fromEntries(['first_name', 'last_name', 'occupation', 'birth_place', 'street'].map(k => [k, [...document.querySelectorAll(`#rcdp2-dl-${k} option`)].map(o => o.value)])));
            assert.ok(dl.occupation.includes('cultivateur'), JSON.stringify(dl)); assert.ok(dl.last_name.includes('DURAND') && dl.last_name.includes('MAZAUD'));
            assert.ok(dl.first_name.includes('Marie')); assert.ok(dl.birth_place.includes('Valombre')); assert.ok(dl.street.includes('rue Haute'));
            assert.equal(await page.getAttribute('#workspace tr[data-dp-i] [data-dp-k="occupation"]', 'list'), 'rcdp2-dl-occupation');
            assert.equal(await page.getAttribute('#workspace [data-dp-ha="street"]', 'list'), 'rcdp2-dl-street');
            const s = await api('rcdp_suggest', {id: did}); assert.ok(s.street.includes('rue Haute'));
        });

        await t('25 · 🔍 loupe + règle qui suivent la ligne (« ligne 2 sur 4 ») ; ⚙️ Réglages avancés ; rien d’animé en « moins d’animations »', async () => {
            await page.click('#workspace [data-rcdp2-loupe]');
            assert.equal(await page.getAttribute('#workspace [data-rcdp2-loupe]', 'aria-pressed'), 'true');
            await page.waitForSelector('#workspace .h-rc-figure .rcdp2-ruler', {state: 'attached'});
            await page.waitForSelector('#workspace .rcdp2-loupe', {state: 'attached'});
            await page.focus('#workspace tr[data-dp-i="1"] [data-dp-k="first_name"]');
            await page.waitForFunction(() => /ligne 2 sur 4/.test(document.querySelector('#workspace .rcdp2-loupe [data-rcdp2-lno]')?.textContent || ''), null, {timeout: 5000});
            const top1 = await page.$eval('#workspace .rcdp2-ruler', x => parseFloat(x.style.top));
            await page.focus('#workspace tr[data-dp-i="2"] [data-dp-k="first_name"]');
            await page.waitForFunction(() => /ligne 3 sur 4/.test(document.querySelector('#workspace .rcdp2-loupe [data-rcdp2-lno]')?.textContent || ''), null, {timeout: 5000});
            assert.ok(await page.$eval('#workspace .rcdp2-ruler', x => parseFloat(x.style.top)) >= top1, 'la règle descend');
            assert.match(await page.textContent('#workspace .rcdp2-adv summary'), /⚙️ Réglages avancés ▸/);
            assert.match(await page.textContent('#workspace .rcdp2-adv'), /✓ aucune ligne sautée.*✗ la loupe cache/s);
            assert.notEqual(await page.$eval('#workspace .rcdp2-ruler', x => getComputedStyle(x).transitionDuration), '0s', 'animé d’habitude');
            await page.emulateMedia({reducedMotion: 'reduce'});
            assert.ok(await page.$eval('#workspace .rcdp2-ruler', x => parseFloat(getComputedStyle(x).transitionDuration) < 0.01), 'pas d’animation');
            await page.emulateMedia({reducedMotion: 'no-preference'});
            await page.click('#workspace [data-rcdp2-loupe]');
            assert.equal(await page.$$eval('#workspace .rcdp2-ruler, #workspace .rcdp2-loupe', x => x.length), 0);
        });

        await t('26 · Page↓ / Page↑ changent de vue même dans une case ; pas dans un texte long ni quand une fenêtre est ouverte ; ⌨ les rappelle', async () => {
            await page.click('#workspace .rcdp2-keys summary');
            assert.match(await page.textContent('#workspace .rcdp2-keys'), /Page↓ \/ Page↑.*la vue suivante \/ précédente.*Pas dans un texte long/s);
            await page.click('#workspace .rcdp2-keys summary');
            await page.focus('#workspace tr[data-dp-i="0"] [data-dp-k="occupation"]');
            await page.keyboard.press('PageDown');
            await page.waitForFunction(() => /page 2/.test(document.querySelector('#workspace .h-dp-peoplehead h3')?.textContent || ''), null, {timeout: 10000});
            await page.waitForTimeout(400);
            await page.focus('#workspace [data-dp-lnew]');
            await page.keyboard.press('PageDown'); await page.waitForTimeout(600);
            assert.equal(await pageNo(), '2', 'pas dans un texte long');
            await page.click('#workspace [data-rcdp2-check]'); await page.locator('dialog[open]').waitFor();
            await page.keyboard.press('PageDown'); await page.waitForTimeout(600);
            assert.equal(await pageNo(), '2', 'pas quand une fenêtre est ouverte');
            await closeDlg();
            await page.focus('#workspace tr[data-dp-i] [data-dp-k="last_name"]');
            await page.keyboard.press('PageUp');
            await page.waitForFunction(() => /page 1/.test(document.querySelector('#workspace .h-dp-peoplehead h3')?.textContent || ''), null, {timeout: 10000});
        });

        await t('30 · 👪 les fiches d’un foyer : rien sans coche ; père, mère, enfant + liens + source ; ↶ Annuler retire tout', async () => {
            await openDp('1');
            const before = php(`echo (int) $pdo->query('SELECT COUNT(*) FROM persons')->fetchColumn();`);
            await page.click('#workspace tr[data-dp-hh="k:1"] [data-rcdp2-hh]');
            const dlg = page.locator('dialog[open]');
            await dlg.locator('[data-rcdp2-p]').first().waitFor();
            assert.equal(await dlg.locator('[data-rcdp2-p]').count(), 4);
            assert.equal(await dlg.locator('[data-rcdp2-on]:checked').count(), 0, 'rien de coché d’avance');
            const roles = await dlg.locator('[data-rcdp2-role]').evaluateAll(s => s.map(x => x.value));
            assert.deepStrictEqual(roles, ['father', 'mother', 'child', 'alone']);
            assert.match(await dlg.textContent(), /✓ les fiches et les liens d’un coup.*✗ vérifie les liens proposés/s);
            await dlg.locator('button[type=submit]').click(); await page.waitForTimeout(500);
            assert.ok(await dlg.isVisible(), 'sans coche : la fenêtre reste, rien n’est créé');
            assert.equal(php(`echo (int) $pdo->query('SELECT COUNT(*) FROM persons')->fetchColumn();`), before);
            for (const i of [0, 1, 2]) await dlg.locator(`[data-rcdp2-p="${i}"] [data-rcdp2-on]`).check();
            await dlg.locator('button[type=submit]').click();
            await page.locator('.toast', {hasText: '👪 3 fiche(s) créée(s), 3 reliée(s).'}).first().waitFor({timeout: 10000});
            assert.equal(php(`echo (int) $pdo->query('SELECT COUNT(*) FROM persons')->fetchColumn();`), before + 3);
            const [je, ma, pa] = [await who('Jean', 'MAZAUD'), await who('Marie', 'MAZAUD'), await who('Paul', 'MAZAUD')];
            assert.ok(je.person_id && ma.person_id && pa.person_id, 'reliées à leur fiche');
            assert.ok(!(await who('Louis', 'MAZAUD')).person_id, 'pas cochée : rien');
            const par = php(`echo json_encode($pdo->query("SELECT f.partner1_id FROM family_children c JOIN families f ON f.id=c.family_id WHERE c.child_id=${pa.person_id} UNION SELECT f.partner2_id FROM family_children c JOIN families f ON f.id=c.family_id WHERE c.child_id=${pa.person_id}")->fetchAll(PDO::FETCH_COLUMN));`).filter(Boolean).map(Number).sort();
            assert.deepStrictEqual(par, [Number(je.person_id), Number(ma.person_id)].sort(), 'Paul a son père et sa mère');
            const cit = php(`echo json_encode($pdo->query("SELECT l.page FROM source_links l WHERE l.note LIKE 'rcdp:${did}:%'")->fetchAll(PDO::FETCH_COLUMN));`);
            assert.equal(cit.length, 3); assert.match(cit[0], /^Recensement 1921, Valombre, cote DURAND 7, vue 1$/);
            await toastUndo('fiche(s) créée(s)');
            await page.waitForTimeout(800);
            assert.equal(php(`echo (int) $pdo->query('SELECT COUNT(*) FROM persons')->fetchColumn();`), before);
            assert.ok(!(await who('Jean', 'MAZAUD')).person_id, 'déliées');
            assert.equal(php(`echo (int) $pdo->query("SELECT COUNT(*) FROM source_links WHERE note LIKE 'rcdp:%'")->fetchColumn();`), 0);
        });

        let jeanCite = null;
        await t('31 · ❝ relier à sa fiche ajoute « Recensement 1921, Valombre, cote DURAND 7, vue 1 » ; « Citer sur les fiches reliées » sans doublon ; ↶ Annuler', async () => {
            const je = await who('Jean', 'MAZAUD');
            const res = await apiPost('rcdp_person_link', {id: je.id, person_id: 1});
            jeanCite = res.result.cite; assert.equal(jeanCite.links.length, 1);
            const src = php(`echo json_encode($pdo->query("SELECT s.title, l.page FROM source_links l JOIN sources s ON s.id=l.source_record_id WHERE l.entity_type='person' AND l.entity_id=1 AND l.note LIKE 'rcdp:%'")->fetchAll(PDO::FETCH_ASSOC));`);
            assert.equal(src.length, 1); assert.equal(src[0].title, 'Recensement 1921, Valombre'); assert.equal(src[0].page, 'Recensement 1921, Valombre, cote DURAND 7, vue 1');
            await openDp('1');
            await page.click('#workspace [data-rcdp2-cite]');
            const dlg = page.locator('dialog[open]');
            await dlg.locator('.rcdp2-cite').waitFor();
            assert.match(await dlg.locator('.rcdp2-cite').textContent(), /Recensement 1921, Valombre, cote DURAND 7, vue 1/);
            assert.match(await dlg.textContent(), /3 fiche\(s\) reliée\(s\)/);
            await dlg.locator('button[type=submit]').click();
            await page.locator('.toast', {hasText: '❝ Citation ajoutée sur 2 fiche(s).'}).first().waitFor({timeout: 10000});
            assert.equal(php(`echo (int) $pdo->query("SELECT COUNT(*) FROM source_links WHERE note LIKE 'rcdp:${did}:%'")->fetchColumn();`), 3);
            assert.match(php(`echo json_encode($pdo->query("SELECT page FROM source_links WHERE entity_id=3 AND note LIKE 'rcdp:%'")->fetchColumn());`), /vue 4$/);
            await toastUndo('Citation ajoutée');
            assert.equal(php(`echo (int) $pdo->query("SELECT COUNT(*) FROM source_links WHERE note LIKE 'rcdp:${did}:%'")->fetchColumn();`), 1, 'celle de Jean reste');
        });

        await t('32 · 🗺 les rues : « rue Haute » placée d’après le point déjà dans l’app, aucun appel extérieur ; aussi depuis la fiche du village', async () => {
            outside.length = 0;
            await page.click('#workspace [data-rcdp2-streets]');
            const dlg = page.locator('dialog[open]');
            await dlg.locator('.rcdp2-streets').waitFor();
            assert.equal(await dlg.locator('svg.rcdp2-plan circle').count(), 1);
            assert.match(await dlg.locator('.rcdp2-streets').textContent(), /📍 rue Haute 1 foyer\(s\)/);
            assert.match(await dlg.textContent(), /1 rue\(s\) sur 1 placée\(s\)/);
            await closeDlg();
            assert.deepStrictEqual(outside, [], 'rien n’est cherché ailleurs (pas de géocodage, pas d’Overpass)');
            const key = php(`$r = $pdo->query("SELECT id, name, county, admin4_code FROM places WHERE id=${ids.place}")->fetch(PDO::FETCH_ASSOC); echo json_encode(village_key($r));`);
            await page.evaluate(k => { const A = window.LCNDA_APP; A.state.hVillage = k; A.state.listType = 'villages'; A.setModule('listes'); }, key);
            await page.waitForSelector('#workspace .rcdp-village [data-rcdp2-vstreets]', {timeout: 30000});
            await page.waitForTimeout(800); const n0 = outside.length; // la fiche du village charge ses fonds de carte habituels : seul compte ce que fait le bouton
            await page.click('#workspace [data-rcdp2-vstreets]');
            await page.locator('dialog[open] .rcdp2-streets').waitFor({timeout: 10000});
            assert.match(await page.locator('dialog[open] .rcdp2-streets').textContent(), /rue Haute/);
            await closeDlg();
            const st = await api('rcdp_streets', {id: did}); assert.equal(st.placed, 1); assert.equal(st.streets[0].from, 'points');
            assert.deepStrictEqual(outside.slice(n0).filter(u => !/tile|wmts|wikimedia/i.test(u)), [], 'le bouton des rues ne cherche rien ailleurs');
        });

        await t('34 · ⤓ CSV pour un cercle : sans la vivante ni la fiche confidentielle, enregistré sur l’appareil', async () => {
            await openDp('1');
            await page.click('#workspace [data-rcdp2-csv]');
            const dlg = page.locator('dialog[open]');
            await dlg.locator('[name=sep]').first().waitFor();
            const txt = await dlg.textContent();
            assert.match(txt, /6 ligne\(s\)/); assert.match(txt, /Laissées de côté : 1 personne\(s\) vivante\(s\) ou peut-être vivante\(s\), 1 fiche\(s\) confidentielle\(s\)/);
            assert.match(txt, /✓ s’ouvre tel quel.*✗ certains sites attendent la virgule/s);
            await dlg.locator('[name=sep][value=","]').check();
            const [dl] = await Promise.all([page.waitForEvent('download', {timeout: 10000}), dlg.locator('button[type=submit]').click()]);
            const csv = fs.readFileSync(await dl.path(), 'utf8');
            assert.ok(csv.startsWith('\ufeffCommune,Année,Type,Cote,Page,Vue'), csv.slice(0, 80));
            assert.match(csv, /MAZAUD/); assert.match(csv, /vue 1/); assert.match(csv, /rue Haute/);
            assert.ok(!/VALOMBRE|Catherine|Anne/.test(csv), 'ni vivante ni confidentielle');
            assert.match(dl.suggestedFilename(), /\.csv$/);
        });

        await t('22 · 📦 colis : la vivante seulement avec son accord, la confidentielle jamais ; aller-retour avec les photos des vues, ↶ Annuler', async () => {
            const anne = await who('Anne', 'LACOMBE'), cat = await who('Catherine', 'VALOMBRE');
            const cp = await api('rcdp_colis_people', {id: did});
            assert.deepStrictEqual(cp.living.map(x => x.id), [anne.id]); assert.equal(cp.private, 1);
            const plain = await api('rcdp_colis_export', {id: did});
            const names = d => d.data.people.map(x => `${x.first_name} ${x.last_name}`);
            assert.ok(!names(plain).includes('Anne LACOMBE') && !names(plain).some(n => /VALOMBRE/.test(n)), JSON.stringify(names(plain)));
            assert.ok(names(plain).includes('Jean MAZAUD'));
            assert.ok(plain.data.people.every(x => !('person_id' in x) && !('notes' in x) && !('id' in x)), 'ni fiche, ni note, ni identifiant');
            assert.equal(plain.media.length, 5, 'les photos des vues 1–5');
            const ok = await api('rcdp_colis_export', {id: did, consent: `${anne.id},${cat.id}`});
            assert.ok(names(ok).includes('Anne LACOMBE')); assert.ok(!names(ok).some(n => /VALOMBRE/.test(n)), 'la confidentielle ne part jamais, même cochée');
            // l'écran : la vivante à cocher, puis le colis en préparation
            await openDp('1');
            await page.evaluate(() => localStorage.removeItem('genealogie-colis'));
            await page.click('#workspace [data-rcdp2-colis]');
            const dlg = page.locator('dialog[open]');
            await dlg.locator('.rcdp2-liv').waitFor();
            assert.match(await dlg.textContent(), /Anne LACOMBE/); assert.ok(!/VALOMBRE/.test(await dlg.textContent()));
            await dlg.locator(`[data-rcdp2-ok="${anne.id}"]`).check();
            await dlg.locator('button[type=submit]').click();
            await page.waitForSelector('dialog.cl-build[open]', {timeout: 20000});
            const d = await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-colis')).draft);
            assert.ok(d.extras.some(x => x.type === 'depouillement' && x.id === `${did}~${anne.id}`), JSON.stringify(d));
            await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(x => x.close()));
            await page.evaluate(() => localStorage.removeItem('genealogie-colis'));
            // l'aller-retour : emballé, rouvert, rangé comme un nouveau dépouillement
            const nBefore = php(`echo (int) $pdo->query('SELECT COUNT(*) FROM archive_digest_entries')->fetchColumn();`);
            const parts = await page.evaluate(async id => {
                const C = window.LCNDA_EXT.colis, A = window.LCNDA_APP;
                const post = (a, b) => A.api(a, {}, {method: 'POST', body: b}).then(x => x?.result ?? x);
                const e = await C.type('depouillement').exportItem(id, {});
                const b = await post('colis_build', {src: [], extras: [{type: 'depouillement', ref: id, title: e.title, icon: e.icon, data: e.data, media: e.media || []}], to: 'Paul', from: 'Marie', part: 0, opts: {}});
                let st; do { st = await post('colis_step', {token: b.token}); } while (st.phase !== 'done');
                const blob = await (await fetch(`api.php?action=colis_dl&token=${b.token}&n=1`)).blob();
                await C.openFiles([new File([blob], st.parts[0].name)]);
                return st.parts.length;
            }, String(did));
            assert.equal(parts, 1);
            await page.waitForSelector('dialog.cl-recv', {timeout: 30000});
            await page.click('dialog.cl-recv [data-cl-btn="keep"]');
            await page.waitForFunction(() => [...document.querySelectorAll('.ui-toast, .toast')].some(x => /Colis rangé/.test(x.textContent)), null, {timeout: 60000});
            const got = php(`$d = $pdo->query("SELECT id, notes FROM archive_digest_entries ORDER BY id DESC LIMIT 1")->fetch(PDO::FETCH_ASSOC);
                echo json_encode(['n' => (int) $pdo->query('SELECT COUNT(*) FROM archive_digest_entries')->fetchColumn(), 'notes' => $d['notes'],
                'people' => $pdo->query("SELECT first_name||' '||last_name FROM archive_digest_people WHERE archive_digest_id={$d['id']}")->fetchAll(PDO::FETCH_COLUMN),
                'media' => (int) $pdo->query("SELECT COUNT(*) FROM archive_digest_media WHERE archive_digest_id={$d['id']}")->fetchColumn()]);`);
            assert.equal(got.n, nBefore + 1); assert.match(got.notes, /^📦/);
            assert.ok(got.people.includes('Jean MAZAUD') && !got.people.some(n => /VALOMBRE|Anne/.test(n)), JSON.stringify(got.people));
            assert.equal(got.media, 5, 'les photos des vues suivent');
            await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(x => x.close()));
            await page.evaluate(() => [...document.querySelectorAll('.ui-toast, .toast')].reverse().find(x => /Colis rangé/.test(x.textContent) && x.querySelector('button')).querySelector('button').click());
            await page.waitForTimeout(2500);
            assert.equal(php(`echo (int) $pdo->query('SELECT COUNT(*) FROM archive_digest_entries')->fetchColumn();`), nBefore, '↶ Annuler retire le dépouillement reçu');
        });

        await t('390 px : la tête du dépouillement, la page et les fenêtres sans débordement', async () => {
            await page.setViewportSize({width: 390, height: 844});
            await openDp('1');
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'page');
            for (const b of ['[data-rcdp2-check]', '[data-rcdp2-csv]', '[data-rcdp2-streets]']) {
                await page.click(`#workspace ${b}`);
                await page.locator('dialog[open]').waitFor();
                await page.waitForTimeout(300);
                assert.ok(await page.evaluate(() => { const d = document.querySelector('dialog[open]'); return d.scrollWidth <= d.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1; }), b);
                await closeDlg();
            }
            await page.setViewportSize({width: 1440, height: 900});
        });

        await t('mode consultation : rien qui écrit, le serveur refuse, ni CSV ni colis, pas de nom caché', async () => {
            await apiPost('kiosk_enter', {password: 'abcd1234'});
            await page.reload({waitUntil: 'load'}); await boot();
            await page.waitForFunction(() => document.body.classList.contains('is-kiosk'), null, {timeout: 20000});
            await openDp('1');
            assert.equal(await page.$$eval('#workspace [data-rcdp2-cite], #workspace [data-rcdp2-csv], #workspace [data-rcdp2-colis], #workspace [data-rcdp2-skok], #workspace [data-rcdp2-hh], #workspace [data-rcdp2-lc]', x => x.length), 0, 'pas de bouton qui écrit');
            assert.ok(await page.$('#workspace [data-rcdp2-check]'), 'regarder reste possible');
            assert.match(await postErr('rcdp_meta', {archive_digest_id: did, page_number: '1', line_count: 9}), /consultation/i);
            assert.match(await postErr('rcdp_hh_fiches', {archive_digest_id: did, people: [{id: 1, role: 'alone'}]}), /consultation/i);
            assert.match(await postErr('rcdp_cite', {archive_digest_id: did}), /consultation/i);
            assert.match(await apiErr('rcdp_csv', {id: did}), /consultation/i);
            assert.match(await apiErr('rcdp_colis_export', {id: did}), /consultation/i);
            assert.match(await apiErr('rcdp_colis_people', {id: did}), /consultation/i);
            const c = await api('rcdp_checks', {id: did});
            assert.ok(!/VALOMBRE|Louise DURAND/.test(JSON.stringify(c)), 'ni nom caché, ni nom du profil');
            assert.deepStrictEqual((await api('rcdp_suggest', {id: did})).last_name, []);
            assert.equal((await api('rcdp_checks', {id: did})).meta['1'].line_count, 4, 'rien n’a changé');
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
