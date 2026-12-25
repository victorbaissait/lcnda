'use strict';
/**
 * Plusieurs « ordinateurs » pour un essai : un dossier temporaire chacun (jamais la vraie base), avec son propre « php -S ».
 *   const O = require('./lib/ordinateurs.js')('mon-essai');
 *   const a = O.base('a', 'du PHP avec $pdo ouvert'), b = O.vide('b');
 *   await O.avec(a, async s => { await s.post('action', {...}); await s.get('action', {...}); await s.zip(fichier); });
 *   O.q(a, 'SELECT …') lit la base ; O.php(a, code) lance du PHP dans l'app sur ce dossier.
 */
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), net = require('node:net');
const { spawn, spawnSync } = require('node:child_process');
const APP = path.resolve(__dirname, '../..');
const INI = ['-d', 'upload_max_filesize=2G', '-d', 'post_max_size=2G', '-d', 'memory_limit=512M', '-d', 'max_execution_time=300'];

module.exports = nom => {
  process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), `lcnda-${nom}-`)), alive = new Set();
  process.on('exit', () => { for (const p of alive) { try { process.kill(-p.pid, 'SIGKILL'); } catch { } } fs.rmSync(TMP, { recursive: true, force: true }); });
  const vide = n => { const d = fs.mkdtempSync(path.join(TMP, n + '-')); fs.mkdirSync(path.join(d, 'media')); return d; };
  const env = (d, extra = {}) => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), LCNDA_KEYRING_KEY: '', ...extra });
  const php = (d, code, args = [], extra = {}) => {
    const r = spawnSync('php', [...INI, '-r', code, ...args], { cwd: APP, encoding: 'utf8', env: env(d, extra), maxBuffer: 1 << 28 });
    if (r.status !== 0) throw new Error((r.stderr || r.stdout || 'php').slice(0, 1500));
    return r.stdout;
  };
  const q = (d, sql) => JSON.parse(php(d, `$c=new PDO('sqlite:'.$argv[1]);$c->setAttribute(PDO::ATTR_ERRMODE,PDO::ERRMODE_EXCEPTION);$c->exec('PRAGMA busy_timeout=5000');$s=$c->query($argv[2]);echo json_encode($s->columnCount()?$s->fetchAll(PDO::FETCH_ASSOC):[]);`, [path.join(d, 'genealogy.sqlite'), sql]));
  /** Pierre MAZAUD (1) et Anne LACOMBE (2), décédés, Jeanne MAZAUD (3), vivante */
  const base = (n, seed = '') => {
    const d = vide(n);
    const out = php(d, `require 'lib/paths.php'; $p=new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p=null; require 'lib/bootstrap.php'; $pdo=db();
      $pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Pierre','MAZAUD','male','deceased'),('Anne','LACOMBE','female','deceased'),('Jeanne','MAZAUD','female','living')"); ${seed}; echo 'ok';`);
    if (!out.endsWith('ok')) throw new Error(out.slice(0, 1500));
    return d;
  };
  const port = () => new Promise((ok, ko) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); s.on('error', ko); });
  async function serveur(d, extra = {}, workers = 1) {
    const n = await port(), log = fs.openSync(path.join(d, 'php.log'), 'a');
    const p = spawn('php', [...INI, '-S', `127.0.0.1:${n}`, '-t', APP, path.join(APP, 'router.php')], { cwd: APP, env: env(d, { PHP_CLI_SERVER_WORKERS: String(workers), GENEALOGY_SESSION_DIR: path.join(d, 'sessions'), ...extra }), stdio: ['ignore', log, log], detached: true });
    alive.add(p);
    const url = `http://127.0.0.1:${n}`;
    for (let i = 0; i < 200; i++) { try { if ((await fetch(url + '/__health')).ok) break; } catch { } await new Promise(r => setTimeout(r, 50)); }
    let cookie = '', csrf = '';
    const entrer = async () => {
      const h = await fetch(url + '/', { headers: cookie ? { cookie } : {} }); cookie = (h.headers.get('set-cookie') || cookie).split(';')[0];
      const t = await h.text(), m = t.match(/window\.INSTALL_CSRF = ("[^"]*")/) || t.match(/"csrf":("[^"]*")/); csrf = m ? JSON.parse(m[1]) : '';
      if (!csrf) throw new Error('page sans jeton');
    };
    await entrer();
    const lis = async r => { const t = await r.text(); let data; try { data = JSON.parse(t); } catch { data = t; } return { status: r.status, data }; };
    const adresse = (action, params = {}) => { const x = new URL(url + '/api.php'); x.searchParams.set('action', action); for (const [k, v] of Object.entries(params)) x.searchParams.set(k, v); return x; };
    const brut = (action, params = {}, init = {}) => fetch(adresse(action, params), { ...init, headers: { 'X-CSRF-Token': csrf, cookie, ...(init.headers || {}) } });
    const post = async (action, body = {}, headers = {}) => lis(await brut(action, {}, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) }));
    const get = async (action, params = {}, headers = {}) => lis(await brut(action, params, { headers }));
    const envoie = async (action, file, name, fields = {}) => { const f = new FormData(); f.append('file', new Blob([fs.readFileSync(file)]), name); for (const [k, v] of Object.entries(fields)) f.append(k, v); f.append('csrf', csrf); return lis(await brut(action, {}, { method: 'POST', body: f })); };
    const zip = async file => { fs.writeFileSync(file, Buffer.from(await (await brut('export_full_backup')).arrayBuffer())); return file; };
    const importe = async file => { const r = await envoie('import_package', file, 'sauvegarde.zip'); await entrer(); return r; };
    const stop = () => new Promise(ok => { alive.delete(p); if (p.exitCode !== null || p.signalCode) return ok(); p.once('exit', ok); try { process.kill(-p.pid, 'SIGTERM'); } catch { ok(); } });
    return { d, url, post, get, brut, envoie, zip, importe, entrer, stop };
  }
  const avec = async (d, fn, extra, workers) => { const s = await serveur(d, extra, workers); try { return await fn(s); } finally { await s.stop(); } };
  return { APP, TMP, vide, base, php, q, serveur, avec };
};
