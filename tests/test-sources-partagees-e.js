'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🧾 « Saisir depuis l'acte » (partie E) et la suite des sources partagées :
 *     node tests/test-sources-partagees-e.js
 * Un vrai « php -S » sur une base neuve (familles fictives MAZAUD / LACOMBE / DURAND / VALOMBRE), puis un navigateur (Playwright) :
 *  1. la grille d'un mariage ouverte depuis sa citation (🧾) : époux, parents, témoin ; un fait existant reçoit la citation, les
 *     autres sont créés avec la même citation ; domicile commun = un seul événement partagé ; une nouvelle personne (témoin) ;
 *     signature, naissance complétée, note ; un seul « ↶ Annuler » défait tout ;
 *  2. ↪ un événement Recensement devient le recensement du foyer (citations, image, participants suivent) ; ↶ ;
 *  3. la grille d'un recensement 🏠 (membres du foyer) ;
 *  4. 🖼 l'image de l'acte d'une citation (image déjà reliée à la source), sa vignette sous la citation ;
 *  5. 👥 « Partager avec… » un domicile : le même domicile d'un proche réuni (ses citations suivent) ; ↶ ;
 *  6. « Où est-elle citée ? » nomme le foyer recensé ; pastille 📚 de l'arbre et comparaison : les participations comptent ;
 *  7. exports : Gramps (foyer, participants, vivante cachée « pour partager »), copie pour la famille (vivante absente) ;
 *  8. consultation et appareil invité : écritures refusées ; 9. 390 px, thème sombre : rien ne déborde ; 10. console propre.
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
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-sp-e-'));
const dirA = path.join(tmp, 'a');
const GATE = 'porte-e-' + process.pid;
const envFor = d => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', GENEALOGY_GATE_SECRET: GATE });
fs.mkdirSync(path.join(dirA, 'media'), { recursive: true });
// une petite image (PNG 1×1) : la vue de l'acte
fs.writeFileSync(path.join(dirA, 'media', 'acte-mariage-1897.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'));
const ID = { jean: 1, marie: 2, antoine: 3, anne: 4, louis: 5, rose: 6, lea: 7, claire: 8, paul: 9 };
let EV = {};
if (phpPath) {
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $p = db();
$p->beginTransaction();
$ins = $p->prepare('INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,?)');
$type = fn($tag) => (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' AND scope='person' ORDER BY id LIMIT 1")->fetchColumn();
$ftype = fn($tag) => (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' ORDER BY scope='family' DESC, id LIMIT 1")->fetchColumn();
$ev = $p->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,title,description) VALUES(?,?,?,?,?,?,?)');
$people = [['Jean','MAZAUD','male',1870,1940],['Marie','LACOMBE','female',1875,1950],['Antoine','MAZAUD','male',1840,1900],['Anne','DURAND','female',1845,1920],
  ['Louis','MAZAUD','male',1872,1930],['Rose','VALOMBRE','female',1885,1960],['Léa','DURAND','female',1990,null],['Claire','DURAND','female',1950,2020],['Paul','MAZAUD','male',1903,1980]];
foreach ($people as [$f,$l,$g,$b,$d]) {
  $ins->execute([$f,$l,$g,$d ? 'deceased' : ($b > 1950 ? 'living' : 'unknown')]); $id = (int) $p->lastInsertId();
  $ev->execute(['person',$id,$type('BIRT'),(string) $b,$b,'','']);
  if ($d) { $ev->execute(['person',$id,$type('DEAT'),(string) $d,$d,'','']); }
}
$fam = $p->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)');
$kid = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)');
$fam->execute([1,2]); $f1 = (int) $p->lastInsertId(); $kid->execute([$f1,9,0]);
$fam->execute([3,4]); $f = (int) $p->lastInsertId(); $kid->execute([$f,1,0]); $kid->execute([$f,5,1]);
$fam->execute([8,null]); $f = (int) $p->lastInsertId(); $kid->execute([$f,7,0]);
$p->prepare('INSERT INTO events(scope,family_id,event_type_id,date_text,year,title) VALUES(?,?,?,?,?,?)')->execute(['family',$f1,$ftype('MARR'),'12 février 1897',1897,'']); $marr = (int) $p->lastInsertId();
$ev->execute(['person',1,$type('OCCU'),'1897',1897,'','cultivateur']); $occu = (int) $p->lastInsertId();
$ev->execute(['person',1,$type('CENS'),'1911',1911,'','']); $cens = (int) $p->lastInsertId();
$ev->execute(['person',1,$type('RESI'),'1920',1920,'Le Bourg, Sarlhac','']); $resiJ = (int) $p->lastInsertId();
$ev->execute(['person',2,$type('RESI'),'1920',1920,'Le Bourg, Sarlhac','']); $resiM = (int) $p->lastInsertId();
$ev->execute(['person',8,$type('RESI'),'2015',2015,'Brive','']); $resiC = (int) $p->lastInsertId();
$src = $p->prepare("INSERT INTO sources(source_type,title,agency) VALUES('archive',?,'AD 19')");
$src->execute(['Registre des mariages de Tulle, 1897']); $s1 = (int) $p->lastInsertId();
$src->execute(['Recensement de Sarlhac, 1911']); $s2 = (int) $p->lastInsertId();
$src->execute(['Liste électorale de Sarlhac, 1920']); $s3 = (int) $p->lastInsertId();
$cite = $p->prepare('INSERT INTO source_links(entity_type,entity_id,source_record_id,page) VALUES(?,?,?,?)');
$cite->execute(['event',$marr,$s1,'vue 42']); $l1 = (int) $p->lastInsertId();
$cite->execute(['event',$cens,$s2,'p. 3']); $l2 = (int) $p->lastInsertId();
$cite->execute(['event',$resiM,$s3,'n° 118']); $l3 = (int) $p->lastInsertId();
$cite->execute(['event',$resiJ,$s3,'n° 117']);
$p->prepare("INSERT INTO media(title,media_type,filename) VALUES('Acte de mariage 1897','image','acte-mariage-1897.png')")->execute(); $m1 = (int) $p->lastInsertId();
$p->prepare("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(?,?,?)")->execute([$m1,'source',$s1]);
$p->prepare("INSERT INTO media(title,media_type,filename) VALUES('Recensement 1911, vue 3','image','acte-mariage-1897.png')")->execute(); $m2 = (int) $p->lastInsertId();
$p->prepare("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(?,?,?)")->execute([$m2,'event',$cens]);
$p->prepare('INSERT INTO event_witnesses(event_id,person_id,note,position) VALUES(?,?,?,1)')->execute([$marr,5,'témoin']);
$p->commit();
echo json_encode(compact('marr','occu','cens','resiJ','resiM','resiC','s1','s2','s3','l1','l2','l3','m1','m2'));`], { cwd: appRoot, encoding: 'utf8', env: envFor(dirA) });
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
    try {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-events-filter', JSON.stringify({ showCensus: true })); } catch (_) {} });
        const p = await ctx.newPage();
        p.on('pageerror', e => errors.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
        p.on('dialog', d => { errors.push('dialogue natif : ' + d.message()); d.dismiss(); });
        await p.goto(A.base, { timeout: 60000 });
        await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.saisieActe && window.LCNDA_PICKER, null, { timeout: 40000 });
        const noError = () => assert.deepEqual(errors.splice(0), [], 'aucune erreur JavaScript');
        const api = (action, q = {}) => p.evaluate(([a, q]) => window.LCNDA_APP.api(a, q), [action, q]);
        const post = (action, body) => p.evaluate(([a, b]) => window.LCNDA_APP.api(a, {}, { method: 'POST', body: b }).then(r => r?.result ?? r), [action, body]);
        const person = async id => { await p.evaluate(async id => { const A = window.LCNDA_APP; if (A.state.module !== 'personnes') { A.state.currentPersonId = id; await A.setModule('personnes'); } await A.selectPerson(id); await window.LCNDA_SHEET_LAZY?.showAll?.(); }, id); await p.waitForFunction(id => Number(window.LCNDA_APP.state.currentPerson?.person?.id) === id && document.querySelector('#workspace .event-row'), id, { timeout: 20000 }); await p.waitForTimeout(300); };
        const undoInToast = async what => { const b = p.locator('.ui-toast', { hasText: what }).locator('button', { hasText: '↶ Annuler' }).first(); await b.waitFor({ timeout: 8000 }); const done = p.waitForResponse(r => r.request().method() === 'POST' && /api\.php/.test(r.url()), { timeout: 15000 }); await b.click(); await done; await p.waitForTimeout(800); };
        const rowOf = id => p.locator(`#workspace .event-row[data-event-id="${id}"]`).first();
        const gridRow = name => p.locator('.sacte-dialog .sacte-row', { has: p.locator('.sacte-who b', { hasText: name }) }).first();
        const fill = async (name, k, v) => { const el = gridRow(name).locator(`[data-k="${k}"]`); if (await el.evaluate(e => e.tagName) === 'SELECT') await el.selectOption(v); else await el.fill(v); };
        const bin = (url) => p.evaluate(async u => { const r = await fetch(u); const b = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return { status: r.status, b64: btoa(s) }; }, url);
        const counts = () => ({ ev: n('SELECT count(*) AS n FROM events'), sl: n('SELECT count(*) AS n FROM source_links'), p: n('SELECT count(*) AS n FROM persons'), w: n('SELECT count(*) AS n FROM event_witnesses'),
            ep: n(`SELECT CASE WHEN EXISTS(SELECT 1 FROM sqlite_master WHERE name='event_participants') THEN 1 ELSE 0 END AS n`) && n('SELECT count(*) AS n FROM event_participants'), notes: n('SELECT count(*) AS n FROM notes') });
        const escapeDialog = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(300); if (await p.locator('.confirm-box-dialog[open] [data-cb-ok]').count()) { await p.click('.confirm-box-dialog[open] [data-cb-ok]'); await p.waitForTimeout(300); } };
        let base0 = null, censusId = 0;

        await t('🧾 la grille d’un mariage depuis sa citation : un enregistrement, la même citation partout, domicile partagé, nouvelle personne', async () => {
            await person(ID.jean);
            base0 = counts();
            const btn = p.locator(`#workspace [data-sacte-link="${EV.l1}"]`).first();
            await btn.waitFor({ timeout: 8000 });
            await btn.click();
            await p.waitForSelector('.sacte-dialog[open] .sacte-row');
            const who = await p.$$eval('.sacte-dialog .sacte-who', ws => ws.map(w => w.textContent.replace(/\s+/g, ' ').trim()));
            assert.equal(who.length, 5, JSON.stringify(who));
            assert.ok(who.some(w => /Jean MAZAUD/.test(w) && /époux/.test(w)) && who.some(w => /Marie LACOMBE/.test(w) && /épouse/.test(w)), JSON.stringify(who));
            assert.ok(who.some(w => /Antoine MAZAUD/.test(w) && /père de Jean MAZAUD/.test(w)) && who.some(w => /Anne DURAND/.test(w) && /mère de Jean MAZAUD/.test(w)), JSON.stringify(who));
            assert.ok(who.some(w => /Louis MAZAUD/.test(w) && /témoin/.test(w)));
            assert.ok(!who.some(w => /Personne #/.test(w)), 'jamais « Personne #id »');
            assert.match(await p.textContent('.sacte-dialog .sacte-src'), /Registre des mariages de Tulle, 1897[\s\S]*vue 42/);
            assert.equal(await gridRow('Jean MAZAUD').locator('[data-k="job"]').inputValue(), 'cultivateur', 'le métier déjà connu, prérempli');
            assert.match(await gridRow('Jean MAZAUD').locator('[data-col="job"] .sacte-ex').textContent(), /existe/);
            assert.match(await gridRow('Jean MAZAUD').locator('[data-k="age"]').getAttribute('placeholder'), /27 ans/, 'l’âge calculé en indice');
            await fill('Jean MAZAUD', 'residence', 'Le Bourg, Sarlhac');
            await fill('Jean MAZAUD', 'age', '26');
            await fill('Jean MAZAUD', 'signature', 'yes');
            await fill('Marie LACOMBE', 'residence', 'le bourg,  Sarlhac');
            await fill('Marie LACOMBE', 'age', '21 ans');
            await fill('Marie LACOMBE', 'job', 'couturière');
            await fill('Marie LACOMBE', 'birth_place', 'Tulle');
            await fill('Louis MAZAUD', 'job', 'menuisier');
            await fill('Louis MAZAUD', 'note', 'frère de l’époux, demeurant à Tulle');
            await fill('Louis MAZAUD', 'signature', 'yes');
            await p.waitForSelector('.sacte-dialog .sacte-shared:not([hidden]) [data-sacte-share]');
            assert.match(await p.textContent('.sacte-dialog .sacte-shared'), /Même domicile pour Jean MAZAUD, Marie LACOMBE/);
            assert.ok(await p.isChecked('.sacte-dialog [data-sacte-share]'), 'le domicile partagé, coché d’office');
            // ＋ une personne : un second témoin, nouvelle fiche
            await p.click('.sacte-dialog [data-sacte-add]');
            await p.fill('.sacte-dialog [data-sacte-new-first]', 'Pierre');
            await p.fill('.sacte-dialog [data-sacte-new-last]', 'VALOMBRE');
            await p.selectOption('.sacte-dialog [data-sacte-new-gender]', 'male');
            await p.selectOption('.sacte-dialog [data-sacte-new-role]', 'witness');
            await p.click('.sacte-dialog [data-sacte-new-ok]');
            await gridRow('Pierre VALOMBRE').waitFor();
            assert.equal(await gridRow('Jean MAZAUD').locator('[data-k="residence"]').inputValue(), 'Le Bourg, Sarlhac', 'les cases déjà remplies restent après l’ajout');
            await fill('Pierre VALOMBRE', 'job', 'instituteur');
            assert.match(await p.textContent('.sacte-dialog button[type=submit]'), /Enregistrer \(\d+ faits\)/);
            await p.click('.sacte-dialog button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('.sacte-dialog[open]'), null, { timeout: 20000 });
            const dit = p.locator('.ui-toast', { hasText: /(^|\D)(1 fait saisi|(?!1 )\d+ faits saisis) depuis l’acte/ }).first();
            await dit.waitFor({ timeout: 8000 }); await dit.hover(); // la souris posée dessus garde le message (6 s sinon) : son « ↶ Annuler » sert à la fin

            // le métier de Jean existait : cité, pas recréé
            assert.equal(n(`SELECT count(*) AS n FROM source_links WHERE entity_type='event' AND entity_id=${EV.occu} AND source_record_id=${EV.s1} AND page='vue 42'`), 1, 'le métier existant reçoit la citation');
            assert.equal(n(`SELECT count(*) AS n FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=1 AND t.gedcom_tag='OCCU'`), 1);
            // un seul domicile, partagé avec Marie, cité une fois
            const resi = query(dirA, `SELECT e.id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag='RESI' AND e.year=1897`);
            assert.equal(resi.length, 1, JSON.stringify(resi));
            const parts = query(dirA, `SELECT person_id, role FROM event_participants WHERE event_id=${resi[0].id}`);
            assert.deepEqual(parts.map(x => Number(x.person_id)), [ID.marie]); assert.equal(parts[0].role, 'spouse');
            assert.equal(n(`SELECT count(*) AS n FROM source_links WHERE entity_type='event' AND entity_id=${resi[0].id} AND source_record_id=${EV.s1}`), 1);
            // chaque fait nouveau : la même source, la même page
            const cites = query(dirA, `SELECT sl.page, sl.source_record_id AS s FROM source_links sl WHERE sl.id > (SELECT max(id) FROM source_links WHERE source_record_id<>${EV.s1}) OR (sl.source_record_id=${EV.s1} AND sl.id<>${EV.l1})`);
            assert.ok(cites.length >= 9, 'au moins 9 citations : ' + cites.length);
            assert.ok(cites.every(c => Number(c.s) === EV.s1 && c.page === 'vue 42'), JSON.stringify(cites));
            // signature, âges, naissance de Marie complétée, note, nouvelle personne
            assert.equal(Number(query(dirA, `SELECT signed1 FROM events WHERE id=${EV.marr}`)[0].signed1), 1, 'Jean a signé');
            assert.equal(Number(query(dirA, `SELECT signed FROM event_witnesses WHERE event_id=${EV.marr} AND person_id=5`)[0].signed), 1, 'Louis a signé');
            assert.equal(n(`SELECT count(*) AS n FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag='FACT' AND e.year=1897 AND e.description IN ('26 ans','21 ans')`), 2, 'les âges');
            const mb = query(dirA, `SELECT pl.name FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id WHERE e.person_id=2 AND t.gedcom_tag='BIRT'`);
            assert.equal(mb.length, 1); assert.equal(mb[0].name, 'Tulle', 'le lieu de naissance de Marie complété');
            assert.equal(query(dirA, 'SELECT occupation FROM persons WHERE id=5')[0].occupation, 'menuisier');
            assert.equal(n(`SELECT count(*) AS n FROM notes nn JOIN source_links sl ON sl.entity_type='note' AND sl.entity_id=nn.id WHERE nn.entity_type='person' AND nn.entity_id=5 AND sl.source_record_id=${EV.s1}`), 1, 'la note citée');
            const pierre = query(dirA, `SELECT id FROM persons WHERE first_name='Pierre' AND last_name='VALOMBRE'`);
            assert.equal(pierre.length, 1);
            assert.equal(query(dirA, `SELECT note FROM event_witnesses WHERE event_id=${EV.marr} AND person_id=${pierre[0].id}`)[0].note, 'témoin', 'Pierre témoin du mariage');
            assert.equal(n(`SELECT count(*) AS n FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN source_links sl ON sl.entity_type='event' AND sl.entity_id=e.id WHERE e.person_id=${pierre[0].id} AND t.gedcom_tag='OCCU'`), 1);
            // la fiche de Marie montre le domicile partagé
            await person(ID.marie);
            assert.ok(await rowOf(resi[0].id).count(), 'le domicile partagé sur la fiche de Marie');

            // ↶ un seul Annuler pour tout
            await undoInToast(/(^|\D)(1 fait saisi|(?!1 )\d+ faits saisis) depuis l’acte/);
            assert.deepEqual(counts(), base0, '↶ : tout revient');
            assert.equal(query(dirA, `SELECT signed1 FROM events WHERE id=${EV.marr}`)[0].signed1, null);
            assert.equal(query(dirA, `SELECT signed FROM event_witnesses WHERE event_id=${EV.marr} AND person_id=5`)[0].signed, null);
            assert.equal(query(dirA, `SELECT place_id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=2 AND t.gedcom_tag='BIRT'`)[0].place_id, null);
            assert.equal(query(dirA, 'SELECT occupation FROM persons WHERE id=5')[0].occupation || '', '');
            noError();
        });

        await t('🧾 depuis la ligne de l’événement ; grille sans source : la source choisie est citée sur l’acte et sur chaque fait', async () => {
            await person(ID.rose);
            const birth = Number(query(dirA, `SELECT e.id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=${ID.rose} AND t.gedcom_tag='BIRT'`)[0].id);
            await rowOf(birth).locator('[data-sacte-event]').click();
            await p.waitForSelector('.sacte-dialog[open] .sacte-src.is-missing');
            await fill('Rose VALOMBRE', 'note', 'née au domicile de ses parents');
            await p.click('.sacte-dialog button[type=submit]');
            await p.waitForTimeout(400);
            assert.ok(await p.isVisible('.sacte-dialog[open]'), 'sans source : la fenêtre reste ouverte');
            await p.fill('.sacte-dialog [data-sacte-src-title]', 'Registre des naissances de Tulle, 1885');
            await p.fill('.sacte-dialog [data-sacte-src-page]', 'acte 12');
            await p.click('.sacte-dialog button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('.sacte-dialog[open]'), null, { timeout: 15000 });
            const s = query(dirA, `SELECT id FROM sources WHERE title='Registre des naissances de Tulle, 1885'`);
            assert.equal(s.length, 1);
            assert.equal(n(`SELECT count(*) AS n FROM source_links WHERE source_record_id=${s[0].id} AND page='acte 12'`), 2, 'sur l’acte et sur la note');
            await undoInToast(/(^|\D)(1 fait saisi|(?!1 )\d+ faits saisis) depuis l’acte/);
            assert.equal(n(`SELECT count(*) AS n FROM source_links WHERE source_record_id=${s[0].id}`), 0, '↶ : les citations partent');
            noError();
        });

        await t('↪ un événement Recensement devient le recensement du foyer (citation, image, participants) ; ↶', async () => {
            await post('evp_post', { op: 'save', event_id: EV.cens, participants: [{ person_id: ID.paul, role: 'son' }] });
            await person(ID.jean);
            await rowOf(EV.cens).locator('[data-sacte-census-from]').click();
            await p.locator('.ui-toast', { hasText: 'transformé en recensement du foyer' }).first().waitFor({ timeout: 10000 });
            const cr = query(dirA, `SELECT id, year, status FROM census_records WHERE year=1911`);
            assert.equal(cr.length, 1); assert.equal(cr[0].status, 'found');
            censusId = Number(cr[0].id);
            const mem = query(dirA, `SELECT person_id, role FROM census_members WHERE census_id=${censusId} ORDER BY person_id`);
            assert.deepEqual(mem.map(m => Number(m.person_id) + ':' + m.role), [`${ID.jean}:head`, `${ID.paul}:son`]);
            assert.equal(n(`SELECT count(*) AS n FROM source_links WHERE entity_type='census' AND entity_id=${censusId} AND source_record_id=${EV.s2} AND page='p. 3'`), 1, 'la citation suit');
            assert.equal(n(`SELECT count(*) AS n FROM media_links WHERE entity_type='census' AND entity_id=${censusId} AND media_id=${EV.m2}`), 1, 'l’image suit');
            assert.equal(n(`SELECT count(*) AS n FROM events WHERE id=${EV.cens}`), 0);
            await undoInToast('transformé en recensement du foyer');
            assert.equal(n(`SELECT count(*) AS n FROM census_records WHERE id=${censusId}`), 0, '↶ : plus de foyer');
            assert.equal(n(`SELECT count(*) AS n FROM events WHERE id=${EV.cens}`), 1, '↶ : l’événement revient');
            assert.equal(n(`SELECT count(*) AS n FROM source_links WHERE entity_type='event' AND entity_id=${EV.cens}`), 1);
            assert.equal(n(`SELECT count(*) AS n FROM media_links WHERE entity_type='event' AND entity_id=${EV.cens}`), 1);
            assert.equal(n(`SELECT count(*) AS n FROM event_participants WHERE event_id=${EV.cens}`), 1);
            // et pour de bon
            await rowOf(EV.cens).locator('[data-sacte-census-from]').click();
            await p.locator('.ui-toast', { hasText: 'transformé en recensement du foyer' }).first().waitFor({ timeout: 10000 });
            censusId = Number(query(dirA, `SELECT id FROM census_records WHERE year=1911`)[0].id);
            noError();
        });

        await t('🏠 la grille d’un recensement : les membres du foyer, la source du foyer', async () => {
            await person(ID.jean);
            await p.click(`#workspace [data-edit-census-year="1911"]`);
            await p.waitForSelector('#census-dialog[open] [data-sacte-census]', { timeout: 10000 });
            await p.click('#census-dialog [data-sacte-census]');
            await p.waitForSelector('.sacte-dialog[open] .sacte-row');
            const who = await p.$$eval('.sacte-dialog .sacte-who b', ws => ws.map(w => w.textContent));
            assert.deepEqual(who, ['Jean MAZAUD', 'Paul MAZAUD']);
            assert.match(await gridRow('Paul MAZAUD').locator('[data-k="age"]').getAttribute('placeholder'), /8 ans/);
            await fill('Paul MAZAUD', 'job', 'écolier');
            await p.click('.sacte-dialog button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('.sacte-dialog[open]'), null, { timeout: 15000 });
            assert.equal(n(`SELECT count(*) AS n FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN source_links sl ON sl.entity_type='event' AND sl.entity_id=e.id
                WHERE e.person_id=${ID.paul} AND t.gedcom_tag='OCCU' AND e.description='écolier' AND sl.source_record_id=${EV.s2} AND sl.page='p. 3'`), 1);
            if (await p.isVisible('#census-dialog[open]')) { await p.click('#census-dialog .modal-head button'); await p.waitForTimeout(300); }
            noError();
        });

        await t('🖼 l’image de l’acte d’une citation : une image de la source, la vignette sous la citation', async () => {
            await person(ID.jean);
            await p.locator(`#workspace .source-item [data-edit-source][data-source-link="${EV.l1}"]`).first().click();
            await p.waitForSelector(`#source-dialog[open] .sacte-media-field select option[value="${EV.m1}"]`, { state: 'attached', timeout: 10000 });
            assert.match(await p.textContent(`#source-dialog .sacte-media-field option[value="${EV.m1}"]`), /Acte de mariage 1897 — déjà reliée à la source/);
            await p.selectOption('#source-dialog select[name=citation_media_id]', String(EV.m1));
            assert.ok(await p.locator('#source-dialog .sacte-media-thumb img').count(), 'la vignette dans la fenêtre');
            await p.click('#source-dialog button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('#source-dialog[open]'), null, { timeout: 15000 });
            const cj = JSON.parse(query(dirA, `SELECT citation_json FROM source_links WHERE id=${EV.l1}`)[0].citation_json || '{}');
            assert.equal(Number(cj.media_id), EV.m1, 'media_id gardé dans la citation');
            await p.waitForSelector('#workspace .sacte-cite-thumb img', { timeout: 10000 });
            // rouverte : l'image est relue ; « Aucune » la retire
            await p.locator(`#workspace .source-item [data-edit-source][data-source-link="${EV.l1}"]`).first().click();
            await p.waitForFunction(id => document.querySelector('#source-dialog[open] select[name=citation_media_id]')?.value === String(id), EV.m1, { timeout: 10000 });
            await p.click('#source-dialog .modal-head button').catch(() => p.keyboard.press('Escape'));
            await p.waitForTimeout(300);
            // GEDCOM : media_id n'en sort pas
            const ged = await p.evaluate(() => fetch('api.php?action=export_gedcom&gedcom_version=7').then(r => r.text()));
            assert.ok(!/media_id/.test(ged), 'pas de media_id dans le GEDCOM');
            noError();
        });

        await t('👥 « Partager avec… » un domicile : le doublon d’un proche réuni, ses citations suivent ; ↶', async () => {
            await person(ID.jean);
            await rowOf(EV.resiJ).locator('[data-sacte-share]').click();
            await p.waitForSelector('.sacte-share-dialog[open] .rcf-check');
            const marie = p.locator('.sacte-share-dialog .rcf-check', { hasText: 'Marie' });
            assert.match(await marie.textContent(), /même domicile déjà saisi \(1920\) : réuni/);
            assert.ok(await marie.locator('input').isChecked());
            for (const c of await p.locator('.sacte-share-dialog .rcf-check').all()) { if (!/Marie/.test(await c.textContent())) await c.locator('input').uncheck(); }
            await p.click('.sacte-share-dialog button[type=submit]');
            await p.locator('.ui-toast', { hasText: 'Domicile partagé avec 1 personne' }).first().waitFor({ timeout: 10000 });
            assert.equal(n(`SELECT count(*) AS n FROM events WHERE id=${EV.resiM}`), 0, 'le doublon de Marie réuni');
            assert.deepEqual(query(dirA, `SELECT person_id FROM event_participants WHERE event_id=${EV.resiJ}`).map(x => Number(x.person_id)), [ID.marie]);
            const sl = query(dirA, `SELECT page FROM source_links WHERE entity_type='event' AND entity_id=${EV.resiJ} ORDER BY page`).map(x => x.page);
            assert.deepEqual(sl, ['n° 117', 'n° 118'], 'la citation de Marie suit (même source, autre page)');
            await person(ID.marie);
            assert.ok(await rowOf(EV.resiJ).count(), 'Marie voit le domicile de Jean');
            await undoInToast('Domicile partagé');
            assert.equal(n(`SELECT count(*) AS n FROM events WHERE id=${EV.resiM}`), 1, '↶ : le domicile de Marie revient');
            assert.equal(n(`SELECT count(*) AS n FROM source_links WHERE entity_type='event' AND entity_id=${EV.resiM} AND page='n° 118'`), 1);
            assert.equal(n(`SELECT count(*) AS n FROM event_participants WHERE event_id=${EV.resiJ}`), 0);
            // pour la suite : Paul partage le domicile de Jean
            await post('sacte_post', { op: 'resi_share', event_id: EV.resiJ, people: [{ person_id: ID.paul, role: 'son' }] });
            noError();
        });

        await t('« Où est-elle citée ? » nomme le foyer ; pastille 📚 de l’arbre et comparaison comptent les participations', async () => {
            const src = await api('listes_plus', { what: 'source', id: EV.s2 });
            const label = (src.links || []).map(l => l.kind + ' : ' + l.label).join(' | ');
            assert.match(label, /Recensement : Recensement 1911 — foyer de Jean MAZAUD \(2 personnes\)/, label.slice(0, 300));
            assert.ok(!/#\d/.test(label), 'jamais « #id »');
            const tree = await api('tree', { id: ID.paul, extra: 'src' });
            const paul = tree.tree?.person;
            assert.equal(paul && paul.src, 2, 'Paul : la source du recensement (et de sa profession) et celle du domicile partagé');
            const cmp = await api('comparison', { a: ID.paul, b: ID.jean });
            const left = cmp.left || cmp.result?.left;
            assert.ok(left && Number(left.counts?.source_count ?? left.source_count) >= 3, JSON.stringify(left && (left.counts || left)).slice(0, 300));
            noError();
        });

        await t('exports : Gramps (foyer, participants ; vivante cachée pour partager), copie pour la famille', async () => {
            await post('evp_post', { op: 'save', event_id: EV.resiC, participants: [{ person_id: ID.lea, role: 'daughter' }] });
            const full = await bin('api.php?action=export_plus&format=gramps&share=0');
            assert.equal(full.status, 200);
            const xml = zlib.gunzipSync(Buffer.from(full.b64, 'base64')).toString('utf8');
            assert.ok(xml.includes(`handle="_K${censusId}"`), 'le recensement du foyer, un événement Census');
            const paulRec = (xml.match(new RegExp(`<person handle="_I${ID.paul}"[\\s\\S]*?</person>`)) || [''])[0];
            assert.ok(paulRec.includes(`hlink="_K${censusId}"`), 'Paul relié au recensement');
            assert.ok(paulRec.includes(`hlink="_E${EV.resiJ}"`), 'Paul relié au domicile partagé');
            assert.ok(xml.includes('Léa'), 'export complet : Léa est là');
            const sh = await bin('api.php?action=export_plus&format=gramps');
            const xs = zlib.gunzipSync(Buffer.from(sh.b64, 'base64')).toString('utf8');
            assert.ok(!xs.includes('Léa'), 'pour partager : Léa (vivante) n’est pas nommée');
            const leaRec = (xs.match(new RegExp(`<person handle="_I${ID.lea}"[\\s\\S]*?</person>`)) || [''])[0];
            assert.ok(!leaRec.includes(`_E${EV.resiC}`), 'pas de lien vers le domicile de Claire pour une vivante cachée');
            for (const [name, body] of [['full', xml], ['share', xs]]) {
                const f = path.join(tmp, `g-${name}.xml`); fs.writeFileSync(f, body);
                const rng = path.join(appRoot, 'tests', 'fixtures', 'autres-logiciels', 'grampsxml-1.7.1.rng');
                if (fs.existsSync(rng) && !spawnSync('which', ['xmllint']).status) {
                    const v = spawnSync('xmllint', ['--noout', '--nonet', '--relaxng', rng, f], { encoding: 'utf8' });
                    assert.equal(v.status, 0, `Gramps ${name} valide (RELAX NG) : ` + v.stderr.split('\n').filter(l => !/external entity|grampsxml\.dtd|^\s*\^?$/.test(l)).slice(0, 4).join(' | '));
                }
                fs.rmSync(f);
            }
            const z = await bin('api.php?action=family_share_export');
            assert.equal(z.status, 200);
            const zf = path.join(tmp, 'famille.zip'); fs.writeFileSync(zf, Buffer.from(z.b64, 'base64'));
            const html = spawnSync('unzip', ['-p', zf, 'index.html'], { encoding: 'utf8', maxBuffer: 64 << 20 }).stdout;
            fs.rmSync(zf);
            assert.ok(html.length > 1000, 'index.html lu');
            assert.ok(!html.includes('Léa'), 'copie pour la famille : Léa absente');
            assert.match(html, /Recensement \(Fils\)/, 'le recensement du foyer sur la fiche de Paul');
            assert.match(html, /Lieu de résidence \(Fils\)/, 'le domicile partagé sur la fiche de Paul');
            noError();
        });

        await t('consultation et appareil invité : 🧾, ↪ et 👥 refusés', async () => {
            const before = counts();
            const bodies = [{ op: 'save', act: { link_id: EV.l1 }, rows: [{ person_id: ID.jean, cells: { job: 'tisserand' } }] },
                { op: 'census_from_event', event_id: EV.marr }, { op: 'resi_share', event_id: EV.resiC, people: [{ person_id: ID.claire, role: 'other' }] },
                { op: 'undo', token: 'x' }, { op: 'undo_log', undo_id: 1 }];
            await post('kiosk_enter', { password: 'e-1234' });
            try {
                for (const b of bodies) {
                    const st = await p.evaluate(async b => (await fetch('api.php?action=sacte_post', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': window.LCNDA_APP.state.csrf }, body: JSON.stringify(b) })).status, b);
                    assert.equal(st, 423, `consultation, ${b.op} : ${st}`);
                }
                const g = await api('sacte_get', { op: 'grid', link_id: EV.l1 });
                assert.equal(g.read_only, true); assert.ok(g.people.length >= 4, 'la lecture reste possible');
            } finally { await post('kiosk_exit', { password: 'e-1234' }); }
            const guest = { 'x-carnet-gate': GATE, 'x-carnet-device': 'ab12cd34ef56ab78', 'x-carnet-device-name': 'Tablette', 'Content-Type': 'application/json' };
            for (const b of bodies) {
                const r = await fetch(A.base + 'api.php?action=sacte_post', { method: 'POST', headers: guest, body: JSON.stringify(b) });
                assert.equal(r.status, 423, `invité, ${b.op} : ${r.status}`);
            }
            const noCsrf = await p.evaluate(async b => (await fetch('api.php?action=sacte_post', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) })).status, bodies[0]);
            assert.ok(noCsrf >= 400 && noCsrf < 500, 'sans jeton CSRF : ' + noCsrf);
            assert.deepEqual(counts(), before, 'rien n’a changé');
        });

        await t('390 px, thème sombre : la grille et « Partager avec… » ne débordent pas', async () => {
            await p.setViewportSize({ width: 390, height: 800 });
            await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            await person(ID.jean);
            await p.$eval(`#workspace [data-sacte-link="${EV.l1}"]`, b => b.click());
            await p.waitForSelector('.sacte-dialog[open] .sacte-row');
            await p.click('.sacte-dialog [data-sacte-add]');
            await fill('Marie LACOMBE', 'residence', 'Sarlhac'); await fill('Jean MAZAUD', 'residence', 'Sarlhac');
            await p.waitForSelector('.sacte-dialog .sacte-shared:not([hidden])');
            const w = await p.evaluate(() => { const d = document.querySelector('.sacte-dialog'); const row = d.querySelector('.sacte-row'); const inp = row.querySelector('input[data-k]');
                return { sw: document.documentElement.scrollWidth, d: d.scrollWidth - d.clientWidth, row: row.scrollWidth - row.clientWidth, bg: getComputedStyle(row).backgroundColor, ib: getComputedStyle(inp).backgroundColor, dlg: getComputedStyle(d).backgroundColor }; });
            assert.ok(w.sw <= 390 && w.d <= 1 && w.row <= 1, JSON.stringify(w));
            assert.notEqual(w.dlg, 'rgb(255, 255, 255)', 'fond sombre ' + JSON.stringify(w));
            assert.notEqual(w.ib, 'rgb(255, 255, 255)', 'champ sombre ' + JSON.stringify(w));
            await escapeDialog();
            assert.ok(!(await p.isVisible('.sacte-dialog[open]')), 'grille fermée');
            await p.$eval(`#workspace [data-sacte-share="${EV.resiJ}"]`, b => b.click());
            await p.waitForSelector('.sacte-share-dialog[open]');
            const w2 = await p.evaluate(() => { const d = document.querySelector('.sacte-share-dialog'); return { sw: document.documentElement.scrollWidth, d: d.scrollWidth - d.clientWidth }; });
            assert.ok(w2.sw <= 390 && w2.d <= 1, JSON.stringify(w2));
            await escapeDialog();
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
    console.log('\nTous les essais de « Saisir depuis l’acte » passent.');
})();
