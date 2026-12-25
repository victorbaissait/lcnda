#!/usr/bin/env node
/* 🔗 Liens entre outils, 2e lot (lib/liens_outils2.php, assets/js/app-liens-outils2.js) — les 15 passerelles :
 *  courrier ↔ demande d'archives (et la réponse qui suit), demandes dans Mon agenda / Ma semaine, rappel → demande,
 *  pièces d'un dossier de preuve (acte transcrit, page de recueil, média, piste), dossier ↔ enquête, transcription ↔ dépouillement,
 *  lacune → « Demander ce qui manque », citation → acte transcrit, étape de circuit → visite / tombe, service d'archives proposé,
 *  budget, acte de succession ↔ étude / transcription notariée, cousin ADN → répertoire (confidentiel), papier ↔ recueil,
 *  carte ancienne ↔ lieu, fiche thématique ↔ fiche / lieu / enquête ; ↶ Annuler partout ; une lecture (GET) n'écrit rien ;
 *  mode consultation : lecture seule, ni vivant ni confidentiel ; 390 px sans débordement ; aucune erreur.
 *   node tests/test-liens-outils2.js */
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
const attendre = require('./lib/attendre.js'); // (waitForFunction n’attend pas une promesse)

let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); } };

(async () => {
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-lio2-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    fs.writeFileSync(path.join(tmp, 'media', 'registre.png'), png);
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const soon = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES('Jean','MAZAUD','male','deceased',0)");
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES('Catherine','VALOMBRE','female','deceased',1)");
$p->exec("INSERT INTO places(name) VALUES('Valombre')");
$p = null; require 'lib/bootstrap.php'; $pdo = db();
foreach (['archive_services' => 'archive_services_schema', 'preuve' => 'preuve_need', 'houses' => 'houses_ensure', 'successions' => 'successions_schema', 'transcriptions' => 'act_transcriptions_ensure', 'dna' => 'dna_ensure'] as $f => $fn) { require_once "lib/$f.php"; $fn($pdo); }
$id = static function (string $sql, array $a = []) use ($pdo): int { $s = $pdo->prepare($sql); $s->execute($a); return (int) $pdo->lastInsertId(); };
$o = [];
$o['ad'] = $id("INSERT INTO archive_services(name,short_name,aliases,kind,address,city,opening_hours) VALUES('Archives départementales de Valombre','AD Valombre','AD Valombre','ad','12 rue des Archives','Valombre','lun.-ven. 9 h-17 h')");
$o['notary'] = $id("INSERT INTO archive_services(name,short_name,kind,city) VALUES('Étude LACOMBE et associés','Étude LACOMBE','notary','Valombre')");
$o['courrier'] = $id("INSERT INTO courriers(organisme,destinataire,objet,date_envoi,statut,relance_delai_jours,relance_date) VALUES('archives','AD Valombre','Copie du décès de Jean MAZAUD','2026-11-02','envoye',30,'2026-12-02')");
$o['digest'] = $id("INSERT INTO archive_digest_entries(city_name,record_type,year_text,status,archive_service,archive_reference,pages_json) VALUES('Valombre','deces','1922','todo','AD Valombre','3 E 12','[]')");
$o['gap'] = $id("INSERT INTO archive_digest_gaps(archive_digest_id,gap_type,period_text,title,status) VALUES(?,'missing_period','1915-1918','Registre des décès manquant','open')", [$o['digest']]);
$o['request'] = $id("INSERT INTO archive_digest_requests(title,status,archive_service,due_at) VALUES('Naissance de Pierre LACOMBE','todo','AD Valombre',?)", [$GLOBALS['argv'][1] ?? '']);
$o['visit'] = $id("INSERT INTO archive_visit_plans(title,visit_date,archive_center) VALUES('Journée aux AD','2027-02-03','AD Valombre')");
$o['inv'] = $id("INSERT INTO investigations(person_id,title) VALUES(1,'Les parents de Jean MAZAUD')");
$o['proof'] = $id("INSERT INTO proof_cases(subject,person_id,question) VALUES('parent',1,'Jean MAZAUD est-il le fils de Pierre ?')");
$o['proof_hidden'] = $id("INSERT INTO proof_cases(subject,person_id,question) VALUES('identity',2,'Catherine VALOMBRE est-elle bien née à Valombre ?')");
$o['trip'] = $id("INSERT INTO field_trips(title,date_start,people_json) VALUES('Sur les traces des MAZAUD','2027-05-10','[{\"id\":1}]')");
$o['stop'] = $id("INSERT INTO field_trip_stops(trip_id,day,kind,title,place_text) VALUES(?,2,'archives','AD Valombre','Valombre')", [$o['trip']]);
$o['grave'] = $id("INSERT INTO graves(cemetery_name,city,gps_lat,gps_lon) VALUES('Cimetière DURAND','Valombre',45.1,1.2)");
$pdo->prepare('INSERT INTO grave_persons(grave_id,person_id) VALUES(?,1)')->execute([$o['grave']]);
$o['house'] = $id("INSERT INTO houses(name,place_text) VALUES('Maison DURAND','Valombre')");
$o['succ'] = $id("INSERT INTO succession_acts(kind,title,office_text) VALUES('inventaire','Inventaire après décès MAZAUD','Étude LACOMBE')");
$o['media'] = $id("INSERT INTO media(title,media_type,filename,thumbnail) VALUES('Registre p. 3','image','registre.png','registre.png')");
$pdo->prepare("INSERT INTO archive_digest_media(archive_digest_id,media_id,page_number) VALUES(?,?,'3')")->execute([$o['digest'], $o['media']]);
$o['tx'] = $id("INSERT INTO act_transcriptions(title,kind,media_id,body) VALUES('Décès de Jean MAZAUD','deces',?,'L’an mil neuf cent vingt-deux…')", [$o['media']]);
$o['tx_not'] = $id("INSERT INTO act_transcriptions(title,kind,body) VALUES('Inventaire chez maître LACOMBE','notarial','Par-devant maître LACOMBE…')");
$o['kit'] = $id("INSERT INTO dna_kits(label) VALUES('Mon test')");
$o['dna'] = $id("INSERT INTO dna_matches(kit_id,name,shared_cm,status) VALUES(?,'Paul LACOMBE',212.5,'')", [$o['kit']]);
$o['paper'] = $id("INSERT INTO family_papers(class_number,title) VALUES('P-0001','Livret de famille MAZAUD')");
$o['recueil'] = $id("INSERT INTO recueils(title) VALUES('Papiers DURAND')");
$o['map'] = $id("INSERT INTO old_maps(title,year_text) VALUES('Cadastre de Valombre','1834')");
$o['sheet'] = $id("INSERT INTO topic_sheets(title) VALUES('La grande guerre à Valombre')");
echo json_encode($o);`, soon], {cwd: root, encoding: 'utf8', env});
    if (r.status !== 0) { console.error(r.stderr || r.stdout); process.exit(1); }
    const ids = JSON.parse(r.stdout.trim().split('\n').pop());
    const php = code => { const x = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (x.status !== 0) throw new Error(x.stderr || x.stdout); return JSON.parse(x.stdout.trim().split('\n').pop() || 'null'); };
    const schemaState = () => php(`$t = fn($n) => (bool) $pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='$n'")->fetchColumn(); $c = fn($t, $n) => (bool) $pdo->query("SELECT 1 FROM pragma_table_info('$t') WHERE name='$n'")->fetchColumn();
        echo json_encode(['tool_links' => $t('tool_links'), 'cx_links' => $t('cx_links'), 'visit_sid' => $c('archive_visit_plans', 'archive_service_id'), 'req_sid' => $c('archive_digest_requests', 'archive_service_id'), 'dig_sid' => $c('archive_digest_entries', 'archive_service_id'), 'succ_sid' => $c('succession_acts', 'notary_service_id'), 'map_place' => $c('old_maps', 'place_id')]);`);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const all = ['courrier:' + ids.courrier, 'request:' + ids.request, 'gap:' + ids.gap, 'digest:' + ids.digest, 'visit:' + ids.visit, 'proof:' + ids.proof, 'investigation:' + ids.inv, 'trip_stop:' + ids.stop,
        'succ_act:' + ids.succ, 'transcription:' + ids.tx, 'dna_match:' + ids.dna, 'family_paper:' + ids.paper, 'old_map:' + ids.map, 'place:1', 'topic_sheet:' + ids.sheet, 'person:1'].join(',');

    try {
        await t('une lecture (GET) ne crée ni table ni colonne', async () => {
            const before = schemaState();
            for (const q of [`lio2_info&items=${encodeURIComponent(all)}`, 'lio2_search&kind=request&q=', 'lio2_search&kind=service&q=AD', `lio2_graves&trip_id=${ids.trip}`, 'lio2_tx_cites&ids=1,2,3', 'my_agenda', 'semaine']) {
                const res = await fetch(base + 'api.php?action=' + q); assert.equal(res.status, 200, q);
                await res.json();
            }
            const after = schemaState();
            assert.deepStrictEqual(after, before, 'rien d’écrit');
            assert.equal(after.tool_links, false); assert.equal(after.visit_sid, false); assert.equal(after.succ_sid, false); assert.equal(after.map_place, false);
            const info = await (await fetch(base + `api.php?action=lio2_info&items=${encodeURIComponent(all)}`)).json();
            assert.equal(info.items['courrier:' + ids.courrier].title, 'Copie du décès de Jean MAZAUD');
            assert.ok(!info.items['proof:' + ids.proof_hidden], 'pas encore demandé');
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
            const boot = async () => { await page.goto(base + '#dashboard', {waitUntil: 'load'}); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.liensOutils2 && window.LCNDA_EXT?.openDialog && window.LCNDA_EXT?.openArchiveAux, null, {timeout: 30000}); };
            const api = (a, q = {}) => page.evaluate(([a, q]) => window.LCNDA_APP.api(a, q), [a, q]);
            const apiPost = async (a, b) => { const x = await page.evaluate(([a, b]) => window.LCNDA_APP.api(a, {}, {method: 'POST', body: b}).then(r => ({ok: r}), e => ({err: e.message})), [a, b]); if (x.err) throw new Error(x.err); return x.ok?.result ?? x.ok; };
            const info = async key => (await api('lio2_info', {items: key})).items[key];
            const closeDlg = () => page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            await boot();

            await t('1 · courrier → demande d’archives ; la réponse reçue fait suivre la demande et la lacune ; ↶ Annuler', async () => {
                const m = await apiPost('lio2_make', {from: 'courrier', from_id: ids.courrier, to: 'request'});
                assert.ok(m.made.id && m.undo_id);
                const c = await info('courrier:' + ids.courrier);
                assert.deepStrictEqual(c.links.map(x => x.kind), ['request']);
                const rq = await info('request:' + m.made.id);
                assert.deepStrictEqual(rq.links.map(x => [x.kind, x.id]), [['courrier', ids.courrier]], 'dans les deux sens');
                assert.equal(rq.status, 'ordered', 'le courrier est parti : commandé');
                await apiPost('lio2_undo', {undo_id: m.undo_id});
                assert.equal(await info('request:' + m.made.id), undefined, 'la demande créée est repartie');
                assert.deepStrictEqual((await info('courrier:' + ids.courrier)).links, []);
                // relier à la main la demande existante et la lacune, puis « réponse reçue » par l'enregistrement du courrier
                await apiPost('lio2_link', {a_kind: 'courrier', a_id: ids.courrier, b_kind: 'request', b_id: ids.request});
                await apiPost('lio2_link', {a_kind: 'request', a_id: ids.request, b_kind: 'gap', b_id: ids.gap});
                await assert.rejects(apiPost('lio2_link', {a_kind: 'courrier', a_id: ids.courrier, b_kind: 'house', b_id: ids.house}), /relient pas/);
                await apiPost('save_courrier', {id: ids.courrier, organisme: 'archives', destinataire: 'AD Valombre', objet: 'Copie du décès de Jean MAZAUD', date_envoi: '2026-11-02', statut: 'reponse_recue', relance_delai_jours: 30});
                assert.equal((await info('request:' + ids.request)).status, 'received');
                assert.equal((await info('gap:' + ids.gap)).status, 'closed', 'la lacune reliée se ferme');
                php(`$pdo->exec("UPDATE courriers SET statut='envoye' WHERE id=${ids.courrier}"); $pdo->exec("UPDATE archive_digest_requests SET status='todo' WHERE id=${ids.request}"); $pdo->exec("UPDATE archive_digest_gaps SET status='open' WHERE id=${ids.gap}"); echo 1;`);
                // « 📬 Réponse reçue » d'un clic, et ↶ Annuler qui remet tout
                const rcv = await apiPost('lio2_received', {kind: 'courrier', id: ids.courrier});
                assert.equal((await info('gap:' + ids.gap)).status, 'closed');
                await apiPost('lio2_restore', {prev: rcv.prev});
                assert.equal((await info('courrier:' + ids.courrier)).status, 'envoye');
                assert.equal((await info('request:' + ids.request)).status, 'todo');
                assert.equal((await info('gap:' + ids.gap)).status, 'open');
            });

            await t('1 · Listes › Courriers : la pastille ↗ ouvre la demande, et la demande montre son courrier', async () => {
                await page.evaluate(() => { const s = window.LCNDA_APP.state; s.listType = 'courriers'; window.LCNDA_APP.setModule('listes'); });
                const host = `#workspace [data-lio2-host="courrier:${ids.courrier}"]`;
                await page.waitForSelector(`${host} [data-lio2-open="request:${ids.request}"]`, {timeout: 20000});
                assert.ok(await page.$(`${host} [data-lio2-unlink]`), '× délier');
                assert.ok(await page.$(`${host} [data-lio2-menu]`), 'les gestes sont dans un menu (liste compacte)');
                await page.click(`${host} [data-lio2-open="request:${ids.request}"]`);
                await page.waitForSelector(`dialog[open] [data-lio2-row="request:${ids.request}"] [data-lio2-open="courrier:${ids.courrier}"]`, {timeout: 20000});
                await closeDlg();
            });

            await t('2 · demandes dans Mon agenda et Ma semaine ; ✓ reçu dans Ma semaine ferme la lacune, ↶ Annuler ; rappel → demande', async () => {
                const ag = await api('my_agenda');
                const it = ag.items.find(x => x.src === 'request' && x.id === ids.request);
                assert.ok(it, 'dans Mon agenda'); assert.equal(it.start, soon);
                const se = await api('semaine');
                const row = se.items.find(x => x.key === 'demande:' + ids.request);
                assert.ok(row, 'dans Ma semaine'); assert.equal(row.open.kind, 'demande');
                const done = await apiPost('semaine_mark', {op: 'done', key: row.key, title: row.title});
                assert.equal((await info('request:' + ids.request)).status, 'received');
                assert.equal((await info('gap:' + ids.gap)).status, 'closed');
                await apiPost('semaine_mark', {op: 'restore', key: row.key, prev: done.prev});
                assert.equal((await info('request:' + ids.request)).status, 'todo');
                assert.equal((await info('gap:' + ids.gap)).status, 'open');
                const rm = await apiPost('cx_write', {op: 'reminder_add', title: 'Relancer les AD', due: soon, request_id: ids.request});
                assert.ok(rm.link_id, 'rappel relié');
                const rq = await info('request:' + ids.request);
                assert.ok(rq.links.some(x => x.kind === 'reminder' && x.id === rm.reminder_id), 'la demande montre son rappel');
                assert.ok((await info('reminder:' + rm.reminder_id)).links.some(x => x.kind === 'request'), 'et le rappel sa demande');
                // l'agenda ouvre la demande
                await page.evaluate(id => window.LCNDA_EXT.lists.my_calendar_open({src: 'request', id}), ids.request);
                await page.waitForSelector(`dialog[open] [data-lio2-row="request:${ids.request}"].lio2-focus, dialog[open] [data-lio2-row="request:${ids.request}"]`, {timeout: 20000});
                await closeDlg();
            });

            await t('3 · dossier de preuve : acte transcrit, page de recueil, média, piste comme pièces ; dossier ↔ enquête', async () => {
                const pages = php(`$pdo->exec("INSERT INTO recueil_pages(recueil_id,position,label) VALUES(${ids.recueil},1,'')"); $pg = (int) $pdo->lastInsertId(); $pdo->exec("INSERT INTO investigation_items(investigation_id,title) VALUES(${ids.inv},'Chercher le baptême')"); echo json_encode(['page' => $pg, 'item' => (int) $pdo->lastInsertId()]);`);
                Object.assign(ids, {rpage: pages.page, item: pages.item});
                for (const [k, id] of [['act_transcription', ids.tx], ['recueil_page', ids.rpage], ['media', ids.media], ['investigation_item', ids.item]]) {
                    await apiPost('preuve_write', {op: 'save_item', case_id: ids.proof, kind: 'for', text: '', ref_kind: k, ref_id: id});
                }
                await assert.rejects(apiPost('preuve_write', {op: 'save_item', case_id: ids.proof, kind: 'for', text: '', ref_kind: 'media', ref_id: 99999}), /existe plus/);
                const c = await api('preuve', {op: 'case', id: ids.proof});
                assert.deepStrictEqual(c.items.map(i => i.ref_kind).sort(), ['act_transcription', 'investigation_item', 'media', 'recueil_page']);
                assert.match(c.items.find(i => i.ref_kind === 'recueil_page').ref.title, /Papiers DURAND — vue 1/);
                assert.deepStrictEqual((await info('transcription:' + ids.tx)).proofs.map(p => p.id), [ids.proof], 'l’acte sait dans quel dossier il compte');
                await apiPost('lio2_link', {a_kind: 'proof', a_id: ids.proof, b_kind: 'investigation', b_id: ids.inv});
                assert.ok((await info('investigation:' + ids.inv)).links.some(x => x.kind === 'proof' && x.id === ids.proof));
                // à l'écran : la pièce a son « Ouvrir ↗ », le dossier son enquête, la fenêtre d'ajout ses autres pièces
                await page.evaluate(id => window.LCNDA_EXT.preuve.openCase(id), ids.proof);
                await page.waitForSelector(`dialog[open] [data-lio2-open="act_transcription:${ids.tx}"]`, {timeout: 20000});
                await page.waitForSelector(`dialog[open] [data-lio2-host="proof:${ids.proof}"] [data-lio2-open="investigation:${ids.inv}"]`, {timeout: 20000});
                await page.click('dialog[open] [data-pv-add="against"]');
                await page.waitForSelector('dialog[open] [data-pv-more="act_transcription"]', {timeout: 20000});
                await page.click('dialog[open] [data-pv-more="act_transcription"]');
                await page.waitForSelector('dialog.lio2-choose-dlg [data-lio2-pick]', {timeout: 20000});
                await page.click('dialog.lio2-choose-dlg [data-lio2-pick]');
                await page.waitForSelector('dialog[open] [data-pv-more-chosen] .lio2-chip', {timeout: 20000});
                const itemDlg = page.locator('dialog[open]').last();
                await itemDlg.locator('textarea[name=text]').fill('Le témoin DURAND dit autre chose');
                await itemDlg.locator('.modal-actions [type=submit]').click();
                await attendre(page, async id => (await window.LCNDA_APP.api('preuve', {op: 'case', id})).items.some(i => i.kind === 'against'), ids.proof, {timeout: 20000});
                const c2 = await api('preuve', {op: 'case', id: ids.proof});
                assert.ok(c2.items.some(i => i.kind === 'against' && i.ref_kind === 'act_transcription'), 'pièce ajoutée par la fenêtre');
                await closeDlg();
            });

            await t('4 · dépouillement ↔ actes transcrits de ses pages, dans les deux sens', async () => {
                const d = await info('digest:' + ids.digest);
                assert.deepStrictEqual(d.tx.map(x => x.id), [ids.tx]); assert.equal(d.tx[0].page, '3');
                assert.deepStrictEqual((await info('transcription:' + ids.tx)).digests.map(x => x.id), [ids.digest]);
                await page.evaluate(id => window.LCNDA_EXT.openDepouillement(id, ''), ids.digest);
                await page.waitForSelector(`#workspace [data-lio2-host="digest:${ids.digest}"] [data-lio2-open="transcription:${ids.tx}"]`, {timeout: 20000});
                const repaints = await page.evaluate(() => new Promise(res => { let n = 0; const h = document.querySelector('#workspace [data-lio2-host^="digest:"]'); const mo = new MutationObserver(() => n++); mo.observe(h, {childList: true, subtree: true}); setTimeout(() => { mo.disconnect(); res(n); }, 1500); }));
                assert.equal(repaints, 0, 'le panneau ne se redessine pas sans cesse');
                assert.match(await page.textContent(`#workspace [data-lio2-host="digest:${ids.digest}"]`), /Actes transcrits de ces pages/);
                await page.click(`#workspace [data-lio2-host="digest:${ids.digest}"] [data-lio2-open="transcription:${ids.tx}"]`);
                await page.waitForSelector(`dialog.h-tx-dlg [data-lio2-host="transcription:${ids.tx}"] [data-lio2-open="digest:${ids.digest}"]`, {timeout: 30000});
                await closeDlg();
            });

            await t('5 · lacune → « Demander ce qui manque » (courrier) ; la réponse ferme la lacune ; ↶ Annuler', async () => {
                const m = await apiPost('lio2_make', {from: 'gap', from_id: ids.gap, to: 'courrier'});
                const cid = m.made.id;
                assert.match(m.made.title, /Demander ce qui manque/);
                assert.ok((await info('courrier:' + cid)).links.some(x => x.kind === 'gap' && x.id === ids.gap));
                const rcv = await apiPost('lio2_received', {kind: 'gap', id: ids.gap});
                assert.equal((await info('gap:' + ids.gap)).status, 'closed'); assert.equal((await info('courrier:' + cid)).status, 'reponse_recue');
                await apiPost('lio2_restore', {prev: rcv.prev});
                assert.equal((await info('gap:' + ids.gap)).status, 'open'); assert.equal((await info('courrier:' + cid)).status, 'envoye');
                await apiPost('lio2_undo', {undo_id: m.undo_id});
                assert.equal(await info('courrier:' + cid), undefined, 'le courrier créé est reparti');
                // à l'écran : « Demander ce qui manque » dans la liste des lacunes
                await page.evaluate(() => window.LCNDA_EXT.openArchiveAux('gaps'));
                await page.waitForSelector(`dialog[open] [data-lio2-host="gap:${ids.gap}"] [data-lio2-act]`, {timeout: 20000});
                assert.match(await page.textContent(`dialog[open] [data-lio2-host="gap:${ids.gap}"]`), /Demander ce qui manque/);
                await closeDlg();
            });

            await t('6 · un élément ajouté depuis un acte transcrit garde l’acte : « 📜 Voir l’acte transcrit ↗ » sur la fiche', async () => {
                const res = await apiPost('act_item_add', {person_id: 1, as: 'event', title: 'Inhumation', date: '1922', transcription_id: ids.tx, source: {title: 'Registre des décès de Valombre 1922', archive: 'AD Valombre'}});
                assert.ok(res.event_id);
                const cid = php(`echo (int) $pdo->query("SELECT max(id) FROM source_links")->fetchColumn();`);
                const c = await api('lio2_tx_cites', {ids: String(cid)});
                assert.equal(c.cites[String(cid)].id, ids.tx);
                await page.evaluate(() => window.LCNDA_APP.openPersonById(1));
                await page.waitForSelector(`#workspace .person-page [data-lio2-txcite][data-lio2-open="transcription:${ids.tx}"]`, {timeout: 30000});
                // une citation retirée puis remplacée par une autre au même numéro : plus d'acte
                php(`$pdo->exec("UPDATE source_links SET entity_id=entity_id+1000 WHERE id=${cid}"); echo 1;`);
                assert.deepStrictEqual((await api('lio2_tx_cites', {ids: String(cid)})).cites, {});
                php(`$pdo->exec("UPDATE source_links SET entity_id=entity_id-1000 WHERE id=${cid}"); echo 1;`);
            });

            await t('7-8 · étape « archives » → feuille de visite datée ; tombes géolocalisées proposées, ajoutées, ↶ Annuler', async () => {
                const m = await apiPost('lio2_make', {from: 'trip_stop', from_id: ids.stop, to: 'visit'});
                assert.equal(m.made.kind, 'visit');
                const v = php(`echo json_encode($pdo->query("SELECT visit_date, archive_center FROM archive_visit_plans WHERE id=${m.made.id}")->fetch(PDO::FETCH_ASSOC));`);
                assert.equal(v.visit_date, '2027-05-11', 'le jour 2 du circuit');
                assert.ok((await info('visit:' + m.made.id)).links.some(x => x.kind === 'trip_stop' && x.id === ids.stop && x.trip_id === ids.trip));
                ids.visit2 = m.made.id;
                const g = await api('lio2_graves', {trip_id: ids.trip});
                assert.deepStrictEqual(g.graves.map(x => x.id), [ids.grave]); assert.equal(g.graves[0].mine, true, 'une tombe des personnes du circuit d’abord');
                await page.evaluate(id => { const s = window.LCNDA_APP.state; s.listType = 'field_trips'; s.hEdit = {list: 'field_trips', id}; window.LCNDA_APP.setModule('listes'); }, ids.trip);
                await page.waitForSelector(`#workspace [data-lio2-host="trip_stop:${ids.stop}"] [data-lio2-open="visit:${ids.visit2}"]`, {timeout: 20000});
                await page.waitForSelector(`#workspace [data-lio2-graves] [data-lio2-gadd="${ids.grave}"]`, {timeout: 20000, state: 'attached'});
                await page.click('#workspace [data-lio2-graves] summary');
                await page.click(`#workspace [data-lio2-graves] [data-lio2-gadd="${ids.grave}"]`);
                await page.waitForFunction(id => { const h = [...document.querySelectorAll('#workspace [data-lio2-host^="trip_stop:"]')]; return h.some(x => x.querySelector(`[data-lio2-open="grave:${id}"]`)); }, ids.grave, {timeout: 20000});
                assert.deepStrictEqual((await api('lio2_graves', {trip_id: ids.trip})).graves, [], 'plus proposée');
                await page.locator('.toast-region button:has-text("Annuler")').last().click();
                await attendre(page, async ([trip, gid]) => (await window.LCNDA_APP.api('lio2_graves', {trip_id: trip})).graves.some(x => x.id === gid), [ids.trip, ids.grave], {timeout: 20000});
            });

            await t('9 · service d’archives : proposé (jamais appliqué tout seul), choisi, horaires et adresse, ↶ ; le texte tapé reste', async () => {
                const v = await info('visit:' + ids.visit);
                assert.equal(v.service.service, null, 'rien d’appliqué tout seul');
                assert.deepStrictEqual(v.service.suggest.map(x => x.id), [ids.ad]);
                const s = await apiPost('lio2_service', {kind: 'visit', id: ids.visit, service_id: ids.ad});
                assert.equal(s.prev, 0);
                const v2 = await info('visit:' + ids.visit);
                assert.equal(v2.service.service.opening_hours, 'lun.-ven. 9 h-17 h'); assert.match(v2.service.service.address, /12 rue des Archives, Valombre/);
                assert.equal(v2.service.typed, 'AD Valombre', 'le texte d’origine est gardé');
                for (const k of ['request:' + ids.request, 'digest:' + ids.digest, 'courrier:' + ids.courrier]) assert.deepStrictEqual((await info(k)).service.suggest.map(x => x.id), [ids.ad], k);
                // à l'écran : la feuille de visite montre le service, ses horaires
                await page.evaluate(id => { const s = window.LCNDA_APP.state; s.listType = 'archive_visits'; s.archiveVisitFocus = id; window.LCNDA_APP.setModule('listes'); }, ids.visit);
                await page.waitForSelector(`#workspace [data-lio2-host="visit:${ids.visit}"] [data-lio2-open="service:${ids.ad}"]`, {timeout: 20000});
                assert.match(await page.textContent(`#workspace [data-lio2-host="visit:${ids.visit}"]`), /9 h-17 h/);
                await apiPost('lio2_service', {kind: 'visit', id: ids.visit, service_id: s.prev});
                assert.equal((await info('visit:' + ids.visit)).service.service, null, '↶ Annuler');
            });

            await t('10 · « 💶 Ajouter au budget » depuis un courrier, une demande, une visite (relié dans les deux sens)', async () => {
                for (const [k, id] of [['courrier', ids.courrier], ['request', ids.request], ['visit', ids.visit]]) {
                    const m = await apiPost('lio2_make', {from: k, from_id: id, to: 'budget', amount: '12,50'});
                    const b = php(`echo json_encode($pdo->query("SELECT amount, title FROM research_budget WHERE id=${m.made.id}")->fetch(PDO::FETCH_ASSOC));`);
                    assert.equal(Number(b.amount), 12.5, k);
                    assert.ok((await info('budget:' + m.made.id)).links.some(x => x.kind === k && x.id === id));
                    await assert.rejects(apiPost('lio2_make', {from: k, from_id: id, to: 'budget'}), /déjà dans le budget/);
                    if (k === 'visit') { await apiPost('lio2_undo', {undo_id: m.undo_id}); assert.equal(await info('budget:' + m.made.id), undefined); }
                }
            });

            await t('11 · acte de succession ↔ étude de notaire (seulement les études), ↔ transcription « acte notarié » d’abord', async () => {
                const sa = await info('succ_act:' + ids.succ);
                assert.equal(sa.service.notary, true); assert.deepStrictEqual(sa.service.suggest.map(x => x.id), [ids.notary]);
                await apiPost('lio2_service', {kind: 'succ_act', id: ids.succ, service_id: ids.notary});
                assert.equal((await info('succ_act:' + ids.succ)).service.service.name, 'Étude LACOMBE et associés');
                const sr = await api('lio2_search', {kind: 'transcription', q: '', sort: 'notarial'});
                assert.equal(sr.items[0].id, ids.tx_not); assert.equal(sr.items[0].sub, 'acte notarié');
                await apiPost('lio2_link', {a_kind: 'succ_act', a_id: ids.succ, b_kind: 'transcription', b_id: ids.tx_not});
                assert.ok((await info('transcription:' + ids.tx_not)).links.some(x => x.kind === 'succ_act'));
                await page.evaluate(id => window.LCNDA_EXT.successions.open(id), ids.succ);
                await page.waitForSelector(`#workspace [data-lio2-host="succ_act:${ids.succ}"] [data-lio2-open="transcription:${ids.tx_not}"]`, {timeout: 20000});
                await page.waitForSelector(`#workspace [data-lio2-host="succ_act:${ids.succ}"] [data-lio2-open="service:${ids.notary}"]`, {timeout: 20000});
            });

            await t('12 · « Contacter ce cousin ADN » : fiche du répertoire confidentielle + courrier, statut suivi ; ↶ Annuler', async () => {
                const m = await apiPost('lio2_make', {from: 'dna_match', from_id: ids.dna, to: 'contact', courrier: 1});
                const row = php(`echo json_encode(['c' => $pdo->query("SELECT first_name, last_name, notes FROM living_contacts WHERE id=${m.made.id}")->fetch(PDO::FETCH_ASSOC), 's' => $pdo->query("SELECT status FROM dna_matches WHERE id=${ids.dna}")->fetchColumn()]);`);
                assert.equal(row.c.last_name, 'LACOMBE'); assert.match(row.c.notes, /Confidentiel/); assert.equal(row.s, 'contacted');
                const d = await info('dna_match:' + ids.dna);
                assert.deepStrictEqual(d.links.map(x => x.kind).sort(), ['contact', 'courrier']);
                const cid = d.links.find(x => x.kind === 'courrier').id;
                await apiPost('lio2_received', {kind: 'courrier', id: cid});
                assert.equal(php(`echo json_encode($pdo->query("SELECT status FROM dna_matches WHERE id=${ids.dna}")->fetchColumn());`), 'replied', 'le cousin a répondu');
                await apiPost('lio2_undo', {undo_id: m.undo_id});
                const after = php(`echo json_encode(['n' => (int) $pdo->query("SELECT count(*) FROM living_contacts")->fetchColumn(), 's' => $pdo->query("SELECT status FROM dna_matches WHERE id=${ids.dna}")->fetchColumn()]);`);
                assert.equal(after.n, 0); assert.equal(after.s, '');
                assert.deepStrictEqual((await info('dna_match:' + ids.dna)).links, []);
            });

            await t('13 · papier de famille ↔ recueil (recueil_links) ; le recueil l’affiche, le papier aussi', async () => {
                await apiPost('save_recueil_link', {recueil_id: ids.recueil, entity_type: 'family_paper', entity_key: String(ids.paper), note: ''});
                assert.deepStrictEqual((await info('family_paper:' + ids.paper)).recueils.map(x => x.id), [ids.recueil]);
                const rc = await api('recueil', {id: ids.recueil});
                assert.ok(JSON.stringify(rc.links || rc).includes('Livret de famille MAZAUD'), 'le recueil montre le papier');
                const s = await api('recueil_search', {type: 'family_paper', q: 'Livret'});
                assert.equal(s.results[0].key, String(ids.paper));
                await page.evaluate(id => { const s = window.LCNDA_APP.state; s.listType = 'family_papers'; s.hEdit = {list: 'family_papers', id}; window.LCNDA_APP.setModule('listes'); }, ids.paper);
                await page.waitForSelector(`#workspace [data-lio2-host="family_paper:${ids.paper}"] [data-lio2-open="recueil:${ids.recueil}"]`, {timeout: 20000});
            });

            await t('14 · carte ancienne ↔ lieu (colonne ajoutée au premier POST), ↶ ; le lieu la montre', async () => {
                const p = await apiPost('lio2_place', {old_map_id: ids.map, place_id: 1});
                assert.equal(p.prev, 0); assert.equal(schemaState().map_place, true);
                assert.deepStrictEqual((await info('place:1')).old_maps.map(x => x.id), [ids.map]);
                assert.equal((await info('old_map:' + ids.map)).place.title, 'Valombre');
                await page.evaluate(id => { const s = window.LCNDA_APP.state; s.listType = 'old_maps'; s.hEdit = {list: 'old_maps', id}; window.LCNDA_APP.setModule('listes'); }, ids.map);
                await page.waitForSelector(`#workspace [data-lio2-host="old_map:${ids.map}"] [data-lio2-open="place:1"]`, {timeout: 20000});
            });

            await t('15 · fiche thématique ↔ fiche, lieu, enquête : visible des deux côtés', async () => {
                for (const [k, id] of [['person', 1], ['place', 1], ['investigation', ids.inv]]) await apiPost('lio2_link', {a_kind: 'topic_sheet', a_id: ids.sheet, b_kind: k, b_id: id});
                assert.deepStrictEqual((await info('topic_sheet:' + ids.sheet)).links.map(x => x.kind).sort(), ['investigation', 'person', 'place']);
                assert.ok((await info('person:1')).links.some(x => x.kind === 'topic_sheet'));
                await page.evaluate(id => { window.LCNDA_APP.state.ficheId = id; window.LCNDA_APP.setModule('fiches'); }, ids.sheet);
                await page.waitForSelector(`#workspace [data-lio2-host="topic_sheet:${ids.sheet}"] [data-lio2-open="investigation:${ids.inv}"]`, {timeout: 20000});
                await page.evaluate(() => window.LCNDA_APP.openPersonById(1));
                await page.waitForSelector(`#workspace .person-page [data-lio2-host="person:1"] [data-lio2-open="topic_sheet:${ids.sheet}"]`, {timeout: 30000});
                await page.evaluate(id => { const s = window.LCNDA_APP.state; Object.assign(s, {currentInvestigationId: id, enquetesTab: 'enquetes', currentBattueId: 0}); window.LCNDA_APP.setModule('enquetes'); }, ids.inv);
                await page.waitForSelector(`#workspace [data-lio2-host="investigation:${ids.inv}"] [data-lio2-open="topic_sheet:${ids.sheet}"]`, {timeout: 30000});
                // délier, ↶ Annuler
                const lid = (await info('topic_sheet:' + ids.sheet)).links.find(x => x.kind === 'person').link_id;
                const u = await apiPost('lio2_unlink', {link_id: lid});
                assert.ok(!(await info('person:1')).links.length);
                await apiPost('lio2_relink', u.restore);
                assert.ok((await info('person:1')).links.length);
            });

            await t('390 px : rien ne dépasse (courriers, dossier de preuve)', async () => {
                await page.setViewportSize({width: 390, height: 800});
                await page.evaluate(() => { const s = window.LCNDA_APP.state; s.listType = 'courriers'; window.LCNDA_APP.setModule('listes'); });
                await page.waitForSelector(`#workspace [data-lio2-host="courrier:${ids.courrier}"] .lio2-chip`, {timeout: 20000});
                assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'page');
                await page.evaluate(id => window.LCNDA_EXT.preuve.openCase(id), ids.proof);
                await page.waitForSelector(`dialog[open] [data-lio2-host="proof:${ids.proof}"] .lio2-chip`, {timeout: 20000});
                assert.ok(await page.evaluate(() => { const d = document.querySelector('dialog[open]'); return d.scrollWidth <= d.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1; }), 'fenêtre');
                await closeDlg();
                await page.setViewportSize({width: 1440, height: 900});
            });

            await t('mode consultation : liens visibles, aucun bouton qui écrit, ni vivant ni confidentiel, le serveur refuse', async () => {
                await apiPost('lio2_link', {a_kind: 'dna_match', a_id: ids.dna, b_kind: 'courrier', b_id: ids.courrier});
                await apiPost('preuve_write', {op: 'save_item', case_id: ids.proof_hidden, kind: 'for', text: 'x', ref_kind: '', ref_id: 0}).catch(() => {});
                await apiPost('lio2_link', {a_kind: 'proof', a_id: ids.proof_hidden, b_kind: 'investigation', b_id: ids.inv});
                await apiPost('kiosk_enter', {password: 'abcd1234'});
                await page.reload({waitUntil: 'load'}); await boot();
                await page.waitForFunction(() => document.body.classList.contains('is-kiosk'), null, {timeout: 20000});
                const k = await api('lio2_info', {items: all + ',proof:' + ids.proof_hidden});
                assert.equal(k.ro, true);
                assert.equal(k.items['dna_match:' + ids.dna], undefined, 'pas de correspondance ADN (une personne vivante)');
                assert.ok(!k.items['courrier:' + ids.courrier].links.some(x => x.kind === 'dna_match'), 'ni depuis le courrier');
                assert.equal(k.items['proof:' + ids.proof_hidden], undefined, 'pas de dossier d’une fiche confidentielle');
                assert.ok(!k.items['investigation:' + ids.inv].links.some(x => x.id === ids.proof_hidden), 'ni depuis l’enquête');
                assert.ok(!/VALOMBRE/.test(JSON.stringify(k)), 'aucun nom caché');
                assert.deepStrictEqual((await api('lio2_search', {kind: 'request', q: ''})).items, [], 'rien à relier');
                await page.evaluate(() => { const s = window.LCNDA_APP.state; s.listType = 'courriers'; window.LCNDA_APP.setModule('listes'); });
                await page.waitForSelector(`#workspace [data-lio2-host="courrier:${ids.courrier}"] .lio2-chip`, {timeout: 20000});
                assert.equal(await page.$$eval('#workspace [data-lio2-menu], #workspace [data-lio2-act], #workspace [data-lio2-unlink], #workspace [data-lio2-svc], #workspace [data-lio2-svc-pick]', x => x.length), 0, 'pas de bouton qui écrit');
                for (const [a, b] of [['lio2_link', {a_kind: 'courrier', a_id: ids.courrier, b_kind: 'gap', b_id: ids.gap}], ['lio2_make', {from: 'courrier', from_id: ids.courrier, to: 'budget'}], ['lio2_received', {kind: 'gap', id: ids.gap}], ['lio2_place', {old_map_id: ids.map, place_id: 0}]]) {
                    const w = await apiPost(a, b).then(() => 'écrit', e => e.message);
                    assert.match(w, /consultation/i, a + ' refusé');
                }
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
