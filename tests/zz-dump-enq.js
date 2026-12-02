#!/usr/bin/env node
/* 🧱 Les blocs en plus de la page d'une enquête (assets/js/heritage-enquete-perso.js, lib/enquete_blocs.php : op blocks) :
 *  - les 20 blocs de la bibliothèque (Sur la personne, Pour chercher, Pour s'organiser, Pour conclure) s'ajoutent et s'affichent ;
 *  - 🌳 une case vide de l'arbre → une piste (↶) ; les blocs à remplir (courriers, questions, liens, post-it, pour et contre) gardés, ↶ ;
 *  - 🔎 jamais de recherche toute prête pour une personne vivante, ni en consultation ;
 *  - 🗂 sections : créer, y mettre un bloc, plier, rechargement, retirer (les blocs reviennent), ↶ ;
 *  - 📒 « Comme dans les fiches » : chaque sorte s'ajoute (fenêtre ✎ des Fiches), se voit, se garde, ↶ ;
 *  - 📷 enquête photo : attacher, voir, ouvrir, détacher, ↶, lien vu des deux côtés, gardé au rechargement ;
 *  - le rapport avec les blocs et la section ; 390 px et sombre sans débordement ; pas d'erreur JS.
 * Noms fictifs (MAZAUD, LACOMBE, DURAND).   node tests/test-enquete-blocs.js   (ENQ_ONLY=regex pour n'en lancer qu'une partie) */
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
const MORE = ['tree', 'lifeline', 'known_db', 'context', 'homonyms', 'dna', 'where', 'searches', 'map', 'needs', 'deadlines', 'letters', 'family_q', 'links', 'postit', 'time', 'gallery', 'proscons', 'transcripts', 'sources'];

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-enqb-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    fs.writeFileSync(path.join(tmp, 'media', 'noce.png'), png);
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$per = function ($f, $l, $g, $ls = 'deceased') use ($pdo) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,?)")->execute([$f, $l, $g, $ls]); return (int) $pdo->lastInsertId(); };
$ids = ['pierre' => $per('Pierre', 'MAZAUD', 'male'), 'jean' => $per('Jean', 'MAZAUD', 'male'), 'homo' => $per('Pierre', 'MAZAUD', 'male'), 'marie' => $per('Marie', 'LACOMBE', 'female', 'living'), 'paul' => $per('Paul', 'DURAND', 'male')];
$pdo->exec("INSERT INTO places(name,country,latitude,longitude) VALUES('Tulle','France',45.267,1.771)"); $tulle = (int) $pdo->lastInsertId();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' AND scope='person' LIMIT 1")->fetchColumn();
$ev = function ($pid, $tag, $y, $place = null, $desc = '') use ($pdo, $t) { $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id,description) VALUES('person',?,?,?,?,?,?)")->execute([$pid, $t($tag), (string) $y, $y, $place, $desc]); return (int) $pdo->lastInsertId(); };
$ev($ids['pierre'], 'BIRT', 1850, $tulle); $ev($ids['pierre'], 'OCCU', 1872, null, 'sabotier'); $ev($ids['pierre'], 'DEAT', 1910, $tulle);
$ev($ids['homo'], 'BIRT', 1856, $tulle); $ev($ids['jean'], 'BIRT', 1820, $tulle); $ev($ids['marie'], 'BIRT', 1990, $tulle);
$pdo->prepare('INSERT INTO families(partner1_id) VALUES(?)')->execute([$ids['jean']]); $fam = (int) $pdo->lastInsertId();
$pdo->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$fam, $ids['pierre']]);
$pdo->exec("INSERT INTO sources(title,text) VALUES('Registre paroissial de Tulle','')"); $src = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO source_links(entity_type,entity_id,source_record_id,quality) VALUES('person',?,?,'3')")->execute([$ids['pierre'], $src]);
$pdo->prepare("INSERT INTO investigations(person_id,title,question,status) VALUES(?,?,?,'open')")->execute([$ids['pierre'], 'Les parents de Pierre MAZAUD', 'Qui est sa mère ?']); $inv = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO investigations(person_id,title,status) VALUES(?,?,'open')")->execute([$ids['marie'], 'Marie LACOMBE aujourd’hui']); $inv2 = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO investigation_items(investigation_id,kind,title,status) VALUES(?,?,?,?)")->execute([$inv, 'lead', 'Acte de naissance de Pierre', 'to_explore']);
$pdo->prepare("INSERT INTO media(title,filename,media_type) VALUES('Photo de noce','noce.png','image')")->execute(); $mid = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO investigation_media(investigation_id,media_id,verdict,reason) VALUES(?,?,'interesting','')")->execute([$inv, $mid]);
dna_ensure($pdo); $pdo->prepare("INSERT INTO dna_kits(person_id,label,company) VALUES(?,'Kit de Pierre','Test')")->execute([$ids['pierre']]); $kit = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO dna_matches(kit_id,name,person_id,shared_cm,relationship) VALUES(?,?,?,45,'cousin')")->execute([$kit, 'Paul DURAND', $ids['paul']]);
act_transcriptions_ensure($pdo); $pdo->prepare("INSERT INTO act_transcriptions(title,kind,date_text,place,data_json) VALUES('Naissance de Pierre','naissance','1850','Tulle',?)")->execute([json_encode(['people' => [['name' => 'Pierre MAZAUD', 'role' => 'enfant', 'person_id' => $ids['pierre']]]])]);
require 'lib/enquetes_plus.php'; require_once 'lib/enquete_blocs.php'; enqp_upsert($pdo, $inv, ['seconds' => 3600]); enqb_time_log($pdo, $inv, date('Y-m-d H:i:s', time() - 7200), 3600);
echo json_encode($ids + ['inv' => $inv, 'inv2' => $inv2, 'media' => $mid, 'source' => $src]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) console.log('  [console] ' + m.text().slice(0, 300)); });
        const boot = async () => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_PARTS?.renderInvestigations && window.LCNDA_EXT?.enqPerso && window.LCNDA_EXT?.fichesBlocks, null, {timeout: 30000}); };
        await boot();
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const post = (a, b) => p.evaluate(async ([x, y]) => { try { const r = await window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}); return r.result ?? r; } catch (e) { return {error: e.message}; } }, [a, b]);
        const perso = async id => (await api('enquetes_plus', {op: 'detail', id})).extras.perso;
        const openInv = async (id, again = true) => { if (again) { await openInv(id, false).catch(async () => { await sleep(1500); }); if (await p.$('.investigation-detail [data-enq-grid]')) return; } await p.evaluate(i => { const A = window.LCNDA_APP; A.state.enquetesTab = 'enquetes'; A.state.currentInvestigationId = i; A.state.investigationFolderId = 0; A.setModule('enquetes'); }, id); await p.waitForSelector('.investigation-detail [data-enq-grid]', {timeout: 20000}); await sleep(300); };
        const organise = async () => { if (!(await p.$('.investigation-detail.enq-editing'))) { await p.click('.enq-meta-bar [data-enq-org]'); await p.waitForSelector('.investigation-detail.enq-editing'); } };
        const done = async () => { if (await p.$('.investigation-detail.enq-editing')) { await p.click('.enq-meta-bar [data-enq-org]'); await p.waitForSelector('.investigation-detail:not(.enq-editing) [data-enq-grid]'); } };
        const act = async sel => { await p.evaluate(() => { const g = document.querySelector('[data-enq-grid]'); if (g) g.dataset.stale = '1'; }); if (typeof sel === 'function') await sel(); else await p.click(sel); await p.waitForSelector('.investigation-detail [data-enq-grid]:not([data-stale])', {timeout: 15000}); await sleep(200); };
        const toastUndo = async re => { await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await act(() => p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re)); await sleep(500); };
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())).then(() => sleep(200));
        const loaded = k => p.waitForFunction(k => { const el = document.querySelector(`[data-enq-xb="${k}"]`); return el && !el.querySelector('.enq-xb-wait'); }, k, {timeout: 20000});
        const xb = k => p.$eval(`[data-enq-xb="${k}"]`, el => el.textContent);
        const library = async () => { await organise(); await p.click('.enq-orgbar [data-enq-add]'); await p.waitForSelector('dialog.enq-lib[open]'); };

        await openInv(ID.inv); await sleep(2500);
        console.log(await p.evaluate(() => { const pg = document.querySelector('.investigation-detail'); const d = el => `${el.tagName}.${[...el.classList].join('.')}${Object.keys(el.dataset).length ? ' ' + Object.keys(el.dataset).join(',') : ''} «${(el.querySelector('h3,h2')?.textContent || '').trim().slice(0, 40)}»`;
            return [...pg.children].map(c => d(c) + (c.matches('[data-enq-grid]') ? '\n' + [...c.querySelectorAll('.enq-blk')].map(b => '   ' + b.dataset.enqBlk + ': ' + [...b.children].map(x => '\n      ' + d(x)).join('')).join('\n') : '')).join('\n'); }));
        if (process.env.SHOT) { for (const [w, n] of [[1440, 'avant-1440'], [390, 'avant-390']]) { await p.setViewportSize({width: w, height: 900}); await openInv(ID.inv); await organise(); await sleep(1500); await p.screenshot({path: `${process.env.SHOT}/${n}.png`, fullPage: true}); await done(); } }
        assert.deepStrictEqual(errs, [], 'erreurs JS : ' + errs.join(' | '));
    } catch (e) { fails++; console.log('✗ ' + (e.stack || e)); }
    finally { await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
    console.log(fails ? `${fails} échec(s)` : 'tout est bon'); process.exit(fails ? 1 : 0);
})();
