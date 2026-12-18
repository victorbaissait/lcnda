#!/usr/bin/env node
/* 📦 Colis — les compléments (assets/js/app-colis.js, lib/colis.php) :
 *  📮 demander un colis (le fichier .lcnda-demande-colis, ouvert → la fiche proposée, la fenêtre du colis préparée) ;
 *  👥 plusieurs destinataires (un colis chacun, l'accord d'une vivante demandé pour chacun, une ligne du carnet chacun) ;
 *  🌍 LISEZ-MOI dans la langue choisie ; 🏷 étiquette (impression de l'app, avec le code) ; 🗓 rappel (dans les rappels, rien n'est envoyé) ;
 *  🔁 colis de suite (seulement le nouveau) ; 📊 chiffres et 🧭 qui a quoi dans la page ; 📂 dossier qui reçoit (annonce, ouverture à la demande).
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.   node tests/test-colis-plus.js */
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
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const phpPath = findPhp([devBundledPhp()]) || 'php';

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-colis-plus-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const boite = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-colis-boite-')); // hors des données de l’app (sinon refusé, à raison)
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$ins = function ($f, $l, $st) use ($pdo) { $pdo->prepare('INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,?)')->execute([$f, $l, 'female', $st]); return (int) $pdo->lastInsertId(); };
$j = $ins('Jeanne', 'MAZAUD', 'deceased'); $e = $ins('Élodie', 'VALOMBRE', 'living');
$pdo->exec("INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES('person',$j,{$t('BIRT')},'1902',1902)");
$m = [];
for ($i = 1; $i <= 3; $i++) { $im = imagecreatetruecolor(240, 160); imagefill($im, 0, 0, imagecolorallocate($im, 50 * $i, 80, 160)); imagejpeg($im, MEDIA_DIR . "/p$i.jpg", 90);
  $pdo->prepare("INSERT INTO media(title,media_type,filename) VALUES(?,?,?)")->execute(["Photo $i", 'image', "p$i.jpg"]); $m[$i] = (int) $pdo->lastInsertId();
  $pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES({$m[$i]},'person'," . ($i === 3 ? $e : $j) . ")"); }
echo json_encode(['j' => $j, 'e' => $e, 'm' => $m]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const S = JSON.parse(seed.stdout.trim().split('\n').pop());
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: ['ignore', 'ignore', 'pipe']});
    proc.stderr.on('data', d => { const s = String(d); if (/Fatal|Warning|Parse error/.test(s)) console.log('  [php] ' + s.slice(0, 500)); });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const zipGet = (file, member) => spawnSync(phpPath, ['-r', '$z = new ZipArchive(); $z->open($argv[1]); echo $z->getFromName($argv[2]);', file, member], {encoding: 'utf8'}).stdout;
    try {
        const ctx = await browser.newContext({viewport: {width: 1280, height: 900}, acceptDownloads: true});
        await ctx.route('**/*', r => (/^https?:\/\/127\.0\.0\.1[:/]/.test(r.request().url()) || /^(data|blob):/.test(r.request().url()) ? r.continue() : r.abort()));
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} });
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { errs.push('dialogue : ' + d.message()); d.dismiss().catch(() => {}); });
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.colis?.askDialog, null, {timeout: 60000});
        const api = (action, params = {}, body = null) => p.evaluate(([a, q, b]) => window.LCNDA_APP.api(a, q, b ? {method: 'POST', body: b} : {}).then(r => r?.result ?? r, e => ({error: e.message})), [action, params, body]);
        const closeAll = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));

        await t('📮 Demander un colis : le fichier part, et en l’ouvrant la fiche est trouvée et la fenêtre du colis préparée', async () => {
            await p.evaluate(() => window.LCNDA_EXT.colis.askDialog());
            await p.fill('[data-a-from]', 'Paul LACOMBE');
            await p.fill('[data-a-persons]', 'Jeanne MAZAUD 1902-1987\nÉlodie VALOMBRE');
            const [dl] = await Promise.all([p.waitForEvent('download'), p.click('dialog [data-cl-btn="ok"]')]);
            assert.match(dl.suggestedFilename(), /\.lcnda-demande-colis$/);
            const f = path.join(tmp, dl.suggestedFilename()); await dl.saveAs(f);
            const req = JSON.parse(fs.readFileSync(f, 'utf8'));
            assert.strictEqual(req.format, 'lcnda-demande-colis'); assert.strictEqual(req.persons[0].dates, '1902-1987');
            await p.evaluate(() => { const i = document.createElement('input'); i.type = 'file'; i.id = 'f1'; i.hidden = true; document.body.appendChild(i); i.addEventListener('change', () => window.LCNDA_EXT.colis.openFiles(i.files)); });
            await p.setInputFiles('#f1', f);
            await p.waitForSelector('[data-ask-p]', {timeout: 20000});
            const txt = await p.$eval('dialog.cl-modal[open]', d => d.textContent);
            assert.ok(/Paul LACOMBE/.test(txt) && /Jeanne MAZAUD/.test(txt), txt.slice(0, 300));
            const boxes = await p.$$eval('[data-ask-p]', b => b.map(x => ({id: Number(x.dataset.askP), on: x.checked})));
            assert.ok(boxes.some(b => b.id === 1 && b.on), JSON.stringify(boxes));
            assert.ok(boxes.every(b => b.id !== 2 || !b.on), 'la vivante n’est pas cochée d’office');
            await p.click('dialog [data-cl-btn="go"]');
            await p.waitForSelector('dialog.cl-build [data-cl-g="person:1"]', {timeout: 20000});
            assert.strictEqual(await p.$eval('[data-cl-to]', i => i.value), 'Paul LACOMBE');
            await closeAll(); await p.evaluate(() => localStorage.removeItem('genealogie-colis'));
        });

        await t('👥 Deux destinataires : l’accord de la vivante pour chacun, un colis et une ligne du carnet chacun ; 🌍 LISEZ-MOI en anglais', async () => {
            await p.evaluate(m => window.LCNDA_EXT.colis.add('media', m), Object.values(S.m));
            await p.waitForSelector('dialog.cl-build [data-cl-g]', {timeout: 20000});
            await p.fill('[data-cl-to]', 'Paul LACOMBE, Anne DURAND'); await p.$eval('[data-cl-to]', i => i.dispatchEvent(new Event('change', {bubbles: true})));
            await sleep(800);
            await p.click('[data-cl-liv]');
            assert.strictEqual(await p.$$eval('[data-cl-consent]', x => x.length), 2, 'un accord par destinataire');
            await p.click('[data-cl-consent][data-cl-for="Paul LACOMBE"]');
            await p.evaluate(() => { document.querySelector('[data-cl-adv]').open = true; });
            await p.selectOption('[data-cl-lang]', 'en'); await p.$eval('[data-cl-lang]', s => s.dispatchEvent(new Event('change', {bubbles: true})));
            await p.click('[data-cl-btn="make"]');
            await p.waitForFunction(() => [...document.querySelectorAll('.ui-toast')].some(x => /d’accord/.test(x.textContent)), null, {timeout: 5000});
            await p.click('[data-cl-consent][data-cl-for="Anne DURAND"]');
            await p.click('[data-cl-btn="make"]');
            await p.waitForFunction(() => document.querySelectorAll('[data-cl-made]').length === 2, null, {timeout: 60000});
            const fors = await p.$$eval('[data-cl-made] .cl-tag', x => x.map(e => e.textContent));
            assert.ok(/Paul LACOMBE/.test(fors[0]) && /Anne DURAND/.test(fors[1]), fors.join(' | '));
            const href = await p.$eval('[data-cl-made] a[data-cl-dl]', a => a.getAttribute('href'));
            const b64 = await p.evaluate(async h => { const u = new Uint8Array(await (await fetch(h)).arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); }, href);
            const f = path.join(tmp, 'en.lcnda-colis'); fs.writeFileSync(f, Buffer.from(b64, 'base64'));
            const readme = zipGet(f, 'LISEZ-MOI.html');
            assert.ok(/lang="en"/.test(readme) && /How to open it/.test(readme) && /Verification code/.test(readme), readme.slice(0, 400));
            const c = await api('colis_carnet');
            const sent = c.entries.filter(e => e.dir === 'sent').map(e => e.peer);
            assert.ok(sent.includes('Paul LACOMBE') && sent.includes('Anne DURAND'), sent.join(','));
            assert.ok(c.entries.every(e => e.dir !== 'sent' || e.living === 1), 'la vivante comptée');
        });

        await t('🏷 Étiquette (impression de l’app, avec le code) et 🗓 rappel (dans les rappels, rien n’est envoyé)', async () => {
            await p.evaluate(() => { window.__printed = ''; window.LCNDA_UI.printDocument = html => { window.__printed = html; }; });
            await p.click('[data-cl-label="0"]');
            const code = await p.$eval('[data-cl-made] [data-cl-code]', b => b.textContent.trim());
            const html = await p.evaluate(() => window.__printed);
            assert.ok(html.includes(code) && /Paul LACOMBE/.test(html), 'code et destinataire sur l’étiquette');
            await p.click('[data-cl-remind="0"]');
            await p.waitForSelector('[data-cl-months]');
            await p.click('dialog [data-cl-btn="ok"]');
            await p.waitForFunction(() => [...document.querySelectorAll('.ui-toast')].some(x => /Rappel ajouté/.test(x.textContent)), null, {timeout: 10000});
            const r = php(`echo (string) $pdo->query("SELECT title FROM standalone_reminders ORDER BY id DESC LIMIT 1")->fetchColumn();`);
            assert.ok(/Paul LACOMBE/.test(r), r);
            await closeAll();
        });

        await t('🔁 Colis de suite : seulement ce qui est nouveau depuis le dernier colis à Paul', async () => {
            php(`$im = imagecreatetruecolor(100, 100); imagejpeg($im, MEDIA_DIR . '/p9.jpg'); $pdo->prepare("INSERT INTO media(title,media_type,filename) VALUES('Photo neuve','image','p9.jpg')")->execute(); $id = (int) $pdo->lastInsertId(); $pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES($id,'person',{$S.j})"); echo $id;`.replace('{$S.j}', S.j));
            const it = await api('colis_items', {src: 'person:' + S.j, to: 'Paul LACOMBE'});
            assert.ok(it.suite && it.suite.n === 1, JSON.stringify(it.suite));
        });

        await t('📊 Les chiffres et 🧭 qui a quoi dans la page Colis', async () => {
            await p.evaluate(() => window.LCNDA_EXT.colis.openPage());
            await p.waitForSelector('[data-cl-page] .cl-stats', {timeout: 20000});
            const st = await p.$eval('[data-cl-page] .cl-stats', d => d.textContent);
            assert.ok(/Envoyés\s*2/.test(st), st);
            const who = await p.$eval('[data-cl-who]', d => d.textContent);
            assert.ok(/Paul LACOMBE/.test(who) && /Anne DURAND/.test(who), who);
            assert.ok(await p.$('[data-cl-suite="Paul LACOMBE"]'), '🔁 dans le carnet');
        });

        await t('📂 Dossier qui reçoit : la part arrivée est annoncée, ouverte seulement à la demande', async () => {
            fs.copyFileSync(path.join(tmp, 'en.lcnda-colis'), path.join(boite, 'en.lcnda-colis'));
            fs.writeFileSync(path.join(boite, 'arrive.lcnda-colis'), 'x'); // en train d’arriver : pas encore annoncé
            const old = new Date(Date.now() - 60000); fs.utimesSync(path.join(boite, 'en.lcnda-colis'), old, old);
            const no = await api('colis_inbox_set', {}, {dir: tmp, enabled: true});
            assert.ok(no.error && /appartient à l’app/.test(no.error), 'le dossier des données de l’app est refusé : ' + JSON.stringify(no));
            const r = await api('colis_inbox_set', {}, {dir: boite, enabled: true});
            assert.ok(r.files && r.files.length === 1 && r.files[0].name === 'en.lcnda-colis' && r.new === 1, JSON.stringify(r));
            assert.strictEqual(php(`echo (int) $pdo->query("SELECT count(*) FROM colis_log WHERE dir='recv'")->fetchColumn();`), '0', 'rien de rangé tout seul');
            const o = await api('colis_inbox_open', {}, {name: 'en.lcnda-colis'});
            assert.ok(o.ok && o.colis_id, JSON.stringify(o));
            const r2 = await api('colis_inbox'); assert.strictEqual(r2.new, 0, 'vue');
            assert.ok(fs.existsSync(path.join(boite, 'en.lcnda-colis')), 'le fichier du dossier n’est pas touché');
            const bad = await api('colis_inbox_open', {}, {name: '../genealogy.sqlite'}); assert.ok(bad.error, 'pas de sortie du dossier');
        });

        await t('Aucune erreur JavaScript, aucun dialogue du navigateur', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        await browser.close(); proc.kill();
        try { fs.rmSync(tmp, {recursive: true, force: true}); fs.rmSync(boite, {recursive: true, force: true}); } catch (_) {}
    }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
