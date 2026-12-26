#!/usr/bin/env node
/* 📦 Colis (assets/js/app-colis.js, lib/colis.php, assets/css/colis.css ; maquette docs/design/colis.html).
 *  Deux ordinateurs (deux dossiers de données, deux serveurs) : l'envoyeur A et le receveur B.
 *  1. B : une lecture (GET) ne crée rien dans la base.  2. A : 📤 Partager montre la 6e porte « 📦 Un colis ».
 *  3. A : la fenêtre du colis (album) : la confidentielle « ne part jamais », la vivante pas cochée, l'avertissement et l'accord obligatoire ;
 *     découpe « Autre… » 1 Mo → plusieurs parts, une grosse photo coupée en morceaux ; le code 🔑 ; aucun nom confidentiel dans les parts.
 *  4. B : la part 2 ouverte d'abord → « Il manque… » ; ⤒ Ajouter les autres ; ✓ Garder → provenance « 📦 reçu de », vivante restée vivante ;
 *     ↶ Annuler enlève tout.  5. Doublons : rouvert après import → « en double », « Ne pas les reprendre ».
 *  6. Une part abîmée est nommée.  7. 🔒 mot de passe : demandé, faux refusé.  8. Noms piégés : rien n'est interprété (fenêtre, LISEZ-MOI).
 *  9. Zip piégé (../) refusé.  10. Consultation : regarder seulement (aucun bouton Garder), le serveur refuse l'import et la liste.
 *  11. 390 px sombre : rien ne déborde.  Aucune erreur JavaScript, aucun dialogue du navigateur.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.   node tests/test-colis.js */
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

