'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📎 Sources partagées, parties A, B et F (lib/sources_partagees.php, assets/js/app-sources-partagees.js, app-sources-liste.js) :
 *     node tests/test-sources-partagees-ab.js
 * Un vrai « php -S » sur une base neuve (personnes fictives MAZAUD, LACOMBE, DURAND, VALOMBRE), puis un navigateur (Playwright ; sinon sauté) :
 *  1. un témoin du mariage voit ce mariage sur sa propre fiche (régression : la requête ne joignait que e.person_id) ;
 *  2. « 📎 Réutiliser une source » : une source, deux citations, aucune source neuve ; ↶ Annuler retire la citation seulement ;
 *  3. en tapant un titre : « Une source qui ressemble existe déjà : la réutiliser ? » ;
 *  4. « Cette source est citée N fois » (avec les noms, jamais « # ») et « ✎ Cette citation seulement » ;
 *  5. « ↪ Utiliser aussi pour… » : profession + domicile créés, une citation ajoutée à un fait existant, même source et même
 *     référence ; ↶ Annuler défait tout (le métier de la fiche aussi) ;
 *  6. liste des Sources : bandeau, doublons plus fins (même acte / même titre autre acte / repli sur le titre), fusion + ↶ ;
 *  7. GEDCOM : une source citée par plusieurs faits = un seul « 0 @S@ SOUR » et plusieurs citations ;
 *  8. mode consultation : les écritures sont refusées ; sans jeton CSRF aussi ;
 *  9. 390 px en thème sombre : rien ne déborde ; 10. console propre.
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
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-sources-partagees-'));
const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
fs.mkdirSync(path.join(tmp, 'media'), { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SHOTS = process.env.SP_SHOTS || ''; // un dossier : des captures pour regarder
const q = sql => {
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `$d=new PDO('sqlite:'.$argv[1]);$d->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE,PDO::FETCH_ASSOC);echo json_encode($d->query($argv[2])->fetchAll(),JSON_UNESCAPED_UNICODE);`, path.join(tmp, 'genealogy.sqlite'), sql], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error(r.stderr || r.stdout);
    return JSON.parse(r.stdout);
};
const one = sql => q(sql)[0] || {};

if (phpPath) {
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Jean','MAZAUD','male','deceased',1),(2,'Marie','LACOMBE','female','deceased',0),(3,'Antoine','MAZAUD','male','deceased',0),(4,'Louis','DURAND','male','deceased',0),(5,'Rose','VALOMBRE','female','deceased',0)");
$pdo->exec("INSERT INTO places(id,name,county,country) VALUES(1,'Sarlhac','Corrèze','France')");
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2),(2,3,NULL)");
$pdo->exec("INSERT INTO family_children(family_id,child_id,position) VALUES(2,1,0)");
$t = fn($tag, $scope = 'person') => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' AND scope='$scope' ORDER BY id LIMIT 1")->fetchColumn();
$e = $pdo->prepare("INSERT INTO events(id,scope,person_id,family_id,event_type_id,date_text,year,place_id,description) VALUES(?,?,?,?,?,?,?,?,?)");
$e->execute([10,'family',null,1,$t('MARR','family'),'12 février 1902',1902,1,'']);
$e->execute([11,'person',1,null,$t('BIRT'),'3 mars 1879',1879,1,'']);
$e->execute([12,'person',2,null,$t('BIRT'),'5 mai 1881',1881,1,'']);
$e->execute([13,'person',2,null,$t('OCCU'),'1901',1901,null,'couturière']);
$pdo->exec("INSERT INTO event_witnesses(event_id,person_id,note,position) VALUES(10,4,'témoin',1)");
$s = $pdo->prepare("INSERT INTO sources(id,title,agency,source_type,archive_cote) VALUES(?,?,?,?,?)");
$s->execute([1,'Mariage MAZAUD × LACOMBE, Sarlhac, 1902','AD 19','archive','4 E 212/7']);
$s->execute([2,'Mariage MAZAUD x LACOMBE, Sarlhac, 1902','AD 19','archive','4 E 212/7']);
$s->execute([3,'État civil de Sarlhac','AD 19','archive','4 E 212/3']);
$s->execute([4,'État civil de Sarlhac','AD 19','archive','4 E 212/5']);
$s->execute([6,'Recensement de Tulle 1906','','archive','']);
$s->execute([7,'Recensement de Tulle, 1906','','archive','']);
$l = $pdo->prepare("INSERT INTO source_links(id,entity_type,entity_id,source_record_id,page,quality,note,citation_json) VALUES(?,?,?,?,?,?,?,?)");
$l->execute([101,'event',10,1,'AD 19, 4 E 212/7, vue 37/88, acte n° 14','3','Mariage de Jean et Marie',json_encode(['archive' => 'AD 19', 'cote' => '4 E 212/7', 'view' => '37', 'view_total' => '88', 'act' => '14'])]);
$l->execute([102,'person',1,2,'vue 37','','',json_encode(['cote' => '4 E 212/7', 'act' => '14'])]);
$l->execute([103,'event',11,3,'','','',json_encode(['act' => '22'])]);
$l->execute([104,'event',12,4,'','','',json_encode(['act' => '30'])]);
$l->execute([106,'person',5,6,'','','','']);
$l->execute([107,'person',5,7,'','','','']);
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
    if (r.status !== 0 || !/ok$/.test(r.stdout)) { console.error(r.stderr || r.stdout); process.exit(1); }
}
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });

