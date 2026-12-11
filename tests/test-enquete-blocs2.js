#!/usr/bin/env node
/* 🧱 Les 15 blocs de plus de la page d'une enquête (assets/js/heritage-enquete-blocs2.js, lib/enquete_blocs2.php, dans le même appel
 * op blocks que les autres) :
 *  - serveur : frères, sœurs et oncles avec leurs actes ; l'entourage (témoin, parrain, voisin du recensement) ; variantes du nom
 *    (déjà notée, même son, nom proche, latin du prénom) ; signatures ; lieu à identifier ; notaires (base, étude, cote 3 E, AD) ;
 *    contradictions (deux naissances, âge d'un recensement) ; la journée (date au jour près ; rien pour un vivant) ; registres ;
 *    les faits de « Où j'en suis » ; en consultation, un frère vivant n'a ni nom ni actes ;
 *  - les 15 blocs s'ajoutent depuis la bibliothèque, chacun dans sa rubrique, et s'affichent ;
 *  - à remplir, gardés dans perso.bx avec ↶ : méthode (cocher, une étape à soi), hypothèses en % (barre, total), contradictions à soi,
 *    registre à voir (frise), mur d'enquête (épingler, relier, glisser, retirer), comparer deux images (curseur), la journée (choix de l'acte) ;
 *  - 🔤 une variante → une piste ; 📆 le convertisseur (an II → 1794, âge → année) ; 📝 le résumé suit les blocs ;
 *  - consultation : rien à modifier ; le rapport imprime les blocs ; 390 px clair et sombre sans débordement ; pas d'erreur JS.
 * Noms fictifs (MAZAUD, LACOMBE, DURAND, VALOMBRE).   node tests/test-enquete-blocs2.js   (ENQ_ONLY=regex ; ENQ_SHOT=dossier) */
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
let fails = 0;
const t = async (name, fn) => { if (process.env.ENQ_ONLY && !new RegExp(process.env.ENQ_ONLY).test(name)) return; try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const NEW = ['kin', 'fan', 'day', 'variants', 'places_id', 'notaries', 'dates', 'registers', 'method', 'wall', 'summary', 'contradictions', 'hypo', 'signatures', 'compare'];
const SECTION = {kin: 'person', fan: 'person', day: 'person', variants: 'search', places_id: 'search', notaries: 'search', dates: 'search', registers: 'search', method: 'organize', wall: 'organize', summary: 'conclude', contradictions: 'conclude', hypo: 'conclude', signatures: 'conclude', compare: 'conclude'};

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-enqb2-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    // deux petites images (8 × 8) : une rouge, une bleue
    const png = c => Buffer.from(c, 'base64');
    fs.writeFileSync(path.join(tmp, 'media', 'acte.png'), png('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8CAFWEXHbQSACj/P8Fu7N9hAAAAAElFTkSuQmCC'));
    fs.writeFileSync(path.join(tmp, 'media', 'photo.png'), png('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGNgYPiPFWEXHbQSAIj/P8EBAP88AAAAAElFTkSuQmCC'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
require_once 'lib/enquetes_plus.php'; enqp_ensure($pdo);
if (function_exists('rs_schema')) { rs_schema($pdo); } else { require_once 'lib/relations_reseau.php'; rs_schema($pdo); }
if (function_exists('archive_services_schema')) { archive_services_schema($pdo); }
$per = function ($f, $l, $g, $ls = 'deceased', $job = '') use ($pdo) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,occupation) VALUES(?,?,?,?,?)")->execute([$f, $l, $g, $ls, $job]); return (int) $pdo->lastInsertId(); };
$I = [];
foreach ([['pierre', 'Pierre', 'MAZAUD', 'male'], ['jean', 'Jean', 'MAZAUD', 'male'], ['anne', 'Anne', 'LACOMBE', 'female'], ['louis', 'Louis', 'MAZAUD', 'male'], ['antoine', 'Antoine', 'MAZAUD', 'male'], ['etienne', 'Étienne', 'MAZAUD', 'male'],
    ['paul', 'Paul', 'DURAND', 'male'], ['francois', 'François', 'VALOMBRE', 'male'], ['mazault', 'Jacques', 'MAZAULT', 'male'], ['leon', 'Léon', 'DURAND', 'male', 'deceased', 'notaire'], ['julie', 'Julie', 'MAZAUD', 'female', 'living'], ['marie', 'Marie', 'LACOMBE', 'female', 'living']] as $r) {
    $I[$r[0]] = $per($r[1], $r[2], $r[3], $r[4] ?? 'deceased', $r[5] ?? '');
}
$pdo->exec("INSERT INTO places(name,country,latitude,longitude,admin2_code,admin4_code) VALUES('Tulle','France',45.267,1.771,'19','19272')"); $tulle = (int) $pdo->lastInsertId();
$pdo->exec("INSERT INTO places(name,country) VALUES('Le Puy Bas','France')"); $puy = (int) $pdo->lastInsertId();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' AND scope='person' LIMIT 1")->fetchColumn();
$ev = function ($pid, $tag, $date, $y, $place = null, $desc = '') use ($pdo, $t) { $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id,description) VALUES('person',?,?,?,?,?,?)")->execute([$pid, $t($tag), $date, $y, $place, $desc]); return (int) $pdo->lastInsertId(); };
$birth = $ev($I['pierre'], 'BIRT', '12 mars 1850', 1850, $tulle); $ev($I['pierre'], 'BIRT', '1851', 1851, $tulle); $ev($I['pierre'], 'RESI', '1880', 1880, $puy); $ev($I['pierre'], 'DEAT', '3 mai 1910', 1910, $tulle);
$ev($I['louis'], 'BIRT', '8 juin 1853', 1853, $tulle); $ev($I['etienne'], 'BIRT', '1822', 1822, $tulle); $ev($I['jean'], 'BIRT', '1820', 1820, $tulle); $ev($I['julie'], 'BIRT', '1995', 1995, $tulle);
$ev($I['leon'], 'BIRT', '1815', 1815, $tulle); $ev($I['marie'], 'BIRT', '1990', 1990, $tulle);
$fam = function ($a, $b, $kids) use ($pdo) { $pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $pdo->lastInsertId(); foreach ($kids as $k) { $pdo->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$f, $k]); } return $f; };
$fam($I['jean'], $I['anne'], [$I['pierre'], $I['louis'], $I['julie']]); $fam($I['antoine'], null, [$I['jean'], $I['etienne']]);
$pdo->prepare('INSERT INTO event_witnesses(event_id,person_id,note) VALUES(?,?,?)')->execute([$birth, $I['paul'], 'témoin']);
$pdo->prepare("INSERT INTO person_relations(person_id,other_id,rel_type) VALUES(?,?,'parrain')")->execute([$I['pierre'], $I['francois']]);
$pdo->prepare("INSERT INTO census_records(year,place_id) VALUES(1872,?)")->execute([$tulle]); $c1 = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO census_records(year,place_id) VALUES(1872,?)")->execute([$tulle]); $c2 = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO census_members(census_id,person_id,display_name,age_text) VALUES(?,?,?,?)")->execute([$c1, $I['pierre'], 'Pierre MAZAUD', '30 ans']);
$pdo->prepare("INSERT INTO census_members(census_id,person_id,display_name,age_text) VALUES(?,?,?,?)")->execute([$c2, $I['paul'], 'Paul DURAND', '40']);
$pdo->prepare("INSERT INTO name_variants(person_id,type,first_name,last_name) VALUES(?,'variant','','MAZEAU')")->execute([$I['pierre']]);
$pdo->prepare("INSERT INTO media(title,filename,media_type,date_text) VALUES('Acte de mariage','acte.png','image','1875')")->execute(); $acte = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO media(title,filename,media_type) VALUES('Photo de famille','photo.png','image')")->execute(); $photo = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO media_tags(media_id,person_id,x,y,w,h,tag_type) VALUES(?,?,10,20,50,30,'signature')")->execute([$acte, $I['pierre']]);
$pdo->prepare("INSERT INTO media_tags(media_id,person_id,x,y,w,h,tag_type) VALUES(?,?,0,0,40,40,'signature')")->execute([$acte, $I['jean']]);
$pdo->prepare("INSERT INTO archive_services(name,kind,dept_code,city) VALUES('Étude Valombre','notary','19','Tulle')")->execute();
$pdo->prepare("INSERT INTO sources(title,archive_cote) VALUES('Minutes du notaire DURAND','3 E 1234')")->execute();
$pdo->prepare("INSERT INTO investigations(person_id,title,question,status) VALUES(?,?,?,'open')")->execute([$I['pierre'], 'La mère de Pierre MAZAUD', 'Qui est sa mère ?']); $inv = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO investigations(person_id,title,status) VALUES(?,?,'open')")->execute([$I['marie'], 'Marie LACOMBE aujourd’hui']); $inv2 = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO investigation_items(investigation_id,kind,title,status) VALUES(?,?,?,?)")->execute([$inv, 'lead', 'Contrat de mariage des parents', 'to_explore']);
foreach ([$acte, $photo] as $m) { $pdo->prepare("INSERT INTO investigation_media(investigation_id,media_id,verdict,reason) VALUES(?,?,'interesting','')")->execute([$inv, $m]); }
$pdo->prepare("INSERT INTO investigation_negatives(investigation_id,repository,cote,year_from,year_to) VALUES(?,?,?,?,?)")->execute([$inv, 'AD Corrèze', '3 E 1234', 1840, 1849]);
echo json_encode($I + ['inv' => $inv, 'inv2' => $inv2, 'acte' => $acte, 'photo' => $photo]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const port = Number(process.env.ENQ_PORT) || await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => rt.abort()); // rien ne part en ligne
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) console.log('  [console] ' + m.text().slice(0, 300)); });
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_PARTS?.renderInvestigations && window.LCNDA_EXT?.enqPerso && window.LCNDA_EXT?.enqBlocs2, null, {timeout: 30000});
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const post = (a, b) => p.evaluate(async ([x, y]) => { try { const r = await window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}); return r.result ?? r; } catch (e) { return {error: e.message}; } }, [a, b]);
        const perso = async id => (await api('enquetes_plus', {op: 'detail', id})).extras.perso;
        const bx = async k => ((await perso(ID.inv)).bx || {})[k];
        const openInv = async (id, again = true) => { if (again) { await openInv(id, false).catch(async () => { await sleep(1500); }); if (await p.$('.investigation-detail [data-enq-grid]')) return; } await p.evaluate(i => { const A = window.LCNDA_APP; A.state.enquetesTab = 'enquetes'; A.state.currentInvestigationId = i; A.state.investigationFolderId = 0; A.setModule('enquetes'); }, id); await p.waitForSelector('.investigation-detail [data-enq-grid]', {timeout: 20000}); await sleep(300); };
        const organise = async () => { if (!(await p.$('.investigation-detail.enq-editing'))) { await p.click('.investigation-detail .enq-org-btn'); await p.waitForSelector('.investigation-detail.enq-editing'); } };
        const done = async () => { if (await p.$('.investigation-detail.enq-editing')) { await p.click('.investigation-detail .enq-org-btn'); await p.waitForSelector('.investigation-detail:not(.enq-editing) [data-enq-grid]'); } };
        const act = async sel => { await p.evaluate(() => { const g = document.querySelector('[data-enq-grid]'); if (g) g.dataset.stale = '1'; }); if (typeof sel === 'function') await sel(); else await p.click(sel); await p.waitForSelector('.investigation-detail [data-enq-grid]:not([data-stale])', {timeout: 15000}); await sleep(250); };
        const toastUndo = async re => { await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await act(() => p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re)); await sleep(500); };
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())).then(() => sleep(200));
        const loaded = k => p.waitForFunction(k => { const el = document.querySelector(`[data-enq-xb="${k}"]`); return el && !el.querySelector('.enq-xb-wait'); }, k, {timeout: 20000});
        const xb = k => p.$eval(`[data-enq-xb="${k}"]`, el => el.textContent);
        const library = async () => { await organise(); await p.click('.enq-orgbar [data-enq-add]'); await p.waitForSelector('dialog.enq-lib[open]'); };

        /* ═════════ serveur ═════════ */
        await t('serveur : les 10 blocs automatiques d’un seul appel (famille, entourage, variantes, signatures, lieux, notaires, contradictions, journée, registres, résumé)', async () => {
            const r = await api('enquetes_plus', {op: 'blocks', id: ID.inv, keys: 'kin,fan,variants,signatures,places_id,notaries,contradictions,day,registers,summary'});
            assert.ok(!r.error, r.error);
            const louis = r.kin.siblings.find(x => x.id === ID.louis); assert.ok(louis && !louis.half, 'frère'); assert.ok(louis.acts.some(a => /1853/.test(a.date)), 'ses actes');
            assert.ok(r.kin.siblings.some(x => x.id === ID.julie && x.name === 'Julie MAZAUD'), 'sœur vivante : nommée hors consultation');
            assert.ok(r.kin.uncles.some(x => x.id === ID.etienne && x.side === 'father'), 'oncle côté du père');
            const paul = r.fan.list.find(x => x.id === ID.paul); assert.ok(paul && paul.n >= 2, JSON.stringify(r.fan.list));
            assert.ok(paul.roles.some(x => /^witness\|/.test(x)) && paul.roles.some(x => /^neighbour\|1872/.test(x)));
            assert.ok(r.fan.list.some(x => x.id === ID.francois && x.roles.includes('rel|parrain|')), 'parrain'); assert.ok(!r.fan.list.some(x => x.id === ID.pierre), 'pas lui-même');
            assert.ok(r.variants.db.includes('MAZEAU')); assert.ok(r.variants.near.some(x => x.name === 'MAZAULT'));
            assert.ok(r.variants.spell.length >= 2 && r.variants.spell.every(s => s !== 'MAZAUD'), JSON.stringify(r.variants.spell));
            assert.ok(r.variants.given.latin.includes('Petrus'), JSON.stringify(r.variants.given));
            assert.strictEqual(r.signatures.list.length, 2); assert.ok(r.signatures.list.some(s => s.self && s.w === 50));
            assert.ok(r.places_id.list.some(x => x.name === 'Le Puy Bas' && x.no_coord)); assert.ok(!r.places_id.list.some(x => x.name === 'Tulle'));
            assert.ok(r.notaries.deps.some(d => d.code === '19')); assert.ok(r.notaries.people.some(x => x.id === ID.leon)); assert.ok(r.notaries.studies.some(x => x.name === 'Étude Valombre')); assert.ok(r.notaries.sources.some(x => x.cote === '3 E 1234'));
            const codes = r.contradictions.list.map(c => c.code); assert.ok(codes.includes('two') && codes.includes('census_age'), codes.join(','));
            assert.strictEqual(r.day.blocked, false); assert.ok(r.day.list.some(x => x.iso === '1850-03-12' && x.place === 'Tulle')); assert.ok(r.day.list.some(x => x.iso === '1910-05-03'));
            const reg = r.registers.list.find(x => x.cote === '3 E 1234'); assert.ok(reg && reg.spans[0].kind === 'none' && reg.spans[0].from === 1840 && reg.spans[0].to === 1849);
            assert.strictEqual(r.registers.life.from, 1850);
            assert.strictEqual(r.summary.birth, true); assert.strictEqual(r.summary.marriage, false); assert.strictEqual(r.summary.negatives, 1);
            const v = await api('enquetes_plus', {op: 'blocks', id: ID.inv2, keys: 'day'}); assert.strictEqual(v.day.blocked, true, 'vivante : pas de journée');
        });

        /* ═════════ la bibliothèque ═════════ */
        await t('📚 bibliothèque : les 15 blocs dans leurs rubriques ; ajoutés un à un, ils s’affichent', async () => {
            await openInv(ID.inv); await library();
            // blocs-enquetes-2 : 📅 dates et ⚖ comparer n’ont plus qu’une carte (🧮 calcul de dates, ◧ avant / après, dans la même rubrique) ;
            // une enquête qui les a déjà les montre toujours : on les remet sur la page comme le ferait une enquête d’avant.
            const MERGED = {dates: 'datecalc', compare: 'ba'};
            for (const k of NEW) {
                if (MERGED[k]) { assert.ok(!(await p.$(`dialog.enq-lib [data-enq-lib-show="${k}"]`)), `${k} : fusionné, plus de carte à part`); assert.ok(await p.$(`dialog.enq-lib [data-enq-lib-sec="${SECTION[k]}"] [data-enq-lib-xkind="${MERGED[k]}"]`), `${k} → une seule carte « ${MERGED[k]} » dans « ${SECTION[k]} »`); continue; }
                assert.ok(await p.$(`dialog.enq-lib [data-enq-lib-sec="${SECTION[k]}"] [data-enq-lib-show="${k}"]`), `${k} dans « ${SECTION[k]} »`);
            }
            assert.ok(await p.$eval('dialog.enq-lib', d => /Signatures comparées/.test(d.textContent) && /Mur d’enquête/.test(d.textContent)));
            await closeDialogs();
            for (const k of NEW.filter(x => !MERGED[x])) {
                await library();
                await act(`dialog.enq-lib [data-enq-lib-show="${k}"]`);
                assert.ok(await p.$eval(`[data-enq-blk="${k}"]`, b => !b.hidden), k);
                await loaded(k);
            }
            await done();
            const pm = await perso(ID.inv);
            await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv, perso: {...pm, layout: {...pm.layout, hidden: (pm.layout.hidden || []).filter(k => !MERGED[k])}}});
            await openInv(ID.inv);
            for (const k of Object.keys(MERGED)) { assert.ok(await p.$eval(`[data-enq-blk="${k}"]`, b => !b.hidden), `${k} : le bloc d’avant se dessine toujours`); await loaded(k); }
            await done();
            const pp = await perso(ID.inv); assert.ok(NEW.every(k => !pp.layout.hidden.includes(k)));
            assert.match(await xb('kin'), /Louis MAZAUD/); assert.match(await xb('kin'), /Étienne MAZAUD/); assert.match(await xb('kin'), /côté du père/);
            assert.match(await xb('fan'), /Paul DURAND/); assert.match(await xb('fan'), /×2/); assert.match(await xb('fan'), /parrain ou marraine/);
            assert.ok(await p.$('[data-enq-xb="fan"] a[href^="https://www.evidenceexplained.com"]'), 'source ↗');
            assert.match(await xb('variants'), /MAZEAU/); assert.match(await xb('variants'), /MAZAULT/); assert.match(await xb('variants'), /Petrus/);
            assert.match(await xb('places_id'), /Le Puy Bas/); assert.match(await xb('places_id'), /sans coordonnées/);
            assert.match(await xb('notaries'), /Étude Valombre/); assert.match(await xb('notaries'), /3 E 1234/); assert.match(await xb('notaries'), /Léon DURAND/);
            assert.ok(await p.$('[data-enq-xb="notaries"] a[href^="https://francearchives.gouv.fr"]'));
            assert.match(await xb('contradictions'), /Deux dates pour/); assert.match(await xb('contradictions'), /Recensement de 1872 : 30 ans/);
            assert.match(await xb('day'), /1850/); assert.match(await xb('day'), /Calendrier républicain|mars/);
            assert.ok(await p.$('[data-enq-xb="registers"] .eb2-seg.eb2-k-none'), 'registre vu sans rien'); assert.match(await xb('registers'), /3 E 1234/);
            assert.match(await xb('summary'), /Naissance : connue/); assert.match(await xb('summary'), /Mariage : à trouver/); assert.match(await xb('summary'), /Prochaine étape/);
            await p.waitForSelector('[data-enq-xb="signatures"] canvas.eb2-sig-canvas', {timeout: 8000});
            assert.strictEqual(await p.$$eval('[data-enq-xb="signatures"] figure', l => l.length), 2);
            assert.match(await xb('method'), /Retrouver son acte de mariage : il nomme les parents/, 'adaptée à « sa mère »');
            assert.ok(await p.$('[data-enq-xb="compare"] .eb2-cmp.is-side img + *, [data-enq-xb="compare"] .eb2-cmp.is-side figure'));
            assert.ok(await p.$('[data-enq-xb="wall"] svg[data-eb2-wall]'));
        });

        await t('🔤 une variante → une piste (↶) ; 👨‍👩‍👧 « ＋ piste » d’un frère', async () => {
            await openInv(ID.inv); await loaded('variants');
            const n0 = (await api('investigation', {id: ID.inv})).items.length;
            await act('[data-enq-xb="variants"] [data-eb2-vpiste="MAZEAU"]');
            let items = (await api('investigation', {id: ID.inv})).items; assert.ok(items.some(i => /Chercher sous l’écriture « MAZEAU »/.test(i.title)));
            await toastUndo('MAZEAU'); assert.strictEqual((await api('investigation', {id: ID.inv})).items.length, n0);
            await loaded('kin'); await act('[data-enq-xb="kin"] [data-eb2-kpiste="Louis MAZAUD"]');
            items = (await api('investigation', {id: ID.inv})).items; assert.ok(items.some(i => /Chercher les actes de Louis MAZAUD/.test(i.title)));
            await toastUndo('Louis MAZAUD');
        });

        await t('🧭 méthode : cocher une étape, en ajouter une à soi, ↶ ; 📝 le résumé suit', async () => {
            await openInv(ID.inv);
            await act(() => p.check('[data-eb2-mdone="q"]'));
            assert.strictEqual((await bx('method')).done.q, true);
            assert.match(await xb('method'), /1 étape\(s\) sur/);
            await p.fill('[data-eb2-add="method"] [name=t]', 'Écrire au curé de Tulle'); await act('[data-eb2-add="method"] [type=submit]');
            assert.strictEqual((await bx('method')).extra[0].t, 'Écrire au curé de Tulle');
            await toastUndo('Étape ajoutée'); assert.ok(!(await bx('method')).extra?.length, '↶');
            await loaded('summary'); assert.match(await xb('summary'), /Prochaine étape : Noter ce que la base sait déjà/);
        });

        await t('🎲 hypothèses en % : ajouter, la barre, le curseur, le total (au-delà de 100 %), retirer + ↶', async () => {
            await openInv(ID.inv);
            await p.fill('[data-eb2-add="hypo"] [name=t]', 'Anne LACOMBE est sa mère'); await p.fill('[data-eb2-add="hypo"] [name=p]', '70'); await act('[data-eb2-add="hypo"] [type=submit]');
            await p.fill('[data-eb2-add="hypo"] [name=t]', 'Une autre Anne'); await p.fill('[data-eb2-add="hypo"] [name=p]', '40'); await act('[data-eb2-add="hypo"] [type=submit]');
            const h = await bx('hypo'); assert.deepStrictEqual(h.map(x => x.p), [70, 40]);
            assert.match(await xb('hypo'), /Total : 110 %/); assert.ok(await p.$('[data-enq-xb="hypo"] .eb2-sum.is-over'));
            assert.strictEqual(await p.$eval(`[data-enq-xb="hypo"] li:first-child .eb2-bar i`, i => i.style.width), '70%');
            await act(() => p.$eval(`[data-eb2-hp="${h[1].id}"]`, el => { el.value = '30'; el.dispatchEvent(new Event('input', {bubbles: true})); el.dispatchEvent(new Event('change', {bubbles: true})); }));
            assert.strictEqual((await bx('hypo'))[1].p, 30); assert.match(await xb('hypo'), /Total : 100 %/);
            await loaded('summary'); assert.match(await xb('summary'), /Hypothèse la plus probable : Anne LACOMBE est sa mère \(70 %\)/);
            await act(`[data-enq-xb="hypo"] [data-eb2-del="hypo:${h[1].id}"]`); assert.strictEqual((await bx('hypo')).length, 1);
            await toastUndo('Ligne retirée'); assert.strictEqual((await bx('hypo')).length, 2);
        });

        await t('⚖️ contradictions à soi : ajouter, régler, ↶ ; 🗃 un registre à voir sur la frise', async () => {
            await openInv(ID.inv);
            await p.fill('[data-eb2-add="contra"] [name=a]', 'Le baptême dit Anne'); await p.fill('[data-eb2-add="contra"] [name=b]', 'Le mariage dit Jeanne'); await act('[data-eb2-add="contra"] [type=submit]');
            const c = await bx('contra'); assert.strictEqual(c[0].b, 'Le mariage dit Jeanne');
            await act(() => p.check(`[data-eb2-cdone="${c[0].id}"]`)); assert.strictEqual((await bx('contra'))[0].done, true);
            await toastUndo('réglée'); assert.strictEqual((await bx('contra'))[0].done, false);
            await p.fill('[data-eb2-add="regs"] [name=name]', 'Tables décennales de Tulle'); await p.fill('[data-eb2-add="regs"] [name=from]', '1853'); await p.fill('[data-eb2-add="regs"] [name=to]', '1862');
            await act('[data-eb2-add="regs"] [type=submit]');
            assert.strictEqual((await bx('regs'))[0].from, 1853);
            await loaded('registers'); assert.ok(await p.$('[data-enq-xb="registers"] .eb2-seg.eb2-k-todo')); assert.match(await xb('registers'), /Tables décennales de Tulle/);
        });

        await t('📌 mur d’enquête : épingler (texte, piste), relier par un fil rouge, glisser (↶), retirer', async () => {
            await openInv(ID.inv);
            await p.fill('[data-eb2-add="wall"] [name=t]', 'Anne LACOMBE, née vers 1825 ?'); await act('[data-eb2-add="wall"] [type=submit]');
            await p.selectOption('[data-eb2-add="wall"] [name=piste]', {label: 'Contrat de mariage des parents'}); await act('[data-eb2-add="wall"] [type=submit]');
            let w = await bx('wall'); assert.strictEqual(w.cards.length, 2); assert.strictEqual(w.cards[1].t, 'Contrat de mariage des parents'); assert.ok(w.cards[1].item);
            assert.strictEqual(await p.$$eval('[data-eb2-wall] [data-eb2-card]', l => l.length), 2);
            await p.click('[data-eb2-wlink]');
            await p.click(`[data-eb2-card="${w.cards[0].id}"]`);
            await act(`[data-eb2-card="${w.cards[1].id}"]`);
            w = await bx('wall'); assert.deepStrictEqual(w.links, [{a: w.cards[0].id, b: w.cards[1].id}]);
            assert.strictEqual(await p.$$eval('[data-eb2-wall] .eb2-string', l => l.length), 1, 'le fil rouge');
            const g = await p.$(`[data-eb2-card="${w.cards[0].id}"]`); await g.scrollIntoViewIfNeeded(); const bb = await g.boundingBox();
            await act(async () => { await p.mouse.move(bb.x + 20, bb.y + 20); await p.mouse.down(); await p.mouse.move(bb.x + 120, bb.y + 90, {steps: 6}); await p.mouse.up(); });
            const moved = (await bx('wall')).cards[0]; assert.ok(moved.x > w.cards[0].x + 40 && moved.y > w.cards[0].y + 20, JSON.stringify(moved));
            await toastUndo('Fiche déplacée'); assert.strictEqual((await bx('wall')).cards[0].x, w.cards[0].x);
            await p.click(`[data-eb2-card="${w.cards[1].id}"]`); await act('[data-eb2-wdel]');
            w = await bx('wall'); assert.strictEqual(w.cards.length, 1); assert.deepStrictEqual(w.links, [], 'son fil part avec elle');
        });

        await t('🖼 comparer deux images : côte à côte, puis avec un curseur ; 🌦 changer d’acte ; 📆 convertisseur', async () => {
            await openInv(ID.inv);
            assert.strictEqual(await p.$$eval('[data-enq-xb="compare"] .eb2-cmp.is-side img', l => l.length), 2);
            await act('[data-eb2-cmode="slider"]'); assert.strictEqual((await bx('compare')).mode, 'slider');
            await p.$eval('[data-eb2-slide]', el => { el.value = '20'; el.dispatchEvent(new Event('input', {bubbles: true})); });
            assert.strictEqual(await p.$eval('[data-eb2-cmp]', el => el.style.getPropertyValue('--eb2-pos')), '20%');
            await act(() => p.selectOption('[data-eb2-csel="a"]', String(ID.photo))); assert.strictEqual((await bx('compare')).a, ID.photo);
            await loaded('day');
            const ev = await p.$$eval('[data-eb2-dayev] option', l => l.map(o => [o.value, o.textContent]));
            const death = ev.find(([, l]) => /1910/.test(l)); assert.ok(death, JSON.stringify(ev));
            await act(() => p.selectOption('[data-eb2-dayev]', death[0])); assert.strictEqual((await bx('day')).ev, Number(death[0]));
            await loaded('day'); assert.match(await xb('day'), /1910/);
            // 📆 an II : 1er germinal an II = 21 mars 1794 ; un âge de 30 ans le 15 juin 1850 → vers 1820
            await p.selectOption('[data-eb2-dt="rm"]', '7'); await p.fill('[data-eb2-dt="rd"]', '1'); await p.fill('[data-eb2-dt="ry"]', '2');
            assert.match(await p.$eval('[data-eb2-out="rep"]', o => o.textContent), /21 mars 1794/);
            await p.fill('[data-eb2-dt="gd"]', '1794-03-21'); assert.match(await p.$eval('[data-eb2-out="greg"]', o => o.textContent), /1 Germinal an 2/);
            assert.match(await p.$eval('[data-eb2-out="greg"]', o => o.textContent), /Julien : 10\/03\/1794/);
            assert.match(await p.$eval('[data-eb2-out="age"]', o => o.textContent), /vers 1820/);
        });

        await t('consultation : un frère vivant sans nom ni actes ; rien à modifier ; le rapport imprime les blocs', async () => {
            await p.evaluate(() => document.body.classList.add('is-kiosk'));
            await openInv(ID.inv); await loaded('kin');
            assert.strictEqual(await p.$$('[data-eb2-add], [data-eb2-vpiste], [data-eb2-kpiste], [data-eb2-hp], [data-eb2-wlink]').then(l => l.length), 0, 'aucun bouton qui modifie');
            assert.ok(await p.$$eval('[data-eb2-mdone]', l => l.every(x => x.disabled)));
            await p.evaluate(() => document.body.classList.remove('is-kiosk'));
            // le serveur masque la sœur vivante quand le mode consultation est allumé (même fichier que lib/heritage_tools.php kiosk_path)
            fs.writeFileSync(path.join(tmp, 'consultation.json'), JSON.stringify({hash: 'x', since: '2026-01-01'}));
            try {
                const r = await api('enquetes_plus', {op: 'blocks', id: ID.inv, keys: 'kin,fan,signatures,day'});
                assert.ok(!r.error, r.error);
                const julie = r.kin.siblings.find(x => x.name === 'Personne vivante'); assert.ok(julie && !julie.id && !(julie.acts || []).length, JSON.stringify(r.kin.siblings));
                assert.ok(!JSON.stringify(r).includes('Julie'), 'aucun prénom de vivant');
                assert.ok(r.kin.siblings.some(x => x.id === ID.louis), 'le frère décédé reste');
                const v = await api('enquetes_plus', {op: 'blocks', id: ID.inv2, keys: 'day,kin'}); assert.strictEqual(v.day.blocked, true);
            } finally { fs.rmSync(path.join(tmp, 'consultation.json'), {force: true}); }
            const order = ['kin', 'fan', 'hypo', 'wall', 'method', 'summary', 'registers'];
            const html = await p.evaluate(async ([id, ks]) => { const EP = window.LCNDA_EXT.enqPerso, det = await window.LCNDA_APP.api('enquetes_plus', {op: 'detail', id}); const auto = await EP.reportPrep(id, det.extras.perso, ks); const d = await window.LCNDA_APP.api('investigation', {id}); return ks.map(k => EP.reportBlock(det.extras.perso, k, {d, auto})).join('\n'); }, [ID.inv, order]);
            assert.match(html, /Frères, sœurs et oncles/); assert.match(html, /Louis MAZAUD/); assert.match(html, /Anne LACOMBE est sa mère/); assert.match(html, /<svg/); assert.match(html, /Où j’en suis/);
            assert.ok(!/data-eb2-add/.test(html), 'pas de formulaire dans le rapport');
        });

        await t('390 px et mode sombre : rien ne déborde ; blocs lisibles', async () => {
            for (const [w, dark] of [[390, false], [390, true], [1440, true]]) {
                await p.setViewportSize({width: w, height: 860});
                await p.evaluate(d => { document.documentElement.dataset.theme = d ? 'dark' : 'light'; }, dark);
                await openInv(ID.inv); for (const k of ['kin', 'registers', 'signatures', 'variants']) await loaded(k); await sleep(400);
                const over = await p.evaluate(() => [...document.querySelectorAll('#workspace .investigation-detail *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 2 && !e.closest('.data-table-wrap,svg,.ui-actmenu,.enq-map,iframe,details:not([open]) > :not(summary)'); }).slice(0, 5).map(e => e.className + ' ' + Math.round(e.getBoundingClientRect().right)));
                if (process.env.ENQ_SHOT) await p.screenshot({path: `${process.env.ENQ_SHOT}/b2-${w}-${dark ? 'd' : 'l'}.png`, fullPage: true});
                assert.deepStrictEqual(over, [], `${w}px ${dark ? 'sombre' : 'clair'}`);
                assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2), 'pas de défilement horizontal');
                if (dark) {
                    const c = await p.$eval('[data-enq-xb="variants"] .eb2-chip', x => [getComputedStyle(x).color, getComputedStyle(x).backgroundColor]);
                    assert.notStrictEqual(c[0], c[1]); assert.notStrictEqual(c[1], 'rgb(255, 255, 255)', 'puce sombre');
                    const tr = await p.$eval('[data-enq-xb="registers"] .eb2-reg:not(.eb2-axis) .eb2-track', x => getComputedStyle(x).backgroundColor); assert.notStrictEqual(tr, 'rgb(255, 255, 255)');
                }
            }
            await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await p.setViewportSize({width: 1440, height: 900});
        });
        assert.deepStrictEqual(errs, [], 'erreurs JS : ' + errs.join(' | '));
    } catch (e) { fails++; console.log('✗ ' + (e.stack || e)); }
    finally { await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
    console.log(fails ? `${fails} échec(s)` : 'tout est bon'); process.exit(fails ? 1 : 0);
})();