/** un ordinateur : son dossier de données, sa base, son serveur */
async function machine(tag, seedCode) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `lcnda-colis-${tag}-`));
    fs.mkdirSync(path.join(tmp, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
${seedCode}`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0) throw new Error(seed.stderr || seed.stdout);
    const out = JSON.parse(seed.stdout.trim().split('\n').pop() || '{}');
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: ['ignore', 'ignore', 'pipe']});
    proc.stderr.on('data', d => { const s = String(d); if (/Fatal|Warning|Parse error/.test(s)) console.log(`  [php ${tag}] ` + s.slice(0, 500)); });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    return {tmp, env, php, proc, base, out};
}

(async () => {
    const A = await machine('a', String.raw`
require_once 'lib/albums.php'; albums_install($pdo);
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(name) VALUES('Valombre')");
$ins = function ($f, $l, $st, $priv = 0) use ($pdo) { $pdo->prepare('INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,?)')->execute([$f, $l, 'female', $st, $priv]); return (int) $pdo->lastInsertId(); };
$ids = ['jeanne' => $ins('Jeanne', 'MAZAUD', 'deceased'), 'elodie' => $ins('Élodie', 'VALOMBRE', 'living'), 'rose' => $ins('Roselyne', 'SECRETTA', 'deceased', 1)];
$pdo->exec("INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES('person',{$ids['jeanne']},{$t('BIRT')},'1902',1902,1),('person',{$ids['jeanne']},{$t('DEAT')},'1987',1987,1)");
$m = [];
$noise = function ($w, $h, $c) { $im = imagecreatetruecolor($w, $h); for ($y = 0; $y < $h; $y++) for ($x = 0; $x < $w; $x++) imagesetpixel($im, $x, $y, (mt_rand(0, 255) << 16) | (mt_rand(0, 255) << 8) | (($c + $x) & 255)); return $im; };
$sizes = [1 => [560, 420], 2 => [560, 420], 3 => [400, 300], 4 => [1100, 800]];
foreach ($sizes as $i => [$w, $h]) { $fn = "photo$i.jpg"; imagejpeg($noise($w, $h, $i * 40), MEDIA_DIR . "/$fn", 92);
  $pdo->prepare("INSERT INTO media(title,media_type,filename,date_text) VALUES(?,?,?,?)")->execute([$i === 4 ? 'Grand portrait' : "Mariage $i", 'image', $fn, '1950']); $m[$i] = (int) $pdo->lastInsertId(); }
$pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES({$m[1]},'person',{$ids['jeanne']}),({$m[2]},'person',{$ids['elodie']}),({$m[3]},'person',{$ids['rose']})");
$pdo->prepare("INSERT INTO photo_albums(title) VALUES(?)")->execute(['Mariage LACOMBE–DURAND <img src=x onerror=alert(1)>']);
foreach ($m as $k => $id) $pdo->exec("INSERT INTO photo_album_items(album_id,media_id,position) VALUES(1,$id,$k)");
echo json_encode(['ids' => $ids, 'm' => $m, 'sizes' => array_map(fn($i) => filesize(MEDIA_DIR . "/photo$i.jpg"), [1, 2, 3, 4])]);`);
    const B = await machine('b', String.raw`
$pdo->exec("INSERT INTO places(name) VALUES('Valombre')");
$pdo->prepare('INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,?)')->execute(['Jeanne', 'MAZAUD', 'female', 'deceased']);
$jid = (int) $pdo->lastInsertId();
$t = (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES('person',$jid,$t,'1902',1902,1)");
echo json_encode(['jeanne' => $jid]);`);
    const browser = await chromium.launch();
    const errs = [];
    const watch = q => { q.on('pageerror', e => errs.push(e.message)); q.on('dialog', d => { errs.push('dialogue du navigateur : ' + d.message()); d.dismiss().catch(() => {}); });
        q.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) console.log('  [console] ' + m.text().slice(0, 300)); }); };
    const newCtx = async (o = {}) => {
        const ctx = await browser.newContext({viewport: {width: 1280, height: 900}, acceptDownloads: true, ...o});
        await ctx.route('**/*', r => (/^https?:\/\/127\.0\.0\.1[:/]/.test(r.request().url()) || /^(data|blob):/.test(r.request().url()) ? r.continue() : r.abort()));
        await ctx.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; try { localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} });
        return ctx;
    };
    const ready = q => q.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.colis?.openBuilder && window.LCNDA_EXT?.colis?.type?.('board'), null, {timeout: 60000});
    const api = (q, action, params = {}, body = null) => q.evaluate(([a, p, b]) => window.LCNDA_APP.api(a, p, b ? {method: 'POST', body: b} : {}).then(r => r?.result ?? r, e => ({error: e.message})), [action, params, body]);
    const dlParts = async (q, dir) => {
        const links = await q.$$eval('dialog.cl-build a[data-cl-dl]', as => as.map(a => ({href: a.getAttribute('href'), name: a.getAttribute('download')})));
        const files = [];
        for (const l of links) { const b64 = await q.evaluate(async h => { const r = await fetch(h); const u = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); }, l.href); const p = path.join(dir, l.name); fs.writeFileSync(p, Buffer.from(b64, 'base64')); files.push(p); }
        return files;
    };
    const zipList = (file, member = '') => spawnSync(phpPath, ['-r', `$z = new ZipArchive(); $z->open($argv[1]); if ($argv[2] !== '') { echo $z->getFromName($argv[2]); } else { for ($i = 0; $i < $z->numFiles; $i++) echo $z->getNameIndex($i), "\n"; }`, file, member], {encoding: 'utf8'}).stdout;
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-colis-out-'));
    let parts = [];

    try {
        const ctxB0 = await newCtx(); const pb = await ctxB0.newPage(); watch(pb);
        await pb.goto(B.base); await ready(pb);

        await t('B : une lecture (GET) ne crée rien dans la base (colis_state, colis_carnet, colis_from)', async () => {
            const before = B.php(`echo (int) $pdo->query("SELECT count(*) FROM sqlite_master WHERE name LIKE 'colis_%'")->fetchColumn();`);
            const st = await api(pb, 'colis_state'); assert.ok(st && !st.error, JSON.stringify(st));
            const c = await api(pb, 'colis_carnet'); assert.ok(Array.isArray(c.entries) && c.entries.length === 0, JSON.stringify(c).slice(0, 200));
            await api(pb, 'colis_from', {colis_id: 'abc'});
            const after = B.php(`echo (int) $pdo->query("SELECT count(*) FROM sqlite_master WHERE name LIKE 'colis_%'")->fetchColumn();`);
            assert.strictEqual(after, before); assert.strictEqual(after, '0');
        });

        const ctxA = await newCtx(); const pa = await ctxA.newPage(); watch(pa);
        await pa.goto(A.base); await ready(pa);

        await t('A : Réglages → 📤 Partager montre la sixième porte « 📦 Un colis »', async () => {
            await pa.evaluate(() => window.LCNDA_EXT.openPartager());
            await pa.waitForSelector('[data-pt-way="colis"]', {timeout: 15000});
            const n = await pa.$$eval('[data-pt-way]', x => x.length); assert.strictEqual(n, 6);
            await pa.click('[data-pt-go="colis"]');
            await pa.waitForSelector('[data-cl-page] [data-cl-new]', {timeout: 15000});
        });

        await t('A : la fenêtre du colis : confidentielle jamais, vivante pas cochée, avertissement et accord obligatoire', async () => {
            await pa.evaluate(() => { localStorage.setItem('genealogie-colis', JSON.stringify({from: 'Marie DURAND'})); window.LCNDA_EXT.colis.add('album', 1); });
            await pa.waitForSelector('dialog.cl-build [data-cl-items] [data-cl-g="album:1"]', {timeout: 20000});
            const txt = await pa.$eval('dialog.cl-build', d => d.textContent);
            assert.ok(/ne part jamais/.test(txt), 'la ligne « ne part jamais »');
            assert.ok(!/SECRETTA|Roselyne/.test(txt), 'le nom confidentiel ne s’affiche pas');
            assert.ok(!(await pa.$('dialog.cl-build img[src="x"]')), 'le titre piégé n’est pas interprété');
            assert.ok(/Élodie VALOMBRE/.test(txt));
            assert.strictEqual(await pa.$eval('[data-cl-liv]', i => i.checked), false, 'vivante pas cochée d’office');
            await pa.click('[data-cl-liv]');
            await pa.waitForSelector('[data-cl-vivwarn]');
            const w = await pa.$eval('[data-cl-vivwarn]', d => d.textContent);
            assert.ok(/est vivante/.test(w) && /demande-lui son accord avant/.test(w) && /ne partent pas/.test(w), w);
            await pa.fill('[data-cl-to]', 'Paul LACOMBE'); await pa.$eval('[data-cl-to]', i => i.dispatchEvent(new Event('change', {bubbles: true})));
            await pa.waitForSelector('[data-cl-liv]'); if (!(await pa.$eval('[data-cl-liv]', i => i.checked))) await pa.click('[data-cl-liv]');
            await pa.fill('[data-cl-msg]', 'Coucou <script>alert(1)</script> Paul');
            await pa.click('[data-cl-size="custom"]'); await pa.fill('[data-cl-custom]', '1'); await pa.$eval('[data-cl-custom]', i => i.dispatchEvent(new Event('change', {bubbles: true})));
            const pc = await pa.$eval('dialog.cl-build .cl-pc', p => p.textContent); assert.ok(/✓/.test(pc) && /✗/.test(pc), pc);
            await pa.click('[data-cl-btn="make"]');
            await pa.waitForFunction(() => [...document.querySelectorAll('.ui-toast')].some(x => /d’accord/.test(x.textContent)), null, {timeout: 5000});
            assert.ok(!(await pa.$('[data-cl-made]')), 'pas fabriqué sans l’accord');
            await pa.click('[data-cl-consent]');
        });

        let code = '';
        await t('A : découpe 1 Mo → plusieurs parts, la grosse photo en morceaux, le code 🔑, rien de confidentiel dans les parts', async () => {
            await pa.click('[data-cl-btn="make"]');
            await pa.waitForSelector('[data-cl-made]', {timeout: 120000});
            code = await pa.$eval('[data-cl-code]', b => b.textContent.trim());
            assert.match(code, /^[2-9A-HJKMNP-Z]{3}-[2-9A-HJKMNP-Z]{3}$/);
            parts = await dlParts(pa, outDir);
            assert.ok(parts.length >= 2, `parts : ${parts.length}`);
            assert.ok(parts.every(p => /\.lcnda-colis$/.test(p) && /-sur-/.test(p)));
            const all = parts.map(p => zipList(p)).join('\n');
            assert.match(all, /\.p1\n/); assert.match(all, /\.p2\n/); // la grande photo coupée
            parts.forEach(p => { assert.match(zipList(p), /LISEZ-MOI\.html/); assert.match(zipList(p), /colis\.json/); });
            const g = zipList(parts[0], 'colis-global.json'), readme = zipList(parts[0], 'LISEZ-MOI.html');
            assert.ok(!/SECRETTA|Roselyne/.test(g + readme), 'le nom confidentiel ne part pas');
            assert.ok(/Élodie|\\u00c9lodie/.test(g), 'la vivante (avec accord) part');
            assert.ok(/"living":1/.test(g), 'le colis dit « contient 1 vivante »');
            assert.ok(!/<script>|<img src=x/.test(readme) && /&lt;img src=x/.test(readme) && /AGPL-3\.0/.test(readme), 'LISEZ-MOI échappé');
            assert.ok(!/<script/i.test(readme.replace(/Content-Security-Policy[^>]*>/, '')), 'pas de script dans le LISEZ-MOI');
            assert.ok(readme.includes(code), 'le code est dans le LISEZ-MOI');
        });

        await t('A : le carnet garde l’envoi ; « Déjà envoyé à Paul LACOMBE » au colis suivant', async () => {
            await pa.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            const c = await api(pa, 'colis_carnet');
            assert.ok(c.entries.some(e => e.dir === 'sent' && /Paul LACOMBE/.test(e.peer) && e.code === code), JSON.stringify(c.entries));
            const it = await api(pa, 'colis_items', {src: 'album:1', to: 'Paul LACOMBE'});
            assert.ok(it.sent && it.sent.n >= 3, JSON.stringify(it.sent));
        });

        // ─── B reçoit ───
        const pB = await pb.evaluate(() => window.LCNDA_EXT.colis.openPage()).then(() => pb);
        await pB.waitForSelector('[data-cl-page] [data-cl-open]', {timeout: 15000, state: 'attached'}); await sleep(2000);

        await t('B : une part abîmée est nommée (redemander seulement celle-là)', async () => {
            const bad = Buffer.from(fs.readFileSync(parts[0])); const zi = bad.indexOf(Buffer.from('f/m')); bad[zi + 200] ^= 0xff; bad[zi + 400] ^= 0xff;
            const bp = path.join(outDir, 'abimee.lcnda-colis'); fs.writeFileSync(bp, bad);
            await pB.setInputFiles('[data-cl-open]', bp);
            await pB.waitForFunction(() => /abîmé/.test([...document.querySelectorAll('dialog[open], .ui-toast')].map(d => d.textContent).join(' ')), null, {timeout: 30000}).catch(async e => { console.log('  vu :', await pB.evaluate(() => [...document.querySelectorAll('dialog[open], .ui-toast')].map(d => d.textContent).join(' | ').slice(0, 600))); throw e; });
            const txt = await pB.evaluate(() => [...document.querySelectorAll('dialog[open]')].map(d => d.textContent).join(' '));
            assert.ok(/La part 1 sur \d+ est abîmée|abîmée ou incomplète/.test(txt) && /Part abîmée/.test(txt), txt.slice(0, 300));
            await pB.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        });

        await t('B : la part 2 d’abord → « Il manque… », le code identique ; ⤒ les autres ; ✓ Garder → provenance ; ↶ Annuler', async () => {
            await pB.setInputFiles('[data-cl-open]', parts[1]);
            await pB.waitForSelector('dialog.cl-recv', {timeout: 30000});
            await pB.waitForFunction(() => /Il manque/.test(document.querySelector('dialog.cl-recv')?.textContent || ''), null, {timeout: 10000});
            const t1 = await pB.$eval('dialog.cl-recv', d => d.textContent);
            assert.ok(/Il manque (la part 1|les parts)/.test(t1), t1.slice(0, 400));
            assert.ok(/Coucou <script>alert\(1\)<\/script> Paul/.test(t1), 'le message est montré comme texte');
            assert.ok(!(await pB.$('dialog.cl-recv script, dialog.cl-recv img[src="x"]')), 'rien d’interprété');
            assert.strictEqual(await pB.$eval('dialog.cl-recv [data-cl-code]', b => b.textContent.trim()), code, 'même code chez les deux');
            assert.ok(/vivante/.test(t1), 'la vivante est annoncée');
            assert.ok(/sans doute ta fiche Jeanne MAZAUD/.test(t1), 'Jeanne MAZAUD proposée');
            await pB.setInputFiles('dialog.cl-recv [data-cl-addpart]', parts.filter((_, i) => i !== 1));
            await pB.waitForFunction(() => /Toutes les parts sont là/.test(document.querySelector('dialog.cl-recv')?.textContent || ''), null, {timeout: 60000});
            assert.ok(await pB.$('dialog.cl-recv img.cl-th'), 'les vignettes');
            const before = Number(B.php(`echo (int) $pdo->query("SELECT count(*) FROM media")->fetchColumn();`));
            await pB.click('dialog.cl-recv [data-cl-btn="keep"]');
            await pB.waitForFunction(() => [...document.querySelectorAll('.ui-toast')].some(x => /Colis rangé/.test(x.textContent)), null, {timeout: 60000});
            const after = Number(B.php(`echo (int) $pdo->query("SELECT count(*) FROM media")->fetchColumn();`));
            assert.strictEqual(after - before, 3, `médias : ${before} → ${after}`);
            const desc = B.php(`echo json_encode($pdo->query("SELECT description FROM media ORDER BY id")->fetchAll(PDO::FETCH_COLUMN));`);
            assert.ok(/📦 reçu de Marie DURAND, le/.test(JSON.parse(desc).join('\n')), desc);
            const el = B.php(`echo $pdo->query("SELECT living_status FROM persons WHERE last_name='VALOMBRE'")->fetchColumn();`);
            assert.strictEqual(el, 'living', 'la vivante reste vivante');
            assert.strictEqual(B.php(`echo (int) $pdo->query("SELECT count(*) FROM persons WHERE last_name='MAZAUD'")->fetchColumn();`), '1', 'Jeanne reliée, pas doublée');
            assert.strictEqual(B.php(`echo (int) $pdo->query("SELECT count(*) FROM persons WHERE last_name='SECRETTA'")->fetchColumn();`), '0');
            const fn = B.php(`echo $pdo->query("SELECT filename FROM media ORDER BY id DESC LIMIT 1")->fetchColumn();`);
            assert.ok(fs.existsSync(path.join(B.tmp, 'media', fn)), 'le fichier est rangé');
            await pB.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            await pB.evaluate(() => [...document.querySelectorAll('.ui-toast')].reverse().find(x => /Colis rangé/.test(x.textContent) && x.querySelector('button')).querySelector('button').click());
            await pB.waitForFunction(() => true); await sleep(1500);
            assert.strictEqual(Number(B.php(`echo (int) $pdo->query("SELECT count(*) FROM media")->fetchColumn();`)), before, '↶ Annuler enlève les médias');
            assert.strictEqual(B.php(`echo (int) $pdo->query("SELECT count(*) FROM persons WHERE last_name='VALOMBRE'")->fetchColumn();`), '0', '↶ Annuler enlève la fiche créée');
            assert.ok(!fs.existsSync(path.join(B.tmp, 'media', fn)), '↶ Annuler enlève le fichier');
        });

        await t('B : doublons : après un import, le même colis montre « en double » et « Ne pas les reprendre » n’ajoute rien', async () => {
            const cid = JSON.parse(zipList(parts[0], 'colis.json')).id;
            const r = await api(pB, 'colis_import', {}, {colis_id: cid, keep: ['album:1'], dup: 'both', persons: {}});
            assert.ok(r.log_id, JSON.stringify(r));
            const n0 = Number(B.php(`echo (int) $pdo->query("SELECT count(*) FROM media")->fetchColumn();`));
            await pB.setInputFiles('[data-cl-open]', parts[0]);
            await pB.waitForFunction(() => /en double/.test(document.querySelector('dialog.cl-recv')?.textContent || ''), null, {timeout: 30000});
            assert.ok(await pB.$('dialog.cl-recv [data-cl-dup="skip"][aria-pressed="true"]'));
            assert.ok(/Déjà rangé le/.test(await pB.$eval('dialog.cl-recv', d => d.textContent)));
            await pB.click('dialog.cl-recv [data-cl-btn="keep"]');
            await pB.waitForFunction(() => [...document.querySelectorAll('.ui-toast')].some(x => /Colis rangé/.test(x.textContent)), null, {timeout: 60000});
            assert.strictEqual(Number(B.php(`echo (int) $pdo->query("SELECT count(*) FROM media")->fetchColumn();`)), n0, 'aucun doublon ajouté');
            await pB.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            const from = await api(pB, 'colis_from', {colis_id: cid});
            assert.ok(from.items.some(x => x.type === 'media'), '🧹 ce qui en vient');
            const rm = await api(pB, 'colis_remove_all', {}, {colis_id: cid});
            assert.ok(rm.undone > 0 && rm.can_reimport, JSON.stringify(rm));
            assert.strictEqual(B.php(`echo (int) $pdo->query("SELECT count(*) FROM media WHERE description LIKE '%reçu de%'")->fetchColumn();`), '0');
        });

        await t('🔒 mot de passe : demandé à l’ouverture, un faux est refusé, le bon ouvre', async () => {
            const b = await api(pa, 'colis_build', {}, {src: 'media:' + A.out.m[1], to: 'Paul', from: 'Marie', message: '', part: 0, password: 'Valombre-1902', opts: {}});
            assert.ok(b.token, JSON.stringify(b));
            let st; do { st = await api(pa, 'colis_step', {}, {token: b.token, password: 'Valombre-1902'}); } while (st.phase !== 'done');
            const href = `api.php?action=colis_dl&token=${b.token}&n=1`;
            const b64 = await pa.evaluate(async h => { const u = new Uint8Array(await (await fetch(h)).arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); }, href);
            const pw = path.join(outDir, 'secret.lcnda-colis'); fs.writeFileSync(pw, Buffer.from(b64, 'base64'));
            assert.ok(!/Mariage 1/.test(zipList(pw, 'LISEZ-MOI.html')), 'le LISEZ-MOI d’un colis protégé ne dit pas le contenu');
            await pB.setInputFiles('[data-cl-open]', pw);
            await pB.waitForSelector('[data-cl-pw]', {timeout: 30000});
            await pB.fill('[data-cl-pw]', 'mauvais'); await pB.click('dialog [data-cl-btn="ok"]');
            await pB.waitForFunction(() => /Mot de passe incorrect/.test([...document.querySelectorAll('dialog[open], .ui-toast')].map(d => d.textContent).join(' ')), null, {timeout: 20000}).catch(async e => { console.log('  vu :', await pB.evaluate(() => [...document.querySelectorAll('dialog[open], .ui-toast')].map(d => d.textContent).join(' | ').slice(0, 600))); throw e; });
            await pB.fill('[data-cl-pw]', 'Valombre-1902'); await pB.click('dialog [data-cl-btn="ok"]');
            await pB.waitForSelector('dialog.cl-recv', {timeout: 30000});
            assert.ok(/Toutes les parts sont là/.test(await pB.$eval('dialog.cl-recv', d => d.textContent)));
            await pB.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        });

        await t('Zip piégé (../, script) : refusé', async () => {
            const evil = path.join(outDir, 'piege.lcnda-colis');
            spawnSync(phpPath, ['-r', `$z = new ZipArchive(); $z->open($argv[1], ZipArchive::CREATE); $z->addFromString('../../evil.php', '<?php echo 1;'); $z->addFromString('colis.json', '{"format":"lcnda-colis","__proto__":{"x":1}}'); $z->close();`, evil]);
            const r = await pB.evaluate(async () => {
                const f = await (await fetch('data:application/octet-stream;base64,AA==')).blob(); return !!f; });
            assert.ok(r);
            await pB.setInputFiles('[data-cl-open]', evil);
            await pB.waitForFunction(() => [...document.querySelectorAll('.ui-toast')].some(x => /interdit|pas un colis/.test(x.textContent)), null, {timeout: 20000});
            assert.ok(!fs.existsSync(path.join(B.tmp, '..', 'evil.php')) && !fs.existsSync(path.join(root, 'evil.php')));
        });

        await t('Consultation : regarder seulement (pas de bouton Garder) ; le serveur refuse l’import et la liste', async () => {
            const kf = B.php('echo kiosk_path();'); fs.writeFileSync(kf, JSON.stringify({hash: 'essai', since: '2026-12-05'}));
            const ctxK = await newCtx(); const pk = await ctxK.newPage(); watch(pk);
            await pk.goto(B.base); await ready(pk);
            await pk.waitForFunction(() => document.body.classList.contains('is-kiosk'), null, {timeout: 20000});
            await pk.evaluate(() => { const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.id = 'kf'; i.hidden = true; document.body.appendChild(i); i.addEventListener('change', () => window.LCNDA_EXT.colis.openFiles(i.files)); });
            // une part avec une photo entière : selon le PHP, les photos d'essai pèsent plus ou moins, et la 2e part peut n'avoir qu'un morceau
            const entiere = parts.find(p => /f\/m\d+\.jpg(?!\.p)/.test(fs.readFileSync(p, 'latin1'))); assert.ok(entiere, 'une part avec une photo entière');
            await pk.setInputFiles('#kf', entiere);
            await pk.waitForSelector('dialog.cl-recv', {timeout: 30000});
            const txt = await pk.$eval('dialog.cl-recv', d => d.textContent);
            assert.ok(/Mode consultation/.test(txt) && /Il manque/.test(txt), txt.slice(0, 300));
            assert.ok(!(await pk.$('dialog.cl-recv [data-cl-btn="keep"]')), 'pas de « Garder » en consultation');
            assert.strictEqual(await pk.$eval('dialog.cl-recv [data-cl-code]', b => b.textContent.trim()), code, 'le code est recalculé dans la page');
            await pk.click('dialog.cl-recv [data-cl-btn="look"]');
            await pk.waitForSelector('dialog.cl-look .cl-cell img', {timeout: 30000});
            const imp = await api(pk, 'colis_import', {}, {colis_id: 'x', keep: []}); assert.ok(imp.error, 'import refusé');
            const it = await api(pk, 'colis_items', {src: 'album:1'}); assert.ok(it.error, 'liste refusée');
            const bd = await api(pk, 'colis_build', {}, {src: 'album:1'}); assert.ok(bd.error, 'fabrication refusée');
            fs.rmSync(kf, {force: true}); await ctxK.close();
        });

        await t('390 px, thème sombre : la fenêtre du colis et la réception ne débordent pas', async () => {
            const ctxS = await newCtx({viewport: {width: 390, height: 800}, colorScheme: 'dark'}); const ps = await ctxS.newPage(); watch(ps);
            await ps.goto(A.base); await ready(ps);
            await ps.evaluate(() => { try { document.documentElement.dataset.theme = 'dark'; } catch (_) {} window.LCNDA_EXT.colis.add('album', 1); });
            await ps.waitForSelector('dialog.cl-build [data-cl-g]', {timeout: 20000});
            await ps.click('[data-cl-liv]'); await ps.click('[data-cl-size="custom"]');
            await ps.evaluate(() => { const d = document.querySelector('dialog.cl-build [data-cl-adv]'); if (d) d.open = true; });
            await sleep(300);
            const over = await ps.evaluate(() => { const d = document.querySelector('dialog.cl-build'); const r = d.getBoundingClientRect(); const bad = [...d.querySelectorAll('*')].filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.right > r.right + 1 || b.left < r.left - 1); }).map(e => e.className || e.tagName).slice(0, 5); return {w: r.width, sw: document.documentElement.scrollWidth, inner: d.scrollWidth - d.clientWidth, bad}; });
            assert.ok(over.w <= 390 && over.sw <= 390 && over.inner <= 1 && !over.bad.length, JSON.stringify(over));
            await ctxS.close();
        });

        await t('Aucune erreur JavaScript, aucun dialogue du navigateur', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        await browser.close();
        A.proc.kill(); B.proc.kill();
        for (const d of [A.tmp, B.tmp, outDir]) { try { fs.rmSync(d, {recursive: true, force: true}); } catch (_) {} }
    }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
