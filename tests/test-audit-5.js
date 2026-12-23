'use strict';
/**
 * 🛟 Rien ne se perd, rien ne s'abîme :   node tests/test-audit-5.js
 * De vrais « php -S » sur des dossiers temporaires (jamais la vraie base), sans navigateur : sauvegarde complète et restauration fichier par
 * fichier, carnets chiffrés rouverts ailleurs, « ↶ Annuler » qui remet tout, fusions, arrêt brutal, base occupée, deux fenêtres, ancienne base.
 * Un seul bloc : node tests/test-audit-5.js <mot du titre>
 */
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), net = require('node:net'), crypto = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');
const APP = path.resolve(__dirname, '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-audit5-'));
const ONLY = process.argv[2] || '';
const INI = ['-d', 'upload_max_filesize=2G', '-d', 'post_max_size=2G', '-d', 'memory_limit=512M', '-d', 'max_execution_time=300'];
const alive = new Set();
process.on('exit', () => { for (const p of alive) { try { process.kill(-p.pid, 'SIGKILL'); } catch { } } fs.rmSync(TMP, { recursive: true, force: true }); });
let passed = 0, failed = 0;
async function step(name, fn) {
  if (ONLY && !name.toLowerCase().includes(ONLY.toLowerCase())) return;
  try { await fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { failed++; process.exitCode = 1; console.log('  ✗ ' + name + '\n      ' + (e && e.stack ? e.stack.split('\n').slice(0, 5).join('\n      ') : e)); }
}
const dir = n => { const d = fs.mkdtempSync(path.join(TMP, n + '-')); fs.mkdirSync(path.join(d, 'media')); return d; };
const env = (d, extra = {}) => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), LCNDA_KEYRING_KEY: '', ...extra });
/** du PHP lancé dans l'app sur le dossier d ; rend ce qu'il écrit */
const php = (d, code, args = [], extra = {}) => { const r = spawnSync('php', [...INI, '-r', code, ...args], { cwd: APP, encoding: 'utf8', env: env(d, extra), maxBuffer: 1 << 28 }); if (r.status !== 0) throw new Error((r.stderr || r.stdout).slice(0, 900)); return r.stdout; };
const q = (d, sql) => JSON.parse(php(d, `$c=new PDO('sqlite:'.$argv[1]);$c->setAttribute(PDO::ATTR_ERRMODE,PDO::ERRMODE_EXCEPTION);$c->exec('PRAGMA busy_timeout=5000');echo json_encode($c->query($argv[2])->fetchAll(PDO::FETCH_ASSOC),JSON_INVALID_UTF8_SUBSTITUTE);`, [path.join(d, 'genealogy.sqlite'), sql]));
/** une base neuve : Pierre MAZAUD (1) et Anne LACOMBE (2) décédés, Jeanne MAZAUD (3) vivante ; seed : du PHP avec $pdo ouvert */
function base(name, seed = '') {
  const d = dir(name);
  const out = php(d, `require 'lib/paths.php'; $p=new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p=null; require 'lib/bootstrap.php'; $pdo=db();
    $pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Pierre','MAZAUD','male','deceased'),('Anne','LACOMBE','female','deceased'),('Jeanne','MAZAUD','female','living')"); ${seed}; echo 'ok';`);
  assert.ok(out.endsWith('ok'), out);
  return d;
}
const freePort = () => new Promise((ok, ko) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); s.on('error', ko); });
async function serve(d, extra = {}, workers = 1) {
  const port = await freePort(), log = fs.openSync(path.join(d, 'php.log'), 'a');
  const p = spawn('php', [...INI, '-S', `127.0.0.1:${port}`, '-t', APP, path.join(APP, 'router.php')], { cwd: APP, env: env(d, { PHP_CLI_SERVER_WORKERS: String(workers), GENEALOGY_SESSION_DIR: path.join(d, 'sessions'), ...extra }), stdio: ['ignore', log, log], detached: true });
  alive.add(p);
  const url = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 200; i++) { try { if ((await fetch(url + '/__health')).ok) break; } catch { } await new Promise(r => setTimeout(r, 50)); }
  let cookie = '', csrf = '';
  const login = async () => { const h = await fetch(url + '/', { headers: cookie ? { cookie } : {} }); cookie = (h.headers.get('set-cookie') || cookie).split(';')[0]; const t = await h.text(); const m = t.match(/window\.INSTALL_CSRF = ("[^"]*")/) || t.match(/"csrf":("[^"]*")/); csrf = m ? JSON.parse(m[1]) : ''; return t; };
  await login();
  const read = async r => { const t = await r.text(); let data; try { data = JSON.parse(t); } catch { data = t; } return { status: r.status, data }; };
  const u = (action, params = {}) => { const x = new URL(url + '/api.php'); x.searchParams.set('action', action); for (const [k, v] of Object.entries(params)) x.searchParams.set(k, v); return x; };
  const raw = (action, params = {}, init = {}) => fetch(u(action, params), { ...init, headers: { 'X-CSRF-Token': csrf, cookie, ...(init.headers || {}) } });
  const post = async (action, body = {}, headers = {}) => read(await raw(action, {}, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) }));
  const get = async (action, params = {}) => read(await raw(action, params));
  const upload = async (action, file, name, fields = {}) => { const f = new FormData(); f.append('file', new Blob([fs.readFileSync(file)]), name); for (const [k, v] of Object.entries(fields)) f.append(k, v); f.append('csrf', csrf); return read(await raw(action, {}, { method: 'POST', body: f })); };
  const stop = (sig = 'SIGTERM') => new Promise(ok => { alive.delete(p); if (p.exitCode !== null || p.signalCode) return ok(); p.once('exit', ok); try { process.kill(-p.pid, sig); } catch { ok(); } });
  return { d, url, post, get, raw, upload, login, stop };
}
const withServer = async (d, fn, extra, workers) => { const s = await serve(d, extra, workers); try { return await fn(s); } finally { await s.stop(); } };
const tree = (root, d = root, o = {}) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) tree(root, p, o); else o[path.relative(root, p).split(path.sep).join('/')] = crypto.createHash('sha1').update(fs.readFileSync(p)).digest('hex'); } return o; };
const put = (d, rel, text) => { const f = path.join(d, 'media', rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };

(async () => {
  /* ═════════ sauvegarde complète et restauration ═════════ */
  // une sorte de fichier par outil qui range dans les médias (Lots, envoi, traitement de texte, livres, Ma musique, enquêtes, podcasts, musée, Compresser)
  const KINDS = ['photo.jpg', 'plan.png', 'acte.pdf', 'son.mp3', 'son.flac', 'film.mp4', 'table.xlsx', 'table.ods', 'table.csv', 'lettre.docx', 'lettre.odt', 'lettre.rtf', 'notes.md', 'notes.txt', 'page.html',
    ...['zip', '7z', 'tar', 'gz', 'bz2', 'xz', 'zst', 'lz4', 'lz', 'lzma', 'z', 'iso', 'cpio', 'warc'].map(e => 'archive.' + e),
    'livres/abc.epub', 'livres/abc.pdf', 'musique/aa/bb.opus', 'musique/aa/bb.oga', 'musique/pochettes/c.jpg', 'musee/1-reve.ogv', 'enquetes-fichiers/enq1-aa.eml', 'enquetes-fichiers/enq1-bb.txt', 'enquetes-audio/n.webm', 'podcasts/episodes/p.mp3'];
  for (const password of ['', 'motdepasse1']) {
    await step(`Sauvegarde complète${password ? ' protégée' : ''} : chaque fichier revient, et ce qui n’est pas repris est dit`, async () => {
      const a = base('a', `foreach (['photo.jpg'=>'image','table.xlsx'=>'document','lettre.docx'=>'document','archive.zip'=>'document'] as $f=>$t) { $pdo->prepare('INSERT INTO media(title,filename,media_type) VALUES(?,?,?)')->execute([$f,$f,$t]); }`);
      for (const k of KINDS) put(a, k, k + '-' + 'x'.repeat(200));
      put(a, 'piege.svg', '<svg/>'); put(a, 'piege.php.txt', '<?php'); put(a, 'piege.php', '<?php');
      const zip = path.join(a, 'sauvegarde.zip');
      await withServer(a, async s => { const r = await s.raw('export_full_backup', {}, password ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) } : {}); assert.equal(r.status, 200); fs.writeFileSync(zip, Buffer.from(await r.arrayBuffer())); });
      const b = dir('b');
      const r = await withServer(b, s => s.upload('import_package', zip, 'sauvegarde.zip', password ? { password } : {}));
      assert.equal(r.status, 200, JSON.stringify(r.data));
      const from = tree(path.join(a, 'media')), to = tree(path.join(b, 'media'));
      assert.deepEqual(KINDS.filter(k => !to[k] || to[k] !== from[k]), [], 'fichiers perdus');
      assert.deepEqual(Object.keys(to).filter(k => !KINDS.includes(k)), [], 'rien d’autre n’entre (ni .svg, ni .php, ni « .php.txt », ni le LISEZ-MOI)');
      assert.equal(r.data.stats.media_missing, 0);
      const w = (r.data.stats.warnings || []).join(' ');
      for (const n of ['piege.svg', 'piege.php', 'piege.php.txt']) assert.ok(w.includes(n), 'dit : ' + n + ' → ' + w);
    });
  }

  /* ═════════ carnets confidentiels, coins secrets, « Préparer l’après » ═════════ */
  await step('Carnets chiffrés : la sauvegarde les garde, l’autre ordinateur le dit, et rien n’y écrase leur contenu', async () => {
    const a = base('ca'), zip = path.join(a, 'sauvegarde.zip'), id = {};
    await withServer(a, async s => {
      const w = async b => { const r = await s.post('carnets_vie_write', b); assert.equal(r.status, 200, JSON.stringify(r.data)); return r.data.result; };
      id.journal = (await w({ op: 'save', carnet: 'journal', kind: 'ent', title: 'Jour de pluie', date: '2026-12-01', data: { text: 'Un mot à moi' } })).id;
      id.rappel = (await w({ op: 'save', carnet: 'aidant', kind: 'rem', title: 'Rendez-vous', date: '2026-12-24', data: { every_months: 1 } })).id;
      id.coin = (await w({ op: 'save', carnet: 'peche', kind: 'rec', title: 'Le coin aux cèpes', data: { t: 'coin' }, spot: { lat: 45.123456, lon: 3.654321 } })).id;
      assert.equal((await s.post('gia_write', { op: 'page_save', kind: 'funeral', data: { mode: 'cremation', place: 'Le Puy' } })).status, 200);
      const st = await s.get('autobackup_status'); assert.equal(st.data.sealed, 4, 'la page des sauvegardes sait qu’il y a 4 éléments chiffrés');
      fs.writeFileSync(zip, Buffer.from(await (await s.raw('export_full_backup')).arrayBuffer()));
    });
    const sealed = d => JSON.stringify([q(d, `SELECT id, sealed, spot FROM cv_items ORDER BY id`), q(d, `SELECT kind, sealed FROM gia_pages WHERE kind='funeral'`)]);
    const b = dir('cb');
    await withServer(b, async s => {
      const r = await s.upload('import_package', zip, 'sauvegarde.zip'); assert.equal(r.status, 200);
      assert.equal(r.data.stats.sealed_unreadable, 4); assert.ok(/chiffrés/.test(r.data.stats.warnings.join(' ')), 'dit à l’ouverture');
      await s.login();
      const before = sealed(b); assert.equal(before, sealed(a), 'les textes chiffrés sont dans la sauvegarde, tels quels');
      const j = (await s.get('carnets_vie', { op: 'all', carnet: 'journal' })).data.items[0]; assert.equal(j.unreadable, true); assert.equal(j.title, '');
      for (const body of [{ op: 'save', id: id.journal, title: '', data: {} }, { op: 'done', id: id.rappel, done: true }]) { const x = await s.post('carnets_vie_write', body); assert.equal(x.status, 422, JSON.stringify(x.data)); assert.match(x.data.error, /autre ordinateur/); }
      const sp = await s.get('carnets_vie', { op: 'spot', id: id.coin }); assert.match(String(sp.data.error), /autre ordinateur/, 'pas « Aucune position gardée »');
      // une page réécrite ici : « ↶ Annuler » remet le texte chiffré d’origine, et sans ↶ il reste gardé à part
      const p = await s.post('gia_write', { op: 'page_save', kind: 'funeral', data: { mode: 'inhumation' } }); assert.equal(p.status, 200);
      assert.equal(q(b, `SELECT count(*) n FROM gia_pages WHERE kind LIKE 'garde:%'`)[0].n, 1);
      const back = await s.post('gia_write', { op: 'page_save', kind: 'funeral', data: p.data.result.prev }); assert.equal(back.status, 200, JSON.stringify(back.data));
      assert.equal(sealed(b), before, 'tout est comme avant');
    });
    // la clé d’origine retrouvée : tout se relit
    fs.copyFileSync(path.join(a, '.mes-cles.key'), path.join(b, '.mes-cles.key'));
    await withServer(b, async s => {
      assert.equal((await s.get('carnets_vie', { op: 'all', carnet: 'journal' })).data.items[0].data.text, 'Un mot à moi');
      assert.equal((await s.get('gia', { op: 'page', kind: 'funeral' })).data.data.place, 'Le Puy');
    });
  });
  await step('Coin secret : « ↶ Annuler » remet la position d’avant (déplacée, enlevée, ajoutée)', async () => {
    await withServer(base('spot'), async s => {
      const w = async b => { const r = await s.post('carnets_vie_write', b); assert.equal(r.status, 200, JSON.stringify(r.data)); return r.data.result; };
      const at = async id => (await s.get('carnets_vie', { op: 'spot', id })).data.spot;
      const one = { lat: 45.123456, lon: 3.654321 };
      const { id } = await w({ op: 'save', carnet: 'peche', kind: 'rec', title: 'Le coin', data: { t: 'coin' }, spot: one });
      for (const spot of [{ lat: 1, lon: 1 }, null]) { const r = await w({ op: 'save', id, title: 'Le coin', data: { t: 'coin' }, spot }); assert.ok(!JSON.stringify(r).includes('45.12'), 'la position n’est jamais en clair dans la réponse'); await w({ op: 'save', id, ...r.prev }); assert.deepEqual(await at(id), one); }
      const two = await w({ op: 'save', carnet: 'peche', kind: 'rec', title: 'Sans position', data: { t: 'coin' } });
      const r = await w({ op: 'save', id: two.id, title: 'Sans position', data: { t: 'coin' }, spot: one }); await w({ op: 'save', id: two.id, ...r.prev }); assert.equal(await at(two.id), null);
      const t = await w({ op: 'save', id, title: 'Autre nom', data: { t: 'coin' } }); assert.equal(t.prev.spot_was, undefined); assert.deepEqual(await at(id), one, 'un titre changé ne touche pas à la position');
    });
  });
  await step('Clé locale : créée une seule fois, même par des écritures en même temps', async () => {
    // huit programmes chiffrent au même instant dans un dossier neuf, trente fois de suite : la première écriture crée la clé
    const d = dir('cle'), go = Date.now() / 1000 + 0.8, N = 8, R = 30, lib = path.join(d, 'mes_cles.php');
    const src = fs.readFileSync(path.join(APP, 'lib/mes_cles.php'), 'utf8'), own = src.replace(/function mes_cles_keyfile\(\): string \{.*\}/, "function mes_cles_keyfile(): string { return $GLOBALS['dossier'] . '/.mes-cles.key'; }");
    assert.notEqual(own, src); fs.writeFileSync(lib, own);
    const head = `function i18n_t($t,$v=[]){return $t;} require $argv[1]; $k=fn($r)=>dirname($argv[1]).'/k'.$r; `;
    const outs = await Promise.all(Array.from({ length: N }, () => new Promise(ok => { const p = spawn('php', ['-r', head + `for($r=0;$r<${R};$r++){ $GLOBALS['dossier']=$k($r); @mkdir($k($r)); while(microtime(true)<(float)$argv[2]+$r*0.02){} echo mes_cles_seal('x','secret'),"\\n"; }`, lib, String(go)], { cwd: APP, env: env(d) }); let o = ''; p.stdout.on('data', c => { o += c; }); p.stderr.on('data', c => { o += c; }); p.on('close', () => ok(o.trim().split('\n'))); })));
    outs.forEach(o => assert.equal(o.length, R, o.join('|').slice(0, 300)));
    const bad = Number(php(d, head + `$b=0; foreach(json_decode($argv[2],true) as $o) foreach($o as $r=>$s){ $GLOBALS['dossier']=$k($r); if(mes_cles_open('x',$s)!=='secret') $b++; } echo $b;`, [lib, JSON.stringify(outs)]));
    assert.equal(bad, 0, `${bad} textes chiffrés avec une clé perdue`);
  });

  /* ═════════ sauvegarde automatique ═════════ */
  const autoset = (d, s) => fs.writeFileSync(path.join(d, 'sauvegarde-auto.json'), JSON.stringify(s));
  const auto = (d, kind = 'auto', extra = {}, ini = []) => { const code = `require 'lib/bootstrap.php'; foreach(['backup','verrou','sync_dossier','sauvegarde_auto'] as $f) require_once 'lib/'.$f.'.php'; echo json_encode(sa_run($argv[1],$argv[1]==='manual'),JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE);`; const r = spawnSync('php', [...INI, ...ini, '-r', code, kind], { cwd: APP, encoding: 'utf8', env: env(d, { GENEALOGY_TEST: '1', ...extra }) }); assert.equal(r.status, 0, r.stderr || r.stdout); return JSON.parse(r.stdout); };
  const copies = d => (fs.existsSync(d) ? fs.readdirSync(d) : []).filter(f => /^genealogie-backup-.*\.(db|zip)$/.test(f)).sort();
  const change = (d, v) => php(d, `$c=new PDO('sqlite:'.$argv[1]);$c->prepare('UPDATE persons SET occupation=? WHERE id=1')->execute([$argv[2]]);`, [path.join(d, 'genealogy.sqlite'), v]);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  await step('Sauvegarde automatique : un nouveau dossier reçoit sa copie, même si la base n’a pas changé', async () => {
    const d = base('sa'), usb = dir('cle');
    autoset(d, { freq: 'day', dir: '', keep: 5 }); auto(d); assert.equal(copies(path.join(d, 'backups')).length, 1);
    autoset(d, { freq: 'day', dir: usb, keep: 5 }); auto(d); assert.equal(copies(usb).length, 1, 'la clé a sa copie');
  });
  await step('Sauvegarde automatique : un média qui ne se recopie pas est dit, jamais « tout va bien »', async () => {
    const d = base('sm'), usb = dir('cle'); for (const n of ['a.jpg', 'b.jpg']) put(d, n, n.repeat(50));
    fs.mkdirSync(path.join(usb, 'media', 'b.jpg'), { recursive: true }); fs.writeFileSync(path.join(usb, 'media', 'b.jpg', 'x'), 'x'); // la place est prise : la copie de b.jpg échoue
    autoset(d, { freq: 'day', dir: usb, keep: 5, media: true }); const r = auto(d);
    assert.equal(copies(usb).length, 1, 'la base, elle, est copiée'); assert.ok(fs.existsSync(path.join(usb, 'media', 'a.jpg')));
    assert.ok(/b\.jpg/.test(JSON.stringify(r)), JSON.stringify(r).slice(0, 400)); assert.notEqual(r.ok, true, 'pas « ok »');
  });
  await step('Sauvegarde automatique : disque plein, aucun morceau laissé et une phrase lisible', async () => {
    const d = base('sp'), code = `require 'lib/bootstrap.php'; foreach(['backup','verrou','sync_dossier','sauvegarde_auto'] as $f) require_once 'lib/'.$f.'.php'; echo json_encode(sa_run('manual',true),JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE);`;
    auto(d, 'manual'); const n = copies(path.join(d, 'backups')).length; // une première fois : tables à la demande créées
    const r = spawnSync('bash', ['-c', `trap '' XFSZ; ulimit -f 400; exec php -r "$1"`, 'x', code], { cwd: APP, encoding: 'utf8', env: env(d, { GENEALOGY_TEST: '1' }) }); // aucun fichier de plus de 400 blocs
    assert.ok(!/SQLSTATE/.test(r.stdout), r.stdout.slice(0, 400)); assert.ok(!/"ok":true/.test(r.stdout), r.stdout.slice(0, 300));
    assert.deepEqual(fs.readdirSync(path.join(d, 'backups')).filter(f => /part|tmp|journal/.test(f)), []); assert.equal(copies(path.join(d, 'backups')).length, n);
  });
  await step('Sauvegarde automatique : deux ordinateurs dans le même dossier, chacun garde ses copies ; celles faites à la main restent', async () => {
    const a = base('A'), b = base('B', `$pdo->exec("UPDATE persons SET last_name='DURAND'");`), nas = dir('nas');
    for (const x of [a, b]) autoset(x, { freq: 'day', dir: nas, keep: 2 });
    for (let i = 0; i < 2; i++) { change(a, 'a' + i); auto(a, 'auto', { GENEALOGY_MACHINE_NAME: 'A' }); await wait(1100); }
    const mine = copies(nas); assert.equal(mine.length, 2);
    for (let i = 0; i < 3; i++) { change(b, 'b' + i); auto(b, 'auto', { GENEALOGY_MACHINE_NAME: 'B' }); await wait(1100); }
    assert.deepEqual(mine.filter(f => !copies(nas).includes(f)), [], 'les copies de A sont toujours là'); assert.equal(copies(nas).length, 4, 'B garde les 2 siennes');
    const d = base('main'); autoset(d, { freq: 'day', dir: '', keep: 2 }); auto(d, 'manual'); const [m] = copies(path.join(d, 'backups')); await wait(1100);
    for (let i = 0; i < 3; i++) { change(d, 'c' + i); auto(d); await wait(1100); }
    const left = copies(path.join(d, 'backups')); assert.ok(left.includes(m), 'la copie faite à la main'); assert.equal(left.length, 3);
  });
  await step('« Copie hors de cet ordinateur » : les sous-dossiers de médias suivent ; une copie ratée n’est jamais annoncée faite', async () => {
    const d = base('off'), cle = dir('cle'); fs.rmdirSync(path.join(cle, 'media')); put(d, 'a.jpg', 'aaaa'); put(d, 'lots/a/b.pdf', 'bbbb');
    await withServer(d, async s => {
      await s.post('save_offsite_settings', { dirs: [{ path: cle }], warn_days: 30 });
      const r = await s.post('offsite_copy_now', { with_media: 1 }); assert.equal(r.status, 200); assert.deepEqual(r.data.errors, []);
      assert.ok(Object.keys(tree(cle)).some(f => f.endsWith('lots/a/b.pdf')), Object.keys(tree(cle)).join(' '));
      const bad = dir('mauvaise'); fs.rmdirSync(path.join(bad, 'media')); fs.writeFileSync(path.join(bad, 'media'), 'un fichier à la place du dossier');
      await s.post('save_offsite_settings', { dirs: [{ path: bad }], warn_days: 30 }); const x = await s.post('offsite_copy_now', { with_media: 1 });
      assert.ok((x.data.errors || []).length > 0, JSON.stringify(x.data).slice(0, 300)); assert.deepEqual(fs.readdirSync(bad).filter(f => /part|tmp/.test(f)), []);
      for (const f of fs.readdirSync(bad).filter(f => /\.db$/.test(f))) assert.ok(fs.statSync(path.join(bad, f)).size > 0, 'pas de fichier vide');
    });
  });
  await step('« Copie de la base » : les copies faites avant une restauration, une fusion ou une mise à jour ne sont jamais effacées', async () => {
    const d = base('garde'), b = path.join(d, 'backups'); fs.mkdirSync(b, { recursive: true });
    const keep = ['avant-restauration', 'avant-traitement', 'avant-deplacement-dossier', 'avant-archivage-dossier', 'avant-fusion', 'migration-v100-v115'].map((n, i) => { const f = `genealogie-backup-2026010${i + 1}-000000-ab-${n}.db`; fs.copyFileSync(path.join(d, 'genealogy.sqlite'), path.join(b, f)); fs.utimesSync(path.join(b, f), 1767225600 + i, 1767225600 + i); return f; });
    await withServer(d, async s => { for (let i = 0; i < 3; i++) { const r = await s.post('backup_sqlite', { dir: '', max_files: 2, mode: 'manual' }); assert.equal(r.status, 200); await wait(1050); } });
    assert.deepEqual(keep.filter(f => !fs.existsSync(path.join(b, f))), []);
  });
  await step('« Revenir à cette copie » : le dernier geste refusé par le système laisse la base d’avant ; base abîmée, on y revient quand même', async () => {
    const d = base('rev'), db = path.join(d, 'genealogy.sqlite'), name = 'genealogie-backup-20260101-000000-aaaa-manual.db';
    php(d, `require 'lib/bootstrap.php'; @mkdir(DATA_DIR.'/backups'); db()->exec('VACUUM INTO '.db()->quote(DATA_DIR.'/backups/'.$argv[1])); db()->exec("INSERT INTO persons(first_name,last_name) VALUES('Rose','DURAND')");`, [name]);
    // rename() refusé la première fois (antivirus, dossier synchronisé) : PHP permet de remplacer une fonction désactivée
    const code = `$GLOBALS['n']=0; function rename($a,$b){ if(++$GLOBALS['n']===(int)$GLOBALS['argv'][2]) return false; return @copy($a,$b) && unlink($a); } require 'lib/bootstrap.php'; foreach(['backup','verrou','sync_dossier','sauvegarde_auto'] as $f) require_once 'lib/'.$f.'.php'; sa_restore(['name'=>$argv[1]]);`;
    for (const k of ['1', '2', '3']) { spawnSync('php', [...INI, '-d', 'disable_functions=rename', '-r', code, name, k], { cwd: APP, encoding: 'utf8', env: env(d) }); assert.ok(fs.existsSync(db), 'la base existe toujours (' + k + ')'); assert.ok([3, 4].includes(q(d, 'SELECT count(*) n FROM persons')[0].n)); }
    for (const x of ['-wal', '-shm']) fs.rmSync(db + x, { force: true });
    fs.writeFileSync(db, Buffer.alloc(8192, 0xAB)); // la base ne se lit plus du tout
    await withServer(d, async s => {
      const page = await s.login(); assert.ok(page.includes('heritage-sauvegarde.js'), 'l’app s’ouvre (et pas l’écran d’installation)');
      const st = await s.get('autobackup_status'); assert.equal(st.status, 200); assert.ok(JSON.stringify(st.data.copies).includes(name), 'la copie est proposée');
      const e = await s.get('bootstrap'); assert.ok(e.status >= 400 && !/SQLSTATE/.test(JSON.stringify(e.data)), JSON.stringify(e.data).slice(0, 200));
      const r = await s.post('autobackup_restore', { name }); assert.equal(r.status, 200, JSON.stringify(r.data)); await s.login(); assert.equal((await s.get('bootstrap')).status, 200);
    });
    assert.equal(q(d, 'SELECT count(*) n FROM persons')[0].n, 3); assert.ok(fs.readdirSync(path.join(d, 'backups')).some(f => fs.statSync(path.join(d, 'backups', f)).size === 8192), 'le fichier abîmé est mis de côté');
  });
  await step('Mise à jour de la base coupée pendant sa copie de sécurité : la copie gardée est entière', async () => {
    const d = base('maj', `$s=$pdo->prepare("INSERT INTO notes(entity_type,entity_id,title,body) VALUES('person',1,?,?)"); for($i=0;$i<300;$i++)$s->execute(["note $i", str_repeat("texte $i ", 300)]);`), b = path.join(d, 'backups');
    php(d, `$c=new PDO('sqlite:'.$argv[1]);$c->exec('PRAGMA user_version=114');`, [path.join(d, 'genealogy.sqlite')]);
    // un reste d'une copie coupée net, sous le nom d'une copie en cours : il ne passe jamais pour une bonne copie
    const r = spawnSync('bash', ['-c', `trap '' XFSZ; ulimit -f 1200; exec php -r "$1"`, 'x', `require 'lib/bootstrap.php'; db();`], { cwd: APP, encoding: 'utf8', env: env(d) }); assert.notEqual(r.stdout.includes('ouverte'), true);
    for (const f of fs.existsSync(b) ? fs.readdirSync(b).filter(f => /\.db$/.test(f)) : []) assert.equal(php(d, `$c=new PDO('sqlite:'.$argv[1]);echo $c->query('PRAGMA quick_check')->fetchColumn(),$c->query('SELECT count(*) FROM notes')->fetchColumn();`, [path.join(b, f)]), 'ok300', f);
    php(d, `require 'lib/bootstrap.php'; db();`); const good = fs.readdirSync(b).filter(f => /migration.*\.db$/.test(f)); assert.ok(good.length >= 1);
    for (const f of good) assert.equal(php(d, `$c=new PDO('sqlite:'.$argv[1]);echo $c->query('PRAGMA quick_check')->fetchColumn(),$c->query('SELECT count(*) FROM notes')->fetchColumn();`, [path.join(b, f)]), 'ok300', f);
    assert.equal(q(d, 'SELECT count(*) n FROM notes')[0].n, 300);
  });

  /* ═════════ tout ce qui désigne une fiche : fusion, suppression, « ↶ Annuler » (tests/liens-partout.php met une ligne dans chaque table qui le peut) ═════════ */
  const tool = (...a) => { const r = spawnSync('php', [path.join(__dirname, 'liens-partout.php'), ...a.map(String)], { encoding: 'utf8', maxBuffer: 1 << 28 }); assert.equal(r.status, 0, (r.stderr || r.stdout).slice(0, 600)); return JSON.parse(r.stdout); };
  const full = (name, kind, id = 2, table = '', more = '') => { // une base où (kind, id) est désigné partout ; {d, db, photo(), diff(a, b), refs()}
    const d = base(name, `$t=(int)$pdo->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT' LIMIT 1")->fetchColumn(); $pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Louis','DURAND','male','deceased'),('Marie','DURAND','female','deceased')");
      $pdo->exec("INSERT INTO places(name) VALUES('Durand-le-Bourg'),('Valombre')"); $pdo->exec("INSERT INTO sources(title) VALUES('Registre A'),('Registre B')"); $pdo->exec("INSERT INTO media(title,filename) VALUES('Photo A','a.jpg'),('Photo B','b.jpg')");
      $pdo->exec("INSERT INTO families(partner1_id,partner2_id) VALUES(4,NULL),(NULL,5)"); $pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,5)"); $pdo->exec("INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES('person',1,$t,'1850',1850),('person',2,$t,'1852',1852)");
      $pdo->exec("INSERT INTO notes(entity_type,entity_id,title,body) VALUES('person',1,'Note A','a'),('person',2,'Note B','b')"); ${more}`);
    const db = path.join(d, 'genealogy.sqlite'), r = tool('remplir', db, kind, id, ...(table ? [table] : [])); let n = 0;
    assert.ok(r.lignes >= 1, JSON.stringify(r).slice(0, 300));
    return { d, db, lines: r.lignes, x: sql => php(d, `$c=new PDO('sqlite:'.$argv[1]);$c->setAttribute(PDO::ATTR_ERRMODE,PDO::ERRMODE_EXCEPTION);$c->exec($argv[2]);`, [db, sql]), photo: () => { const f = path.join(d, `photo-${++n}.json`); tool('photo', db, f); return f; }, diff: (a, b) => tool('diff', a, b), refs: (k = kind, i = id) => tool('refs', db, k, i).filter(x => !/^hive_swarms\.|_undo[.(]/.test(x)) }; // (un essaim a un « enfant » qui est une ruche ; les ↶ gardent l'histoire)
  };
  const same = (b, a, z, why) => { const o = b.diff(a, z); assert.deepEqual(o, [], `${why} : ${o.length} différence(s)`); };
  await step('Fusion de deux personnes : tout ce qui désignait la seconde désigne la première, et ses renseignements ne se perdent pas', async () => {
    const b = full('fp', 'person'); assert.ok(b.lines > 120, b.lines + ' liens essayés');
    b.x(`UPDATE persons SET occupation='meunier', nationality='française', eye_color='bleus', portrait_media_id=1, familysearch_id='ABCD-123', reference_number='R7' WHERE id=2; UPDATE persons SET occupation='', reference_number='R1' WHERE id=1`);
    b.x(`INSERT INTO media(title,filename) VALUES('Livret militaire','l.jpg'); INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(3,'military',2)`);
    await withServer(b.d, async s => { const r = await s.post('merge_people', { target_id: 1, source_id: 2 }); assert.equal(r.status, 200, JSON.stringify(r.data)); });
    assert.deepEqual(b.refs(), [], 'rien ne désigne plus la fiche partie');
    const p = q(b.d, 'SELECT * FROM persons WHERE id=1')[0]; assert.deepEqual([p.occupation, p.nationality, p.eye_color, p.portrait_media_id, p.familysearch_id, p.reference_number], ['meunier', 'française', 'bleus', 1, 'ABCD-123', 'R1']);
    assert.ok(q(b.d, `SELECT group_concat(COALESCE(title,'')||' '||COALESCE(body,''),' ') AS t FROM notes WHERE entity_type='person' AND entity_id=1`)[0].t.includes('R7'), 'la référence de l’autre, différente, est gardée dans une note');
    assert.deepEqual(q(b.d, `SELECT entity_id FROM media_links WHERE entity_type='military' AND media_id=3`), [{ entity_id: 1 }], 'les papiers du dossier militaire suivent');
  });
  await step('Fusion de deux personnes mariées à la même : les deux couples se fondent, étiquettes et événements compris', async () => {
    const d = base('fc', `$m=(int)$pdo->query("SELECT id FROM event_types WHERE gedcom_tag='MARR' LIMIT 1")->fetchColumn(); $pdo->exec("INSERT INTO persons(first_name,last_name,gender) VALUES('Louis','DURAND','male'),('Louis','DURAND','male'),('Marie','LACOMBE','female')");
      $pdo->exec("INSERT INTO families(partner1_id,partner2_id) VALUES(4,6),(5,6)"); $pdo->exec("INSERT INTO events(scope,family_id,event_type_id,date_text,year) VALUES('family',2,$m,'1850',1850)"); $pdo->exec("INSERT INTO labels(name) VALUES('À voir')"); $pdo->exec("INSERT INTO label_links(label_id,entity_type,entity_id) VALUES(1,'family',2)"); $pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(2,3)");`);
    await withServer(d, async s => assert.equal((await s.post('merge_people', { target_id: 4, source_id: 5 })).status, 200));
    assert.deepEqual(q(d, 'SELECT id FROM families'), [{ id: 1 }]); assert.deepEqual(q(d, `SELECT entity_id FROM label_links WHERE entity_type='family'`), [{ entity_id: 1 }]);
    assert.deepEqual(q(d, 'SELECT family_id FROM events'), [{ family_id: 1 }]); assert.deepEqual(q(d, 'SELECT family_id FROM family_children'), [{ family_id: 1 }]);
  });
  await step('Personne supprimée puis « ↺ Restaurer » : chaque lien, dans chaque table, revient', async () => {
    const b = full('sp', 'person');
    b.x(`UPDATE pets SET data_json='{"name":"Anne LACOMBE","sex":"F","birth_date":"1852","deceased":true}' WHERE person_id=2`); // sa fiche d'animal, déjà d'accord avec la fiche
    await withServer(b.d, async s => {
      await s.get('bootstrap'); const a = b.photo(); assert.equal((await s.post('delete_person', { id: 2 })).status, 200); assert.ok(b.diff(a, b.photo()).length > 20);
      const r = await s.post('restore_change', { id: q(b.d, `SELECT max(id) n FROM change_log WHERE action='delete' AND entity_type='person'`)[0].n }); assert.equal(r.status, 200, JSON.stringify(r.data)); same(b, a, b.photo(), 'personne');
    });
  });
  for (const [kind, del, body, title] of [['event', 'delete_event', { id: 2 }, 'Événement'], ['note', 'delete_note', { id: 2 }, 'Note'], ['source', 'delete_source', { id: 2, link_id: 0 }, 'Source'], ['media', 'delete_media', { media_id: 2 }, 'Photo']]) {
    await step(`${title} : supprimé puis « ↶ Annuler », chaque lien, dans chaque table, revient`, async () => {
      const b = full('s' + kind, kind);
      await withServer(b.d, async s => {
        await s.get('bootstrap'); const a = b.photo(); const x = await s.post(del, body); assert.equal(x.status, 200, JSON.stringify(x.data));
        const r = await s.post('restore_last_delete', { entity_type: kind, entity_id: 2 }); assert.equal(r.status, 200, JSON.stringify(r.data)); same(b, a, b.photo(), title);
      });
    });
  }
  for (const [title, kind, go, back] of [
    ['📍 Lieux en double', 'place', s => s.post('ld_merge', { from: 2, to: 1, group: 'x' }), (s, r) => s.post('ld_undo', { id: r.undo_id })],
    ['📍 « Remplacer un lieu » en le supprimant', 'place', s => s.post('ro_place_replace_apply', { from: 2, to: 1, delete_from: 1 }), (s, r) => s.post('ro_undo', { id: r.undo_id })],
    ['📍 « Traitement en lot »', 'place', s => s.post('rt_batch_apply', { def: { who: 'all', steps: [{ op: 'place_merge', params: {} }] }, skip: [] }), (s, r) => s.post('rt_undo', { id: r.undo_id })],
    ['📚 Sources en double', 'source', s => s.post('listes_plus_write', { op: 'source_merge', target: 1, others: [2] }), (s, r) => s.post('listes_plus_write', { op: 'source_unmerge', change_id: r.change_id })]]) {
    await step(`${title} : tout ce qui désignait l’élément écarté suit, et « ↶ Annuler » remet tout`, async () => {
      const b = full('fu', kind);
      if (kind === 'place') { b.x(`UPDATE places SET name='Valombre', county='Cher', country='France' WHERE id IN (1,2); UPDATE places SET latitude=47.1, longitude=2.4, description='Le vieux moulin' WHERE id=2; UPDATE places SET latitude=NULL, longitude=NULL, description='' WHERE id=1; INSERT INTO events(scope,person_id,event_type_id,place_id) VALUES('person',1,1,1),('person',1,1,1),('person',1,1,1),('person',1,1,1),('person',1,1,1),('person',1,1,1)`); }
      await withServer(b.d, async s => {
        await s.get('bootstrap'); const a = b.photo(), r = await go(s); assert.equal(r.status, 200, JSON.stringify(r.data));
        assert.equal(q(b.d, `SELECT count(*) n FROM ${kind}s WHERE id=2`)[0].n, 0); assert.deepEqual(b.refs(), [], 'rien ne désigne plus l’élément écarté');
        const u = await back(s, r.data.result || r.data); assert.equal(u.status, 200, JSON.stringify(u.data)); same(b, a, b.photo(), title);
      });
    });
  }
  await step('🖼 Photos en double : liens, albums, portrait et textes suivent la photo gardée, et « ↶ Annuler » remet tout', async () => {
    const b = full('im', 'media'); for (const f of ['a.jpg', 'b.jpg']) put(b.d, f, f);
    b.x(`UPDATE media SET transcription='Texte lu', description='Le moulin', date_text='1850' WHERE id=2; UPDATE media SET transcription='', description='', date_text='' WHERE id=1`);
    await withServer(b.d, async s => {
      await s.get('bootstrap'); await s.post('image_dup_undo', { token: '0'.repeat(24) }); const a = b.photo();
      const r = await s.post('image_dup_merge', { keep: 1, others: [2], mode: 'trash' }); assert.equal(r.status, 200, JSON.stringify(r.data));
      const m = q(b.d, 'SELECT transcription, description, date_text FROM media WHERE id=1')[0]; assert.deepEqual(m, { transcription: 'Texte lu', description: 'Le moulin', date_text: '1850' });
      const left = b.refs().filter(x => !/^(cplus_keeps|l9a_keeps|mr_keeps|phone_inbox|colis_|face_|gia_fp|retouch_projects|tc_media_meta)/.test(x)); // reçus d'arrivée, visages et retouches : ils décrivent le fichier écarté, ils restent avec lui
      assert.deepEqual(left, []);
      const u = await s.post('image_dup_undo', { token: (r.data.result || r.data).token }); assert.equal(u.status, 200, JSON.stringify(u.data)); b.x('DELETE FROM image_dup_merges'); same(b, a, b.photo(), 'photos'); // (le reçu de la fusion, lui, est gardé)
    });
  });

  console.log(`\n${passed} réussis, ${failed} ratés`);
})().catch(e => { console.error(e); process.exitCode = 1; });
