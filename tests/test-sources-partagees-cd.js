'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🏠 Le recensement, foyer partagé (partie C) et 👥 les événements partagés (partie D) :
 *     node tests/test-sources-partagees-cd.js
 * Un vrai « php -S » sur une base neuve (familles fictives MAZAUD / LACOMBE / DURAND / VALOMBRE), puis un navigateur (Playwright) :
 *  1. recensement 1906 : rôle « Chef de ménage », « 👪 Ajouter tout le foyer » (épouse et enfants cochés, frère « peut-être
 *     ailleurs », père déjà mort absent), source citée une fois pour le foyer ; visible sur la fiche et la frise de chaque enfant ;
 *  2. « Ajouter un événement » → Recensement : renvoi vers 🏠 Recensements ;
 *  3. Domicile partagé à 3 : sur chaque fiche, modifié une fois ; 🗑 sur la fiche d'un participant = le retirer, « ↶ Annuler » ;
 *  4. mode consultation : écritures refusées ;
 *  5. vie privée : un participant vivant n'apparaît pas dans l'export « pour partager » ;
 *  6. GEDCOM : un CENS / RESI par personne, même SOUR, rôles en NOTE ; réimport dans une base neuve = un foyer, un événement partagé ;
 *  7. fusion : les participations suivent ; suppression d'une fiche : sa participation part ;
 *  8. 390 px, thème sombre : rien ne déborde ; 9. console propre.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const phpPath = findPhp([devBundledPhp()]);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-sp-cd-'));
