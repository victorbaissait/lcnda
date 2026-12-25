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
      assert.equal((await s.get('autobackup_status')).data.sealed, 0, 'aucun ne se relit ici : la page des sauvegardes ne dit pas « ils ne se relisent qu’ici »'); assert.equal((await s.get('inat3', { op: 'lan' })).data.sealed, 0, 'l’envoi vers un autre ordinateur non plus');
      const j = (await s.get('carnets_vie', { op: 'all', carnet: 'journal' })).data.items[0]; assert.equal(j.unreadable, true); assert.equal(j.title, '');
      for (const body of [{ op: 'save', id: id.journal, title: '', data: {} }, { op: 'done', id: id.rappel, done: true }]) { const x = await s.post('carnets_vie_write', body); assert.equal(x.status, 422, JSON.stringify(x.data)); assert.match(x.data.error, /autre ordinateur/); }
      const sp = await s.get('carnets_vie', { op: 'spot', id: id.coin }); assert.match(String(sp.data.error), /autre ordinateur/, 'pas « Aucune position gardée »');
      // une position chiffrée là-bas n'est jamais remplacée ni enlevée ici ; le reste de la fiche se corrige, et « ↶ Annuler » la laisse intacte
      for (const spot of [{ lat: 45.5, lon: 3.5 }, null]) { const mv = await s.post('carnets_vie_write', { op: 'save', id: id.coin, title: 'Le coin aux cèpes', data: { t: 'coin' }, spot }); assert.equal(mv.status, 422, JSON.stringify(mv.data)); assert.match(mv.data.error, /autre ordinateur.*ajoute un nouveau coin/); assert.equal(sealed(b), before); }
      const mv = await s.post('carnets_vie_write', { op: 'save', id: id.coin, title: 'Le coin aux girolles', data: { t: 'coin' } }); assert.equal(mv.status, 200, JSON.stringify(mv.data)); assert.equal(sealed(b), before, 'corriger le nom ne touche pas à la position');
      const un = await s.post('carnets_vie_write', { op: 'save', id: id.coin, ...mv.data.result.prev }); assert.equal(un.status, 200); assert.equal(sealed(b), before);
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
      assert.equal((await s.get('gia', { op: 'page', kind: 'funeral' })).data.data.place, 'Le Puy'); assert.equal((await s.get('autobackup_status')).data.sealed, 4);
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
    assert.equal(q(d, 'SELECT count(*) n FROM persons')[0].n, 3);
    const aside = path.join(d, 'bases-abimees'); assert.ok(fs.readdirSync(aside).some(f => fs.readFileSync(path.join(aside, f, 'genealogy.sqlite')).equals(Buffer.alloc(8192, 0xAB))), 'le fichier abîmé est mis de côté, à l’octet près');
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
  await step('Fusion de deux fiches de résistant : les dates, la reconnaissance et la référence différentes sont gardées dans la note', async () => {
    const d = base('fr', `$pdo->exec("INSERT INTO persons(first_name,last_name,gender) VALUES('Louis','DURAND','male'),('Louis','DURAND','male')"); $c='INSERT INTO resistance_profiles(person_id,nom_de_guerre,joined,left_date,recognition,file_ref) VALUES(?,?,?,?,?,?)';
      $pdo->prepare($c)->execute([4,'Merle','1942','1944','CVR','GR 16 P 1']); $pdo->prepare($c)->execute([5,'Merle','juin 1941','septembre 1944','Médaille de la Résistance','GR 16 P 200']);`);
    await withServer(d, async s => assert.equal((await s.post('merge_people', { target_id: 4, source_id: 5 })).status, 200));
    const kept = q(d, 'SELECT body FROM notes WHERE entity_id=4').map(n => n.body).join(' '); for (const x of ['juin 1941', 'septembre 1944', 'Médaille de la Résistance', 'GR 16 P 200']) assert.ok(kept.includes(x), x + ' : perdu');
    assert.equal(q(d, 'SELECT joined FROM resistance_profiles WHERE person_id=4')[0].joined, '1942');
  });
  await step('« ↺ Restaurer » quand l’étiquette, la source ou le lieu a été supprimé entre-temps : l’élément revient, et l’app dit ce qui manque', async () => {
    for (const [kind, del, body, table] of [['note', 'delete_note', { id: 1 }, 'notes'], ['source', 'delete_source', { id: 1, link_id: 0 }, 'sources'], ['media', 'delete_media', { media_id: 1 }, 'media'], ['event', 'delete_event', { id: 1 }, 'events'], ['person', 'delete_person', { id: 2 }, 'persons']]) {
      const d = base('sm', `$t=(int)$pdo->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT' LIMIT 1")->fetchColumn(); $pdo->exec("INSERT INTO places(name) VALUES('Valombre')"); $pdo->exec("INSERT INTO labels(name) VALUES('À voir')"); $pdo->exec("INSERT INTO media(title,filename) VALUES('Photo A','a.jpg')"); $pdo->exec("INSERT INTO sources(title) VALUES('Registre A'),('Registre B')");
        $pdo->exec("INSERT INTO notes(entity_type,entity_id,title,body) VALUES('person',1,'Souvenir','un')"); $pdo->exec("INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES('person',2,$t,'1850',1850,1)"); $pdo->exec("INSERT INTO source_links(source_record_id,entity_type,entity_id) VALUES(2,'event',1)"); foreach(['note','source','media','event'] as $k)$pdo->exec("INSERT INTO label_links(label_id,entity_type,entity_id) VALUES(1,'$k',1)");`);
      put(d, 'a.jpg', 'x');
      await withServer(d, async s => {
        assert.equal((await s.post(del, body)).status, 200); const id = q(d, `SELECT max(id) n FROM change_log WHERE action='delete' AND entity_type='${kind}'`)[0].n;
        assert.equal((await s.post('delete_label', { id: 1 })).status, 200); if (kind !== 'source') assert.equal((await s.post('delete_source', { id: 2, link_id: 0 })).status, 200);
        php(d, `$c=new PDO('sqlite:'.$argv[1]); $c->exec('PRAGMA foreign_keys=ON'); $c->exec('DELETE FROM places WHERE id=1');`, [path.join(d, 'genealogy.sqlite')]); // un lieu en double, fondu avec l'autre
        const r = await s.post('restore_change', { id }); assert.equal(r.status, 200, kind + ' ' + JSON.stringify(r.data)); assert.ok(r.data.result.skipped >= 1, kind + ' : dit ce qui manque');
        assert.equal(q(d, `SELECT count(*) n FROM ${table} WHERE id=${kind === 'person' ? 2 : 1}`)[0].n, 1, kind); assert.deepEqual(q(d, 'SELECT date_text, place_id FROM events WHERE id=1'), [{ date_text: '1850', place_id: null }], kind + ' : la naissance est là, sans son lieu');
      });
    }
  });
  await step('Photo ou source supprimée, puis l’un de ses rattachements : « ↺ Restaurer », « ↶ Annuler » et ⌘Z la remettent avec ceux qui restent, et le disent', async () => {
    const seed = `$t=(int)$pdo->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT' LIMIT 1")->fetchColumn(); $pdo->exec("INSERT INTO media(title,filename) VALUES('Photo A','a.jpg')"); $pdo->exec("INSERT INTO sources(title) VALUES('Registre A')");
        $pdo->exec("INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES('person',1,$t,'1850',1850)"); $pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(1,'person',1),(1,'event',1)"); $pdo->exec("INSERT INTO source_links(source_record_id,entity_type,entity_id) VALUES(1,'person',1),(1,'event',1)");`;
    const last = (d, k) => q(d, `SELECT max(id) n FROM change_log WHERE action='delete' AND entity_type='${k}'`)[0].n;
    const sql = (d, code) => php(d, `$c=new PDO('sqlite:'.$argv[1]); $c->exec('PRAGMA foreign_keys=ON'); $c->exec($argv[2]);`, [path.join(d, 'genealogy.sqlite'), code]);
    for (const [kind, del, body, table, links] of [['media', 'delete_media', { media_id: 1 }, 'media', 'media_links'], ['source', 'delete_source', { id: 1, link_id: 0 }, 'sources', 'source_links']]) {
      for (const [how, gone, back] of [
        ['↺ Restaurer', (s, d) => s.post('delete_event', { id: 1 }), (s, d) => s.post('restore_change', { id: last(d, kind) })],
        ['↶ Annuler', (s, d) => s.post('delete_event', { id: 1 }), s => s.post('restore_last_delete', { entity_type: kind, entity_id: 1 })],
        ['⌘Z', (s, d) => sql(d, 'DELETE FROM events WHERE id=1'), async (s, d) => { const c = (await s.get('undo_candidate')).data; assert.equal(c.available, true, JSON.stringify(c)); const r = await s.post('undo_change', { id: c.id }); return { status: r.status, data: { result: r.data.result?.result } }; }], // l’événement parti sans une ligne de plus dans le journal : la photo est la dernière suppression
      ]) {
        const d = base('ratt', seed); put(d, 'a.jpg', 'x'); const what = `${kind}, ${how} : `;
        await withServer(d, async s => {
          assert.equal((await s.post(del, body)).status, 200); await gone(s, d);
          const row = (await s.get('changes')).data.changes.find(x => Number(x.id) === last(d, kind)); assert.ok(row.restore_available && !row.restore_blocked, what + 'le journal propose « Restaurer »');
          const r = await back(s, d); assert.equal(r.status, 200, what + JSON.stringify(r.data)); assert.equal(r.data.result.skipped, 1, what + 'un rattachement laissé de côté, et dit');
          assert.equal(q(d, `SELECT count(*) n FROM ${table}`)[0].n, 1, what); assert.deepEqual(q(d, `SELECT entity_type, entity_id FROM ${links}`), [{ entity_type: 'person', entity_id: 1 }], what + 'le rattachement qui reste');
        });
      }
    }
    // plus aucune fiche : la photo et la source reviennent seules
    const d = base('ratt-seule', seed);
    await withServer(d, async s => {
      for (const [a, b] of [['delete_media', { media_id: 1 }], ['delete_source', { id: 1, link_id: 0 }], ['delete_person', { id: 1 }]]) assert.equal((await s.post(a, b)).status, 200);
      for (const k of ['media', 'source']) { const r = await s.post('restore_change', { id: last(d, k) }); assert.equal(r.status, 200, k + JSON.stringify(r.data)); assert.equal(r.data.result.skipped, 2, k); }
      assert.deepEqual(q(d, `SELECT (SELECT count(*) FROM media) m, (SELECT count(*) FROM sources) s, (SELECT count(*) FROM media_links) + (SELECT count(*) FROM source_links) l`), [{ m: 1, s: 1, l: 0 }]);
    });
    // ce qui ne peut pas exister sans sa cible reste refusé, avec sa raison : la note et l’événement d’une personne supprimée, une citation seule
    const e = base('ratt-non', seed + ` $pdo->exec("INSERT INTO notes(entity_type,entity_id,title,body) VALUES('person',1,'Souvenir','un')");`);
    await withServer(e, async s => {
      const cite = q(e, `SELECT id FROM source_links WHERE entity_type='event'`)[0].id;
      for (const [a, b] of [['delete_note', { id: 1 }], ['delete_source', { id: 1, link_id: cite }], ['delete_event', { id: 1 }], ['delete_person', { id: 1 }]]) assert.equal((await s.post(a, b)).status, 200, a);
      for (const k of ['note', 'source', 'event']) assert.equal((await s.post('restore_change', { id: last(e, k) })).status, 422, k);
      assert.deepEqual(q(e, `SELECT (SELECT count(*) FROM notes) n, (SELECT count(*) FROM events) e, (SELECT count(*) FROM source_links WHERE entity_type='event') c`), [{ n: 0, e: 0, c: 0 }]);
    });
    // rien ne manque : rien n’est dit
    const f = base('ratt-tout', seed);
    await withServer(f, async s => { for (const [k, a, b] of [['media', 'delete_media', { media_id: 1 }], ['source', 'delete_source', { id: 1, link_id: 0 }]]) { await s.post(a, b); const r = await s.post('restore_last_delete', { entity_type: k, entity_id: 1 }); assert.equal(r.data.result.skipped, 0, k); } });
  });
  await step('« ↶ Annuler », ⌘Z, l’historique d’une fiche et les suppressions en nombre disent à l’écran ce qui n’est pas revenu', async () => {
    const js = f => fs.readFileSync(path.join(APP, 'assets/js', f), 'utf8'), app = js('app.js'), cut = (src, head, end = '\n    }\n') => { const a = src.indexOf(head); return a < 0 ? '' : src.slice(a, src.indexOf(end, a) + end.length); };
    const said = []; let answer = {};
    const P = new Function('toast', 'api', 'i18n', 'plural', 'setModule', 'state', ['async function stayOnPage(', 'function undoToast(', 'function undoDelete(', 'function restoreLeftText(', 'async function undoLastChangeNow('].map(h => cut(app, h)).join('') + 'return { undoDelete, undoLastChangeNow };')(
      (m, k, o) => { said.push(m); return o; }, async a => a === 'undo_candidate' ? { available: true, mode: 'restore', id: 1, summary: 'Suppression de la photo' } : answer[a], (t, v = {}) => t.replace(/\{(\w+)\}/g, (_, k) => v[k]), (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`, () => {}, {});
    for (const [skipped, left] of [[0, ''], [1, '. 1 élément n’a pas pu être remis (un élément lié a été supprimé depuis).'], [2, '. 2 éléments n’ont pas pu être remis (un élément lié a été supprimé depuis).']]) {
      answer = { restore_last_delete: { ok: true, result: { skipped } }, undo_change: { ok: true, result: { undone: 'Suppression de la photo', result: { skipped } } } };
      await P.undoDelete({ type: 'media', id: 1, message: 'Photo supprimée' }).action.run(); assert.equal(said.at(-1), '↶ Annulé : « Photo supprimée »' + left);
      await P.undoLastChangeNow(); assert.equal(said.at(-1), '↶ Annulé : « Suppression de la photo »' + left);
    }
    assert.match(app, /restoreDoneText\(await api\('restore_change', \{\}, \{method: 'POST', body: \{id: button\.dataset\.personHistoryRestore\}\}\)\)/);
    for (const [file, name, end] of [['app-sources-liste.js', 'deleteSources', '\n    }\n'], ['app-sources-liste.js', 'deleteNotes', '\n        }\n'], ['heritage-onglets-documents.js', 'deleteMany', '\n    }\n']]) {
      let back; const none = async () => {}, A = () => ({ toast() {}, api: async () => ({ result: { skipped: 1 } }), undoToast: (m, o) => { back = o; } });
      await new Function('A', 'T', 'plural', 'toast', 'reload', 'load', 'reloadAll', 'docsOf', 'render', 'cur', cut(js(file), `async function ${name}(`, end) + `return ${name};`)(A, t => t, n => n, none, none, none, none, l => l.map(id => ({ id, title: 'A' })), none, 9)([1, 2]);
      assert.deepEqual(await back.undo(), { left: 2 }, name);
    }
  });
  await step('Citation retirée d’une source qui sert encore ailleurs : « ↶ Annuler » remet celle-là, au lieu de dire « Déjà remis »', async () => {
    const d = base('cite', `$t=(int)$pdo->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT' LIMIT 1")->fetchColumn(); $pdo->exec("INSERT INTO sources(title) VALUES('Registre A')"); $pdo->exec("INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES('person',1,$t,'1850',1850)");
      $pdo->exec("INSERT INTO source_links(source_record_id,entity_type,entity_id,page) VALUES(1,'person',1,'3'),(1,'event',1,'7'),(1,'person',2,'9')");`);
    const cites = () => q(d, 'SELECT * FROM source_links ORDER BY id'), before = cites(), pages = () => cites().map(c => c.page).join(' ');
    await withServer(d, async s => {
      const cut = id => s.post('delete_source', { id: 1, link_id: id }), undo = id => s.post('restore_last_delete', { entity_type: 'source', entity_id: 1, link_id: id }).then(r => { assert.equal(r.status, 200, JSON.stringify(r.data)); return r.data.result; });
      await cut(2); assert.equal(pages(), '3 9'); assert.ok(!(await undo(2)).already, 'pas « Déjà remis »'); assert.deepEqual(cites(), before); assert.equal((await undo(2)).already, true, 'un deuxième « ↶ Annuler » : déjà remis'); assert.deepEqual(cites(), before);
      await cut(2); await cut(3); assert.equal(pages(), '3'); assert.ok(!(await undo(2)).already); assert.equal(pages(), '3 7', 'le ↶ de la première remet la première'); assert.ok(!(await undo(3)).already); assert.deepEqual(cites(), before);
      await cut(1); await cut(2); await cut(3); assert.equal(q(d, 'SELECT count(*) n FROM sources')[0].n, 0, 'plus citée nulle part : elle part avec sa dernière citation');
      assert.ok(!(await undo(3)).already); assert.ok(!(await undo(1)).already); assert.ok(!(await undo(2)).already); assert.deepEqual(cites(), before);
      await s.post('delete_source', { id: 1 }); assert.ok(!(await s.post('restore_last_delete', { entity_type: 'source', entity_id: 1 })).data.result.already); assert.deepEqual(cites(), before, 'la source entière, comme avant');
    });
    const app = fs.readFileSync(path.join(APP, 'assets/js/app.js'), 'utf8'), a = app.indexOf('function undoDelete('); let sent; // la page dit quelle citation
    await new Function('undoToast', 'api', app.slice(a, app.indexOf('\n    }\n', a) + 7) + 'return undoDelete;')((m, o) => o, async (x, p, o) => { sent = o.body; return {}; })({ type: 'source', id: 1, link: '2' }).undo(); assert.deepEqual(sent, { entity_type: 'source', entity_id: 1, link_id: 2 });
    assert.match(app, /undoDelete\(\{type: 'source', id, link: linkId,/);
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
      if (kind === 'place') { b.x(`UPDATE places SET name='Valombre', county='Lot', country='France' WHERE id IN (1,2); UPDATE places SET latitude=44.5, longitude=1.4, description='Le vieux moulin' WHERE id=2; UPDATE places SET latitude=NULL, longitude=NULL, description='' WHERE id=1; INSERT INTO events(scope,person_id,event_type_id,place_id) VALUES('person',1,1,1),('person',1,1,1),('person',1,1,1),('person',1,1,1),('person',1,1,1),('person',1,1,1)`); }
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

  for (const [title, kind, table, del, body, back, more] of [
    ['🔎 Enquête', 'investigation', 'investigations', 'delete_investigation', { id: 2 }], ['🔎 Piste d’une enquête', 'investigation_item', 'investigation_items', 'delete_investigation_item', { id: 2 }], ['🗂 Battue', 'battue', 'battues', 'delete_battue', { id: 2 }], ['🗂 Registre d’une battue', 'battue_item', 'battue_search_items', 'delete_battue_search_item', { id: 2 }],
    ['✉️ Contact vivant', 'contact,living_contact', 'living_contacts', 'delete_living_contact', { id: 2 }, 'living_contact'], ['🕵 Enquête photo', 'photo_inquiry', 'photo_inquiries', 'ep_write', { op: 'delete', id: 2 }], ['📒 Album', 'photo_album', 'photo_albums', 'albums_write', { op: 'delete', id: 2 }], ['📋 Ma liste', 'custom_list', 'custom_lists', 'delete_my_list', { id: 2 }, 'my_list']]) {
    await step(`${title} : supprimé puis « ↶ Annuler », tout ce qui était dedans ou relié revient`, async () => {
      const b = full('d' + table, kind, 2, table);
      if (table === 'investigations') b.x('DELETE FROM investigation_battues'); if (table === 'battues') b.x('DELETE FROM investigation_battues WHERE investigation_id NOT IN (SELECT id FROM investigations)');
      await withServer(b.d, async s => {
        await s.get('bootstrap'); const a = b.photo(), x = await s.post(del, body); assert.equal(x.status, 200, JSON.stringify(x.data)); assert.ok(b.diff(a, b.photo()).length > 0);
        const r = await s.post('restore_last_delete', { entity_type: back || kind, entity_id: 2 }); assert.equal(r.status, 200, JSON.stringify(r.data)); same(b, a, b.photo(), title);
      });
    });
  }

  /* ═════════ « ↶ Annuler » exactement comme avant ═════════ */
  const kin = d => JSON.stringify([q(d, 'SELECT * FROM families ORDER BY id'), q(d, 'SELECT * FROM family_children ORDER BY id'), q(d, 'SELECT count(*) n FROM persons'), q(d, 'SELECT count(*) n FROM events')]);
  await step('« Saisie rapide d’une famille » puis « ↶ Annuler » : l’enfant retrouve ses parents d’avant, adoptif compris', async () => {
    for (const [seed, body] of [
      [`$pdo->exec("INSERT INTO families(id,partner1_id) VALUES(1,1)");$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,3)");`, { father: { id: 1 }, mother: { first_name: 'Rose', last_name: 'DURAND' }, children: [{ id: 3 }] }],
      [`$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2)");$pdo->exec("INSERT INTO family_children(family_id,child_id,relation_to_partner1,relation_to_partner2) VALUES(1,3,'adopted','natural')");`, { father: { first_name: 'Louis', last_name: 'VALOMBRE' }, mother: { id: 2 }, children: [{ id: 3 }] }],
      ['', { father: { id: 1 }, mother: { id: 2 }, children: [{ id: 3 }, { first_name: 'Paul' }] }]]) {
      const d = base('qf', seed);
      await withServer(d, async s => { await s.get('bootstrap'); const a = kin(d), r = await s.post('quick_family', body); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.notEqual(kin(d), a); assert.equal((await s.post('quick_family_undo', r.data.result)).status, 200); assert.equal(kin(d), a); });
    }
  });
  await step('« Lien retiré » puis « ↶ Annuler » : même famille, même filiation ; et ⌘Z d’un lien ajouté n’enlève que lui', async () => {
    const S = `$pdo->exec("INSERT INTO persons(first_name,last_name) VALUES('Paul','MAZAUD'),('Rose','MAZAUD')");$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2)");$pdo->exec("INSERT INTO family_children(family_id,child_id,relation_to_partner1,relation_to_partner2) VALUES(1,3,'adopted','biological'),(1,4,'biological','biological'),(1,5,'biological','biological')");`;
    for (const [seed, rel] of [['', { person_id: 3, related_id: 1, relation_type: 'parent' }], ['', { person_id: 2, related_id: 4, relation_type: 'child' }], [`$pdo->exec("UPDATE families SET partner2_id=NULL");`, { person_id: 3, related_id: 1, relation_type: 'parent' }], [`$pdo->exec("DELETE FROM family_children");`, { person_id: 1, related_id: 2, relation_type: 'spouse' }]]) {
      const d = base('rl', S + seed);
      await withServer(d, async s => { await s.get('bootstrap'); const a = kin(d); assert.equal((await s.post('remove_relation', rel)).status, 200); assert.notEqual(kin(d), a); const r = await s.post('add_relation', { ...rel, undo: 1 }); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(kin(d), a, JSON.stringify(rel)); });
    }
    const d = base('rz');
    await withServer(d, async s => {
      await s.get('bootstrap'); assert.equal((await s.post('add_relation', { person_id: 3, related_id: 1, relation_type: 'parent' })).status, 200); const a = kin(d);
      assert.equal((await s.post('add_relation', { person_id: 3, related_id: 2, relation_type: 'parent' })).status, 200); const c = await s.get('undo_candidate'); assert.equal(c.data.mode, 'unrelate');
      assert.equal((await s.post('undo_change', { id: c.data.id })).status, 200); assert.equal(kin(d), a);
    });
  });
  await step('🖼 Une image gardée puis « ↶ Annuler » : elle part, sauf si elle sert déjà ailleurs', async () => {
    const d = base('ck'), out = php(d, `require 'lib/bootstrap.php'; $pdo = db(); require_once 'lib/commune_plus.php'; require_once 'lib/albums.php'; cplus_schema($pdo); albums_ready($pdo);
      $add = function (int $n) use ($pdo) { $f = str_repeat((string) $n, 32) . '.jpg'; file_put_contents(MEDIA_DIR . '/' . $f, "image $n"); $pdo->exec("INSERT INTO media(title,filename,thumbnail,media_type) VALUES('Image $n','$f','$f','image')"); $m = (int) $pdo->lastInsertId(); $pdo->exec("INSERT INTO sources(title) VALUES('Origine $n')"); $s = (int) $pdo->lastInsertId(); $pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id,position) VALUES($m,'source',$s,0)"); $b = 'cplus-' . str_repeat((string) $n, 12); $pdo->prepare('INSERT INTO cplus_keeps(batch,media_id,source_id,link_id,filename,file) VALUES(?,?,?,?,?,?)')->execute([$b, $m, $s, (int) $pdo->lastInsertId(), $f, 'x']); return [$m, $b, $f]; };
      $o = []; foreach (['seule' => '', 'portrait' => 'UPDATE persons SET portrait_media_id=%d WHERE id=1', 'album' => 'INSERT INTO photo_album_items(album_id,media_id) VALUES(1,%d)', 'fiche' => "INSERT INTO media_links(media_id,entity_type,entity_id,position) VALUES(%d,'person',1,0)"] as $k => $sql) { if ($k === 'album') $pdo->exec("INSERT INTO photo_albums(id,title) VALUES(1,'Album')"); $x = $add(count($o) + 1); if ($sql) $pdo->exec(sprintf($sql, $x[0])); try { cplus_keep_undo($pdo, ['batch' => $x[1]]); } catch (Throwable $e) {} $o[$k] = [(int) $pdo->query("SELECT count(*) FROM media WHERE id={$x[0]}")->fetchColumn(), (int) is_file(MEDIA_DIR . '/' . $x[2])]; } echo json_encode($o);`);
    assert.deepEqual(JSON.parse(out), { seule: [0, 0], portrait: [1, 1], album: [1, 1], fiche: [1, 1] });
  });
  await step('📚 Recueil supprimé « avec ses photos » : celles qui servent ailleurs restent, dans la base et sur le disque', async () => {
    const N = ['seule', 'portrait', 'album', 'carte', 'enquete', 'musee', 'diapo'];
    const d = base('rc', `require_once 'lib/recueils.php'; require_once 'lib/albums.php'; require_once 'lib/photomaps.php'; require_once 'lib/enquete_photo.php'; require_once 'lib/museum.php'; require_once 'lib/slideshows.php'; foreach (['recueils_ensure','albums_ensure','albums_ready','photomaps_ensure','ep_ensure','ep_schema','albums_schema','museum_ensure','slideshows_ensure'] as $f) { if (function_exists($f)) { $f($pdo); } }
      foreach (['${N.join("','")}'] as $i => $n) { file_put_contents(MEDIA_DIR . "/$n.jpg", 'image ' . $n); $pdo->exec("INSERT INTO media(id,title,filename,media_type) VALUES(" . ($i + 10) . ",'$n','$n.jpg','image')"); }
      $pdo->exec("INSERT INTO recueils(id,title) VALUES(1,'Registre de Valombre')"); $pdo->exec("INSERT INTO recueil_versions(id,recueil_id) VALUES(1,1)"); for ($i = 10; $i <= 16; $i++) { $pdo->exec("INSERT INTO recueil_images(recueil_id,version_id,media_id) VALUES(1,1,$i)"); }
      $pdo->exec("UPDATE persons SET portrait_media_id=11 WHERE id=1"); $pdo->exec("INSERT INTO photo_albums(id,title) VALUES(1,'Album DURAND')"); $pdo->exec("INSERT INTO photo_album_items(album_id,media_id) VALUES(1,12)"); $pdo->exec("INSERT INTO photo_maps(id,name) VALUES(1,'Carte')"); $pdo->exec("INSERT INTO photo_map_items(map_id,media_id) VALUES(1,13)");
      $pdo->exec("INSERT INTO photo_inquiries(id,title) VALUES(1,'Qui est-ce ?')"); $pdo->exec("INSERT INTO photo_inquiry_images(inquiry_id,media_id) VALUES(1,14)"); $pdo->exec("INSERT INTO museums(id,title) VALUES(1,'Musée')"); $pdo->exec("INSERT INTO museum_rooms(id,museum_id,name) VALUES(1,1,'Salle')"); $pdo->exec("INSERT INTO museum_items(id,room_id,media_id) VALUES(1,1,15)");
      $pdo->prepare("INSERT INTO slideshows(name,data_json) VALUES('Diaporama',?)")->execute([json_encode(['slides' => [['media' => ['id' => 16, 'filename' => 'diapo.jpg']]]])]);`);
    await withServer(d, async s => { await s.get('bootstrap'); const r = await s.post('delete_recueil', { id: 1, delete_media: 1 }); assert.equal(r.status, 200, JSON.stringify(r.data)); });
    assert.deepEqual(q(d, 'SELECT title FROM media ORDER BY id').map(x => x.title), N.slice(1)); assert.deepEqual(N.filter(n => fs.existsSync(path.join(d, 'media', n + '.jpg'))), N.slice(1));
  });
  await step('🗑 Corbeille : une carte de photos y reste les 30 jours annoncés', async () => {
    const d = base('cb'), out = php(d, `require 'lib/bootstrap.php'; $pdo = db(); require_once 'lib/photomaps.php'; require_once 'lib/corbeille.php'; photomaps_ensure($pdo);
      foreach ([5, 29, 40] as $n) { $pdo->exec("INSERT INTO photo_maps(name, deleted_at) VALUES('il y a $n jours', datetime('now','-$n days'))"); } photomaps_purge($pdo); echo json_encode($pdo->query('SELECT name FROM photo_maps ORDER BY id')->fetchAll(PDO::FETCH_COLUMN));`);
    assert.deepEqual(JSON.parse(out), ['il y a 5 jours', 'il y a 29 jours']);
  });
  await step('📝 Un document ou un site supprimé puis « ↶ Annuler » : le même numéro, donc ses étiquettes', async () => {
    const d = base('td', `$pdo->exec("INSERT INTO labels(id,name) VALUES(1,'À relire')");`);
    await withServer(d, async s => {
      const res = r => { assert.equal(r.status, 200, JSON.stringify(r.data)); return r.data.result || r.data; }, doc = { sections: [{ html: '<p>Bonjour</p>' }] }, site = { pages: [{ name: 'Accueil', html: '<p>Bonjour</p>' }] };
      const { id } = res(await s.post('save_textdoc', { name: 'Lettre', data: doc })); php(d, `$c=new PDO('sqlite:'.$argv[1]);$c->exec("INSERT INTO label_links(label_id,entity_type,entity_id) VALUES(1,'textdoc',".(int)$argv[2].")");`, [path.join(d, 'genealogy.sqlite'), String(id)]);
      const gone = res(await s.post('delete_textdoc', { id })).doc; res(await s.post('save_textdoc', { name: 'Un autre', data: doc })); assert.equal(res(await s.post('restore_textdoc', { doc: gone })).id, id);
      assert.equal(q(d, `SELECT count(*) n FROM label_links WHERE entity_type='textdoc' AND entity_id=${id}`)[0].n, 1);
      const w = res(await s.post('save_website', { name: 'Site', data: site })).id, g = res(await s.post('delete_website', { id: w })).site; res(await s.post('save_website', { name: 'Site 2', data: site })); assert.equal(res(await s.post('restore_website', { site: g })).id, w);
    });
  });
  await step('🎧 📧 Un épisode effacé, un mail « ↶ Annuler » : ce qui a servi depuis reste, et la note du mail se remet, toujours confidentielle', async () => {
    const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
    const d = base('pm', `require_once 'lib/podcasts.php'; pc_ensure($pdo); require_once 'lib/ranger_mail.php'; rm_ensure($pdo); $pdo->exec("INSERT INTO podcasts(kind,title) VALUES('feed','Essai')"); $pdo->exec("INSERT INTO labels(id,name) VALUES(1,'Radio')");
      foreach ([1,2] as $i) { $pdo->exec("INSERT INTO media(title,media_type,filename) VALUES('Épisode $i','audio','podcast-$i-essai.mp3')"); $m=$pdo->lastInsertId(); file_put_contents(MEDIA_DIR."/podcast-$i-essai.mp3",'ID3'); $pdo->exec("INSERT INTO podcast_episodes(podcast_id,guid,title,local_file,local_media_id) VALUES(1,'g$i','Épisode $i','podcast-$i-essai.mp3',$m)"); } $pdo->exec("INSERT INTO label_links(label_id,entity_type,entity_id) VALUES(1,'media',1)");`);
    const M = path.join(d, 'media'), x = sql => php(d, `$c=new PDO('sqlite:'.$argv[1]);$c->setAttribute(PDO::ATTR_ERRMODE,PDO::ERRMODE_EXCEPTION);$c->exec($argv[2]);`, [path.join(d, 'genealogy.sqlite'), sql]);
    await withServer(d, async s => {
      await s.get('bootstrap'); for (const id of [1, 2]) assert.equal((await s.post('podcasts_write', { op: 'undownload', id })).status, 200);
      assert.deepEqual(q(d, `SELECT id FROM media`), [{ id: 1 }]); assert.deepEqual(fs.readdirSync(M), ['podcast-1-essai.mp3']);
      const f = new FormData(); f.append('op', 'save'); f.append('data', JSON.stringify({ person_id: 1, subject: 'Acte demandé', from_name: 'Archives', from_addr: 'a@b.fr', date: '2026-01-02', text: 'Voici.', confidential: true, attachments: [{ source: 1 }, { source: 1 }, {}] }));
      for (const n of ['acte.png', 'autre.png', 'plan.png']) f.append('files[]', new Blob([Buffer.concat([PNG, Buffer.from(n)])], { type: 'image/png' }), n);
      const r = await s.raw('rm_write', {}, { method: 'POST', body: f }); assert.equal(r.status, 200); const mail = q(d, 'SELECT * FROM mails_recus')[0], med = JSON.parse(mail.media_json);
      x(`UPDATE persons SET portrait_media_id=${med[0].id} WHERE id=2; UPDATE notes SET body=body||' ma remarque' WHERE id=${mail.note_id}`);
      const u = await s.post('rm_write', { op: 'undo', id: mail.id }); assert.equal(u.status, 200, JSON.stringify(u.data)); assert.equal((u.data.result || u.data).kept, 1);
      assert.deepEqual(q(d, `SELECT id FROM media WHERE id<>1`), [{ id: med[0].id }]); assert.deepEqual(q(d, 'SELECT id FROM sources'), [{ id: med[0].source_id }]); assert.equal(fs.readdirSync(M).length, 2);
      assert.equal(q(d, `SELECT count(*) n FROM notes`)[0].n, 0); const b = await s.post('restore_last_delete', { entity_type: 'note', entity_id: mail.note_id }); assert.equal(b.status, 200, JSON.stringify(b.data));
      assert.match(q(d, `SELECT body FROM notes WHERE id=${mail.note_id}`)[0].body, /ma remarque/); assert.deepEqual(q(d, `SELECT confidential FROM element_visibility WHERE entity_type='note' AND entity_id=${mail.note_id}`), [{ confidential: 1 }]);
    });
  });
  await step('🗄 Deux cotes fusionnées : les deux notes sont gardées, et « ↶ Annuler » remet les deux', async () => {
    const d = base('co');
    await withServer(d, async s => {
      await s.get('bootstrap'); const all = () => JSON.stringify(q(d, 'SELECT id,cote,title,note,description FROM archive_cotes ORDER BY id')), add = async b => { const r = await s.post('enquetes_plus', { op: 'cote_save', ...b }); assert.equal(r.status, 200, JSON.stringify(r.data)); return (r.data.result || r.data).id; };
      const a = await add({ cote: '3 E 123', title: 'Minutes', note: 'Manque le folio 12', description: 'Registre de 1780' }), b = await add({ cote: '3 E 123 bis', title: '', note: 'Demandé le 3 mai', description: 'Registre de 1780' }), before = all();
      const r = await s.post('enquetes_plus', { op: 'cote_merge', into_id: a, from_id: b }), res = r.data.result || r.data; assert.equal(r.status, 200);
      const [k, ...rest] = q(d, 'SELECT note, description FROM archive_cotes'); assert.equal(rest.length, 0); assert.ok(k.note.includes('folio 12') && k.note.includes('3 mai')); assert.equal(k.description, 'Registre de 1780');
      assert.equal((await s.post('enquetes_plus', { op: 'cote_merge_undo', before_into: res.before_into, before_from: res.before_from })).status, 200); assert.equal(all(), before);
    });
  });
  await step('📦 Colis retiré : une personne reliée à la famille et une photo relue restent, le reste part', async () => {
    const d = base('cl', `require_once 'lib/colis.php'; colis_schema($pdo); $J=[]; $p=function($f) use($pdo,&$J){ $pdo->prepare("INSERT INTO persons(first_name,last_name) VALUES(?,'VALOMBRE')")->execute([$f]); $id=(int)$pdo->lastInsertId(); $J[]=['person',$id]; return $id; }; $m=function($t) use($pdo,&$J){ $pdo->prepare('INSERT INTO media(title,filename) VALUES(?,?)')->execute([$t,md5($t).'.jpg']); $id=(int)$pdo->lastInsertId(); file_put_contents(MEDIA_DIR.'/'.md5($t).'.jpg',$t); $J[]=['media',$id]; return $id; };
      $a=$p('Louis'); $b=$p('Rose'); $x=$m('Acte'); $y=$m('Vue'); foreach([[$x,$a],[$y,$b]] as [$i,$j]){ $pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES($i,'person',$j)"); $J[]=['media_link',(int)$pdo->lastInsertId()]; }
      $pdo->prepare("INSERT INTO colis_log(dir,colis_id,peer,peer_key,at,code,summary,items_json,undo_json) VALUES('recv',?,'Cousin','cousin',?,'ABC','x','{}',?)")->execute([str_repeat('a',32),date('Y-m-d H:i:s',time()-3600),json_encode(['steps'=>$J,'files'=>[md5('Acte').'.jpg',md5('Vue').'.jpg']])]);
      $pdo->exec("INSERT INTO families(partner1_id) VALUES($a)"); $pdo->exec("INSERT INTO family_children(family_id,child_id) SELECT max(id),3 FROM families"); $pdo->exec("UPDATE media SET transcription='L an 1850' WHERE id=$x");`);
    await withServer(d, async s => { await s.get('bootstrap'); const r = await s.post('colis_remove_all', { colis_id: 'a'.repeat(32) }); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.ok((r.data.result || r.data).kept, 'dit ce qui est gardé'); });
    assert.deepEqual(q(d, `SELECT first_name FROM persons WHERE last_name='VALOMBRE'`), [{ first_name: 'Louis' }]); assert.deepEqual(q(d, 'SELECT title FROM media'), [{ title: 'Acte' }]); assert.equal(fs.readdirSync(path.join(d, 'media')).length, 1);
    assert.equal(q(d, 'SELECT count(*) n FROM family_children WHERE child_id=3')[0].n, 1, 'le lien de parenté'); assert.equal(q(d, 'SELECT count(*) n FROM media_links')[0].n, 1);
  });

  /* ═════════ deux ordinateurs, un dossier partagé ═════════ */
  await step('🔄 Deux ordinateurs : une citation passe de l’un à l’autre ; une suppression reçue se remet en entier', async () => {
    const F = dir('partage'), a = base('oa', `$pdo->exec("INSERT INTO sources(title) VALUES('Registre commun'),('Autre registre')"); $pdo->exec("INSERT INTO source_links(source_id,entity_type,entity_id,source_record_id,page) SELECT 2,'person', id, 1, 'f. '||id FROM persons"); $pdo->exec("INSERT INTO source_links(entity_type,entity_id,source_record_id,page) VALUES('person',2,2,'f. 9')"); $pdo->exec("INSERT INTO media(title,filename) VALUES('Photo commune','p.jpg')"); $pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(1,'person',3)");`), b = dir('ob');
    const cit = d => JSON.stringify(q(d, `SELECT s.title AS src, p.first_name AS qui, l.page FROM source_links l LEFT JOIN sources s ON s.id=l.source_record_id LEFT JOIN persons p ON p.id=l.entity_id ORDER BY 1,2,3`)), sync = async s => { const r = await s.post('sd_sync'); assert.equal(r.status, 200, JSON.stringify(r.data)); return r.data.result || r.data; };
    await withServer(a, async A => {
      await A.get('bootstrap'); assert.equal((await A.post('sd_setup', { folder: F, author: 'Ana', auto: false })).status, 200);
      const start = Object.keys(tree(F)).find(f => f.endsWith('/depart.db')); fs.copyFileSync(path.join(F, start), path.join(b, 'genealogy.sqlite'));
      await withServer(b, async B => {
        await B.get('bootstrap'); assert.equal((await B.post('sd_setup', { folder: F, author: 'Bob', auto: false })).status, 200);
        assert.equal((await A.post('add_web_source', { person_id: 1, title: 'Acte trouvé par A', source_type: 'archive', entity_type: 'person', url: '', note: '' })).status, 200);
        await sync(A); await sync(B); assert.equal(cit(b), cit(a)); assert.ok(cit(b).includes('Acte trouvé par A')); assert.equal(q(b, `SELECT count(*) n FROM sync_conflicts WHERE status='open'`)[0].n, 0);
        // B a mis une étiquette sur la photo, qui sert de portrait ; A supprime la photo, une source et une personne
        const x = sql => php(b, `$c=new PDO('sqlite:'.$argv[1]);$c->setAttribute(PDO::ATTR_ERRMODE,PDO::ERRMODE_EXCEPTION);$c->exec($argv[2]);`, [path.join(b, 'genealogy.sqlite'), sql]);
        x(`INSERT INTO labels(id,name) VALUES(50,'À garder'); INSERT INTO label_links(label_id,entity_type,entity_id) VALUES(50,'media',1),(50,'person',3); UPDATE persons SET portrait_media_id=1 WHERE id=2`);
        const see = () => JSON.stringify([cit(b), q(b, 'SELECT id,title FROM media'), q(b, 'SELECT entity_type,entity_id FROM label_links ORDER BY 1,2'), q(b, 'SELECT id,first_name,portrait_media_id FROM persons ORDER BY id'), q(b, 'SELECT media_id,entity_type,entity_id FROM media_links')]), before = see();
        for (const [act, body] of [['delete_source', { id: 2 }], ['delete_person', { id: 3 }], ['delete_media', { media_id: 1 }]]) assert.equal((await A.post(act, body)).status, 200);
        await sync(A); const r = await sync(B); assert.equal(cit(b), cit(a), 'seules les citations de la source et de la personne supprimées partent'); assert.ok(cit(b).includes('Registre commun')); assert.equal(q(b, 'SELECT count(*) n FROM media')[0].n, 0);
        const u = await B.post('sd_undo', { merge_id: r.merge_id }); assert.equal(u.status, 200, JSON.stringify(u.data)); assert.equal(see(), before, '« ↶ Annuler » : étiquettes, portrait, liens et citations compris');
      }, { GENEALOGY_MACHINE_NAME: 'Ordi B' });
    }, { GENEALOGY_MACHINE_NAME: 'Ordi A' });
  });

  /* ═════════ deux fenêtres, disque plein, texte mal codé ═════════ */
  await step('Deux fenêtres sur la même note, le même événement, la même source : la seconde n’efface pas la première sans le dire', async () => {
    const d = base('df');
    await withServer(d, async s => {
      await s.get('bootstrap'); const ty = q(d, `SELECT id FROM event_types WHERE gedcom_tag='BIRT'`)[0].id;
      const note = (await s.post('add_note', { person_id: 1, title: 'Souvenir', body: 'Début.' })).data.result.id, ev = (await s.post('add_event', { person_id: 1, event_type_id: ty, date_text: '1 JAN 1820', description: 'né à midi' })).data.result.id, so = (await s.post('add_web_source', { person_id: 1, entity_type: 'person', title: 'Registre', url: '', source_type: 'archive', text: 'extrait' })).data.result.id, l = q(d, `SELECT id FROM source_links WHERE source_record_id=${so}`)[0].id;
      const src = { id: so, link_id: l, person_id: 1, entity_type: 'person', source_type: 'archive', title: 'Registre' }, evt = { id: ev, event_type_id: ty };
      for (const [act, first, other, same, seen, sql] of [
        ['save_note', { id: note, title: 'Souvenir', body: 'Début. Dix lignes de plus.' }, { id: note, title: 'Souvenir de 1912', body: 'Début.' }, { id: note, title: 'Souvenir de 1912', body: 'Autre texte.' }, { title: 'Souvenir', body: 'Début.' }, `SELECT title AS a, body AS b FROM notes WHERE id=${note}`],
        ['save_event', { ...evt, date_text: '1 JAN 1820', description: 'né à midi, acte n° 12' }, { ...evt, date_text: '2 JAN 1820', description: 'né à midi' }, { ...evt, date_text: '2 JAN 1820', description: 'né le soir' }, { date_text: '1 JAN 1820', description: 'né à midi', title: '', address: '' }, `SELECT date_text AS a, description AS b FROM events WHERE id=${ev}`],
        ['save_source', { ...src, author: '', text: 'extrait long' }, { ...src, author: 'Mairie', text: 'extrait' }, { ...src, author: 'Mairie', text: 'autre extrait' }, { title: 'Registre', text: 'extrait', author: '' }, `SELECT author AS a, text AS b FROM sources WHERE id=${so}`]]) {
        const sent = b => { const { title, body, date_text, description, author, text } = b; return act === 'save_note' ? { a: title, b: body } : act === 'save_event' ? { a: date_text, b: description } : { a: author, b: text }; }, now = () => q(d, sql)[0], _base = JSON.stringify(seen);
        assert.equal((await s.post(act, first)).status, 200); let r = await s.post(act, { ...other, _base }); assert.equal(r.status, 200, act + ' ' + JSON.stringify(r.data)); assert.deepEqual(now(), { a: sent(other).a, b: sent(first).b }, act + ' : chacune a changé autre chose, les deux changements sont gardés');
        const kept = now(); r = await s.post(act, { ...same, _base }); assert.equal(r.status, 409, act + ' ' + JSON.stringify(r.data)); assert.match(JSON.stringify(r.data), /autre fenêtre/); assert.deepEqual(now(), kept, act + ' : même texte changé des deux côtés, rien n’est écrasé');
        assert.equal((await s.post(act, { ...same, _base, _force: 1 })).status, 200, 'enregistrer quand même'); assert.deepEqual(now(), sent(same));
      }
      // une note importée d'un fichier Windows : ses fins de ligne ne comptent pas comme un changement
      php(d, `(new PDO('sqlite:'.$argv[1]))->prepare('UPDATE notes SET title=?,body=? WHERE id=?')->execute(['Neuf',"un\r\ndeux",$argv[2]]);`, [path.join(d, 'genealogy.sqlite'), note]);
      const r = await s.post('save_note', { id: note, title: 'Mien', body: 'un\ndeux', _base: JSON.stringify({ title: 'Ancien', body: 'un\ndeux' }), _force: 1 }), w = await s.post('save_note', { id: note, title: 'Mien', body: 'un\ndeux\ntrois', _base: JSON.stringify({ title: 'Mien', body: 'un\r\ndeux' }) }); assert.deepEqual([r.status, w.status], [200, 200]); assert.equal(q(d, `SELECT body b FROM notes WHERE id=${note}`)[0].b, 'un\ndeux\ntrois');
    });
  });
  await step('Un texte trop long rangé dans une liste (étape d’un résistant, compagnon de voyage) : refusé avec des mots, jamais coupé', async () => {
    const d = base('tl');
    await withServer(d, async s => {
      for (const [act, body, why] of [['save_resistance', { profile: { notes: 'a'.repeat(41000) }, steps: [] }, '40 000'], ['save_resistance', { profile: {}, steps: [{ note: 'b'.repeat(4100) }] }, '4 000'], ['save_voyage', { reason: 'x', companion_people: [{ person_id: 2, naturalization_text: 'c'.repeat(8100) }] }, '8 000']]) {
        const r = await s.post(act, { person_id: 1, ...body }); assert.equal(r.status, 422, act); assert.ok(r.data.error.includes(why), r.data.error);
      }
      assert.equal((await s.post('save_resistance', { person_id: 1, profile: { nom_de_guerre: 'Merle', notes: 'a'.repeat(39000) }, steps: [{ kind: 'autre', note: 'b'.repeat(3900) }] })).status, 200); assert.equal((await s.post('save_voyage', { person_id: 1, reason: 'x', companion_people: [{ person_id: 2, naturalization_text: 'c'.repeat(7900) }] })).status, 200);
      assert.deepEqual(q(d, 'SELECT (SELECT length(notes) FROM resistance_profiles) a, (SELECT length(note) FROM resistance_steps) b, (SELECT length(naturalization_text) FROM voyage_people) c'), [{ a: 39000, b: 3900, c: 7900 }]);
    });
  });
  await step('Disque plein, clé débranchée, fichier protégé ou abîmé : une phrase qui le dit, et rien d’abîmé', async () => {
    const d = base('dp'), say = m => php(d, `require 'lib/bootstrap.php'; require 'tests/api_functions.php'; ini_set('error_log','/dev/null'); $e=new PDOException('SQLSTATE[HY000]: General error: '.$argv[1]); $e->errorInfo=['HY000',(int)$argv[1],substr($argv[1],3)]; echo readable_error_message($e);`, [m]);
    assert.match(say('13 database or disk is full'), /disque.*plein/i); assert.match(say('10 disk I/O error'), /débranché/); assert.match(say('08 attempt to write a readonly database'), /protégé en écriture/); assert.match(say('11 database disk image is malformed'), /abîmé/);
    // les réglages rangés à côté de la base : une écriture ratée laisse ceux d'avant
    const code = `require 'lib/bootstrap.php'; require 'tests/api_functions.php'; require_once 'lib/website_publish.php'; $n=(int)$argv[1]; try { pub_write(['host'=>'ftp.exemple.fr','n'=>str_repeat('a',$n)]); } catch (Throwable $e) { echo 'refus '; } try { save_site_defaults(db(),['settings'=>['genealogie-theme'=>'dark','genealogie-ui-font'=>str_repeat('a',$n)]]); } catch (Throwable $e) { echo 'refus '; }`;
    php(d, code, ['10']); const files = () => ['site-defaults.json', ...fs.readdirSync(d).filter(f => /publish.*\.json$/.test(f))].map(f => [f, fs.readFileSync(path.join(d, f), 'utf8')]), before = files(); assert.equal(before.length, 2); before.forEach(f => JSON.parse(f[1]));
    const r = spawnSync('bash', ['-c', `trap '' XFSZ; ulimit -f 8; exec php -r "$1" 60000`, 'x', code], { cwd: APP, encoding: 'utf8', env: env(d) }); assert.match(r.stdout, /refus/); assert.deepEqual(files(), before); assert.deepEqual(fs.readdirSync(d).filter(f => /\.part$/.test(f)), []);
  });
  await step('Un octet mal codé dans la base : les écrans se lisent, et une fiche supprimée se restaure', async () => {
    const d = base('oc', `$t=(int)$pdo->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT' LIMIT 1")->fetchColumn(); $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,description) VALUES('person',2,?,'1852',1852,?)")->execute([$t,"n\\xE9e au moulin"]); $pdo->prepare("UPDATE persons SET occupation=? WHERE id=2")->execute(["m\\xE9tayer"]);`);
    await withServer(d, async s => {
      for (const [act, p] of [['bootstrap', {}], ['people', {}], ['person', { id: 2 }]]) { const r = await s.get(act, p); assert.equal(r.status, 200, act + ' ' + JSON.stringify(r.data).slice(0, 200)); }
      assert.equal((await s.post('delete_person', { id: 2 })).status, 200); const c = q(d, `SELECT id, length(before_json) l FROM change_log WHERE action='delete' ORDER BY id DESC LIMIT 1`)[0]; assert.ok(c.l > 100);
      const r = await s.post('restore_change', { id: c.id }); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(q(d, 'SELECT count(*) n FROM events WHERE person_id=2')[0].n, 1);
    });
    assert.deepEqual(JSON.parse(php(d, `require 'lib/bootstrap.php'; require_once 'lib/carres_suite.php'; echo json_encode(cs_sentences('Il aimait beaucoup la petite Zoë. Il a payé tout ce qui était dû.'));`)).filter(t => /Zo$|\\ufffd|�| d$/.test(t)), [], 'jamais une lettre accentuée coupée en deux');
    // ✍️ les noms repérés dans une transcription : l'extrait n'est pas abîmé et le métier est lu, où que tombe la coupure
    assert.deepEqual(JSON.parse(php(d, `require 'lib/bootstrap.php'; require_once 'lib/heritage_tools.php'; $o=[]; for($i=0;$i<40;$i++){ $r=cited_name_suggestions(db(), str_repeat('é',30).str_repeat('x',$i%7).' Jean MARTIN, laboureur demeurant '.str_repeat('a',$i).str_repeat('é',60).' fin.')[0]; if($r['occupation']!=='laboureur'||str_contains($r['snippet'],'?'))$o[]=$i; } echo json_encode($o);`)), []);
  });

  /* ═════════ les écrans : ce qui change pendant un enregistrement ═════════ */
  await step('Un changement fait pendant un enregistrement n’est jamais marqué « ✓ Enregistré »', async () => {
    // dans tous les écrans : après « await post(…) », l'état « modifié » ne s'éteint que si rien n'a changé depuis l'envoi
    const J = path.join(APP, 'assets/js'), bad = [];
    for (const f of fs.readdirSync(J).filter(f => f.endsWith('.js'))) {
      const s = fs.readFileSync(path.join(J, f), 'utf8');
      for (const m of s.matchAll(/await (?:A\(\)\.)?post\('(?:save_|tool_doc_write|pdf_project_write|photo_comparison_write|scan_tool_write|roman_save)[^;]*;([^\n]{0,400})/g)) { const off = /(?<![\w.])((?:this\.|st\.|R\.)?dirty) = false/.exec(m[1]); if (off && !/if \([^()]*===[^()]*\) \{?\s*$/.test(m[1].slice(0, off.index)) && !/heritage-diagrams\.js$/.test(f)) bad.push(f + ' : ' + m[0].slice(0, 80)); }
    }
    assert.deepEqual(bad, []); // (heritage-diagrams.js, fenêtre d'un diagramme : suivi à part)
  });

  /* ═════════ la base elle-même : toute première création, ouverture d'une sauvegarde, « Base active » ═════════ */
  await step('Première création de la base coupée net (0 octet) : l’écran d’installation la refait ; rien à moitié fait n’est laissé', async () => {
    const d = dir('neuve'); fs.writeFileSync(path.join(d, 'genealogy.sqlite'), '');
    await withServer(d, async s => {
      let r = await s.post('premier_start', { usages: ['genealogie'], settings: {} }); assert.equal(r.status, 200, JSON.stringify(r.data));
      r = await s.post('save_person', { first_name: 'Louis', last_name: 'VALOMBRE' }); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(q(d, 'SELECT count(*) n FROM persons')[0].n, 1);
    });
    // disque plein pendant la création : ni base ni morceau, et le deuxième essai marche
    const e = dir('neuve-pleine'), code = `require 'lib/bootstrap.php'; try { init_empty_database(); echo 'faite'; } catch (Throwable $e) { echo 'refus'; }`;
    const r = spawnSync('bash', ['-c', `trap '' XFSZ; ulimit -f 200; exec php -r "$1"`, 'x', code], { cwd: APP, encoding: 'utf8', env: env(e) }); assert.match(r.stdout, /refus/); assert.deepEqual(fs.readdirSync(e).filter(f => /\.sqlite(-|$)/.test(f)), []);
    assert.match(php(e, code), /faite/); assert.ok(q(e, `SELECT count(*) n FROM sqlite_master WHERE type='table'`)[0].n > 20);
  });
  await step('Ouvrir une sauvegarde là où il n’y a personne, mais un carnet et une photo : ils sont gardés dans une copie, et c’est dit', async () => {
    const src = base('ouvre-src'), d = base('ouvre'); let zip; await withServer(src, async s => { zip = path.join(src, 's.zip'); fs.writeFileSync(zip, Buffer.from(await (await s.raw('export_full_backup')).arrayBuffer())); });
    const x = (f, sql) => php(d, `$c=new PDO('sqlite:'.$argv[1]);$c->setAttribute(PDO::ATTR_ERRMODE,PDO::ERRMODE_EXCEPTION);$c->exec($argv[2]);`, [f, sql]), D = path.join(d, 'genealogy.sqlite'); x(D, "DELETE FROM persons; INSERT INTO media(title,filename) VALUES('Photo','p.jpg')");
    const open = s => s.upload('import_package', zip, 's.zip'), kept = p => (fs.existsSync(path.join(p, 'backups')) ? fs.readdirSync(path.join(p, 'backups')).filter(f => /-avant-restauration\.db$/.test(f)) : []);
    await withServer(d, async s => {
      const w = await s.post('carnets_vie_write', { op: 'save', carnet: 'journal', kind: 'ent', title: 'Jour', date: '2026-12-01', data: { text: 'Mon journal' } }); assert.equal(w.status, 200, JSON.stringify(w.data));
      const r = await open(s); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(q(d, 'SELECT count(*) n FROM persons')[0].n, 3); const c = kept(d); assert.equal(c.length, 1, 'une copie de ce qui était là'); assert.ok(r.data.stats.warnings.some(t => t.includes(c[0])), 'et c’est dit');
      await s.login(); const b = await s.post('autobackup_restore', { name: c[0] }); assert.equal(b.status, 200, JSON.stringify(b.data)); assert.deepEqual(q(d, 'SELECT (SELECT count(*) FROM cv_items) c, (SELECT count(*) FROM media) m'), [{ c: 1, m: 1 }]); assert.doesNotMatch(await s.login(), /id="install-screen"/, 'l’écran d’installation ne la cache pas');
    });
    // une installation vraiment vide : pas de copie inutile
    const v = dir('vide'); await withServer(v, async s => { await s.post('premier_start', { usages: ['genealogie'], settings: {} }); const r = await open(s); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.deepEqual(kept(v), []); });
  });
  await step('« Base active » changée dans une fenêtre : l’autre, restée sur l’ancienne, n’écrit rien dans la nouvelle', async () => {
    const d = base('active'), o = base('active-b'); php(o, `$c=new PDO('sqlite:'.$argv[1]);$c->exec("UPDATE persons SET first_name='Rose', last_name='DURAND' WHERE id=1; PRAGMA wal_checkpoint(TRUNCATE)");`, [path.join(o, 'genealogy.sqlite')]);
    fs.mkdirSync(path.join(d, 'bases')); fs.copyFileSync(path.join(o, 'genealogy.sqlite'), path.join(d, 'bases', 'cousins.sqlite'));
    const one = f => JSON.parse(php(d, `$c=new PDO('sqlite:'.$argv[1]); echo json_encode($c->query('SELECT first_name,last_name FROM persons WHERE id=1')->fetch(PDO::FETCH_ASSOC));`, [f])), C = path.join(d, 'bases', 'cousins.sqlite');
    await withServer(d, async s => {
      await s.get('bootstrap'); assert.equal((await s.post('switch_database', { key: 'data/bases/cousins.sqlite' })).status, 200);
      const r = await s.post('save_person', { id: 1, first_name: 'Pierre Louis', last_name: 'MAZAUD', gender: 'male', living_status: 'deceased' }); assert.equal(r.status, 419, JSON.stringify(r.data).slice(0, 200)); assert.match(r.data.error, /autre fenêtre/); assert.deepEqual(one(C), { first_name: 'Rose', last_name: 'DURAND' });
      await s.login(); const b = await s.post('save_person', { id: 1, first_name: 'Rosalie', last_name: 'DURAND', gender: 'female', living_status: 'deceased' }); assert.equal(b.status, 200, 'une fois la page rechargée'); assert.equal(one(C).first_name, 'Rosalie'); assert.equal(one(path.join(d, 'genealogy.sqlite')).first_name, 'Pierre');
    });
  });
  await step('« Histoire d’une maison », « Archives »… : une base sans aucune personne se rouvre, ici et ailleurs', async () => {
    const d = dir('maison'); let zip;
    await withServer(d, async s => {
      assert.equal((await s.post('premier_start', { usages: ['maison'], settings: {} })).status, 200); await s.login(); assert.equal((await s.post('carnets_vie_write', { op: 'save', carnet: 'maison', kind: 'rec', title: 'Toiture', data: { note: 'refaite en 1998' } })).status, 200);
      const a = await s.post('autobackup_now'); assert.equal(a.status, 200); const r = await s.post('autobackup_restore', { name: a.data.files[0].file }); assert.equal(r.status, 200, JSON.stringify(r.data)); await s.login(); assert.equal(q(d, 'SELECT count(*) n FROM cv_items')[0].n, 1);
      zip = path.join(d, 's.zip'); fs.writeFileSync(zip, Buffer.from(await (await s.raw('export_full_backup')).arrayBuffer()));
    });
    const e = dir('maison-ailleurs'); await withServer(e, async s => { const r = await s.upload('import_package', zip, 's.zip'); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(q(e, 'SELECT count(*) n FROM cv_items')[0].n, 1); assert.doesNotMatch(await s.login(), /id="install-screen"/); });
    // une base où il n'y a vraiment rien est toujours refusée
    const n = dir('rien'); await withServer(n, async s => { await s.post('premier_start', { usages: ['genealogie'], settings: {} }); fs.writeFileSync(zip, Buffer.from(await (await s.raw('export_full_backup')).arrayBuffer())); }); const v = dir('rien-b'); await withServer(v, async s => { const r = await s.upload('import_package', zip, 's.zip'); assert.equal(r.status, 422); assert.match(r.data.error, /aucune personne/); });
  });

  /* ═════════ ce qui est rangé hors de la base et des médias, et la clé USB rouverte sur un ordinateur neuf ═════════ */
  const hex = () => crypto.randomBytes(16).toString('hex');
  await step('Copies sur une clé USB, puis ordinateur neuf : photos, photos à trier, objets 3D et registre des factures reviennent', async () => {
    const tel = hex() + '.jpg', prop = hex() + '.jpg', glb = hex() + '.glb', autre = hex() + '.glb', cle = dir('cle');
    const d = base('cle-src', `$pdo->exec("INSERT INTO media(title,filename,thumbnail) VALUES('Mariage','2026/mariage.jpg','vignettes/mariage.jpg')"); houses_ensure($pdo); $pdo->exec("INSERT INTO house_models(name,ext,filename) VALUES('Poêle','glb','${glb}')")`);
    const w = (rel, t) => { fs.mkdirSync(path.dirname(path.join(d, rel)), { recursive: true }); fs.writeFileSync(path.join(d, rel), t); };
    put(d, '2026/mariage.jpg', 'photo'); put(d, 'vignettes/mariage.jpg', 'vignette'); put(d, 'lots/registre.xlsx', 'tableur');
    w('a-trier/' + tel, 'du téléphone'); w('famille-propositions/' + prop, 'de la tante'); w('house-models/' + glb, 'glTF poêle'); w('house-models/' + autre, 'glTF d’une autre généalogie');
    const facture = s => s.post('successoral_write', { op: 'p2_inv_save', kind: 'facture', day: '2026-12-20', client_name: 'Luc MAZAUD', case_number: '2026-014', rate_text: '20', lines: [{ label: 'Recherche', qty: 1, unit_cents: 10000 }] });
    const regs = () => fs.readdirSync(cle).filter(f => /^factures-cabinet-.*\.db$/.test(f)), copies = () => fs.readdirSync(cle).filter(f => /^genealogie-backup-.*\.db$/.test(f)).sort(); let zip;
    await withServer(d, async s => {
      assert.equal((await facture(s)).status, 200); await s.post('autobackup_settings', { dir: cle, media: true, freq: 'day' });
      let r = await s.post('autobackup_now'); assert.ok(r.data.ok, JSON.stringify(r.data)); assert.equal(regs().length, 1, 'le registre est copié'); assert.ok(!fs.existsSync(path.join(cle, 'annexes', 'house-models', autre)), 'pas l’objet d’une autre généalogie');
      await s.post('autobackup_now'); assert.equal(regs().length, 1, 'rien n’a changé : pas une copie de plus');
      zip = path.join(d, 's.zip'); fs.writeFileSync(zip, Buffer.from(await (await s.raw('export_full_backup')).arrayBuffer()));
      // une photo effacée depuis, encore à côté de la copie : « Revenir à cette copie » la remet, sans ramener un fichier que la base ne nomme pas
      fs.rmSync(path.join(d, 'media', '2026', 'mariage.jpg')); fs.rmSync(path.join(d, 'media', 'lots', 'registre.xlsx')); r = await s.post('autobackup_restore', { name: copies()[0] }); assert.equal(r.status, 200, JSON.stringify(r.data));
      assert.equal(fs.readFileSync(path.join(d, 'media', '2026', 'mariage.jpg'), 'utf8'), 'photo'); assert.ok(!fs.existsSync(path.join(d, 'media', 'lots', 'registre.xlsx')));
    });
    const secret = 'x'.repeat(40), here = (n, rel) => { const f = path.join(n, rel); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null; };
    const open = (s, file) => s.post('import_local_path', { path: file }, { 'X-Carnet-Local': secret });
    const back = (n, what) => { assert.equal(here(n, 'media/2026/mariage.jpg'), 'photo', what); assert.equal(here(n, 'media/vignettes/mariage.jpg'), 'vignette', what); assert.equal(here(n, 'media/lots/registre.xlsx'), 'tableur', what);
      assert.equal(here(n, 'a-trier/' + tel), 'du téléphone', what); assert.equal(here(n, 'famille-propositions/' + prop), 'de la tante', what); assert.equal(here(n, 'house-models/' + glb), 'glTF poêle', what); };
    const n = dir('cle-neuf'); await withServer(n, async s => { const r = await open(s, path.join(cle, copies()[0])); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(r.data.stats.media_missing, 0); }, { GENEALOGY_LOCAL_SECRET: secret });
    back(n, 'clé USB'); const inv = p => Number(JSON.parse(php(p, `$c=new PDO('sqlite:'.$argv[1]); echo json_encode($c->query('SELECT count(*) FROM succ_invoices')->fetchColumn());`, [path.join(p, 'factures-cabinet.sqlite')]))); assert.equal(inv(n), 1, 'le registre des factures est remis');
    // un ordinateur où des factures sont déjà commencées : son registre n'est pas remplacé, la pièce de la copie s'ajoute à côté
    const m = dir('cle-factures'); await withServer(m, async s => { await s.post('premier_start', { usages: ['genealogie'], settings: {} }); await s.login(); assert.equal((await facture(s)).status, 200); assert.equal((await facture(s)).status, 200); const r = await open(s, path.join(cle, copies()[0])); assert.equal(r.status, 200, JSON.stringify(r.data)); }, { GENEALOGY_LOCAL_SECRET: secret }); assert.equal(inv(m), 3);
    // une base reçue de quelqu'un (pas une copie automatique) : le dossier « media » d'à côté n'est pas pris
    const o = dir('cle-autre'); fs.copyFileSync(path.join(cle, copies()[0]), path.join(cle, 'cousins.db')); await withServer(o, async s => { assert.equal((await open(s, path.join(cle, 'cousins.db'))).status, 200); }, { GENEALOGY_LOCAL_SECRET: secret }); assert.equal(here(o, 'media/2026/mariage.jpg'), null);
    const z = dir('cle-zip'); await withServer(z, async s => { const r = await s.upload('import_package', zip, 's.zip'); assert.equal(r.status, 200, JSON.stringify(r.data)); }); back(z, 'sauvegarde complète');
  });
  await step('🗄 Archiver un dossier de succession dans un fichier : disque plein, rien ne quitte la base ; un octet mal codé ne vide pas le fichier', async () => {
    const d = base('archive', `succ_dossiers_ensure($pdo); $pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Robert','VALOMBRE','male','deceased')"); $pdo->exec("INSERT INTO media(title,filename) VALUES('Acte','acte.jpg')"); $pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(1,'person',4)")`);
    fs.writeFileSync(path.join(d, 'media', 'acte.jpg'), crypto.randomBytes(3 << 20)); let id;
    await withServer(d, async s => { const r = await s.post('successoral_write', { op: 'save', deceased_id: 4, number: '2026-001' }); assert.equal(r.status, 200, JSON.stringify(r.data)); id = r.data.result.id; assert.equal((await s.post('successoral_write', { op: 'state', id, state: 'clos' })).status, 200); });
    const state = () => q(d, `SELECT (SELECT count(*) FROM succ_cases WHERE deleted_at IS NULL) cases, (SELECT count(*) FROM persons WHERE last_name='VALOMBRE') persons`)[0], dirA = path.join(d, 'backups', 'succ-archives'), files = () => (fs.existsSync(dirA) ? fs.readdirSync(dirA) : []);
    const code = pw => `require 'lib/bootstrap.php'; require 'tests/api_functions.php'; $pdo=db(); $pdo->beginTransaction(); try { $r=succ_p2_archive_file($pdo, ['id'=>${id}, 'keep_addresses'=>1, 'password'=>'${pw}']); $pdo->commit(); echo 'faite '.$r['token']; } catch (Throwable $e) { $pdo->rollBack(); echo 'refus : '.$e->getMessage(); }`;
    const full = (pw, blocks) => spawnSync('bash', ['-c', `trap '' XFSZ; ulimit -f ${blocks}; exec php -r "$1"`, 'x', code(pw)], { cwd: APP, encoding: 'utf8', env: env(d, { GENEALOGY_TEST: '1' }) });
    let r = full('', 2048); assert.match(r.stdout, /refus : .*rien n’est retiré/, r.stdout + r.stderr); assert.deepEqual(state(), { cases: 1, persons: 1 }); assert.deepEqual(files(), []);
    php(d, `$c=new PDO('sqlite:'.$argv[1]); $c->exec("UPDATE persons SET first_name=CAST(x'526f62e9' AS TEXT) WHERE id=4"); $c->exec("UPDATE succ_cases SET title=CAST(x'446f737369e9' AS TEXT)");`, [path.join(d, 'genealogy.sqlite')]);
    r = full('', 'unlimited'); assert.match(r.stdout, /^faite /, r.stdout + r.stderr); assert.deepEqual(state(), { cases: 0, persons: 0 });
    const j = php(d, `$z=new ZipArchive(); $z->open($argv[1]); echo $z->getFromName('dossier.json');`, [path.join(dirA, files()[0])]); assert.match(j, /VALOMBRE/, 'le fichier contient le dossier');
  });
  await step('Base de test ouverte : ses copies ne chassent pas celles de la vraie, dont les derniers changements sont copiés aussi', async () => {
    const d = base('essai'), cle = dir('essai-cle'), wait = () => new Promise(r => setTimeout(r, 1100)); const name = f => JSON.parse(php(d, `$c=new PDO('sqlite:'.$argv[1]); echo json_encode($c->query('SELECT first_name FROM persons WHERE id=1')->fetchColumn());`, [path.join(cle, f)]));
    const all = () => fs.readdirSync(cle).filter(f => /^genealogie-backup-.*\.db$/.test(f)).sort().map(name), set = (s, n) => s.post('save_person', { id: 1, first_name: n, last_name: 'MAZAUD', gender: 'male', living_status: 'deceased' });
    await withServer(d, async s => {
      await s.post('autobackup_settings', { dir: cle, keep: 2, freq: 'day', media: false }); await set(s, 'Vraie'); await s.post('autobackup_now'); await set(s, 'Vraie et changée');
      const k = (await s.post('clone_database', { name: 'essai' })).data.key; await s.post('switch_database', { key: k }); await s.login(); await set(s, 'Essai');
      for (let i = 0; i < 3; i++) { await wait(); const r = await s.post('autobackup_now'); assert.ok(r.data.ok, JSON.stringify(r.data)); }
      assert.deepEqual(all(), ['Vraie', 'Vraie et changée', 'Essai', 'Essai']); const st = (await s.get('autobackup_status')).data; assert.equal(st.genealogies, 1); assert.deepEqual(st.copies.map(c => c.base === 'genealogy.sqlite').filter(Boolean).length, 2);
    });
  });
  await step('Registre des factures : ni proposé, ni ouvert, ni supprimé comme une « Base active »', async () => {
    const d = base('registre'), f = path.join(d, 'factures-cabinet.sqlite');
    await withServer(d, async s => {
      assert.equal((await s.post('successoral_write', { op: 'p2_inv_save', kind: 'facture', day: '2026-12-20', client_name: 'Luc MAZAUD', rate_text: '20', lines: [{ label: 'x', qty: 1, unit_cents: 1000 }] })).status, 200); assert.ok(fs.existsSync(f));
      assert.deepEqual((await s.get('database_profiles')).data.databases.map(b => b.key), ['data/genealogy.sqlite']);
      for (const a of ['switch_database', 'delete_database']) for (const key of ['data/factures-cabinet.sqlite', 'data/Factures-Cabinet.sqlite']) assert.notEqual((await s.post(a, { key })).status, 200, a);
      assert.ok(fs.existsSync(f)); assert.equal((await s.get('bootstrap')).status, 200);
    });
  });
  await step('🏠 Un objet 3D effacé dans une copie remise à côté : celui de la première généalogie reste ; sans autre usage, son fichier part', async () => {
    const f = 'c'.repeat(32) + '.glb', seed = `houses_ensure($pdo); $pdo->exec("INSERT INTO house_models(name,ext,filename) VALUES('Armoire','glb','${f}')");`;
    const d = base('objet3d', seed), copie = path.join(d, 'genealogies', 'copie-1'), file = path.join(d, 'house-models', f);
    fs.mkdirSync(copie, { recursive: true }); fs.copyFileSync(path.join(base('objet3d-b', seed), 'genealogy.sqlite'), path.join(copie, 'genealogy.sqlite'));
    fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, 'glTF armoire');
    const open = active => fs.writeFileSync(path.join(d, 'genealogies.json'), JSON.stringify({ active, main_name: 'La première', list: [{ id: 'copie-1', name: 'La copie' }] }));
    const drop = () => withServer(d, async s => { const r = await s.post('delete_house_model', { id: 1 }); assert.equal(r.status, 200, JSON.stringify(r.data)); });
    open('copie-1'); await drop(); assert.ok(fs.existsSync(file), 'la première généalogie montre encore cet objet');
    open(''); await withServer(d, async s => assert.equal((await s.raw('house_model', { id: 1 })).status, 200));
    await drop(); assert.ok(!fs.existsSync(file), 'plus personne ne s’en sert : le fichier part');
  });
  await step('Une copie ou une sauvegarde abîmée : l’app parle d’elle, jamais de ta généalogie, qui va bien', async () => {
    const d = base('autre', `for($i=0;$i<4000;$i++)$pdo->exec("INSERT INTO notes(entity_type,entity_id,title,body) VALUES('person',1,'Souvenir $i','".str_repeat('page ',40)."')"); $pdo->exec("PRAGMA wal_checkpoint(TRUNCATE)");`);
    const bak = path.join(d, 'backups'); fs.mkdirSync(bak, { recursive: true }); const whole = fs.readFileSync(path.join(d, 'genealogy.sqlite'));
    const bad = { 'genealogie-backup-20200101-000000-aa01-auto.db': Buffer.from('pas une base'), 'genealogie-backup-20200102-000000-aa02-auto.db': whole.subarray(0, Math.floor(whole.length / 2 / 4096) * 4096), 'genealogie-backup-20200103-000000-aa03-auto.db': Buffer.concat([whole.subarray(0, 4096), Buffer.alloc(whole.length - 4096, 7)]) };
    for (const [n, b] of Object.entries(bad)) fs.writeFileSync(path.join(bak, n), b);
    const told = (what, n, r) => { const say = `${what}, ${n} : ${JSON.stringify(r.data).slice(0, 300)}`; assert.equal(r.status, 422, say); assert.match(r.data.error, /abîmée|lisible/, say); assert.doesNotMatch(r.data.error, /ta généalogie est abîmé|SQLSTATE/, say); };
    await withServer(d, async s => {
      for (const n of Object.keys(bad)) for (const [what, r] of [['revenir à cette copie', await s.post('autobackup_restore', { name: n })], ['comparer', await s.get('compare_database', { source: 'backup:' + n })]]) told(what, n, r);
      for (const n of Object.keys(bad)) { const r = await s.post('test_backup_restore', { backup_name: n }); assert.equal(r.status, 200, n + JSON.stringify(r.data)); assert.notEqual(r.data.result.integrity, 'ok', n); assert.doesNotMatch(r.data.result.integrity, /SQLSTATE/); }
      assert.equal(q(d, 'SELECT count(*) n FROM persons')[0].n, 3); assert.equal((await s.get('bootstrap')).status, 200); assert.equal((await s.get('autobackup_status', { check: 1 })).data.damaged, false);
    });
    await withServer(dir('autre-vide'), async s => { for (const n of Object.keys(bad)) told('ouvrir la sauvegarde sur un ordinateur neuf', n, await s.upload('import_package', path.join(bak, n), n)); });
  });
  await step('Tables créées à la première utilisation : plusieurs premiers enregistrements en même temps passent tous', async () => {
    const d = base('ensemble'); await withServer(d, async s => {
      const many = [];
      for (let i = 0; i < 5; i++) {
        many.push(s.post('carnets_vie_write', { op: 'save', carnet: 'peche', kind: 'rec', title: 'Coin ' + i, spot: { lat: 45 + i / 10, lon: 1 }, data: { t: 'coin' } }), s.post('carnets_vie_write', { op: 'save', carnet: 'journal', kind: 'ent', title: 'J' + i, date: '2026-12-01', data: { text: 't' } }),
          s.post('successoral_write', { op: 'p2_inv_save', kind: 'devis', day: '2026-12-20', client_name: 'C' + i, rate_text: '20', lines: [{ label: 'x', qty: 1, unit_cents: 1000 }] }), s.post('gia_write', { op: 'page_save', kind: 'funeral', data: { mode: 'cremation', place: 'Le Puy ' + i } }));
      }
      const res = await Promise.all(many); assert.deepEqual(res.filter(r => r.status !== 200).map(r => r.status + ' ' + JSON.stringify(r.data).slice(0, 160)), []);
    }, {}, 5);
    assert.equal(q(d, 'SELECT count(*) n FROM cv_items')[0].n, 10); assert.equal(q(d, 'PRAGMA integrity_check')[0].integrity_check, 'ok');
    assert.equal(Number(JSON.parse(php(d, `$c=new PDO('sqlite:'.$argv[1]); echo json_encode($c->query('SELECT count(*) FROM succ_invoices')->fetchColumn());`, [path.join(d, 'factures-cabinet.sqlite')]))), 5);
  });

  console.log(`\n${passed} réussis, ${failed} ratés`);
})().catch(e => { console.error(e); process.exitCode = 1; });
