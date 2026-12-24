'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🧾 « Saisir depuis l'acte », suite : depuis l'Atelier de transcription, et « ⤒ Envoyer un fichier » pour l'image de l'acte.
 *     node tests/test-saisie-acte-2.js
 * Un vrai « php -S » sur une base neuve (familles fictives MAZAUD / LACOMBE / DURAND / VALOMBRE), puis un navigateur (Playwright) :
 *  1. 📜 une transcription dont l'image est celle d'une citation : la grille préremplie (source, page, gens de l'acte, personne
 *     reliée dans la transcription), le texte transcrit à côté ; enregistrer, ↶ ;
 *  2. une transcription dont l'image est reliée à une source seulement : la source citée sur chaque fait, avec l'image ; ↶ ;
 *  3. une transcription sans rien : la source est demandée d'abord ; nouvelle source, nouvelle personne ; ↶ ;
 *  4. 🖼 « ⤒ Envoyer un fichier » : un vrai PNG envoyé par upload.php, relié à la source, sa vignette ; « ↶ Annuler » le retire
 *     (et supprime le média qu'il a créé) ; un média déjà là, choisi puis ↶, est gardé ; enregistré : citation_json.media_id ;
 *  5. consultation, appareil invité, sans jeton CSRF : envoi et suppression refusés ;
 *  6. 390 px, thème sombre : rien ne déborde ; 7. console propre.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const zlib = require('node:zlib');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const phpPath = findPhp([devBundledPhp()]);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-sacte2-'));
const dirA = path.join(tmp, 'a');
const GATE = 'porte-sacte2-' + process.pid;
const envFor = d => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', GENEALOGY_GATE_SECRET: GATE });
fs.mkdirSync(path.join(dirA, 'media'), { recursive: true });

/** un vrai PNG (w × h, dégradé), avec ses CRC */
function png(w, h) {
    const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
    const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
    const raw = Buffer.alloc((w * 3 + 1) * h);
    for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = x * 8; raw[o + 1] = y * 8; raw[o + 2] = 160; } }
    return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const PNG = png(24, 16);