(async () => {
    let failed = 0;
    const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
    let pw = null;
    for (const m of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    if (!pw || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, test sauté'); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(0); }
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await pw.chromium.launch();
    let ctx, p;
    const errors = [];
    try {
        ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-premier-vu', '1'); } catch (_) {} });
        await ctx.route(u => !u.toString().startsWith(base), rt => rt.abort());
        p = await ctx.newPage();
        p.on('pageerror', e => errors.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); });
        p.on('dialog', d => d.dismiss().catch(() => {}));
        await p.goto(base + '#personnes/1', { timeout: 60000 });
        await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.sourcesPartagees && window.LCNDA_EXT?.openDialog, null, { timeout: 60000 });
        const noError = () => assert.deepEqual(errors.splice(0), [], 'aucune erreur JavaScript');
        const shot = async name => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + '.png') }); };
        const openPerson = async id => {
            await p.evaluate(id => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); window.LCNDA_APP.openPersonById(id); }, id);
            await p.waitForFunction(id => Number(window.LCNDA_APP.state.currentPerson?.person?.id) === id && document.querySelector('#workspace .event-row'), id, { timeout: 30000 });
            await sleep(250);
        };
        const api = (action, body, { csrf = true } = {}) => p.evaluate(async ([action, body, csrf]) => {
            const r = await fetch('api.php?action=' + action, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(csrf ? { 'X-CSRF-Token': window.LCNDA_APP.state.csrf } : {}), 'X-Genealogy': window.LCNDA_GENEALOGY }, body: body ? JSON.stringify(body) : undefined });
            let j = {}; try { j = await r.json(); } catch (_) {}
            return { status: r.status, json: j };
        }, [action, body, csrf]);
        const undoLast = async re => {
            await p.waitForFunction(src => { const rx = new RegExp(src); return [...document.querySelectorAll('.ui-toast')].some(x => rx.test(x.textContent) && [...x.querySelectorAll('button')].some(b => /Annuler/.test(b.textContent))); }, re.source, { timeout: 8000 });
            const ok = await p.evaluate(src => { const rx = new RegExp(src); const tt = [...document.querySelectorAll('.ui-toast')].reverse().find(x => rx.test(x.textContent)); const b = tt && [...tt.querySelectorAll('button')].find(b => /Annuler/.test(b.textContent)); if (!b) return false; b.click(); return true; }, re.source);
            assert.ok(ok, 'un toast « ↶ Annuler »');
            await sleep(900);
        };

        await t('un témoin du mariage voit ce mariage sur sa propre fiche (avec les noms des époux)', async () => {
            const r = await api('person&id=4');
            const w = (r.json.witnessEvents || []).find(e => Number(e.id) === 10);
            assert.ok(w, 'le mariage est dans « témoin de » : ' + r.status + ' ' + JSON.stringify(r.json).slice(0, 300));
            assert.equal(w.owner_name, 'Jean MAZAUD et Marie LACOMBE'); assert.equal(Number(w.person_id), 1, 'un clic ouvre la fiche d’un des époux');
            await openPerson(4);
            const txt = await p.evaluate(() => [...document.querySelectorAll('#workspace .event-row-witness')].map(x => x.textContent).join('|'));
            assert.match(txt, /Jean MAZAUD et Marie LACOMBE — Mariage/);
            noError();
        });

        await t('« 📎 Réutiliser une source » : une source, deux citations ; ↶ Annuler retire la citation seulement', async () => {
            await openPerson(1);
            const before = one('SELECT count(*) n FROM sources').n;
            await p.click('[data-add-event-source="11"]');
            await p.waitForSelector('#source-dialog[open] [data-sp-choose="1"]');
            assert.equal(await p.evaluate(() => document.querySelector('#source-form').classList.contains('sp-reuse')), true, 'ouverte depuis un événement avec des sources autour : « Réutiliser » d’abord');
            assert.ok(await p.isHidden('#source-form [name=title]'), 'les cases de la source sont cachées');
            await p.click('#source-dialog [data-sp-choose="1"]');
            await p.waitForSelector('#source-dialog [data-sp-chosen-id="1"]');
            assert.match(await p.textContent('#source-dialog [data-sp-chosen-id="1"]'), /citée 1 fois/);
            await shot('reutiliser');
            await p.fill('#source-form [name=page]', 'vue 12');
            await p.selectOption('#source-form [name=quality]', '3');
            await p.click('#source-submit');
            await p.waitForFunction(() => !document.querySelector('#source-dialog').open);
            await sleep(500);
            assert.equal(one('SELECT count(*) n FROM sources').n, before, 'aucune source neuve');
            const links = q('SELECT entity_type, entity_id, page, quality FROM source_links WHERE source_record_id=1 ORDER BY id');
            assert.deepEqual(links.map(l => [l.entity_type, Number(l.entity_id)]), [['event', 10], ['event', 11]]);
            assert.equal(links[1].page, 'vue 12'); assert.equal(links[1].quality, '3');
            await undoLast(/Source citée/);
            assert.equal(one('SELECT count(*) n FROM source_links WHERE source_record_id=1').n, 1, '↶ : la citation est retirée');
            assert.equal(one('SELECT count(*) n FROM sources WHERE id=1').n, 1, '↶ : la source reste (citée ailleurs)');
            // on la remet pour la suite (citée 2 fois)
            await p.click('[data-add-event-source="11"]');
            await p.waitForSelector('#source-dialog[open] [data-sp-choose="1"]');
            await p.click('#source-dialog [data-sp-choose="1"]'); await p.waitForSelector('#source-dialog [data-sp-chosen-id="1"]');
            await p.fill('#source-form [name=page]', 'vue 12'); await p.click('#source-submit');
            await p.waitForFunction(() => !document.querySelector('#source-dialog').open); await sleep(500);
            assert.equal(one('SELECT count(*) n FROM source_links WHERE source_record_id=1').n, 2);
            noError();
        });

        await t('en tapant un titre : « Une source qui ressemble existe déjà : la réutiliser ? »', async () => {
            await openPerson(1);
            await p.click('[data-add-source-inline]');
            await p.waitForSelector('#source-dialog[open] [data-sp-tab="new"].is-on');
            await p.fill('#source-form [name=title]', 'Mariage Mazaud et Lacombe, Sarlhac 1902');
            await p.waitForSelector('#source-dialog .sp-similar:not([hidden]) [data-sp-sim-use="1"], #source-dialog .sp-similar:not([hidden]) [data-sp-sim-use="2"]', { timeout: 8000 });
            const txt = await p.textContent('#source-dialog .sp-similar');
            await shot('ressemble');
            assert.match(txt, /Une source qui ressemble existe déjà : la réutiliser \?/); assert.match(txt, /Mariage MAZAUD/);
            await p.click('#source-dialog [data-sp-sim-use]');
            await p.waitForSelector('#source-dialog [data-sp-chosen-id]');
            assert.equal(await p.evaluate(() => document.querySelector('#source-form').classList.contains('sp-reuse')), true);
            await p.evaluate(() => document.getElementById('source-dialog').close());
            noError();
        });

        await t('« Cette source est citée N fois » avec les noms ; « ✎ Cette citation seulement » ne touche pas la source', async () => {
            await openPerson(1);
            await p.click('[data-edit-source="1"][data-source-link]');
            await p.waitForSelector('#source-dialog[open] [data-sp-usage]');
            await p.click('#source-dialog .sp-where summary'); await shot('citee-n-fois');
            const txt = await p.textContent('#source-dialog [data-sp-usage]');
            assert.match(txt, /Cette source est citée 2 fois/);
            assert.match(txt, /Jean MAZAUD et Marie LACOMBE/); assert.match(txt, /Naissance.*Jean MAZAUD/);
            assert.doesNotMatch(txt, /#\s?\d|Personne #/, 'jamais de numéro à la place d’un nom');
            await p.click('#source-dialog [data-sp-edit="citeonly"]');
            assert.ok(await p.isHidden('#source-form [name=title]'));
            const link = await p.evaluate(() => Number(document.querySelector('#source-form [name=link_id]').value));
            await p.fill('#source-form [name=page]', 'vue 99');
            await p.click('#source-submit');
            await p.waitForFunction(() => !document.querySelector('#source-dialog').open); await sleep(400);
            assert.equal(one(`SELECT page FROM source_links WHERE id=${link}`).page, 'vue 99');
            assert.equal(one('SELECT title FROM sources WHERE id=1').title, 'Mariage MAZAUD × LACOMBE, Sarlhac, 1902', 'la source ne change pas');
            await p.evaluate(l => fetch('api.php?action=save_source', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': window.LCNDA_APP.state.csrf }, body: JSON.stringify({ id: 1, link_id: l, citation_only: 1, person_id: 1, entity_type: 'event', event_id: 10, page: 'AD 19, 4 E 212/7, vue 37/88, acte n° 14', note: 'Mariage de Jean et Marie', citation_archive: 'AD 19', citation_cote: '4 E 212/7', citation_view: '37', citation_view_total: '88', citation_act: '14' }) }), 101);
            noError();
        });

        await t('« ↪ Utiliser aussi pour… » : profession + domicile créés et un fait existant cité, même source ; ↶ Annuler défait tout', async () => {
            await openPerson(1);
            await p.waitForSelector('[data-sp-also="101"]');
            await p.click('[data-sp-also="101"]');
            await p.waitForSelector('dialog.sp-also-dialog[open] .sp-person');
            const legends = await p.$$eval('dialog.sp-also-dialog .sp-person legend', ls => ls.map(l => l.textContent.trim()));
            assert.ok(legends.some(l => /^Jean MAZAUD/.test(l)) && legends.some(l => /^Marie LACOMBE/.test(l)) && legends.some(l => /^Antoine MAZAUD.*père de Jean MAZAUD/.test(l)) && legends.some(l => /^Louis DURAND.*témoin/.test(l)), JSON.stringify(legends));
            assert.match(await p.textContent('dialog.sp-also-dialog'), /couturière.*existe déjà → ajouter la citation/s);
            await p.fill('dialog.sp-also-dialog [data-sp-val="job"][data-sp-person="1"]', 'cultivateur');
            await p.fill('dialog.sp-also-dialog [data-sp-val="residence"][data-sp-person="1"]', 'Le Bourg, Sarlhac');
            await p.check('dialog.sp-also-dialog [data-sp-cite="13"]');
            assert.match(await p.textContent('dialog.sp-also-dialog [type=submit]'), /Citer pour 3 faits/);
            await shot('utiliser-aussi');
            await p.click('dialog.sp-also-dialog [type=submit]');
            await p.waitForFunction(() => !document.querySelector('dialog.sp-also-dialog'));
            await sleep(500);
            const cites = q("SELECT sl.entity_id, sl.page, sl.quality, sl.citation_json, t.gedcom_tag, e.person_id, e.description, e.date_text FROM source_links sl JOIN events e ON e.id=sl.entity_id JOIN event_types t ON t.id=e.event_type_id WHERE sl.source_record_id=1 AND sl.entity_type='event' AND sl.id<>101 AND e.id<>11 ORDER BY sl.id");
            assert.equal(cites.length, 3, JSON.stringify(cites));
            const ref = one('SELECT page, citation_json FROM source_links WHERE id=101');
            assert.ok(cites.every(c => c.page === ref.page && c.citation_json === ref.citation_json && c.quality === '3'), 'même référence, même citation détaillée');
            const job = cites.find(c => c.gedcom_tag === 'OCCU' && Number(c.person_id) === 1), resi = cites.find(c => c.gedcom_tag === 'RESI');
            assert.ok(job && job.description === 'cultivateur' && job.date_text === '12 février 1902', JSON.stringify(job));
            assert.ok(resi && Number(resi.person_id) === 1, JSON.stringify(resi));
            assert.ok(cites.some(c => Number(c.entity_id) === 13), 'la profession de Marie est citée');
            assert.equal(one('SELECT occupation FROM persons WHERE id=1').occupation, 'cultivateur');
            await undoLast(/faits cités avec/);
            assert.equal(one("SELECT count(*) n FROM source_links WHERE source_record_id=1").n, 2, '↶ : les 3 citations retirées');
            assert.equal(one("SELECT count(*) n FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=1 AND t.gedcom_tag IN ('OCCU','RESI')").n, 0, '↶ : les faits créés retirés');
            assert.equal(one('SELECT count(*) n FROM events WHERE id=13').n, 1, 'le fait existant reste');
            assert.equal(one('SELECT COALESCE(occupation,\'\') o FROM persons WHERE id=1').o, '', '↶ : le métier de la fiche remis');
            noError();
        });

        await t('liste des Sources : bandeau, doublons plus fins, fusion puis ↶ Annuler', async () => {
            const d = (await api('listes_plus&what=sources')).json;
            const row = id => d.rows.find(r => r.id === id);
            assert.ok(row(1).dupe && row(1).dupe === row(2).dupe && row(1).dupe_kind === 'act', 'même dépôt + cote + acte : même acte');
            assert.ok(!row(3).dupe && !row(4).dupe && row(3).title_twins === 1, 'même titre, autre cote / autre acte : pas un doublon');
            assert.ok(row(6).dupe && row(6).dupe === row(7).dupe, 'sans cote ni acte : la règle d’avant (titre)');
            await p.evaluate(() => { const A = window.LCNDA_APP; document.querySelectorAll('dialog[open]').forEach(x => x.close()); Object.assign(A.state, { listType: 'sources_list' }); A.setModule('listes'); });
            await p.waitForSelector('[data-lp-sp-banner]');
            await p.waitForSelector('[data-lp-src-row="2"]');
            assert.match(await p.textContent('[data-lp-sp-banner]'), /Une source = un document/);
            assert.equal(await p.locator('[data-lp-src-row="2"] [data-dupe-kind="act"]').count(), 1);
            assert.equal(await p.locator('[data-lp-src-row="3"] [data-dupe-kind="twin"]').count(), 1);
            await p.click('[data-lp-src-more="2"]');
            await p.click('text=Fusionner avec ses doublons');
            await p.waitForSelector('dialog[open] .lp-sp-merge input[name=keep]');
            await shot('fusion');
            const body = await p.textContent('dialog[open] .h-dialog-body');
            assert.match(body, /Après la fusion : 1 source, 3 citations\./); assert.match(body, /la plus complète/);
            await p.click('dialog[open] [type=submit]');
            await p.waitForFunction(() => [...document.querySelectorAll('.toast')].some(x => /fusionnées en une/.test(x.textContent))); // (le message dit que c'est fait)
            assert.equal(one('SELECT count(*) n FROM sources WHERE id IN (1,2)').n, 1, 'fusionnées');
            assert.match(await p.evaluate(() => [...document.querySelectorAll('.toast')].map(x => x.textContent).join('|')), /2 sources fusionnées en une/);
            await undoLast(/fusionnées en une/);
            assert.equal(one('SELECT count(*) n FROM sources WHERE id IN (1,2)').n, 2, '↶ : les deux sources reviennent');
            assert.equal(one('SELECT count(*) n FROM source_links WHERE source_record_id=2').n, 1);
            noError();
        });

        await t('GEDCOM : une source citée par plusieurs faits = un seul « 0 @S@ SOUR », plusieurs citations', async () => {
            const txt = await p.evaluate(async () => (await fetch('api.php?action=export_gedcom&gedcom_version=5.5.1')).text());
            assert.equal((txt.match(/^0 @S1@ SOUR$/mg) || []).length, 1);
            assert.ok((txt.match(/^\d SOUR @S1@$/mg) || []).length >= 2, 'au moins deux citations de @S1@');
        });

        await t('mode consultation : les écritures sont refusées ; sans jeton CSRF aussi', async () => {
            const noCsrf = await api('citation_copy', { link_id: 101, cite: [13] }, { csrf: false });
            assert.equal(noCsrf.status, 419, JSON.stringify(noCsrf));
            const on = await api('kiosk_enter', { password: 'abcd1234' });
            assert.equal(on.status, 200, JSON.stringify(on));
            try {
                for (const [a, b] of [['citation_copy', { link_id: 101, cite: [13] }], ['add_web_source', { person_id: 1, source_id: 1, entity_type: 'person' }], ['citation_copy_undo', { token: 'x' }]]) {
                    const r = await api(a, b);
                    assert.equal(r.status, 423, a + ' : ' + JSON.stringify(r));
                }
                assert.equal(one('SELECT count(*) n FROM source_links WHERE source_record_id=1 AND entity_id=13').n, 0, 'rien n’est écrit');
                const read = await api('source_usage&id=1');
                assert.equal(read.status, 200, 'la lecture reste permise');
            } finally {
                const off = await api('kiosk_exit', { password: 'abcd1234' });
                assert.equal(off.status, 200);
            }
        });

        await t('390 px en thème sombre : fenêtres sans débordement', async () => {
            await p.setViewportSize({ width: 390, height: 820 });
            await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            await openPerson(1);
            const over = () => p.evaluate(() => {
                const d = document.querySelector('dialog[open]'), out = [];
                if (document.documentElement.scrollWidth > innerWidth + 1) out.push('page ' + document.documentElement.scrollWidth);
                if (d) { const r = d.getBoundingClientRect(); if (r.right > innerWidth + 1 || r.left < -1) out.push('dialog ' + Math.round(r.left) + '→' + Math.round(r.right));
                    d.querySelectorAll('.sp-box *, .sp-similar *, .sp-person *, .sp-also-list *').forEach(x => { const b = x.getBoundingClientRect(); if (b.width && b.right > r.right + 1) out.push((x.className || x.tagName) + ' ' + Math.round(b.right)); }); }
                return out;
            });
            await p.click('[data-add-event-source="11"]');
            await p.waitForSelector('#source-dialog[open] [data-sp-choose="1"]');
            await p.click('#source-dialog [data-sp-choose="1"]'); await p.waitForSelector('#source-dialog [data-sp-chosen-id="1"]');
            assert.deepEqual(await over(), []);
            await p.click('#source-dialog [data-sp-tab="new"]');
            await p.fill('#source-form [name=title]', 'Mariage MAZAUD et LACOMBE Sarlhac 1902');
            await p.waitForSelector('#source-dialog .sp-similar:not([hidden]) [data-sp-sim-use]');
            assert.deepEqual(await over(), []);
            const bg = await p.evaluate(() => getComputedStyle(document.querySelector('#source-dialog .sp-hint')).backgroundColor);
            assert.notEqual(bg, 'rgb(255, 241, 168)', 'le jaune clair est adouci en sombre');
            await p.evaluate(() => document.getElementById('source-dialog').close());
            await p.evaluate(() => window.LCNDA_EXT.sourcesPartagees.openAlso(101));
            await p.waitForSelector('dialog.sp-also-dialog[open] .sp-person');
            assert.deepEqual(await over(), []);
            await shot('aussi-390-sombre');
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            await p.evaluate(() => { delete document.documentElement.dataset.theme; });
            await p.setViewportSize({ width: 1280, height: 900 });
            noError();
        });

        await t('console propre', async () => { noError(); });
    } finally {
        await browser.close().catch(() => {});
        proc.kill();
        fs.rmSync(tmp, { recursive: true, force: true });
    }
    if (failed) { console.error(`\n${failed} échec(s)`); process.exit(1); }
    console.log('\nTous les essais des sources partagées passent.');
})();
