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

  console.log(`\n${passed} réussis, ${failed} ratés`);
})().catch(e => { console.error(e); process.exitCode = 1; });
