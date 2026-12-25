#!/usr/bin/env node
/* 🔒 Visibilité… : « Confidentiel » partout et « 🙈 Masqué à l'écran » pour une image (assets/js/app-visibilite.js, lib/visibilite.php).
 *  1. une lecture (GET) n'écrit rien : ni la table element_visibility, ni la clé, ni le repère ;
 *  2. clic droit → « 🔒 Visibilité… » → « 🙈 Masqué à l'écran » + « ＋ Nouvelle raison… » ; Ctrl+Maj+L sur une note ; un lieu de la liste ;
 *  3. une image masquée : son vrai fichier n'est jamais demandé (réseau), un carré neutre à sa place ; « 👁 Afficher cette fois » jamais retenu ;
 *  4. exports, partage, site, livre : rien de confidentiel ni de masqué, et le nombre est dit (« Voir lesquels ») ; la sauvegarde à moi garde tout ;
 *  5. Réglages → 🔒 Confidentialité : 1440 px, 390 px, sombre ; « Ne plus rendre confidentiel » ↶ ; raisons : ajouter, renommer, supprimer ↶ ;
 *  6. consultation (kiosque) et invité du réseau : lecture seule, rien de confidentiel ni de masqué (même pas le carré) ;
 *  7. « Qui peut les afficher ? » : avec le mot de passe de cette généalogie, puis personne ;
 *  8. pas d'erreur JavaScript, aucune requête vers l'extérieur venue d'ici.
 * Noms fictifs (MAZAUD, LACOMBE, DURAND, VALOMBRE) ; des images unies générées, aucune vraie image choquante.
 *   node tests/test-visibilite.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const {spawn, spawnSync} = require('child_process');
let chromium; try { ({chromium} = require('playwright')); } catch (_) { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); }
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
const attendre = require('./lib/attendre.js'); // (waitForFunction n’attend pas une promesse)
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
// ce qui ne doit jamais sortir : l'image confidentielle, la source, la note et le lieu confidentiels, l'image masquée
const SECRETS = ['MEDIASECRET', 'lettre-paul', 'SOURCESECRET', 'NOTESECRET', 'LIEUSECRET', 'MASQUEXYZ', 'registre-militaire'];
const noSecret = (txt, what) => SECRETS.forEach(s => assert.ok(!txt.includes(s), `${what} : « ${s} » ne doit pas y être`));
const PW = 'mot-de-passe-essai';
const GATE = 'porte-essai-visibilite';

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-vis-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_GATE_SECRET: GATE};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
// des images unies (aucune vraie image)
$img = function ($name, $r, $g, $b) { $im = imagecreatetruecolor(64, 48); imagefill($im, 0, 0, imagecolorallocate($im, $r, $g, $b)); imagepng($im, MEDIA_DIR . '/' . $name); imagedestroy($im); };
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Jean','MAZAUD','male','deceased')"); $jean = (int) $pdo->lastInsertId();
$pdo->exec("INSERT INTO places(name, country, latitude, longitude) VALUES('Ferme VALOMBRE', 'France', 45.1, 3.2)"); $place = (int) $pdo->lastInsertId();
$pdo->exec("INSERT INTO places(name, country, latitude, longitude) VALUES('Adresse de la tante LIEUSECRET', 'France', 44.1, 2.2)"); $placeS = (int) $pdo->lastInsertId();
$tag = function ($t) use ($pdo) { $s = $pdo->prepare('SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1'); $s->execute([$t]); return (int) $s->fetchColumn(); };
$pdo->prepare("INSERT INTO events(scope, person_id, event_type_id, date_text, year, sort_date, place_id) VALUES('person',?,?,'2 février 1850',1850,'1850-01-01',?)")->execute([$jean, $tag('BIRT'), $place]); $birth = (int) $pdo->lastInsertId();
$ids = [];
foreach ([['mariage-durand.png', 'Mariage DURAND, 1921', [200, 180, 140]], ['registre-militaire.png', 'Registre militaire MASQUEXYZ', [120, 30, 30]], ['lettre-paul.png', 'Lettre de l’oncle Paul MEDIASECRET', [150, 170, 200]], ['ferme.png', 'Ferme VALOMBRE', [180, 200, 150]]] as [$f, $t, $c]) {
    $img($f, ...$c);
    $pdo->prepare("INSERT INTO media(title, media_type, filename, source_type) VALUES(?, 'image', ?, 'upload')")->execute([$t, $f]); $id = (int) $pdo->lastInsertId(); $ids[] = $id;
    $pdo->prepare("INSERT INTO media_links(media_id, entity_type, entity_id) VALUES(?, 'person', ?)")->execute([$id, $jean]);
}
$pdo->exec("INSERT INTO sources(title) VALUES('Acte de naissance de Jean MAZAUD')"); $src = (int) $pdo->lastInsertId();
$pdo->exec("INSERT INTO sources(title) VALUES('SOURCESECRET carnet LACOMBE')"); $srcS = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO source_links(entity_type, entity_id, source_record_id, page) VALUES('event', ?, ?, 'p. 3')")->execute([$birth, $src]);
$pdo->prepare("INSERT INTO source_links(entity_type, entity_id, source_record_id, page) VALUES('person', ?, ?, 'p. 9')")->execute([$jean, $srcS]);
$pdo->prepare("INSERT INTO notes(entity_type, entity_id, title, body) VALUES('person', ?, 'Souvenirs', 'NOTENORMALE')")->execute([$jean]);
$pdo->prepare("INSERT INTO notes(entity_type, entity_id, title, body) VALUES('person', ?, 'Soupçons', 'NOTESECRET héritage LACOMBE')")->execute([$jean]); $noteS = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT OR REPLACE INTO app_settings(key, value) VALUES('start_person_id', ?)")->execute([(string) $jean]);
echo json_encode(['jean' => $jean, 'place' => $place, 'placeS' => $placeS, 'mariage' => $ids[0], 'registre' => $ids[1], 'lettre' => $ids[2], 'ferme' => $ids[3], 'src' => $src, 'srcS' => $srcS, 'noteS' => $noteS]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/jean/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: ['ignore', 'ignore', process.env.VIS_LOG ? fs.openSync(process.env.VIS_LOG, 'a') : 'ignore']});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const get = async (q, headers = {}) => { const r = await fetch(base + 'api.php?' + new URLSearchParams(q), {headers}); return {status: r.status, type: r.headers.get('content-type') || '', buf: Buffer.from(await r.arrayBuffer())}; };
    const file = async (rel, headers = {}) => (await fetch(base + rel, {headers})).status;
    const unzipAll = buf => { const f = path.join(tmp, 'x-' + Date.now() + '.zip'); fs.writeFileSync(f, buf); const r = spawnSync('unzip', ['-p', f], {encoding: 'latin1', maxBuffer: 1 << 28}); fs.unlinkSync(f); return Buffer.from(r.stdout || '', 'latin1').toString('utf8'); };
    const sql = q => spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `$p = new PDO('sqlite:' . getenv('GENEALOGY_DATA_DIR') . '/genealogy.sqlite'); echo json_encode($p->query(${JSON.stringify(q)})->fetchAll(PDO::FETCH_NUM));`], {cwd: root, encoding: 'utf8', env}).stdout;
    const browser = await chromium.launch();
    const errs = [], external = [], requested = [];
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        await ctx.route(u => u.hostname !== '127.0.0.1', route => { external.push(route.request().url()); route.abort(); });
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        p.on('request', r => requested.push(r.url()));
        const boot = async () => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_VIS && (window.LCNDA_UI?.ctxExtras || []).some(f => f._vis), null, {timeout: 30000}); await sleep(400); };
        await boot();
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const post = (a, b) => p.evaluate(async ([x, y]) => { try { const r = await window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}); return r.result || r; } catch (e) { return {error: e.message}; } }, [a, b]);
        const goDocs = async () => { await p.evaluate(() => window.LCNDA_APP.setModule('documents')); await p.waitForSelector('[data-ong-page="documents"] [data-ong-card]', {timeout: 15000}); await sleep(400); };
        const card = title => p.locator('[data-ong-page="documents"] [data-ong-card]', {hasText: title}).first();
        const ctxVis = async target => { await target.click({button: 'right'}); const it = p.locator('.ui-actmenu [role=menuitem], .ui-actmenu button', {hasText: 'Visibilité…'}).first(); await it.waitFor({timeout: 5000}); await it.click(); await p.waitForSelector('dialog.vis-dlg[open]', {timeout: 5000}); };
        const closeDlg = async () => { await p.evaluate(() => document.querySelectorAll('dialog.vis-dlg[open]').forEach(d => d.close())); };
        const goSettings = async () => { await p.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'confidentialite'; A.setModule('maintenance'); }); await p.waitForSelector('[data-vis-page]', {timeout: 15000}); await sleep(300); };
        const undoLast = async () => { await p.locator('button', {hasText: '↶ Annuler'}).last().click(); await sleep(700); };
        const openList = async type => { await p.evaluate(tp => { const x = document.createElement('button'); x.dataset.openList = tp; document.body.append(x); x.click(); x.remove(); }, type); await sleep(1500); };

        /* ═════ 1. une lecture n'écrit rien ═════ */
        await t('GET n’écrit rien : ni table, ni clé, ni repère (vis_state, vis_list, vis_get, vis_export_summary, list, documents, réglages)', async () => {
            for (const [a, q] of [['vis_state', {}], ['vis_list', {}], ['vis_get', {kind: 'media', id: ID.registre}], ['vis_export_summary', {}], ['list', {type: 'media'}]]) { const r = await api(a, q); assert.ok(!r.error, a + ' : ' + r.error); }
            await goDocs(); await goSettings();
            assert.equal(sql("SELECT name FROM sqlite_master WHERE name='element_visibility'"), '[]', 'pas de table element_visibility après des lectures');
            assert.ok(!fs.existsSync(path.join(tmp, 'visibilite-cle.txt')), 'pas de clé écrite');
            assert.ok(!fs.readdirSync(tmp).some(f => /^visibilite-.*\.json$/.test(f)), 'pas de repère écrit');
        });
        await t('Réglages → 🔒 Confidentialité : l’onglet est rangé dans Données, vide pour l’instant', async () => {
            assert.ok(await p.evaluate(() => (window.LCNDA_APP.defaultMaintenanceTabs || []).some(x => x[0] === 'confidentialite')));
            assert.ok(await p.isVisible('[data-vis-page] .vis-empty'));
        });

        /* ═════ 2. 🔒 Visibilité… : clic droit, ⋯, raccourci ═════ */
        await t('clic droit sur un document → « 🔒 Visibilité… » → 🙈 Masqué à l’écran, puis « ＋ Nouvelle raison… » retenue', async () => {
            await goDocs();
            await ctxVis(card('Registre militaire'));
            assert.ok(await p.isVisible('dialog.vis-dlg [data-vis-conf]'), 'case 🔒 Confidentiel');
            assert.ok(await p.isVisible('dialog.vis-dlg [data-vis-mask]'), 'case 🙈 pour une image');
            await p.check('dialog.vis-dlg [data-vis-mask]');
            await p.waitForFunction(id => Object.prototype.hasOwnProperty.call(window.LCNDA_VIS.state().masked || {}, String(id)), ID.registre, {timeout: 5000});
            await p.click('dialog.vis-dlg [data-vis-newbtn]');
            await p.fill('dialog.vis-dlg [data-vis-newtxt]', 'Accident de ferme');
            await p.click('dialog.vis-dlg [data-vis-newok]');
            await p.waitForFunction(id => window.LCNDA_VIS.state().masked?.[String(id)] === 'Accident de ferme', ID.registre, {timeout: 5000});
            assert.ok(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-visibilite-raisons') || '[]').includes('Accident de ferme')), 'raison gardée pour la prochaine fois');
            assert.ok(await p.isChecked('dialog.vis-dlg input[name="vis-reason"][value="Accident de ferme"]'));
            await closeDlg();
            assert.equal(sql("SELECT name FROM sqlite_master WHERE name='element_visibility'"), '[["element_visibility"]]', 'la table naît à la première écriture');
        });
        await t('une fiche garde sa propre case (is_private) : le panneau la montre, rien n’est recopié', async () => {
            const g = await api('vis_get', {kind: 'person', id: ID.jean}); assert.equal(g.own, true); assert.equal(g.can_mask, false);
        });
        await t('Ctrl+Maj+L sur une note de la liste → 🔒 Confidentiel', async () => {
            await openList('notes_list');
            const row = p.locator('[data-lp="notes"] tr[data-sel-id]', {hasText: 'NOTESECRET'}).first(); await row.waitFor({timeout: 10000});
            await row.hover(); await p.keyboard.press('Control+Shift+L');
            await p.waitForSelector('dialog.vis-dlg[open]', {timeout: 5000});
            assert.equal(await p.isVisible('dialog.vis-dlg [data-vis-mask]'), false, 'pas de 🙈 pour une note');
            await p.check('dialog.vis-dlg [data-vis-conf]');
            await p.waitForFunction(id => (window.LCNDA_VIS.state().conf?.note || []).map(Number).includes(id), ID.noteS, {timeout: 5000});
            await closeDlg();
        });
        await t('un lieu de la liste (clic droit) → 🔒 Confidentiel ; le petit 🔒 sur sa ligne', async () => {
            await openList('places');
            const row = p.locator('table[data-col-list="places"] tr[data-vis-kind="place"]', {hasText: 'LIEUSECRET'}).first(); await row.waitFor({timeout: 10000});
            await ctxVis(row.locator('td').first());
            await p.check('dialog.vis-dlg [data-vis-conf]');
            await p.waitForFunction(id => (window.LCNDA_VIS.state().conf?.place || []).map(Number).includes(id), ID.placeS, {timeout: 5000});
            await closeDlg(); await sleep(800);
            assert.ok(await p.locator('table[data-col-list="places"] tr', {hasText: 'LIEUSECRET'}).first().locator('[data-vis-lock]').count() > 0, 'le 🔒 sur la ligne');
        });
        await t('image et source rendues confidentielles ; le 🔒 dans le coin de la vignette', async () => {
            assert.ok(!(await post('vis_set', {kind: 'media', id: ID.lettre, confidential: 1})).error);
            assert.ok(!(await post('vis_set', {kind: 'source', id: ID.srcS, confidential: 1})).error);
            await p.evaluate(() => window.LCNDA_VIS.refresh());
            await goDocs(); await sleep(400);
            assert.ok(await card('Lettre de l’oncle Paul').locator('[data-vis-lock].is-corner').count() === 1, 'le 🔒 dans le coin');
            assert.ok(await card('Ferme VALOMBRE').locator('[data-vis-lock]').count() === 0);
        });

        /* ═════ 3. 🙈 une image masquée n'est jamais demandée ═════ */
        await t('image masquée : le vrai fichier n’est jamais demandé ; un carré neutre avec sa raison', async () => {
            requested.length = 0;
            await boot(); await goDocs();
            const src = await card('Registre militaire').locator('img').first().getAttribute('src');
            assert.ok(/__masquee__/.test(src || ''), 'la vignette est le carré neutre : ' + src);
            await p.evaluate(id => { const A = window.LCNDA_APP; A.state.currentPersonId = id; A.setModule('personnes'); }, ID.jean); await sleep(1500);
            await openList('media'); await sleep(500);
            assert.deepStrictEqual(requested.filter(u => /registre-militaire/.test(u)), [], 'aucune requête vers le vrai fichier');
            const lst = JSON.stringify(await api('list', {type: 'media'})); assert.ok(!lst.includes('registre-militaire'), 'le nom du fichier ne quitte pas le serveur');
            const sq = await p.evaluate(id => window.LCNDA_APP.mediaPreviewHtml({id, title: 'x', media_type: 'image', filename: `__masquee__/${id}.svg`}, 'x'), ID.registre);
            assert.ok(/data-vis-square/.test(sq) && /Accident de ferme/.test(sq) && !/<img/.test(sq), 'mediaPreviewHtml : le carré, pas d’image');
            const svg = await fetch(base + `media/__masquee__/${ID.registre}.svg`); assert.equal(svg.status, 200); const body = await svg.text();
            assert.ok(/Image masquée/.test(body) && /Accident de ferme/.test(body) && !/<image|href=/.test(body), 'le carré : du texte, aucune image');
        });
        await t('visionneuse : « 👁 Afficher cette fois », jamais retenu', async () => {
            const item = {id: ID.registre, title: 'Registre militaire MASQUEXYZ', media_type: 'image', filename: `__masquee__/${ID.registre}.svg`};
            await p.evaluate(it => window.LCNDA_APP.openLightbox([it], 0), item);
            await p.waitForSelector('#lightbox [data-vis-big]', {timeout: 5000});
            assert.equal(await p.evaluate(() => !!document.querySelector('#lightbox img[src*="registre-militaire"]')), false);
            await p.click('#lightbox [data-vis-show]');
            await p.waitForFunction(() => { const i = [...document.querySelectorAll('#lightbox img')].find(x => /registre-militaire/.test(x.src)); return i && i.complete && i.naturalWidth > 0; }, null, {timeout: 5000});
            await p.evaluate(() => document.querySelector('#lightbox').close());
            await p.evaluate(it => window.LCNDA_APP.openLightbox([it], 0), item);
            await p.waitForSelector('#lightbox [data-vis-big]:not([hidden])', {timeout: 5000});
            assert.equal(await p.evaluate(() => !!document.querySelector('#lightbox img[src*="registre-militaire"]')), false, 'masquée de nouveau');
            const stored = await p.evaluate(() => JSON.stringify({...localStorage}) + JSON.stringify({...sessionStorage}));
            assert.ok(!/registre-militaire|vis_reveal|vis-reveal/.test(stored), 'rien de retenu');
            await p.evaluate(() => document.querySelector('#lightbox').close());
            assert.equal(await file(`media/registre-militaire.png`), 200, 'le propriétaire, mode « tout le monde » : le fichier reste lisible');
        });

        /* ═════ 4. ce qui sort ═════ */
        await t('exports GEDCOM, JSON, CSV, GEDCOM-X, KML : rien de confidentiel ni de masqué', async () => {
            const g = (await get({action: 'export_gedcom'})).buf.toString('utf8'); assert.match(g, /MAZAUD/); assert.match(g, /mariage-durand|Mariage DURAND/); noSecret(g, 'GEDCOM');
            const j = (await get({action: 'export_json'})).buf.toString('utf8'); assert.match(j, /NOTENORMALE/); noSecret(j, 'JSON');
            const c = (await get({action: 'export_csv_global'})).buf.toString('utf8'); assert.match(c, /MAZAUD/); noSecret(c, 'CSV global');
            for (const format of ['gedcomx', 'kml', 'geojson']) { const r = await get({action: 'export_plus', format}); assert.equal(r.status, 200, format); noSecret(r.buf.toString('utf8'), format); }
        });
        await t('📤 partager avec la famille, 🌐 site web, 📕 livre : rien de confidentiel ni de masqué', async () => {
            await api('family_share_preview', {});
            const fsz = await get({action: 'family_share_export'}); assert.equal(fsz.status, 200, fsz.buf.toString('utf8').slice(0, 300)); noSecret(unzipAll(fsz.buf), 'partage famille');
            const site = {settings: {title: 'Famille MAZAUD'}, theme: {}, css: '', js: '', pages: [{id: 'p1', name: 'Accueil', slug: 'index', html: `<h1>Famille</h1><div data-lc-block="person" data-person="${ID.jean}"></div>`, title: '', desc: ''}]};
            const saved = await post('save_website', {name: 'Site essai', data: site}); assert.ok(saved.id, JSON.stringify(saved));
            const z = await get({action: 'website_export', id: saved.id, format: 'zip'}); assert.equal(z.status, 200); noSecret(unzipAll(z.buf), 'site');
            for (const format of ['html', 'md']) noSecret((await get({action: 'export_family_book', format})).buf.toString('utf8'), 'livre ' + format);
        });
        await t('ce qui ne partira pas : le nombre est dit, « Voir lesquels » les montre (jamais « partager quand même »)', async () => {
            const s = await api('vis_export_summary'); assert.equal(s.total, 4, JSON.stringify(s)); assert.equal(s.masked, 1);
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'export'; A.setModule('maintenance'); });
            await p.waitForSelector('[data-vis-note]', {timeout: 10000});
            const txt = await p.textContent('[data-vis-note]'); assert.match(txt, /4 éléments confidentiels ne partiront pas/); assert.match(txt, /1 image masquée/);
            assert.doesNotMatch(txt, /quand même/i);
            await p.click('[data-vis-which]'); await p.waitForSelector('dialog.vis-dlg[open]', {timeout: 5000});
            const list = await p.textContent('dialog.vis-dlg[open]'); assert.match(list, /SOURCESECRET/); assert.match(list, /LIEUSECRET/); assert.match(list, /MASQUEXYZ/);
            assert.doesNotMatch(list, /quand même/i); await closeDlg();
        });
        await t('⤓ Exporter d’une liste affichée : sans ligne confidentielle ni image masquée, avec la note « Voir lesquels »', async () => {
            await p.evaluate(() => { const U = window.LCNDA_UI, orig = U.exportRows; window.__visRows = []; U.exportRows = function (o) { window.__visRows.push(o); return orig.call(this, o); }; window.__visOrig = orig; });
            const grab = async () => { await p.click('[data-cols-export]'); await p.waitForSelector('dialog[open] .ui-export-side [data-vis-note]', {timeout: 10000}); const m = await p.evaluate(async () => JSON.stringify(await window.__visRows[window.__visRows.length - 1].rows())); await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); return m; };
            await openList('places'); await p.waitForSelector('[data-cols-export]', {timeout: 10000});
            const pl = await grab(); assert.match(pl, /VALOMBRE/); assert.doesNotMatch(pl, /LIEUSECRET/);
            await openList('sources_list'); await p.waitForSelector('[data-cols-export]', {timeout: 10000});
            const so = await grab(); assert.match(so, /Acte de naissance/); assert.doesNotMatch(so, /SOURCESECRET/);
            await openList('media'); await p.waitForSelector('[data-cols-export]', {timeout: 10000});
            const me = await grab(); assert.match(me, /Ferme VALOMBRE|Mariage DURAND/); assert.doesNotMatch(me, /MASQUEXYZ|MEDIASECRET/);
            await p.evaluate(() => { window.LCNDA_UI.exportRows = window.__visOrig; });
        });
        await t('🤝 travail à deux : le paquet n’envoie ni confidentiel ni image masquée, ni leur « suppression »', async () => {
            const st = await post('sync_start', {author: 'Moi'}); assert.ok(!st.error, st.error);
            sql(`UPDATE sources SET title='Acte de naissance de Jean MAZAUD (copie)' WHERE id=${ID.src}`);
            sql(`UPDATE sources SET title='SOURCESECRET carnet LACOMBE 2' WHERE id=${ID.srcS}`);
            sql(`UPDATE notes SET body='NOTESECRET héritage LACOMBE 2' WHERE id=${ID.noteS}`);
            sql(`UPDATE places SET name='Adresse de la tante LIEUSECRET 2' WHERE id=${ID.placeS}`);
            sql(`UPDATE media SET title='Registre militaire MASQUEXYZ 2' WHERE id=${ID.registre}`);
            sql(`UPDATE media SET title='Lettre de l’oncle Paul MEDIASECRET 2' WHERE id=${ID.lettre}`);
            const r = await get({action: 'sync_export'}); const txt = r.buf.toString('utf8'); assert.equal(r.status, 200, txt.slice(0, 300));
            assert.match(txt, /\(copie\)/); noSecret(txt, 'paquet du travail à deux');
            assert.ok(!JSON.parse(txt).changes.some(c => c.op === 'delete'), 'aucune suppression envoyée');
        });
        await t('⌨️ Réglages → Raccourcis clavier : « 🔒 Visibilité… » avec ⇧⌘L / Ctrl+Maj+L', async () => {
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'raccourcis'; A.setModule('maintenance'); });
            await p.waitForSelector('.shortcut-page', {timeout: 10000});
            const row = p.locator('.shortcut-table tr', {hasText: 'Visibilité…'}).first(); assert.equal(await row.count(), 1);
            assert.match(await row.textContent(), /Ctrl|⌘|Maj|Shift|⇧/);
            assert.equal(await p.evaluate(() => window.LCNDA_APP.shortcutKit.comboOf('visibility')), 'Mod+Shift+L');
        });
        await t('une sauvegarde à moi garde tout', async () => {
            const r = await get({action: 'export_full_backup'}); assert.equal(r.status, 200);
            const txt = unzipAll(r.buf); assert.match(txt, /SOURCESECRET/); assert.match(txt, /NOTESECRET/);
        });

        /* ═════ 5. Réglages → 🔒 Confidentialité ═════ */
        await t('la page : rangé par sorte, Voir, « Ne plus rendre confidentiel » puis ↶ Annuler', async () => {
            await goSettings();
            for (const k of ['media', 'source', 'note', 'place']) assert.ok(await p.isVisible(`[data-vis-group="${k}"]`), k);
            await p.click('[data-vis-see="note"]'); assert.ok(await p.isVisible('[data-vis-group="note"] .vis-items'));
            await p.click(`[data-vis-unconf="note:${ID.noteS}"]`);
            await p.waitForFunction(() => !document.querySelector('[data-vis-group="note"]'), null, {timeout: 5000});
            await undoLast();
            await p.waitForSelector('[data-vis-group="note"]', {timeout: 5000});
            assert.ok((await api('vis_get', {kind: 'note', id: ID.noteS})).confidential);
            assert.match(await p.textContent('[data-vis-page]'), /Registre militaire MASQUEXYZ/);
        });
        await t('les raisons : ajouter, renommer, supprimer ↶ ; une raison supprimée reste écrite sur l’image', async () => {
            await goSettings();
            await p.fill('[data-vis-radd-txt]', 'Accident'); await p.press('[data-vis-radd-txt]', 'Enter');
            await p.waitForSelector('[data-vis-rname="Accident"]', {timeout: 5000});
            await p.fill('[data-vis-rname="Nudité"]', 'Nu'); await p.dispatchEvent('[data-vis-rname="Nudité"]', 'change');
            await p.waitForSelector('[data-vis-rname="Nu"]', {timeout: 5000});
            const del = async name => { await p.locator(`li:has([data-vis-rname="${name}"]) [data-vis-rdel]`).click(); await p.waitForFunction(n => !document.querySelector(`[data-vis-rname="${n}"]`), name, {timeout: 5000}); };
            await del('Accident'); await undoLast();
            await p.waitForSelector('[data-vis-rname="Accident"]', {timeout: 5000});
            await del('Accident de ferme');
            const rs = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-visibilite-raisons')));
            assert.ok(rs.includes('Nu') && !rs.includes('Nudité') && rs.includes('Accident') && !rs.includes('Accident de ferme'), JSON.stringify(rs));
            assert.equal((await api('vis_get', {kind: 'media', id: ID.registre})).reason, 'Accident de ferme', 'l’image garde sa raison');
            assert.match(await p.textContent('[data-vis-page] .vis-masked'), /Accident de ferme/);
        });
        await t('renommer une raison utilisée la renomme aussi sur l’image', async () => {
            await p.evaluate(() => { const l = JSON.parse(localStorage.getItem('genealogie-visibilite-raisons')); l.push('Accident de ferme'); localStorage.setItem('genealogie-visibilite-raisons', JSON.stringify(l)); });
            await goSettings();
            await p.fill('[data-vis-rname="Accident de ferme"]', 'Accident agricole'); await p.dispatchEvent('[data-vis-rname="Accident de ferme"]', 'change');
            await attendre(p, id => window.LCNDA_APP.api('vis_get', {kind: 'media', id}).then(r => r.reason === 'Accident agricole'), ID.registre, {timeout: 5000}).catch(() => {});
            assert.equal((await api('vis_get', {kind: 'media', id: ID.registre})).reason, 'Accident agricole');
        });
        await t('1440 px, 390 px (rien ne déborde), sombre', async () => {
            await goSettings();
            const ov = () => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
            assert.ok(await ov() <= 0, '1440');
            await p.setViewportSize({width: 390, height: 844}); await goSettings();
            assert.ok(await ov() <= 0, '390 : la page déborde');
            const wide = await p.evaluate(() => [...document.querySelectorAll('[data-vis-page] *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 1; }).map(e => e.className || e.tagName).slice(0, 5));
            assert.deepStrictEqual(wide, [], '390 : rien ne dépasse');
            await p.setViewportSize({width: 1440, height: 900});
            const dc = await browser.newContext({viewport: {width: 390, height: 844}, colorScheme: 'dark'});
            await dc.route(u => u.hostname !== '127.0.0.1', route => { external.push(route.request().url()); route.abort(); });
            await dc.addInitScript(() => { try { localStorage.setItem('genealogie-design', JSON.stringify({preset: 'dark'})); } catch (_) {} });
            const d = await dc.newPage(); d.on('pageerror', e => errs.push(e.message));
            await d.goto(base); await d.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_VIS, null, {timeout: 30000});
            await d.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'confidentialite'; A.setModule('maintenance'); }); await d.waitForSelector('[data-vis-page]', {timeout: 15000});
            assert.equal(await d.evaluate(() => document.documentElement.dataset.theme), 'dark');
            const ink = await d.evaluate(() => getComputedStyle(document.querySelector('.vis-card')).borderTopColor);
            const n = (ink.match(/\d+/g) || []).slice(0, 3).map(Number); assert.ok(n.every(v => v > 150), 'bord clair en sombre : ' + ink);
            assert.ok(await d.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'sombre 390 : déborde');
            await dc.close();
        });

        /* ═════ 6. consultation et invités du réseau ═════ */
        await t('invité du réseau : rien de confidentiel ni de masqué, pas même le carré ; lecture seule', async () => {
            const H = {'X-Carnet-Gate': GATE, 'X-Carnet-Device': '0123456789abcdef', 'X-Carnet-Device-Name': 'Tablette'};
            const st = JSON.parse((await get({action: 'vis_state'}, H)).buf.toString('utf8'));
            assert.ok(!JSON.stringify(st).includes(String(ID.registre)) || Object.keys(st.masked || {}).length === 0, JSON.stringify(st));
            const lst = (await get({action: 'list', type: 'media'}, H)).buf.toString('utf8'); noSecret(lst, 'liste des médias (invité)'); assert.ok(!lst.includes('__masquee__'), 'pas même le carré');
            const pd = (await get({action: 'person', id: ID.jean}, H)).buf.toString('utf8'); noSecret(pd, 'fiche (invité)');
            assert.equal(await file('media/lettre-paul.png', H), 404); assert.equal(await file('media/registre-militaire.png', H), 404);
            assert.equal(await file(`media/__masquee__/${ID.registre}.svg`, H), 404);
            assert.equal(await file('media/ferme.png', H), 200);
            const w = await fetch(base + 'api.php?action=vis_set', {method: 'POST', headers: {...H, 'Content-Type': 'application/json'}, body: JSON.stringify({kind: 'media', id: ID.registre, masked: 0})});
            assert.ok(w.status >= 400, 'écriture refusée : ' + w.status);
        });
        await t('consultation (kiosque) : lecture seule, rien de confidentiel ni de masqué, pas de « Visibilité… »', async () => {
            assert.ok(!(await post('kiosk_enter', {password: '1234'})).error);
            await boot(); await p.waitForFunction(() => document.body.classList.contains('is-kiosk'), null, {timeout: 15000});
            requested.length = 0;
            const st = await api('vis_state'); assert.deepStrictEqual(Object.keys(st.masked || {}), []);
            assert.equal(((await api('vis_list')).groups || []).length, 0);
            noSecret(JSON.stringify(await api('list', {type: 'media'})), 'liste des médias (consultation)');
            noSecret(JSON.stringify(await api('person', {id: ID.jean})), 'fiche (consultation)');
            await goDocs();
            assert.equal(await card('Registre militaire').count(), 0); assert.equal(await card('Lettre de l’oncle').count(), 0);
            assert.equal(await p.locator('[data-vis-square], [data-vis-lock]').count(), 0);
            await card('Ferme VALOMBRE').click({button: 'right'}); await sleep(400);
            assert.equal(await p.locator('.ui-actmenu', {hasText: 'Visibilité…'}).count(), 0, 'pas de « Visibilité… »');
            await p.keyboard.press('Escape');
            assert.ok((await post('vis_set', {kind: 'media', id: ID.ferme, confidential: 1})).error, 'écriture refusée');
            assert.equal(await file('media/registre-militaire.png'), 404); assert.equal(await file('media/lettre-paul.png'), 404);
            assert.deepStrictEqual(requested.filter(u => /registre-militaire|lettre-paul|__masquee__/.test(u)), []);
            await p.evaluate(async () => { await fetch('api.php?action=kiosk_exit', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': window.LCNDA_APP.state.csrf}, body: JSON.stringify({password: '1234', csrf: window.LCNDA_APP.state.csrf})}); });
            await boot();
            assert.ok(!(await api('vis_get', {kind: 'media', id: ID.ferme})).confidential);
        });

        /* ═════ 7. « Qui peut les afficher ? » ═════ */
        await t('avec le mot de passe de cette généalogie : demandé pour « Afficher cette fois » ; un mauvais est refusé', async () => {
            const set = await post('glock_set', {password: PW, password2: PW, ack: 1}); assert.ok(!set.error, set.error);
            await boot(); await goSettings();
            await p.check('input[name="vis-mode"][value="code"]');
            await p.waitForFunction(() => window.LCNDA_VIS.state().mode === 'code', null, {timeout: 5000});
            assert.equal(await p.evaluate(() => fetch('media/registre-militaire.png', {cache: 'no-store'}).then(r => r.status)), 404, 'le fichier lui-même demande un jeton');
            const item = {id: ID.registre, title: 'Registre', media_type: 'image', filename: `__masquee__/${ID.registre}.svg`};
            await p.evaluate(it => window.LCNDA_APP.openLightbox([it], 0), item);
            await p.click('#lightbox [data-vis-show]');
            await p.waitForSelector('#lightbox [data-vis-code]:not([hidden])', {timeout: 5000});
            await p.fill('#lightbox [data-vis-pw]', 'mauvais-mot-de-passe'); await p.click('#lightbox [data-vis-pw-ok]');
            await p.waitForFunction(() => (document.querySelector('#lightbox [data-vis-err]')?.textContent || '').trim().length > 0, null, {timeout: 5000});
            assert.equal(await p.evaluate(() => !!document.querySelector('#lightbox img[src*="registre-militaire"]')), false);
            await sleep(1500); // un mauvais essai freine le suivant (lib/verrou.php)
            await p.fill('#lightbox [data-vis-pw]', PW); await p.click('#lightbox [data-vis-pw-ok]');
            await p.waitForFunction(() => { const i = [...document.querySelectorAll('#lightbox img')].find(x => /registre-militaire/.test(x.src)); return i && i.complete && i.naturalWidth > 0; }, null, {timeout: 5000});
            await p.evaluate(() => document.querySelector('#lightbox').close());
        });
        await t('personne : pas de bouton « Afficher » ; changer ce réglage demande le mot de passe', async () => {
            await p.evaluate(() => document.querySelector('#lightbox')?.close());
            await goSettings();
            await p.check('input[name="vis-mode"][value="none"]');
            await p.waitForSelector('[data-vis-modefs] [data-vis-code]:not([hidden])', {timeout: 5000});
            await p.fill('[data-vis-modefs] [data-vis-pw]', PW); await p.click('[data-vis-modefs] [data-vis-pw-ok]');
            await p.waitForFunction(() => window.LCNDA_VIS.state().mode === 'none', null, {timeout: 5000});
            const item = {id: ID.registre, title: 'Registre', media_type: 'image', filename: `__masquee__/${ID.registre}.svg`};
            await p.evaluate(it => window.LCNDA_APP.openLightbox([it], 0), item);
            await p.waitForSelector('#lightbox [data-vis-big]', {timeout: 5000});
            assert.equal(await p.locator('#lightbox [data-vis-show]').count(), 0, 'pas de bouton Afficher');
            await p.evaluate(() => document.querySelector('#lightbox').close());
            assert.ok((await post('vis_reveal', {id: ID.registre, password: PW})).error, 'le serveur refuse aussi');
            assert.ok((await post('vis_mode', {mode: 'all'})).error, 'sans mot de passe : refusé');
            const ok = await post('vis_mode', {mode: 'all', password: PW}); assert.ok(!ok.error, 'avec : permis — ' + ok.error);
            const rm = await post('glock_remove', {old: PW}); assert.ok(!rm.error, rm.error);
        });

        /* ═════ 8. propre ═════ */
        await t('pas d’erreur JavaScript', async () => { assert.deepStrictEqual(errs, []); });
        await t('aucune requête vers l’extérieur venue d’ici (les tuiles de carte du tableau de bord mises à part)', async () => {
            assert.deepStrictEqual(external.filter(u => !/tile|openstreetmap|\.png\?|\/\d+\/\d+\/\d+/.test(u)), []);
            assert.ok(!external.some(u => /masquee|registre|lettre-paul|vis_/.test(u)));
        });
    } finally {
        await browser.close(); proc.kill();
        fs.rmSync(tmp, {recursive: true, force: true});
    }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})();