fs.writeFileSync(path.join(dirA, 'media', 'acte-mariage-1897.png'), PNG);
fs.writeFileSync(path.join(dirA, 'media', 'bapteme-1880.png'), PNG);
const ID = { jean: 1, marie: 2, louis: 3, antoine: 4 };
const TXT1 = 'L’an mil huit cent quatre-vingt-dix-sept, le douze février, MAZAUD Jean, cultivateur, et LACOMBE Marie ; témoin MAZAUD Louis.';
let EV = {};
if (phpPath) {
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $p = db();
require_once 'lib/transcriptions.php'; act_transcriptions_ensure($p);
$p->beginTransaction();
$ins = $p->prepare('INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,?)');
foreach ([['Jean','MAZAUD','male'],['Marie','LACOMBE','female'],['Louis','MAZAUD','male'],['Antoine','DURAND','male']] as [$f,$l,$g]) { $ins->execute([$f,$l,$g,'deceased']); }
$ftype = (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='MARR' ORDER BY scope='family' DESC, id LIMIT 1")->fetchColumn();
$p->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(1,2)')->execute(); $f1 = (int) $p->lastInsertId();
$p->prepare('INSERT INTO events(scope,family_id,event_type_id,date_text,year,title) VALUES(?,?,?,?,?,?)')->execute(['family',$f1,$ftype,'12 février 1897',1897,'']); $marr = (int) $p->lastInsertId();
$src = $p->prepare("INSERT INTO sources(source_type,title,agency) VALUES('archive',?,'AD 19')");
$src->execute(['Registre des mariages de Tulle, 1897']); $s1 = (int) $p->lastInsertId();
$src->execute(['Registre paroissial de Sarlhac, 1880']); $s2 = (int) $p->lastInsertId();
$m = $p->prepare("INSERT INTO media(title,media_type,filename,thumbnail) VALUES(?,'image',?,?)");
$m->execute(['Acte de mariage 1897','acte-mariage-1897.png','acte-mariage-1897.png']); $m1 = (int) $p->lastInsertId();
$m->execute(['Baptême 1880','bapteme-1880.png','bapteme-1880.png']); $m2 = (int) $p->lastInsertId();
$p->prepare("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(?,?,?)")->execute([$m1,'source',$s1]);
$p->prepare("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(?,?,?)")->execute([$m2,'source',$s2]);
$p->prepare('INSERT INTO source_links(entity_type,entity_id,source_record_id,page,citation_json) VALUES(?,?,?,?,?)')->execute(['event',$marr,$s1,'vue 42',json_encode(['media_id' => $m1])]); $l1 = (int) $p->lastInsertId();
$tx = $p->prepare("INSERT INTO act_transcriptions(title,kind,media_id,date_text,place,body,data_json) VALUES(?,?,?,?,?,?,?)");
$tx->execute(['Mariage MAZAUD – LACOMBE','mariage',$m1,'12 février 1897','Tulle',$argv[1],json_encode(['people' => [['name' => 'MAZAUD Louis','role' => 'témoin','person_id' => 3]]])]); $t1 = (int) $p->lastInsertId();
$tx->execute(['Baptême à Sarlhac','bapteme',$m2,'3 mars 1880','Sarlhac','Le trois mars mil huit cent quatre-vingt, a été baptisée LACOMBE Marie.',json_encode(['people' => [['name' => 'LACOMBE Marie','role' => 'baptisée','person_id' => 2]]])]); $t2 = (int) $p->lastInsertId();
$tx->execute(['Acte sans image','apreciser',null,'1890','','DURAND Antoine, tisserand, demeurant au Bourg.','{}']); $t3 = (int) $p->lastInsertId();
$p->commit();
echo json_encode(compact('marr','s1','s2','m1','m2','l1','t1','t2','t3'));`, TXT1], { cwd: appRoot, encoding: 'utf8', env: envFor(dirA) });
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
const n = sql => Number(query(dirA, sql)[0].n);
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
    const errors = [];
    const pngFile = path.join(tmp, 'acte-1897-vue-43.png');
    fs.writeFileSync(pngFile, png(40, 30));
    try {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        const p = await ctx.newPage();
        p.on('pageerror', e => errors.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
        p.on('dialog', d => { errors.push('dialogue natif : ' + d.message()); d.dismiss(); });
        await p.goto(A.base, { timeout: 60000 });
        await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.saisieActe && window.LCNDA_EXT?.openActTranscriber, null, { timeout: 40000 });
        const noError = () => assert.deepEqual(errors.splice(0), [], 'aucune erreur JavaScript');
        const post = (action, body) => p.evaluate(([a, b]) => window.LCNDA_APP.api(a, {}, { method: 'POST', body: b }).then(r => r?.result ?? r), [action, body]);
        const person = async id => { await p.evaluate(async id => { const A = window.LCNDA_APP; if (A.state.module !== 'personnes') { A.state.currentPersonId = id; await A.setModule('personnes'); } await A.selectPerson(id); await window.LCNDA_SHEET_LAZY?.showAll?.(); }, id); await p.waitForFunction(id => Number(window.LCNDA_APP.state.currentPerson?.person?.id) === id && document.querySelector('#workspace'), id, { timeout: 20000 }); await p.waitForTimeout(300); };
        const undoInToast = async what => { const b = p.locator('.ui-toast', { hasText: what }).locator('button', { hasText: '↶ Annuler' }).first(); await b.waitFor({ timeout: 8000 }); const done = p.waitForResponse(r => r.request().method() === 'POST' && /api\.php/.test(r.url()), { timeout: 15000 }); await b.click(); await done; await p.waitForTimeout(800); };
        const gridRow = name => p.locator('.sacte-dialog .sacte-row', { has: p.locator('.sacte-who b', { hasText: name }) }).first();
        const counts = () => ({ ev: n('SELECT count(*) AS n FROM events'), sl: n('SELECT count(*) AS n FROM source_links'), p: n('SELECT count(*) AS n FROM persons'), src: n('SELECT count(*) AS n FROM sources'), notes: n('SELECT count(*) AS n FROM notes'), media: n('SELECT count(*) AS n FROM media'), ml: n('SELECT count(*) AS n FROM media_links') });
        const escapeDialog = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(300); if (await p.locator('.confirm-box-dialog[open] [data-cb-ok]').count()) { await p.click('.confirm-box-dialog[open] [data-cb-ok]'); await p.waitForTimeout(300); } };
        /** l'Atelier ouvert sur une transcription, à l'étape « Ajouter à la généalogie », puis 🧾 */
        const openFromTx = async id => {
            await p.evaluate(id => window.LCNDA_EXT.openActTranscriber({ id }), id);
            await p.waitForSelector('dialog.h-tx-dlg[open] [data-tx-step="add"]', { timeout: 20000 });
            await p.click('dialog.h-tx-dlg [data-tx-step="add"]');
            const b = p.locator('dialog.h-tx-dlg [data-sacte-tx]');
            await b.waitFor({ state: 'visible', timeout: 8000 });
            assert.match(await b.textContent(), /🧾 Saisir depuis l’acte/);
            await b.click();
            await p.waitForSelector('.sacte-dialog[open] .sacte-src', { timeout: 15000 });
        };
        const closeTx = async () => {
            await p.evaluate(async () => { for (const d of document.querySelectorAll('dialog.h-tx-dlg')) { if (d.txApi?.leave) await d.txApi.leave(); if (d.isConnected) { d.close(); d.remove(); } } });
            await p.waitForTimeout(300);
            if (await p.locator('.confirm-box-dialog[open] [data-cb-ok]').count()) { await p.click('.confirm-box-dialog[open] [data-cb-ok]'); await p.waitForTimeout(300); }
        };
        const submitGrid = async () => { await p.click('.sacte-dialog button[type=submit]'); await p.waitForFunction(() => !document.querySelector('.sacte-dialog[open]'), null, { timeout: 20000 }); };

        await t('📜 transcription dont l’image est celle d’une citation : grille préremplie (source, page, gens de l’acte, personne reliée), le texte à côté ; ↶', async () => {
            await person(ID.jean);
            const base0 = counts();
            await openFromTx(EV.t1);
            assert.match(await p.textContent('.sacte-dialog .sacte-src'), /Registre des mariages de Tulle, 1897[\s\S]*vue 42/, 'la source et la page de la citation');
            assert.equal(await p.locator('.sacte-dialog .sacte-src.is-missing').count(), 0);
            const who = await p.$$eval('.sacte-dialog .sacte-who', ws => ws.map(w => w.textContent.replace(/\s+/g, ' ').trim()));
            assert.ok(who.some(w => /Jean MAZAUD/.test(w)) && who.some(w => /Marie LACOMBE/.test(w)), JSON.stringify(who));
            assert.ok(who.some(w => /Louis MAZAUD/.test(w) && /témoin/.test(w)), 'la personne reliée dans la transcription : ' + JSON.stringify(who));
            assert.ok(!who.some(w => /#\d/.test(w)), 'jamais « #id »');
            assert.ok(await p.isVisible('.sacte-dialog details.sacte-tx[open] .sacte-tx-text'), 'le texte transcrit, ouvert');
            assert.equal((await p.textContent('.sacte-dialog .sacte-tx-text')).trim(), TXT1);
            await gridRow('Jean MAZAUD').locator('[data-k="job"]').fill('cultivateur');
            await gridRow('Louis MAZAUD').locator('[data-k="job"]').fill('menuisier');
            await submitGrid();
            await closeTx();
            assert.equal(n(`SELECT count(*) AS n FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN source_links sl ON sl.entity_type='event' AND sl.entity_id=e.id
                WHERE t.gedcom_tag='OCCU' AND e.person_id IN (${ID.jean},${ID.louis}) AND sl.source_record_id=${EV.s1} AND sl.page='vue 42'`), 2, 'les métiers, avec la même citation');
            await undoInToast(/(^|\D)(1 fait saisi|(?!1 )\d+ faits saisis) depuis l’acte/);
            assert.deepEqual(counts(), base0, '↶ : tout revient');
            noError();
        });

        await t('📜 transcription dont l’image est reliée à une source : cette source sur chaque fait, avec l’image ; ↶', async () => {
            await person(ID.marie);
            const base0 = counts();
            await openFromTx(EV.t2);
            assert.equal(await p.locator('.sacte-dialog .sacte-src.is-missing').count(), 0, 'la source n’est pas demandée');
            assert.match(await p.textContent('.sacte-dialog .sacte-src'), /Registre paroissial de Sarlhac, 1880/);
            assert.match(await p.textContent('.sacte-dialog .sacte-tx-text'), /baptisée LACOMBE Marie/);
            await gridRow('Marie LACOMBE').locator('[data-k="note"]').fill('baptisée le jour même');
            await submitGrid();
            await closeTx();
            const sl = query(dirA, `SELECT sl.citation_json, sl.entity_type FROM source_links sl JOIN notes nn ON sl.entity_type='note' AND sl.entity_id=nn.id WHERE nn.entity_id=${ID.marie} AND sl.source_record_id=${EV.s2}`);
            assert.equal(sl.length, 1, 'la note citée');
            assert.equal(Number(JSON.parse(sl[0].citation_json || '{}').media_id), EV.m2, 'l’image transcrite, image de l’acte de la citation');
            await undoInToast(/(^|\D)(1 fait saisi|(?!1 )\d+ faits saisis) depuis l’acte/);
            assert.deepEqual(counts(), base0, '↶ : tout revient');
            noError();
        });

        await t('📜 transcription sans image ni source : la source est demandée d’abord ; nouvelle source, nouvelle personne ; ↶', async () => {
            const base0 = counts();
            await openFromTx(EV.t3);
            await p.waitForSelector('.sacte-dialog .sacte-src.is-missing');
            assert.match(await p.textContent('.sacte-dialog .sacte-tx-text'), /DURAND Antoine, tisserand/);
            await p.click('.sacte-dialog [data-sacte-add]');
            await p.fill('.sacte-dialog [data-sacte-new-first]', 'Pierre');
            await p.fill('.sacte-dialog [data-sacte-new-last]', 'VALOMBRE');
            await p.click('.sacte-dialog [data-sacte-new-ok]');
            await gridRow('Pierre VALOMBRE').locator('[data-k="job"]').fill('tisserand');
            await p.click('.sacte-dialog button[type=submit]');
            await p.waitForTimeout(400);
            assert.ok(await p.isVisible('.sacte-dialog[open]'), 'sans source : la fenêtre reste ouverte');
            await p.fill('.sacte-dialog [data-sacte-src-title]', 'Registre des délibérations de Sarlhac, 1890');
            await p.fill('.sacte-dialog [data-sacte-src-page]', 'f° 12');
            await submitGrid();
            await closeTx();
            const s = query(dirA, `SELECT id FROM sources WHERE title='Registre des délibérations de Sarlhac, 1890'`);
            assert.equal(s.length, 1);
            assert.equal(n(`SELECT count(*) AS n FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN persons pp ON pp.id=e.person_id JOIN source_links sl ON sl.entity_type='event' AND sl.entity_id=e.id
                WHERE pp.first_name='Pierre' AND pp.last_name='VALOMBRE' AND t.gedcom_tag='OCCU' AND sl.source_record_id=${s[0].id} AND sl.page='f° 12'`), 1);
            await undoInToast(/(^|\D)(1 fait saisi|(?!1 )\d+ faits saisis) depuis l’acte/);
            assert.deepEqual(counts(), base0, '↶ : la source, la fiche et le fait repartent');
            noError();
        });

        const openCitation = async () => {
            await person(ID.jean);
            await p.locator(`#workspace .source-item [data-edit-source][data-source-link="${EV.l1}"]`).first().click();
            await p.waitForFunction(id => document.querySelector('#source-dialog[open] select[name=citation_media_id]')?.value === String(id), EV.m1, { timeout: 10000 });
        };
        const thumbLoaded = () => p.waitForFunction(() => { const i = document.querySelector('#source-dialog .sacte-media-thumb img'); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 10000 });

        await t('🖼 « ⤒ Envoyer un fichier » : un vrai PNG relié à la source, sa vignette ; ↶ le retire (et le média créé) ; enregistré dans la citation', async () => {
            const base0 = counts();
            await openCitation();
            const up = p.locator('#source-dialog [data-sacte-media-upload]');
            assert.match(await up.textContent(), /⤒ Envoyer un fichier/);
            assert.ok(await p.isVisible('#source-dialog [data-sacte-media-pick]'), '« Choisir une image… » toujours là');
            assert.ok(!(await p.isVisible('#source-dialog [data-sacte-media-undo]')), 'pas de ↶ avant un choix');
            let done = p.waitForResponse(r => /upload\.php/.test(r.url()), { timeout: 15000 });
            await p.setInputFiles('#source-dialog [data-sacte-media-file]', pngFile);
            assert.equal((await done).status(), 200);
            await p.waitForFunction(id => { const v = document.querySelector('#source-dialog select[name=citation_media_id]')?.value; return v && v !== String(id); }, EV.m1, { timeout: 10000 });
            const n1 = Number(await p.inputValue('#source-dialog select[name=citation_media_id]'));
            await thumbLoaded();
            assert.match(await p.textContent(`#source-dialog .sacte-media-field option[value="${n1}"]`), /acte-1897-vue-43/);
            assert.ok(!/#\d/.test(await p.textContent(`#source-dialog .sacte-media-field option[value="${n1}"]`)), 'jamais « #id »');
            assert.equal(n(`SELECT count(*) AS n FROM media_links WHERE media_id=${n1} AND entity_type='source' AND entity_id=${EV.s1}`), 1, 'relié à la source');
            const f = query(dirA, `SELECT filename, media_type FROM media WHERE id=${n1}`)[0];
            assert.equal(f.media_type, 'image');
            assert.ok(fs.existsSync(path.join(dirA, 'media', f.filename)), 'le fichier rangé dans les médias');
            // ↶ : le choix retiré, le média créé ici supprimé
            done = p.waitForResponse(r => /sacte_post/.test(r.url()), { timeout: 15000 });
            await p.click('#source-dialog [data-sacte-media-undo]');
            await done;
            assert.equal(await p.inputValue('#source-dialog select[name=citation_media_id]'), String(EV.m1), '↶ : l’image d’avant revient');
            assert.equal(await p.locator(`#source-dialog .sacte-media-field option[value="${n1}"]`).count(), 0);
            assert.equal(n(`SELECT count(*) AS n FROM media WHERE id=${n1}`), 0, '↶ : le média créé ici est supprimé');
            assert.equal(n(`SELECT count(*) AS n FROM media_links WHERE media_id=${n1}`), 0);
            assert.ok(!(await p.isVisible('#source-dialog [data-sacte-media-undo]')));
            // un média déjà là, choisi puis ↶ : gardé
            await p.selectOption('#source-dialog select[name=citation_media_id]', '');
            await p.click('#source-dialog [data-sacte-media-undo]');
            assert.equal(await p.inputValue('#source-dialog select[name=citation_media_id]'), String(EV.m1));
            assert.equal(n(`SELECT count(*) AS n FROM media WHERE id=${EV.m1}`), 1, 'un média déjà là n’est jamais supprimé');
            const keep = await post('sacte_post', { op: 'media_drop', media_id: EV.m1, source_id: EV.s1 });
            assert.equal(keep.kept, true); assert.equal(n(`SELECT count(*) AS n FROM media WHERE id=${EV.m1}`), 1, 'media_drop sur un média qui n’a pas été envoyé ici : gardé');
            // pour de bon : envoyé puis enregistré
            done = p.waitForResponse(r => /upload\.php/.test(r.url()), { timeout: 15000 });
            await p.setInputFiles('#source-dialog [data-sacte-media-file]', pngFile);
            await done;
            await p.waitForFunction(id => { const v = document.querySelector('#source-dialog select[name=citation_media_id]')?.value; return v && v !== String(id); }, EV.m1, { timeout: 10000 });
            const n2 = Number(await p.inputValue('#source-dialog select[name=citation_media_id]'));
            await thumbLoaded();
            await p.click('#source-dialog button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('#source-dialog[open]'), null, { timeout: 15000 });
            const cj = JSON.parse(query(dirA, `SELECT citation_json FROM source_links WHERE id=${EV.l1}`)[0].citation_json || '{}');
            assert.equal(Number(cj.media_id), n2, 'citation_json.media_id : le nouveau média');
            await p.waitForFunction(() => { const i = document.querySelector('#workspace .sacte-cite-thumb img'); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 10000 });
            assert.deepEqual(counts(), { ...base0, media: base0.media + 1, ml: base0.ml + 1 }, 'un seul média de plus, relié à la source');
            noError();
        });

        await t('consultation, appareil invité, sans jeton CSRF : envoi et suppression refusés', async () => {
            const before = counts();
            const send = (withCsrf) => p.evaluate(async ([sid, b64, withCsrf]) => {
                const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
                const fd = new FormData(); fd.append('source_id', String(sid)); fd.append('files[]', new Blob([bin], { type: 'image/png' }), 'refus.png');
                if (withCsrf) fd.append('csrf', window.LCNDA_APP.state.csrf);
                const r = await fetch('upload.php', { method: 'POST', body: fd, headers: withCsrf ? { 'X-CSRF-Token': window.LCNDA_APP.state.csrf } : {} });
                return r.status;
            }, [EV.s1, PNG.toString('base64'), withCsrf]);
            const last = Number(query(dirA, 'SELECT max(id) AS n FROM media')[0].n);
            await post('kiosk_enter', { password: 'e-1234' });
            try {
                assert.equal(await send(true), 423, 'consultation : envoi refusé');
                const st = await p.evaluate(async b => (await fetch('api.php?action=sacte_post', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': window.LCNDA_APP.state.csrf }, body: JSON.stringify(b) })).status, { op: 'media_drop', media_id: last, source_id: EV.s1 });
                assert.equal(st, 423, 'consultation : ↶ refusé');
            } finally { await post('kiosk_exit', { password: 'e-1234' }); }
            const noCsrf = await send(false);
            assert.ok(noCsrf >= 400 && noCsrf < 500, 'sans jeton CSRF : ' + noCsrf);
            const guest = { 'x-carnet-gate': GATE, 'x-carnet-device': 'ab12cd34ef56ab78', 'x-carnet-device-name': 'Tablette' };
            const fd = new FormData(); fd.append('source_id', String(EV.s1)); fd.append('files[]', new Blob([PNG], { type: 'image/png' }), 'invite.png');
            const g = await fetch(A.base + 'upload.php', { method: 'POST', headers: guest, body: fd });
            assert.equal(g.status, 423, 'invité : envoi refusé');
            const g2 = await fetch(A.base + 'api.php?action=sacte_post', { method: 'POST', headers: { ...guest, 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'media_drop', media_id: last, source_id: EV.s1 }) });
            assert.equal(g2.status, 423, 'invité : ↶ refusé');
            // un format refusé reste refusé (mêmes vérifications que les Médias)
            const bad = await p.evaluate(async sid => { const fd = new FormData(); fd.append('source_id', String(sid)); fd.append('csrf', window.LCNDA_APP.state.csrf); fd.append('files[]', new Blob(['<?php echo 1;'], { type: 'image/png' }), 'piege.png'); const r = await fetch('upload.php', { method: 'POST', body: fd }); return [r.status, (await r.json()).error || '']; }, EV.s1);
            assert.equal(bad[0], 422); assert.match(bad[1], /Format non accepté/);
            assert.deepEqual(counts(), before, 'rien n’a changé');
            noError();
        });

        await t('390 px, thème sombre : la grille depuis la transcription et l’image de l’acte ne débordent pas', async () => {
            await p.setViewportSize({ width: 390, height: 800 });
            await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            await openFromTx(EV.t1);
            await p.waitForSelector('.sacte-dialog[open] .sacte-row');
            const w = await p.evaluate(() => { const d = document.querySelector('.sacte-dialog'), tx = d.querySelector('.sacte-tx'), txt = d.querySelector('.sacte-tx-text');
                return { sw: document.documentElement.scrollWidth, d: d.scrollWidth - d.clientWidth, tx: tx.scrollWidth - tx.clientWidth, txt: txt.scrollWidth - txt.clientWidth, right: tx.getBoundingClientRect().right, bg: getComputedStyle(tx).backgroundColor, dlg: getComputedStyle(d).backgroundColor }; });
            assert.ok(w.sw <= 390 && w.d <= 1 && w.tx <= 1 && w.txt <= 1 && w.right <= 390, JSON.stringify(w));
            assert.notEqual(w.bg, 'rgb(255, 255, 255)', 'texte transcrit sur fond sombre ' + JSON.stringify(w));
            assert.notEqual(w.dlg, 'rgb(255, 255, 255)', 'fond sombre ' + JSON.stringify(w));
            await escapeDialog();
            assert.ok(!(await p.isVisible('.sacte-dialog[open]')), 'grille fermée');
            await closeTx();
            await person(ID.jean);
            await p.locator(`#workspace .source-item [data-edit-source][data-source-link="${EV.l1}"]`).first().click();
            await p.waitForSelector('#source-dialog[open] .sacte-media-field [data-sacte-media-upload]');
            const w2 = await p.evaluate(() => { const d = document.querySelector('#source-dialog'), f = d.querySelector('.sacte-media-field'); return { sw: document.documentElement.scrollWidth, d: d.scrollWidth - d.clientWidth, f: f.scrollWidth - f.clientWidth, right: f.getBoundingClientRect().right }; });
            assert.ok(w2.sw <= 390 && w2.d <= 1 && w2.f <= 1 && w2.right <= 390, JSON.stringify(w2));
            await p.click('#source-dialog .modal-head button').catch(() => p.keyboard.press('Escape'));
            await p.waitForTimeout(300);
            await p.evaluate(() => { delete document.documentElement.dataset.theme; });
            await p.setViewportSize({ width: 1280, height: 900 });
            noError();
        });

        await t('console propre', async () => { noError(); });
    } finally {
        await browser.close().catch(() => {});
        A.proc.kill();
        fs.rmSync(tmp, { recursive: true, force: true });
    }
    if (failed) { console.error(`\n${failed} échec(s)`); process.exit(1); }
    console.log('\nTous les essais de « Saisir depuis l’acte » (transcription, envoi de l’image) passent.');
})();
