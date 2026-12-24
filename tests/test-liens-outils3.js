#!/usr/bin/env node
/* 🔗 Liens entre outils, 3e lot (lib/liens_outils3.php, assets/js/app-liens-outils2.js) :
 *  22 ❓ bandeau « n doutes ouverts ↗ » sur la fiche · 25 doute → « 🏛 Demander l’acte qui trancherait » (dans les deux sens, ↶ Annuler)
 *  27 journal des recherches → « ⏰ Refaire dans 6 mois » (dans les deux sens, ↶ Annuler) · 29 rappel ↔ fiche · 53 cousin ADN ↔ ancêtre commun supposé
 *  45 ✨ « dans n trésors » · 51 🏘 voisins de recensement (même rue) · 52 🔨 même métier, même village, même époque
 *  30 📍 lieu ↔ 🏛 services d’archives de la commune · 42 📇 contact → 🎉 cousinades · 43 📇 contact → 📦 colis envoyés
 *  une lecture (GET) n’écrit rien ; mode consultation : ni vivant, ni confidentiel, ni trésor caché, le serveur refuse ; 390 px ; aucune erreur.
 *   node tests/test-liens-outils3.js */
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
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-lio3-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES('Jean','MAZAUD','male','deceased',0)");
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES('Catherine','VALOMBRE','female','deceased',1)");
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES('Pierre','DURAND','male','deceased',0)");
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES('Louis','LACOMBE','male','living',0)");
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES('Marie','DURAND','female','deceased',0)");
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES('Rose','VALOMBRE','female','deceased',1)");
$p->exec("INSERT INTO places(name) VALUES('Valombre')");
$p = null; require 'lib/bootstrap.php'; $pdo = db();
foreach ([1 => 'tisserand', 2 => 'Tisserande', 3 => 'Tisserand', 4 => 'tisserand'] as $pp => $occ) { $pdo->prepare('UPDATE persons SET occupation=? WHERE id=?')->execute([$occ, $pp]); }
foreach (['archive_services' => 'archive_services_schema', 'dna' => 'dna_ensure', 'cousinade' => 'cousinade_schema', 'colis' => 'colis_schema'] as $f => $fn) { require_once "lib/$f.php"; $fn($pdo); }
$id = static function (string $sql, array $a = []) use ($pdo): int { $s = $pdo->prepare($sql); $s->execute($a); return (int) $pdo->lastInsertId(); };
$birt = (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT' LIMIT 1")->fetchColumn();
foreach ([[1, 1850], [3, 1862], [4, 1858], [5, 1851]] as [$pp, $y]) { $id("INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES('person',?,?,?,?,1)", [$pp, $birt, (string) $y, $y]); }
$o = [];
$o['c1'] = $id("INSERT INTO census_records(year,address,place_id) VALUES(1872,'12 rue Basse',1)");
$o['c2'] = $id("INSERT INTO census_records(year,address,place_id) VALUES(1872,'14 Rue basse',1)");
$o['c3'] = $id("INSERT INTO census_records(year,address,place_id) VALUES(1872,'3 Grand-Rue',1)");
$o['c4'] = $id("INSERT INTO census_records(year,address,place_id) VALUES(1872,'16 rue Basse',1)");
foreach ([[$o['c1'], 1], [$o['c2'], 5], [$o['c3'], 3], [$o['c4'], 6]] as [$c, $pp]) { $id('INSERT INTO census_members(census_id,person_id,display_name) VALUES(?,?,?)', [$c, $pp, 'x']); }
$pdo->exec("CREATE TABLE IF NOT EXISTS tresor_items (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, person_id INTEGER, place_id INTEGER, title TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '', data_json TEXT NOT NULL DEFAULT '{}', open_at TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
$o['tr1'] = $id("INSERT INTO tresor_items(kind,person_id,title) VALUES('story',1,'L’histoire du métier à tisser')");
$o['tr2'] = $id("INSERT INTO tresor_items(kind,person_id,title) VALUES('secret',1,'Le secret de Jean')");
$o['am'] = $id("INSERT INTO archive_services(name,short_name,kind,city) VALUES('Archives municipales de Valombre','AM Valombre','am','Valombre')");
$o['ad'] = $id("INSERT INTO archive_services(name,short_name,kind,city) VALUES('Archives départementales DURAND','AD DURAND','ad','Ailleurs')");
$o['contact'] = $id("INSERT INTO living_contacts(first_name,last_name) VALUES('Paul','LACOMBE')");
$o['cous'] = $id("INSERT INTO cousinades(title,date_text) VALUES('Cousinade LACOMBE 2027','14 juillet 2027')");
$id("INSERT INTO cousinade_guests(cousinade_id,first_name,last_name,answer) VALUES(?,'Paul','LACOMBE','yes')", [$o['cous']]);
$o['colis'] = $id("INSERT INTO colis_log(dir,colis_id,peer,peer_key,at,summary) VALUES('sent','c1','Paul LACOMBE',?,'2026-10-01 10:00:00','👤 3 fiches')", [colis_peer_key('Paul LACOMBE')]);
$o['rem'] = $id("INSERT INTO standalone_reminders(title,reminder_due_at) VALUES('Écrire à la mairie de Valombre','2027-01-10')");
$o['kit'] = $id("INSERT INTO dna_kits(label) VALUES('Mon test')");
$o['dna'] = $id("INSERT INTO dna_matches(kit_id,name,shared_cm,status) VALUES(?,'Paul LACOMBE',98,'')", [$o['kit']]);
$o['hyp'] = $id("INSERT INTO hypotheses(person_id,title,status) VALUES(1,'Jean MAZAUD est-il né à Valombre ?','open')");
$o['digest'] = $id("INSERT INTO archive_digest_entries(city_name,record_type,year_text,status,archive_service,archive_reference,pages_json) VALUES('Valombre','naissances','1850','done','AD Valombre','3 E 7','[]')");
echo json_encode($o);`], {cwd: root, encoding: 'utf8', env});
    if (r.status !== 0) { console.error(r.stderr || r.stdout); process.exit(1); }
    const ids = JSON.parse(r.stdout.trim().split('\n').pop());
    const php = code => { const x = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (x.status !== 0) throw new Error(x.stderr || x.stdout); return JSON.parse(x.stdout.trim().split('\n').pop() || 'null'); };
    const schemaState = () => php(`$t = fn($n) => (bool) $pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='$n'")->fetchColumn(); echo json_encode(['tool_links' => $t('tool_links'), 'cx_links' => $t('cx_links'), 'n_req' => (int) $pdo->query('SELECT count(*) FROM archive_digest_requests')->fetchColumn(), 'n_rem' => (int) $pdo->query('SELECT count(*) FROM standalone_reminders')->fetchColumn()]);`);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const all = ['person:1', 'place:1', 'contact:' + ids.contact, 'reminder:' + ids.rem, 'dna_match:' + ids.dna].join(',');
    const getJ = async q => { const res = await fetch(base + 'api.php?action=' + q); assert.equal(res.status, 200, q); return res.json(); };
    try {
        await t('une lecture (GET) ne crée rien ; la fiche, le lieu, le contact lisent ce qui existe déjà', async () => {
            const before = schemaState();
            const info = await getJ(`lio2_info&items=${encodeURIComponent(all)}`);
            await getJ('compl&op=doutes&person=1'); await getJ('research_journal&limit=50');
            assert.deepStrictEqual(schemaState(), before, 'rien d’écrit');
            assert.equal(before.tool_links, false);
            const p = info.items['person:1'];
            assert.deepStrictEqual(p.tresors.map(x => x.title).sort(), ['Le secret de Jean', 'L’histoire du métier à tisser'].sort(), 'les deux trésors (pas en consultation)');
            assert.deepStrictEqual(p.neighbours.map(x => x.id).sort(), [5, 6], 'même rue (le numéro ne compte pas), pas la Grand-Rue');
            assert.deepStrictEqual(p.same_job.map(x => x.id).sort(), [3, 4], 'tisserands du village à la même époque (pas « tisserande »)');
            assert.deepStrictEqual(info.items['place:1'].services.map(x => x.id), [ids.am], 'le service de la commune seulement');
            const c = info.items['contact:' + ids.contact];
            assert.deepStrictEqual(c.cousinades.map(x => x.id), [ids.cous]);
            assert.deepStrictEqual(c.colis.map(x => x.id), [ids.colis]);
        });
        if (!pw) { console.log('— Playwright absent : le reste est sauté'); return; }
        const browser = await pw.chromium.launch();
        const errs = [];
        try {
            const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
            const page = await ctx.newPage();
            page.on('pageerror', e => errs.push(e.message));
            page.on('dialog', d => { errs.push('dialogue natif : ' + d.message()); d.dismiss(); });
            page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|favicon|tile|openstreetmap|40[34]|423|422/i.test(m.text())) errs.push(m.text()); });
            const boot = async () => { await page.goto(base + '#dashboard', {waitUntil: 'load'}); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.liensOutils2?.redo && window.LCNDA_EXT?.doutes && window.LCNDA_EXT?.journal, null, {timeout: 30000}); };
            const api = (a, q = {}) => page.evaluate(([a, q]) => window.LCNDA_APP.api(a, q), [a, q]);
            const apiPost = async (a, b) => { const x = await page.evaluate(([a, b]) => window.LCNDA_APP.api(a, {}, {method: 'POST', body: b}).then(r => ({ok: r}), e => ({err: e.message})), [a, b]); if (x.err) throw new Error(x.err); return x.ok?.result ?? x.ok; };
            const info = async key => (await api('lio2_info', {items: key})).items[key];
            const undoClick = async () => { const b = page.locator('.toast-region button:has-text("Annuler")').last(); await b.waitFor({timeout: 10000}); await b.click(); };
            await boot();

            await t('45 · 51 · 52 · la fiche : trésors, voisins de recensement, même métier ; chaque pastille ↗ ouvre l’autre fiche', async () => {
                await page.evaluate(() => window.LCNDA_APP.openPersonById(1));
                const host = '#workspace [data-lio2-host="person:1"]';
                await page.waitForSelector(`${host} [data-lio2-open="person:5"]`, {timeout: 30000});
                const txt = await page.textContent(host);
                assert.match(txt, /Dans 2 trésors/); assert.match(txt, /Voisins de recensement/); assert.match(txt, /Même métier/);
                assert.match(txt, /Pierre DURAND/); assert.match(txt, /1872 · 14 Rue basse/);
                await page.click(`${host} [data-lio2-open="person:5"]`);
                await page.waitForFunction(() => Number(window.LCNDA_APP.state.currentPersonId) === 5, null, {timeout: 20000});
                await page.waitForSelector('#workspace [data-lio2-host="person:5"] [data-lio2-open="person:1"]', {timeout: 30000}); // et dans l’autre sens
            });

            await t('22 · ❓ bloc « 1 doute ouvert ↗ » : caché par défaut ; affiché dans les réglages des blocs, le clic ouvre la liste des doutes de la personne', async () => {
                await page.evaluate(() => window.LCNDA_APP.openPersonById(1));
                await page.waitForFunction(() => Number(window.LCNDA_APP.state.currentPersonId) === 1 && document.querySelector('#workspace .person-page'), null, {timeout: 20000});
                await page.waitForTimeout(800);
                assert.equal(await page.locator('#workspace [data-lio2-doubts]').count(), 0, 'caché par défaut');
                await page.evaluate(() => { const A = window.LCNDA_APP, s = A.personBlockSettings(0); s.hidden = s.hidden.filter(k => k !== 'doubts_open'); if (!s.order.includes('doubts_open')) s.order.splice(1, 0, 'doubts_open'); A.savePersonBlockSettings(s, 0); });
                await page.evaluate(() => window.LCNDA_APP.openPersonById(1));
                await page.waitForSelector('#workspace [data-lio2-doubts="1"] .lio2-doubts-btn', {timeout: 30000});
                const n = (await api('compl', {op: 'doutes', person: 1})).rows.filter(x => !x.seen).length;
                assert.ok(n >= 1);
                assert.match(await page.textContent('#workspace .lio2-doubts-btn'), n === 1 ? /1 doute ouvert ↗/ : new RegExp(`${n} doutes ouverts ↗`));
                await page.click('#workspace .lio2-doubts-btn');
                await page.waitForFunction(() => window.LCNDA_APP.state.listType === 'doutes' && document.querySelector('#workspace [data-dt-key^="hypothese:"]'), null, {timeout: 30000});
            });

            await t('25 · doute → « 🏛 Demander l’acte qui trancherait » : la ligne montre la demande ↗, la demande dit pour quel doute ; ↶ Annuler', async () => {
                const key = 'hypothese:' + ids.hyp, row = `#workspace [data-dt-key="${key}"]`;
                await page.waitForSelector(row, {timeout: 20000});
                await page.click(`${row} details.compl-dt-more summary`); // ⋯ : le menu des actions de la ligne
                await page.click('.ui-actmenu-i:has-text("Demander l’acte qui trancherait")');
                await page.waitForSelector(`${row} [data-lio2-open^="request:"]`, {timeout: 20000});
                const rid = Number((await page.getAttribute(`${row} [data-lio2-open^="request:"]`, 'data-lio2-open')).split(':')[1]);
                const rq = await info('request:' + rid);
                assert.match(rq.title, /trancherait : Jean MAZAUD est-il né à Valombre/);
                assert.equal(rq.doubt.person_id, 1); assert.match(rq.doubt.title, /Jean MAZAUD est-il né/);
                assert.ok((await api('compl', {op: 'doutes', person: 1})).rows.find(x => x.key === key).request, 'relu par le serveur');
                await assert.rejects(apiPost('lio2_doubt_request', {key, title: 'x', person_id: 1}), /déjà sa demande/);
                await undoClick();
                await page.waitForSelector(`${row} [data-lio2-open^="request:"]`, {state: 'detached', timeout: 20000});
                assert.equal(await info('request:' + rid), undefined, 'la demande est repartie');
                // la demande remise, puis ouverte : le panneau montre le doute, et « ↗ » ramène aux doutes de la personne
                const again = await apiPost('lio2_doubt_request', {key, title: 'Jean MAZAUD est-il né à Valombre ?', person_id: 1});
                await page.evaluate(id => window.LCNDA_EXT.liensOutils2.open('request', id), again.made.id);
                const btn = `dialog[open] [data-lio2-row="request:${again.made.id}"] [data-lio2-open="doubt:0"]`;
                await page.waitForSelector(btn, {timeout: 30000});
                await page.click(btn);
                await page.waitForFunction(() => window.LCNDA_APP.state.listType === 'doutes', null, {timeout: 20000});
            });

            await t('27 · journal → « ⏰ Refaire dans 6 mois » : un rappel relié, dans les deux sens ; ↶ Annuler', async () => {
                await page.evaluate(() => { const s = window.LCNDA_APP.state; s.listType = 'research_journal'; window.LCNDA_APP.setModule('listes'); });
                const row = `#workspace [data-rj-key="digest:${ids.digest}"]`;
                await page.waitForSelector(`${row} [data-rj-redo]`, {timeout: 30000});
                const before = schemaState().n_rem;
                await page.click(`${row} [data-rj-redo]`);
                await page.waitForSelector(`${row} [data-lio2-open^="reminder:"]`, {timeout: 20000});
                const rid = Number((await page.getAttribute(`${row} [data-lio2-open^="reminder:"]`, 'data-lio2-open')).split(':')[1]);
                assert.equal(schemaState().n_rem, before + 1);
                const rem = await info('reminder:' + rid);
                assert.match(rem.title, /^Refaire : /); assert.equal(rem.journal.key, 'digest:' + ids.digest);
                const due = php(`echo json_encode($pdo->query('SELECT reminder_due_at FROM standalone_reminders WHERE id=${rid}')->fetchColumn());`);
                const months = (new Date(due) - Date.now()) / (30.4 * 86400000);
                assert.ok(months > 5.5 && months < 6.5, 'six mois plus tard : ' + due);
                assert.ok((await api('research_journal', {limit: 50})).rows.find(x => x.key === 'digest:' + ids.digest).redo, 'relu par le serveur');
                await undoClick();
                await page.waitForSelector(`${row} [data-rj-redo]`, {timeout: 20000});
                assert.equal(schemaState().n_rem, before, 'le rappel est reparti');
                // remis : la liste des rappels montre « 🗓 Vient du journal des recherches ↗ »
                const again = await apiPost('lio2_redo', {key: 'digest:' + ids.digest, title: 'Naissances 1850', months: 6});
                await page.evaluate(() => { const s = window.LCNDA_APP.state; s.listType = 'reminders'; window.LCNDA_APP.setModule('listes'); });
                await page.waitForSelector(`#workspace [data-lio2-host="reminder:${again.made.id}"] [data-lio2-open="journal:0"]`, {timeout: 30000});
                await page.click(`#workspace [data-lio2-host="reminder:${again.made.id}"] [data-lio2-open="journal:0"]`);
                await page.waitForFunction(() => window.LCNDA_APP.state.listType === 'research_journal', null, {timeout: 20000});
            });

            await t('29 · 53 · rappel ↔ fiche, cousin ADN ↔ ancêtre commun supposé : relié d’un côté, visible des deux', async () => {
                const l1 = await apiPost('lio2_link', {a_kind: 'reminder', a_id: ids.rem, b_kind: 'person', b_id: 1});
                const l2 = await apiPost('lio2_link', {a_kind: 'dna_match', a_id: ids.dna, b_kind: 'person', b_id: 1});
                assert.ok(l1.link_id && l2.link_id);
                const p = await info('person:1');
                assert.deepStrictEqual(p.links.map(x => x.kind).sort(), ['dna_match', 'reminder']);
                assert.deepStrictEqual((await info('reminder:' + ids.rem)).links.map(x => [x.kind, x.id]), [['person', 1]]);
                await page.evaluate(() => { const s = window.LCNDA_APP.state; s.listType = 'reminders'; window.LCNDA_APP.setModule('listes'); });
                await page.waitForSelector(`#workspace [data-lio2-host="reminder:${ids.rem}"] [data-lio2-open="person:1"]`, {timeout: 30000});
                await page.evaluate(() => window.LCNDA_APP.openPersonById(1));
                await page.waitForSelector(`#workspace [data-lio2-host="person:1"] [data-lio2-open="reminder:${ids.rem}"]`, {timeout: 30000});
                await page.waitForSelector(`#workspace [data-lio2-host="person:1"] [data-lio2-open="dna_match:${ids.dna}"]`, {timeout: 30000});
                // délier depuis la fiche, ↶ Annuler le remet
                await page.click(`#workspace [data-lio2-host="person:1"] [data-lio2-unlink="${l1.link_id}"]`);
                await page.waitForSelector(`#workspace [data-lio2-host="person:1"] [data-lio2-open="reminder:${ids.rem}"]`, {state: 'detached', timeout: 20000});
                await undoClick();
                await page.waitForSelector(`#workspace [data-lio2-host="person:1"] [data-lio2-open="reminder:${ids.rem}"]`, {timeout: 20000});
                await assert.rejects(apiPost('lio2_link', {a_kind: 'reminder', a_id: ids.rem, b_kind: 'place', b_id: 1}), /relient pas/);
            });

            await t('30 · 42 · 43 · le lieu montre ses services d’archives ; le contact ses cousinades et ses colis (↗)', async () => {
                await apiPost('lio2_link', {a_kind: 'place', a_id: 1, b_kind: 'service', b_id: ids.ad});
                const pl = await info('place:1');
                assert.deepStrictEqual(pl.links.map(x => [x.kind, x.id]), [['service', ids.ad]], 'relié à la main');
                assert.deepStrictEqual(pl.services.map(x => x.id), [ids.am], 'celui de la commune, proposé à part');
                await page.evaluate(() => { const s = window.LCNDA_APP.state; s.listType = 'living_contacts'; window.LCNDA_APP.setModule('listes'); });
                const host = `#workspace [data-lio2-host="contact:${ids.contact}"]`;
                await page.waitForSelector(`${host} [data-lio2-open="cousinade:${ids.cous}"]`, {timeout: 30000});
                await page.waitForSelector(`${host} [data-lio2-open="colis:${ids.colis}"]`, {timeout: 30000});
                assert.match(await page.textContent(host), /Cousinade LACOMBE 2027/);
                await page.click(`${host} [data-lio2-open="cousinade:${ids.cous}"]`);
                await page.waitForFunction(() => window.LCNDA_APP.state.listType === 'cousinades', null, {timeout: 20000});
            });

            await t('390 px : la fiche et le répertoire ne débordent pas', async () => {
                await page.setViewportSize({width: 390, height: 800});
                await page.evaluate(() => window.LCNDA_APP.openPersonById(1));
                await page.waitForSelector('#workspace [data-lio2-host="person:1"] .lio2-chip', {timeout: 30000});
                await page.waitForTimeout(300);
                assert.ok(await page.evaluate(() => { const h = document.querySelector('#workspace [data-lio2-host="person:1"]'); const b = document.querySelector('#workspace .lio2-doubts'); return document.documentElement.scrollWidth <= innerWidth + 1 && h.scrollWidth <= h.clientWidth + 1 && (!b || b.getBoundingClientRect().right <= innerWidth + 1); }), 'fiche');
                await page.setViewportSize({width: 1440, height: 900});
            });

            await t('mode consultation : ni vivant, ni confidentiel, ni trésor caché, ni cousin ADN ; aucun bouton qui écrit ; le serveur refuse', async () => {
                await apiPost('kiosk_enter', {password: 'abcd1234'});
                await page.reload({waitUntil: 'load'}); await boot();
                await page.waitForFunction(() => document.body.classList.contains('is-kiosk'), null, {timeout: 20000});
                const k = await api('lio2_info', {items: all});
                assert.equal(k.ro, true);
                const p = k.items['person:1'];
                assert.deepStrictEqual(p.tresors.map(x => x.title), ['L’histoire du métier à tisser'], 'pas le secret');
                assert.deepStrictEqual(p.same_job.map(x => x.id), [3], 'pas Louis (vivant)');
                assert.ok(!p.neighbours.some(x => x.id === 6), 'pas Rose (confidentielle)');
                assert.ok(!p.links.some(x => x.kind === 'dna_match'), 'pas de cousin ADN');
                assert.equal(k.items['contact:' + ids.contact], undefined, 'pas de contact vivant');
                assert.equal(k.items['dna_match:' + ids.dna], undefined);
                assert.ok(!/VALOMBRE|LACOMBE|Le secret/.test(JSON.stringify(k)), 'aucun nom caché');
                for (const [a, b] of [['lio2_doubt_request', {key: 'hypothese:' + ids.hyp, title: 'x', person_id: 1}], ['lio2_redo', {key: 'digest:' + ids.digest, title: 'x'}], ['lio2_link', {a_kind: 'reminder', a_id: ids.rem, b_kind: 'person', b_id: 3}]]) {
                    const w = await apiPost(a, b).then(() => 'écrit', e => e.message);
                    assert.match(w, /consultation/i, a + ' refusé');
                }
                await page.evaluate(() => { const s = window.LCNDA_APP.state; s.listType = 'research_journal'; window.LCNDA_APP.setModule('listes'); });
                // le journal des recherches (organisation personnelle, noms) ne sort pas en consultation : l'écran le dit, sans ligne ni « Refaire »
                await page.waitForFunction(() => /journal des recherches n’est pas montré/.test(document.querySelector('#workspace [data-rj-list]:not([data-ws-snap] *)')?.textContent || ''), null, {timeout: 30000});
                assert.equal(await page.$$eval('#workspace [data-rj-list] :is([data-rj-key], [data-rj-redo], [data-rj-new-digest])', x => x.length), 0, 'ni ligne, ni « Refaire », ni « ＋ »');
                const rj = await api('research_journal', {limit: 50}); assert.equal(rj.locked, true); assert.deepStrictEqual(rj.rows, [], 'le serveur n’envoie aucune ligne');
                await page.evaluate(() => window.LCNDA_APP.openPersonById(1));
                await page.waitForSelector('#workspace [data-lio2-host="person:1"] .lio2-chip', {timeout: 30000});
                assert.equal(await page.$$eval('#workspace [data-lio2-host="person:1"] :is([data-lio2-menu], [data-lio2-act], [data-lio2-unlink])', x => x.length), 0, 'pas de bouton qui écrit');
                await apiPost('kiosk_exit', {password: 'abcd1234'});
            });

            await t('aucune erreur dans la page, aucune fenêtre native', async () => { assert.deepStrictEqual(errs, []); });
        } finally { await browser.close(); }
    } finally {
        proc.kill();
        try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) {}
    }
    console.log(`\n${count} réussi(s), ${fails} échec(s)`);
    process.exit(fails ? 1 : 0);
})();