const dirA = path.join(tmp, 'a'), dirB = path.join(tmp, 'b');
const envFor = d => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1' });
for (const d of [dirA, dirB]) fs.mkdirSync(path.join(d, 'media'), { recursive: true });
const ID = { jean: 1, marie: 2, paul: 3, jeanne: 4, louis: 5, antoine: 6, anne: 7, rose: 8, lea: 9, claire: 10, paul2: 11 };
let EV = {};
if (phpPath) {
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $p = db();
$p->beginTransaction();
$ins = $p->prepare('INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,?)');
$type = fn($tag) => (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' AND scope='person' ORDER BY id LIMIT 1")->fetchColumn();
$ev = $p->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,title) VALUES(?,?,?,?,?,?)');
$people = [['Jean','MAZAUD','male',1870,1940],['Marie','LACOMBE','female',1875,1950],['Paul','MAZAUD','male',1903,1980],['Jeanne','MAZAUD','female',1898,1970],
  ['Louis','MAZAUD','male',1872,1930],['Antoine','MAZAUD','male',1840,1900],['Anne','DURAND','female',1845,1920],['Rose','VALOMBRE','female',1885,1960],
  ['Léa','DURAND','female',1990,null],['Claire','DURAND','female',1950,2020],['Paul','MAZAUD','male',1903,null]];
foreach ($people as [$f,$l,$g,$b,$d]) {
  $ins->execute([$f,$l,$g,$d ? 'deceased' : ($b > 1950 ? 'living' : 'unknown')]); $id = (int) $p->lastInsertId();
  $ev->execute(['person',$id,$type('BIRT'),(string) $b,$b,'']);
  if ($d) { $ev->execute(['person',$id,$type('DEAT'),(string) $d,$d,'']); }
}
$fam = $p->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)');
$kid = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)');
$fam->execute([1,2]); $f = (int) $p->lastInsertId(); $kid->execute([$f,4,0]); $kid->execute([$f,3,1]);
$fam->execute([6,7]); $f = (int) $p->lastInsertId(); $kid->execute([$f,1,0]); $kid->execute([$f,5,1]);
$fam->execute([10,null]); $f = (int) $p->lastInsertId(); $kid->execute([$f,9,0]);
$ev->execute(['person',1,$type('RESI'),'vers 1910',1910,'4 rue des Tanneurs, Tulle']); $resi = (int) $p->lastInsertId();
$ev->execute(['person',10,$type('RESI'),'2015',2015,'Brive']); $resi2 = (int) $p->lastInsertId();
$p->exec("INSERT INTO sources(source_type,title,agency) VALUES('archive','Liste électorale de Tulle, 1912','AD 19')"); $src = (int) $p->lastInsertId();
$p->prepare("INSERT INTO source_links(entity_type,entity_id,source_record_id,page) VALUES('event',?,?,'vue 12')")->execute([$resi,$src]);
$p->commit();
echo json_encode(['resi' => $resi, 'resi2' => $resi2, 'src' => $src]);`], { cwd: appRoot, encoding: 'utf8', env: envFor(dirA) });
    if (r.status !== 0 || !/^\{/.test(r.stdout.trim().split('\n').pop())) { console.error(r.stderr || r.stdout); process.exit(1); }
    EV = JSON.parse(r.stdout.trim().split('\n').pop());
}
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const query = (dir, sql) => {
    const code = `$d=new PDO('sqlite:'.$argv[1]);$d->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE,PDO::FETCH_ASSOC);echo json_encode($d->query($argv[2])->fetchAll(),JSON_UNESCAPED_UNICODE);`;
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code, path.join(dir, 'genealogy.sqlite'), sql], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error((r.stderr || r.stdout).trim());
    return JSON.parse(r.stdout);
};
const serve = async dir => {
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env: envFor(dir), stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    return { proc, base };
};

(async () => {
    let failed = 0;
    const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
    let pw = null;
    for (const m of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    if (!pw || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, test sauté'); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(0); }
    const A = await serve(dirA);
    const browser = await pw.chromium.launch();
    let B = null;
    const errors = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-events-filter', JSON.stringify({ showCensus: true })); } catch (_) {} });
        const p = await ctx.newPage();
        p.on('pageerror', e => errors.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
        p.on('dialog', d => { errors.push('dialogue natif : ' + d.message()); d.dismiss(); });
        await p.goto(A.base, { timeout: 60000 });
        await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.evp && window.LCNDA_PICKER, null, { timeout: 40000 });
        const noError = () => assert.deepEqual(errors.splice(0), [], 'aucune erreur JavaScript');
        const api = (action, q = {}) => p.evaluate(([a, q]) => window.LCNDA_APP.api(a, q), [action, q]);
        const post = (action, body) => p.evaluate(([a, b]) => window.LCNDA_APP.api(a, {}, { method: 'POST', body: b }).then(r => r?.result ?? r), [action, body]);
        const postErr = (action, body) => p.evaluate(([a, b]) => window.LCNDA_APP.api(a, {}, { method: 'POST', body: b }).then(() => '', e => String(e.message || e)), [action, body]);
        const person = async id => { await p.evaluate(async id => { const A = window.LCNDA_APP; if (A.state.module !== 'personnes') { A.state.currentPersonId = id; await A.setModule('personnes'); } await A.selectPerson(id); await window.LCNDA_SHEET_LAZY?.showAll?.(); }, id); await p.waitForFunction(id => Number(window.LCNDA_APP.state.currentPerson?.person?.id) === id && document.querySelector('#workspace .event-row'), id, { timeout: 20000 }); await p.waitForTimeout(250); };
        const undoInToast = async what => { const b = p.locator('.ui-toast', { hasText: what }).locator('button', { hasText: '↶ Annuler' }).first(); await b.waitFor({ timeout: 8000 }); await b.click(); await p.waitForTimeout(700); };
        const rowOf = id => p.locator(`#workspace .event-row[data-event-id="${id}"]`).first();
        let censusId = 0;

        await t('🏠 recensement 1906 : chef de ménage, « 👪 Ajouter tout le foyer », source citée une fois pour le foyer', async () => {
            await person(ID.jean);
            await p.click('#workspace [data-edit-census-year="1906"]');
            await p.waitForSelector('#census-dialog[open] #census-form select[name=role]');
            assert.match(await p.textContent('#census-dialog .rcf-panel'), /Enregistre d’abord/);
            await p.selectOption('#census-form select[name=status]', 'found');
            await p.selectOption('#census-form select[name=role]', 'head');
            assert.equal(await p.inputValue('#census-form input[name=household_position]'), 'Chef de ménage', 'le rôle remplit la position');
            await p.fill('#census-form input[name=address]', 'Le Bourg');
            await p.click('#census-form button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('#census-dialog[open]') && window.LCNDA_APP.state.currentPerson?.census?.records?.some(r => Number(r.year) === 1906), null, { timeout: 15000 });
            censusId = await p.evaluate(() => Number(window.LCNDA_APP.state.currentPerson.census.records.find(r => Number(r.year) === 1906).id));
            assert.equal(query(dirA, `SELECT role FROM census_members WHERE census_id=${censusId} AND person_id=1`)[0].role, 'head');
            await p.waitForTimeout(300);
            await p.click(`#workspace [data-edit-census-year="1906"]`);
            await p.waitForSelector('#census-dialog[open] .rcf-panel [data-rcf-suggest]');
            assert.equal(await p.inputValue('#census-form select[name=role]'), 'head', 'le rôle relu à l’ouverture');
            await p.click('#census-dialog [data-rcf-suggest]');
            await p.waitForSelector('#census-dialog .rcf-check');
            const sug = await p.$$eval('#census-dialog .rcf-check', ls => ls.map(l => ({ text: l.textContent, on: l.querySelector('input').checked, role: l.querySelector('select').value })));
            const by = n => sug.find(s => s.text.includes(n)) || {};
            assert.ok(by('Marie').on && by('Marie').role === 'spouse', JSON.stringify(sug));
            assert.ok(by('Paul').on && by('Paul').role === 'son' && /3 ans/.test(by('Paul').text), 'Paul, fils, 3 ans');
            assert.ok(by('Jeanne').on && by('Jeanne').role === 'daughter');
            assert.ok(by('Louis').text && !by('Louis').on && /peut-être ailleurs/.test(by('Louis').text), 'le frère proposé, décoché');
            assert.ok(!by('Antoine').text, 'le père, mort en 1900, n’est pas proposé');
            assert.equal(sug.filter(s => /Paul/.test(s.text)).length, 1, 'le doublon de Paul (sans lien) n’est pas proposé');
            assert.match(await p.textContent('#census-dialog [data-rcf-add]'), /3 personnes/);
            await p.click('#census-dialog [data-rcf-add]');
            await p.waitForFunction(() => document.querySelectorAll('#census-dialog .rcf-table tbody tr').length === 4, null, { timeout: 10000 });
            assert.match(await p.textContent('#census-dialog .rcf-head'), /visible sur 4 fiches/);
            // ↶ Annuler l'ajout, puis le refaire
            await undoInToast('ajoutées au foyer');
            assert.equal(query(dirA, `SELECT count(*) AS n FROM census_members WHERE census_id=${censusId}`)[0].n, 1, '↶ : le foyer revient à Jean seul');
            await p.click('#census-dialog [data-rcf-suggest]'); await p.waitForSelector('#census-dialog [data-rcf-add]'); await p.click('#census-dialog [data-rcf-add]');
            await p.waitForFunction(() => document.querySelectorAll('#census-dialog .rcf-table tbody tr').length === 4, null, { timeout: 10000 });
            // la source du foyer : une nouvelle, citée une fois
            await p.click('#census-dialog [data-rcf-cite]');
            await p.fill('#census-dialog input[name=rcf_title]', 'Recensement de Sarlhac, 1906');
            await p.fill('#census-dialog input[name=rcf_page]', '6 M 412, p. 7, vue 9');
            await p.click('#census-dialog [data-rcf-cite-ok]');
            await p.waitForFunction(() => /Recensement de Sarlhac/.test(document.querySelector('#census-dialog .rcf-src')?.textContent || ''), null, { timeout: 10000 });
            const links = query(dirA, `SELECT count(*) AS n FROM source_links WHERE entity_type='census' AND entity_id=${censusId}`)[0].n;
            assert.equal(links, 1, 'une seule citation, pour le foyer');
            // rôle d'un membre changé dans le tableau
            const jeanneRow = p.locator('#census-dialog .rcf-table tbody tr', { hasText: 'Jeanne' });
            await jeanneRow.locator('select').selectOption('granddaughter');
            await p.waitForFunction(() => [...document.querySelectorAll('#census-dialog .rcf-table select')].some(s => s.value === 'granddaughter'), null, { timeout: 8000 });
            await undoInToast('Rôle dans le ménage');
            assert.equal(query(dirA, `SELECT role FROM census_members WHERE census_id=${censusId} AND person_id=4`)[0].role, 'daughter', '↶ : le rôle revient');
            await p.click('#census-dialog .modal-head button');
            await p.waitForTimeout(800);
            noError();
        });

        await t('🏠 le recensement sur la fiche et la frise de chaque enfant (rôle, source du foyer)', async () => {
            await person(ID.paul);
            const rec = await p.evaluate(id => window.LCNDA_APP.state.currentPerson.census.records.find(r => Number(r.id) === id), censusId);
            assert.ok(rec, 'Paul voit le recensement 1906');
            assert.equal(rec.sources.length, 1); assert.equal(rec.sources[0].title, 'Recensement de Sarlhac, 1906');
            assert.equal(rec.members.find(m => Number(m.person_id) === ID.paul).role, 'son');
            await p.waitForSelector('#workspace .event-row-census .rcf-row-role');
            const txt = await p.textContent('#workspace .event-row-census .rcf-row-role');
            assert.match(txt, /Fils/); assert.match(txt, /3 ans/); assert.match(txt, /Recensement de Sarlhac/);
            const tl = await api('timeline', { id: ID.paul, up: 0, down: 0, partners: 0 });
            assert.ok((tl.events || []).some(e => String(e.id) === 'c' + censusId && Number(e.year) === 1906), 'la Chronologie de Paul a le recensement');
            noError();
        });

        await t('« Ajouter un événement » → Recensement : renvoi vers 🏠 Recensements', async () => {
            await person(ID.jeanne);
            await p.click('#workspace [data-add-event-inline]');
            await p.waitForSelector('#event-dialog[open]');
            const cens = await p.evaluate(() => (window.LCNDA_APP.state.bootstrap.eventTypes.find(t => t.gedcom_tag === 'CENS' && t.scope === 'person') || {}).id);
            await p.selectOption('#event-form select[name=event_type_id]', String(cens));
            await p.fill('#event-form input[name=date_text]', '1906');
            await p.waitForSelector('#event-form .rcf-event-hint:not([hidden]) [data-rcf-go]');
            await p.click('#event-form [data-rcf-go]');
            await p.waitForSelector('#census-dialog[open] .rcf-panel [data-rcf-suggest]', { timeout: 10000 });
            assert.match(await p.textContent('#census-dialog .rcf-head'), /Foyer de Jean MAZAUD/);
            await p.click('#census-dialog .modal-head button');
            await p.waitForTimeout(400);
            noError();
        });

        await t('👥 Domicile partagé à 3 : sur chaque fiche, modifié une fois, ↶', async () => {
            await person(ID.jean);
            await rowOf(EV.resi).locator('[data-evp-open]').click();
            await p.waitForSelector('dialog.evp-dialog[open]');
            await p.click('dialog.evp-dialog [data-evp-suggest]');
            await p.waitForSelector('dialog.evp-dialog .rcf-check');
            const jeanne = p.locator('dialog.evp-dialog .rcf-check', { hasText: 'Jeanne' });
            await jeanne.locator('input').uncheck();
            await p.click('dialog.evp-dialog [data-rcf-add]');
            await p.waitForFunction(() => document.querySelectorAll('dialog.evp-dialog tbody tr').length === 3);
            await p.click('dialog.evp-dialog button[type=submit]');
            await p.waitForFunction(id => document.querySelector(`#workspace .event-row[data-event-id="${id}"] .evp-line`), EV.resi, { timeout: 15000 });
            assert.match(await rowOf(EV.resi).locator('.evp-line').textContent(), /Avec Marie LACOMBE \(Épouse\), Paul MAZAUD \(Fils\)/);
            for (const [id, role] of [[ID.marie, 'Épouse'], [ID.paul, 'Fils']]) {
                await person(id);
                const line = await rowOf(EV.resi).locator('.evp-line').textContent();
                assert.match(line, new RegExp(`Événement partagé de Jean MAZAUD · rôle : ${role}`), line);
            }
            // modifié une fois, depuis la fiche de Paul
            await rowOf(EV.resi).locator('[data-edit-event]').click();
            await p.waitForSelector('#event-dialog[open]');
            await p.fill('#event-form [name=title]', '4 rue des Tanneurs, Tulle (2e étage)');
            await p.click('#event-form button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('#event-dialog[open]'), null, { timeout: 15000 });
            const ev = query(dirA, `SELECT person_id,title FROM events WHERE id=${EV.resi}`)[0];
            assert.equal(Number(ev.person_id), ID.jean, 'l’événement reste celui de Jean');
            assert.equal(ev.title, '4 rue des Tanneurs, Tulle (2e étage)');
            await person(ID.marie);
            assert.match(await rowOf(EV.resi).textContent(), /2e étage/, 'la modification se voit sur la fiche de Marie');
            assert.equal(query(dirA, `SELECT count(*) AS n FROM source_links WHERE entity_type='event' AND entity_id=${EV.resi}`)[0].n, 1, 'source citée une fois');
            // 🗑 sur la fiche de Paul : il est retiré, l'événement reste ; ↶
            await person(ID.paul);
            await rowOf(EV.resi).locator('[data-delete-event]').click();
            await p.waitForFunction(id => !document.querySelector(`#workspace .event-row[data-event-id="${id}"]`), EV.resi, { timeout: 30000 });
            assert.equal(query(dirA, `SELECT count(*) AS n FROM events WHERE id=${EV.resi}`)[0].n, 1, 'l’événement existe toujours');
            await undoInToast('Retiré');
            await p.waitForFunction(id => document.querySelector(`#workspace .event-row[data-event-id="${id}"]`), EV.resi, { timeout: 30000 });
            assert.equal(query(dirA, `SELECT count(*) AS n FROM event_participants WHERE event_id=${EV.resi}`)[0].n, 2);
            // un baptême ou une naissance ne se partage pas
            const birth = query(dirA, `SELECT e.id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=1 AND t.gedcom_tag='BIRT'`)[0].id;
            assert.match(await postErr('evp_post', { op: 'save', event_id: birth, participants: [{ person_id: ID.marie, role: 'spouse' }] }), /propre à une personne/);
            noError();
        });

        await t('mode consultation : participants, foyer et source refusés (CSRF aussi)', async () => {
            const noCsrf = await p.evaluate(async b => (await fetch('api.php?action=evp_post', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) })).status, { op: 'save', event_id: EV.resi, participants: [] });
            assert.ok(noCsrf >= 400 && noCsrf < 500, 'sans jeton CSRF : ' + noCsrf);
            await post('kiosk_enter', { password: 'cd-1234' });
            try {
                for (const b of [{ op: 'save', event_id: EV.resi, participants: [] }, { op: 'leave', event_id: EV.resi, person_id: ID.marie },
                    { op: 'census_member_role', member_id: 1, role: 'other' }, { op: 'census_source_add', census_id: censusId, title: 'X' }]) {
                    const st = await p.evaluate(async b => (await fetch('api.php?action=evp_post', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': window.LCNDA_APP.state.csrf }, body: JSON.stringify(b) })).status, b);
                    assert.equal(st, 423, `${b.op} : ${st}`);
                }
                const g = await api('evp_get', { event_id: EV.resi });
                assert.equal(g.participants.length, 2, 'la lecture reste possible');
            } finally { await post('kiosk_exit', { password: 'cd-1234' }); }
            assert.equal(query(dirA, `SELECT count(*) AS n FROM event_participants WHERE event_id=${EV.resi}`)[0].n, 2, 'rien n’a changé');
        });

        await t('vie privée : un participant vivant n’apparaît pas dans l’export « pour partager »', async () => {
            await post('evp_post', { op: 'save', event_id: EV.resi2, participants: [{ person_id: ID.lea, role: 'daughter' }] });
            const shared = await p.evaluate(() => fetch('api.php?action=export_gedcom&gedcom_version=7&share=1').then(r => r.text()));
            assert.ok(!/Léa/.test(shared), 'Léa n’est pas nommée');
            assert.ok(/Brive/.test(shared), 'le domicile de Claire (morte) part');
            const leaRec = shared.split(/\n(?=0 )/).find(b => b.startsWith(`0 @I${ID.lea}@ INDI`));
            assert.ok(leaRec && /Personne \/vivante\//.test(leaRec) && !/RESI|CENS|_SHARED/.test(leaRec), leaRec);
            assert.ok(!new RegExp(`_SHARED E${EV.resi2}`).test(shared), 'pas de marque de partage vers une personne cachée');
        });

        let full7 = '';
        await t('GEDCOM : un CENS / RESI par personne, même SOUR, rôle en NOTE ; 5.5.1 aussi', async () => {
            full7 = await p.evaluate(() => fetch('api.php?action=export_gedcom&gedcom_version=7').then(r => r.text()));
            const recs = full7.split(/\n(?=0 )/);
            const blockOf = (pid, tag) => { const r = recs.find(b => b.startsWith(`0 @I${pid}@ INDI`)) || ''; return r.split(/\n(?=1 )/).filter(x => x.startsWith('1 ' + tag)); };
            const sour = new Set();
            for (const pid of [ID.jean, ID.marie, ID.paul, ID.jeanne]) {
                const c = blockOf(pid, 'CENS');
                assert.equal(c.length, 1, `un CENS pour ${pid}`);
                assert.match(c[0], new RegExp(`2 _SHARED C${censusId}`));
                const s = c[0].match(/2 SOUR (@S\d+@)/); assert.ok(s, c[0]); sour.add(s[1]);
            }
            assert.equal(sour.size, 1, 'tous cités par la même source');
            assert.match(blockOf(ID.paul, 'CENS')[0], /Rôle : Fils/); assert.match(blockOf(ID.paul, 'CENS')[0], /2 AGE 3y/);
            assert.match(blockOf(ID.jean, 'CENS')[0], /Rôle : Chef de ménage/);
            const resiSour = new Set();
            for (const pid of [ID.jean, ID.marie, ID.paul]) {
                const r = blockOf(pid, 'RESI').filter(x => x.includes('Tanneurs'));
                assert.equal(r.length, 1, `un RESI pour ${pid}`); assert.match(r[0], new RegExp(`_SHARED E${EV.resi}`));
                resiSour.add((r[0].match(/2 SOUR (@S\d+@)/) || [])[1]);
            }
            assert.equal(resiSour.size, 1); assert.ok([...resiSour][0]);
            assert.match(blockOf(ID.marie, 'RESI').join(''), /Rôle : Épouse/);
            assert.match(full7, /2 TAG _SHARED /, 'balise déclarée (HEAD.SCHMA)');
            const v5 = await p.evaluate(() => fetch('api.php?action=export_gedcom&gedcom_version=5.5.1').then(r => r.text()));
            assert.equal((v5.match(/^1 CENS$/gm) || []).length, 4);
            const { gedcom7Errors, gedcom551Errors } = require('./gedcom7-valide');
            assert.deepEqual(gedcom7Errors(full7), [], 'GEDCOM 7 valable (règles officielles)');
            assert.deepEqual(gedcom551Errors(v5), [], 'GEDCOM 5.5.1 valable');
        });

        await t('GEDCOM : réimport dans une base neuve → un seul foyer, un seul domicile partagé', async () => {
            const file = path.join(tmp, 'aller-retour.ged'); fs.writeFileSync(file, full7);
            B = await serve(dirB);
            const home = await fetch(B.base);
            const cookie = (home.headers.get('set-cookie') || '').split(';')[0];
            const csrf = JSON.parse(((await home.text()).match(/window\.INSTALL_CSRF = ("[^"]*")/) || [])[1] || '""');
            const fd = new FormData(); fd.append('file', new Blob([fs.readFileSync(file)]), 'aller-retour.ged'); fd.append('csrf', csrf);
            const r = await fetch(B.base + 'api.php?action=import_package', { method: 'POST', headers: { 'X-CSRF-Token': csrf, cookie }, body: fd });
            const data = await r.json(); assert.ok(r.ok && !data.error, JSON.stringify(data).slice(0, 300));
            const cr = query(dirB, 'SELECT id,year,address,status FROM census_records');
            assert.equal(cr.length, 1, JSON.stringify(cr)); assert.equal(Number(cr[0].year), 1906); assert.equal(cr[0].status, 'found');
            const cm = query(dirB, `SELECT p.first_name,cm.role FROM census_members cm JOIN persons p ON p.id=cm.person_id WHERE cm.census_id=${cr[0].id} ORDER BY p.first_name`);
            assert.deepEqual(cm.map(x => x.first_name + ':' + x.role), ['Jean:head', 'Jeanne:daughter', 'Marie:spouse', 'Paul:son']);
            assert.equal(query(dirB, `SELECT count(*) AS n FROM source_links WHERE entity_type='census'`)[0].n, 1, 'la source du foyer, une fois');
            assert.equal(query(dirB, `SELECT count(*) AS n FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag='CENS'`)[0].n, 0, 'pas de CENS en double');
            const resi = query(dirB, `SELECT e.id,p.first_name FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN persons p ON p.id=e.person_id WHERE t.gedcom_tag='RESI' AND e.title LIKE '%Tanneurs%'`);
            assert.equal(resi.length, 1, JSON.stringify(resi)); assert.equal(resi[0].first_name, 'Jean');
            const parts = query(dirB, `SELECT p.first_name,ep.role FROM event_participants ep JOIN persons p ON p.id=ep.person_id WHERE ep.event_id=${resi[0].id} ORDER BY p.first_name`);
            assert.deepEqual(parts.map(x => x.first_name + ':' + x.role), ['Marie:spouse', 'Paul:son']);
            assert.equal(query(dirB, `SELECT count(*) AS n FROM source_links WHERE entity_type='event' AND entity_id=${resi[0].id}`)[0].n, 1);
            B.proc.kill(); B = null;
        });

        await t('fusion : les participations suivent ; suppression d’une fiche : sa participation part', async () => {
            await post('merge_people', { target_id: ID.paul2, source_id: ID.paul });
            const g = await api('evp_get', { event_id: EV.resi });
            assert.deepEqual(g.participants.map(x => x.person_id).sort((a, b) => a - b), [ID.marie, ID.paul2]);
            assert.equal(query(dirA, `SELECT count(*) AS n FROM census_members WHERE census_id=${censusId} AND person_id=${ID.paul2}`)[0].n, 1, 'le foyer aussi');
            await person(ID.paul2);
            assert.match(await rowOf(EV.resi).locator('.evp-line').textContent(), /Événement partagé de Jean MAZAUD/);
            await post('delete_person', { id: ID.marie });
            const g2 = await api('evp_get', { event_id: EV.resi });
            assert.deepEqual(g2.participants.map(x => x.person_id), [ID.paul2]);
            noError();
        });

        await t('390 px, thème sombre : rien ne déborde (foyer, participants)', async () => {
            await p.setViewportSize({ width: 390, height: 800 });
            await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            await person(ID.jean);
            await p.$eval(`#workspace [data-edit-census-year="1906"]`, b => b.click());
            await p.waitForSelector('#census-dialog[open] .rcf-panel [data-rcf-suggest]');
            await p.click('#census-dialog [data-rcf-cite]');
            await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            const w = await p.evaluate(() => { const d = document.querySelector('#census-dialog'), pan = d.querySelector('.rcf-panel'); return { sw: document.documentElement.scrollWidth, d: d.scrollWidth - d.clientWidth, pan: pan.scrollWidth - pan.clientWidth, bg: getComputedStyle(pan).backgroundColor, theme: document.documentElement.dataset.theme, css: [...document.styleSheets].some(x => /sources-partagees-cd/.test(x.href || '')), border: getComputedStyle(pan).borderTopWidth }; });
            assert.ok(w.sw <= 390 && w.d <= 1 && w.pan <= 1, JSON.stringify(w));
            assert.notEqual(w.bg, 'rgb(255, 255, 255)', 'fond sombre ' + JSON.stringify(w));
            await p.click('#census-dialog .modal-head button'); await p.waitForTimeout(400);
            await p.$eval(`#workspace .event-row[data-event-id="${EV.resi}"] [data-evp-open]`, b => b.click());
            await p.waitForSelector('dialog.evp-dialog[open]');
            const w2 = await p.evaluate(() => { const d = document.querySelector('dialog.evp-dialog'); return { sw: document.documentElement.scrollWidth, d: d.scrollWidth - d.clientWidth }; });
            assert.ok(w2.sw <= 390 && w2.d <= 1, JSON.stringify(w2));
            await p.click('dialog.evp-dialog [data-evp-x]');
            await p.evaluate(() => { delete document.documentElement.dataset.theme; });
            await p.setViewportSize({ width: 1280, height: 900 });
            noError();
        });

        await t('console propre', async () => { noError(); });
    } finally {
        await browser.close().catch(() => {});
        A.proc.kill(); if (B) B.proc.kill();
        fs.rmSync(tmp, { recursive: true, force: true });
    }
    if (failed) { console.error(`\n${failed} échec(s)`); process.exit(1); }
    console.log('\nTous les essais du foyer recensé et des événements partagés passent.');
})();
