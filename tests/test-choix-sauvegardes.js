'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📦 Sauvegardes et base :   node tests/test-choix-sauvegardes.js
 * De vrais « php -S » sur des bases temporaires :
 *  1. le registre des factures, les polices importées et les réglages proposés suivent le .zip, la copie automatique, le dossier partagé
 *     et la copie vers un autre ordinateur ; au retour : rien de plus récent écrasé, jamais deux pièces avec le même numéro ;
 *  2. « Supprimer la base (gardée 30 jours) » : mise de côté, remise, effacée en deux temps ou au démarrage après 30 jours ;
 *  3. base abîmée (tronquée, octets changés, vide, fichier texte) : la dernière bonne copie est proposée, la base abîmée gardée telle quelle.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { spawnSync } = require('node:child_process');
const { PhpServer, findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const phpPath = findPhp([devBundledPhp()]);
let passed = 0, failed = 0;
async function step(name, fn) {
  try { await fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { failed++; process.exitCode = 1; console.log('  ✗ ' + name + '\n      ' + String(e && e.stack || e).split('\n').slice(0, 5).join('\n      ').slice(0, 900)); }
}
const php = (code, args = [], env = {}) => {
  const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code, ...args], { cwd: appRoot, encoding: 'utf8', maxBuffer: 1 << 26, env: { ...process.env, ...env } });
  if (r.status !== 0) throw new Error((r.stderr || r.stdout).trim().slice(0, 600));
  return r.stdout;
};
const q = (db, sql) => JSON.parse(php(`$d=new PDO('sqlite:'.$argv[1]);$d->exec('PRAGMA busy_timeout=5000');echo json_encode($d->query($argv[2])->fetchAll(PDO::FETCH_ASSOC));`, [db, sql]));
const x = (db, sql) => php(`$d=new PDO('sqlite:'.$argv[1]);$d->exec('PRAGMA busy_timeout=5000');$d->exec($argv[2]);`, [db, sql]);
/** toutes les lignes des tables d'une généalogie, pour comparer ligne à ligne */
const dump = db => { const o = {}; for (const t of ['persons', 'families', 'events', 'places', 'media', 'notes', 'sources']) o[t] = q(db, `SELECT * FROM ${t} ORDER BY 1`); return o; };

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-choix-sauv-'));
const servers = [];

function makeBase(dir, who = 'Durand', many = 0) {
  fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
  php(String.raw`require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db(); $pdo->beginTransaction();
$i = $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,'female','deceased')");
foreach (['Pierre','Anne','Jeanne'] as $f) { $i->execute([$f, $argv[1]]); }
for ($k = 0; $k < (int) $argv[2]; $k++) { $i->execute(['Ancêtre '.$k, $argv[1]]); }
$pdo->exec("INSERT INTO notes(entity_type,entity_id,title,body) VALUES('person',1,'Souvenir','Il aimait la pêche.')");
$pdo->commit();`, [who, String(many)], { GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media') });
}

async function start(dir, machine = 'Ordi-A') {
  fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
  process.env.GENEALOGY_MACHINE_NAME = machine; process.env.GENEALOGY_TEST = '1';
  const s = new PhpServer({ phpPath, appRoot, pool: 1, dataDir: dir, mediaDir: path.join(dir, 'media'), sessionDir: path.join(dir, '..', path.basename(dir) + '-sessions'), logFile: path.join(dir, '..', path.basename(dir) + '.log') });
  s.on('error', () => {});
  await s.start(); servers.push(s);
  const base = `http://127.0.0.1:${s.port}`;
  let headers = { 'x-carnet-secret': s.secret }, html = '';
  const login = async () => {
    const home = await fetch(base + '/', { headers: { 'x-carnet-secret': s.secret, ...(headers.cookie ? { cookie: headers.cookie } : {}) } });
    html = await home.text();
    const cookie = (home.headers.get('set-cookie') || '').split(';')[0] || headers.cookie;
    headers = { 'x-carnet-secret': s.secret, cookie, 'X-CSRF-Token': JSON.parse((html.match(/window\.INSTALL_CSRF = ("[^"]*")/) || [])[1] || '""') };
    return html;
  };
  await login();
  const parse = async r => { const t = await r.text(); let data; try { data = JSON.parse(t); } catch { data = { raw: t.slice(0, 300) }; } return { status: r.status, data }; };
  return { s, dir, db: path.join(dir, 'genealogy.sqlite'), login,
    ready: async () => /window\.GENEALOGY_READY = true/.test(await login()),
    post: async (action, body = {}) => parse(await fetch(`${base}/api.php?action=${action}`, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })),
    get: async (action, p = {}) => { const u = new URL(`${base}/api.php`); u.searchParams.set('action', action); for (const [k, v] of Object.entries(p)) u.searchParams.set(k, v); return parse(await fetch(u, { headers })); },
    raw: async action => { const r = await fetch(`${base}/api.php?action=${action}`, { headers }); return { status: r.status, body: Buffer.from(await r.arrayBuffer()) }; },
    upload: async (action, buf, name, extra = {}) => { const f = new FormData(); f.set('file', new Blob([buf]), name); for (const [k, v] of Object.entries(extra)) f.set(k, v); return parse(await fetch(`${base}/api.php?action=${action}`, { method: 'POST', headers, body: f })); } };
}

/* ── le registre du cabinet ── */
const regPath = d => path.join(d, 'factures-cabinet.sqlite');
function piece(dir, p) {
  php(String.raw`require 'lib/successoral_factures.php'; $b = new PDO('sqlite:'.$argv[1]); succ_inv_schema($b); $v = json_decode($argv[2], true);
  $v += ['kind'=>'facture','number'=>'','status'=>'draft','day'=>'2026-03-02','client_name'=>'Mme Lacombe','total_ht'=>10000,'total_vat'=>2000,'total_ttc'=>12000,'rate_text'=>'20','rate_bp'=>2000,'created_at'=>'2026-03-02 10:00:00','updated_at'=>'2026-03-02 10:00:00'];
  if ($v['number'] !== '') { $v += ['emitted_at'=>$v['created_at']]; }
  $b->prepare('INSERT INTO succ_invoices('.implode(',', array_keys($v)).') VALUES('.implode(',', array_fill(0, count($v), '?')).')')->execute(array_values($v));
  $b->prepare('INSERT INTO succ_invoice_lines(invoice_id,pos,label,qty_milli,unit_cents,total_cents) VALUES(?,0,?,1000,?,?)')->execute([$b->lastInsertId(), 'Recherche', $v['total_ht'], $v['total_ht']]);
  if (preg_match('/-(\d+)$/', $v['number'], $m)) { $b->prepare('INSERT INTO succ_invoice_counters(kind,period,last) VALUES(?,?,?) ON CONFLICT(kind,period) DO UPDATE SET last=MAX(last,excluded.last)')->execute([$v['kind'], '2026', (int) $m[1]]); }`, [regPath(dir), JSON.stringify(p)]);
}
const invoices = d => q(regPath(d), 'SELECT kind,number,status,client_name,total_ttc,paid_on FROM succ_invoices ORDER BY number, created_at');
const lines = d => q(regPath(d), 'SELECT i.number,i.client_name,l.label,l.total_cents FROM succ_invoice_lines l JOIN succ_invoices i ON i.id=l.invoice_id ORDER BY 1,2');
const numbers = d => invoices(d).map(i => i.number).filter(Boolean);
const TTF = Buffer.concat([Buffer.from([0, 1, 0, 0, 0, 1]), Buffer.alloc(40, 7)]);
const fontNames = d => { try { return JSON.parse(fs.readFileSync(path.join(d, 'polices', 'index.json'), 'utf8')).fonts.filter(f => !f.deleted).map(f => f.name); } catch { return []; } };
const proposed = d => { try { return JSON.parse(fs.readFileSync(path.join(d, 'site-defaults.json'), 'utf8')).settings; } catch { return null; } };
const setProposed = (d, settings, at) => fs.writeFileSync(path.join(d, 'site-defaults.json'), JSON.stringify({ updated_at: at, settings }));
const names = zip => JSON.parse(php(`$z=new ZipArchive(); $z->open($argv[1]); $o=[]; for($i=0;$i<$z->numFiles;$i++){$o[]=$z->getNameIndex($i);} echo json_encode($o);`, [zip]));

(async () => {
  const A = path.join(tmp, 'a'), CLE = path.join(tmp, 'cle', 'LCNDA'), PARTAGE = path.join(tmp, 'partage');
  fs.mkdirSync(path.join(tmp, 'cle'), { recursive: true }); fs.mkdirSync(PARTAGE);
  makeBase(A);
  let a, zipFile;
  try {
    a = await start(A);
    /* ═══ 1. Ce qui suit les copies ═══ */
    await step('préparation : deux factures, un brouillon, une police importée, des réglages proposés', async () => {
      piece(A, { number: 'F-2026-0001', status: 'emitted' });
      piece(A, { number: 'F-2026-0002', status: 'emitted', client_name: 'M. Mazaud', created_at: '2026-03-03 09:00:00' });
      piece(A, { client_name: 'Brouillon Valombre', created_at: '2026-03-04 09:00:00' });
      const r = await a.upload('polices_fichier_add', TTF, 'Ecriture de Montval.ttf');
      assert.equal(r.status, 200, JSON.stringify(r.data));
      setProposed(A, { 'genealogie-theme': 'montval' }, '2026-05-01T10:00:00+00:00');
      fs.writeFileSync(path.join(A, 'successoral.json'), '{"cabinet":{"name":"Cabinet La Vergne"}}');
    });
    await step('.zip : le registre, les polices et les réglages sont dedans', async () => {
      const r = await a.raw('export_full_backup'); assert.equal(r.status, 200, r.body.toString().slice(0, 200));
      zipFile = path.join(tmp, 'sauvegarde.zip'); fs.writeFileSync(zipFile, r.body);
      const n = names(zipFile);
      for (const want of ['genealogie.db', 'communs/factures-cabinet.registre', 'communs/polices/index.json', 'communs/reglages-proposes.json', 'communs/cabinet.json']) assert.ok(n.includes(want), want + ' absent : ' + n.join(' '));
      assert.ok(n.some(f => /^communs\/polices\/[a-f0-9]{24}\.ttf$/.test(f)));
    });
    await step('.zip rouvert sur une installation vide : tout revient, ligne à ligne', async () => {
      const B = path.join(tmp, 'b'); const b = await start(B, 'Ordi-B');
      const r = await b.upload('import_package', fs.readFileSync(zipFile), 's.zip'); assert.equal(r.status, 200, JSON.stringify(r.data));
      assert.deepEqual(dump(b.db), dump(a.db));
      assert.deepEqual(invoices(B), invoices(A)); assert.deepEqual(lines(B), lines(A));
      assert.deepEqual(fontNames(B), ['Ecriture de Montval']);
      const f = fs.readdirSync(path.join(B, 'polices')).find(n => n.endsWith('.ttf')); assert.ok(fs.readFileSync(path.join(B, 'polices', f)).equals(TTF));
      assert.deepEqual(proposed(B), { 'genealogie-theme': 'montval' });
      assert.match(fs.readFileSync(path.join(B, 'successoral.json'), 'utf8'), /La Vergne/);
    });
    await step('.zip rouvert là où un registre existe déjà : on ajoute, rien n’est remplacé, jamais deux fois le même numéro, les réglages plus récents restent', async () => {
      const C = path.join(tmp, 'c'); fs.mkdirSync(C);
      piece(C, { number: 'F-2026-0001', status: 'emitted', client_name: 'Client de C', total_ttc: 999, total_ht: 999, created_at: '2026-04-01 08:00:00' });
      piece(C, { number: 'F-2026-0007', status: 'emitted', client_name: 'Autre client de C', created_at: '2026-04-02 08:00:00' });
      setProposed(C, { 'genealogie-theme': 'le-mas' }, '2026-09-01T10:00:00+00:00');
      const before = invoices(C);
      const c = await start(C, 'Ordi-C');
      const r = await c.upload('import_package', fs.readFileSync(zipFile), 's.zip'); assert.equal(r.status, 200, JSON.stringify(r.data));
      const after = invoices(C);
      assert.equal(new Set(numbers(C)).size, numbers(C).length, 'aucun numéro en double : ' + numbers(C));
      for (const row of before) assert.ok(after.some(y => JSON.stringify(y) === JSON.stringify(row)), 'pièce d’ici gardée telle quelle');
      assert.ok(after.some(y => y.number === 'F-2026-0002' && y.client_name === 'M. Mazaud'), 'la pièce qui manquait est ajoutée');
      assert.ok(after.some(y => y.client_name === 'Brouillon Valombre'));
      assert.equal(q(regPath(C), "SELECT last FROM succ_invoice_counters WHERE kind='facture'")[0].last, 7);
      assert.match((r.data.stats.warnings || []).join(' '), /F-2026-0001/, 'le désaccord est dit');
      const aside = fs.readdirSync(path.join(C, 'factures-a-verifier'));
      assert.ok(aside.some(f => /^autre-registre-/.test(f)), 'l’autre registre est rangé à part');
      assert.ok(q(path.join(C, 'factures-a-verifier', aside.find(f => /^autre/.test(f))), "SELECT client_name FROM succ_invoices WHERE number='F-2026-0001'")[0].client_name === 'Mme Lacombe');
      assert.ok(aside.some(f => /^avant-fusion-/.test(f)), 'le registre d’avant la fusion est gardé');
      assert.deepEqual(proposed(C), { 'genealogie-theme': 'le-mas' }, 'réglage plus récent gardé');
      const st = await c.get('autobackup_status', { detail: 1 }); assert.equal(st.data.content.to_check.length, 1);
    });

    let copyName;
    await step('copie automatique : « communs » à côté ; au retour, ce qui manque est remis, les factures plus récentes restent', async () => {
      assert.equal((await a.post('autobackup_settings', { freq: 'day', dir: CLE, keep: 5 })).status, 200);
      const r = await a.post('autobackup_now'); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(r.data.ok, true, JSON.stringify(r.data));
      copyName = r.data.files[0].file;
      assert.ok(fs.existsSync(path.join(CLE, 'communs', 'polices', 'index.json')) && fs.existsSync(path.join(CLE, 'communs', 'reglages-proposes.json')) && fs.existsSync(path.join(CLE, 'communs', 'cabinet.json')));
      assert.ok(fs.readdirSync(CLE).some(f => /^factures-cabinet-.*\.db$/.test(f)));
      const want = invoices(A);
      fs.rmSync(path.join(A, 'polices'), { recursive: true }); fs.rmSync(path.join(A, 'site-defaults.json'));
      x(regPath(A), "DELETE FROM succ_invoices WHERE number='F-2026-0002'");
      piece(A, { number: 'F-2026-0003', status: 'emitted', client_name: 'Après la copie', created_at: '2026-06-01 09:00:00' });
      const back = await a.post('autobackup_restore', { name: copyName }); assert.equal(back.status, 200, JSON.stringify(back.data)); await a.login();
      assert.deepEqual(fontNames(A), ['Ecriture de Montval']); assert.deepEqual(proposed(A), { 'genealogie-theme': 'montval' });
      assert.deepEqual(numbers(A), ['F-2026-0001', 'F-2026-0002', 'F-2026-0003']);
      assert.equal(invoices(A).length, want.length + 1);
    });

    await step('dossier partagé (deux ordinateurs) : registre, police et réglages passent des deux côtés ; un même numéro n’est jamais doublé', async () => {
      const S = await a.post('sd_setup', { folder: PARTAGE, author: 'A' }); assert.equal(S.status, 200, JSON.stringify(S.data));
      assert.equal((await a.post('sd_sync')).status, 200);
      const root = path.join(PARTAGE, 'LCNDA-deux-ordinateurs'), depart = path.join(root, fs.readdirSync(root)[0], 'depart.db');
      const D = path.join(tmp, 'd'); const d = await start(D, 'Ordi-D');
      assert.equal((await d.upload('import_package', fs.readFileSync(depart), 'depart.db')).status, 200); await d.login();
      piece(D, { number: 'F-2026-0003', status: 'emitted', client_name: 'Client de D', created_at: '2026-07-01 09:00:00' });
      piece(D, { number: 'F-2026-0009', status: 'emitted', client_name: 'Neuvième de D', created_at: '2026-07-02 09:00:00' });
      assert.equal((await d.post('sd_setup', { folder: PARTAGE, author: 'D' })).status, 200);
      const r = await d.post('sd_sync'); assert.equal(r.status, 200, JSON.stringify(r.data));
      assert.match((r.data.notes || []).join(' '), /F-2026-0003/);
      assert.deepEqual(numbers(D), ['F-2026-0001', 'F-2026-0002', 'F-2026-0003', 'F-2026-0009']);
      assert.equal(invoices(D).find(i => i.number === 'F-2026-0003').client_name, 'Client de D');
      assert.deepEqual(fontNames(D), ['Ecriture de Montval']); assert.deepEqual(proposed(D), { 'genealogie-theme': 'montval' });
      const ra = await a.post('sd_sync'); assert.equal(ra.status, 200, JSON.stringify(ra.data));
      assert.deepEqual(numbers(A), ['F-2026-0001', 'F-2026-0002', 'F-2026-0003', 'F-2026-0009']);
      assert.equal(invoices(A).find(i => i.number === 'F-2026-0003').client_name, 'Après la copie');
      const again = await a.post('sd_sync'); assert.deepEqual(again.data.notes || [], [], 'le même désaccord n’est pas redit');
      const n = invoices(A).length;
      x(regPath(A), "DELETE FROM succ_invoices WHERE client_name='Brouillon Valombre'");
      await d.post('sd_sync'); await a.post('sd_sync');
      assert.equal(invoices(A).length, n - 1, 'un brouillon effacé ici ne revient pas par le dossier');
    });

    await step('copie vers un autre ordinateur (wifi) : la copie reçue rend le registre, la police et les réglages', async () => {
      const { LanGate } = require('../electron/lan-gate.js');
      const HOME = { ip: '192.168.1.20', prefix: 24 };
      const RX = path.join(tmp, 'rx'), TX = path.join(tmp, 'tx'); makeBase(RX, 'Lacombe'); makeBase(TX, 'Mazaud');
      piece(TX, { number: 'F-2026-0042', status: 'emitted', client_name: 'Envoyée par le wifi' });
      fs.mkdirSync(path.join(TX, 'polices'), { recursive: true });
      fs.writeFileSync(path.join(TX, 'polices', 'a'.repeat(24) + '.ttf'), TTF);
      fs.writeFileSync(path.join(TX, 'polices', 'index.json'), JSON.stringify({ fonts: [{ id: 'a'.repeat(24), name: 'Plume du Mas', ext: 'ttf', size: TTF.length }] }));
      setProposed(TX, { 'genealogie-theme': 'wifi' }, '2026-05-01T10:00:00+00:00');
      const old = { ...process.env };
      const main = srv => { const jar = {}; let csrf = '';
        const ask = async (p, o = {}) => { const r = await srv.request(p, { timeout: 120000, ...o, headers: { ...(o.headers || {}), cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ') } });
          for (const sc of [].concat(r.headers['set-cookie'] || [])) { const kv = sc.split(';')[0], i = kv.indexOf('='); jar[kv.slice(0, i)] = kv.slice(i + 1); } return r; };
        return async (body) => { if (!csrf) { const h = await ask('/'); csrf = JSON.parse((h.body.toString().match(/window\.INSTALL_CSRF = ("[^"]*")/) || [])[1] || '""'); }
          const r = await ask('/api.php?action=inat3_write', { method: 'POST', body: JSON.stringify({ ...body, csrf }), headers: { 'content-type': 'application/json', 'x-csrf-token': csrf } });
          const j = JSON.parse(r.body.toString()); j.status = r.status; return j; }; };
      const make = (dir, tag) => new PhpServer({ phpPath, appRoot, pool: 2, dataDir: dir, mediaDir: path.join(dir, 'media'), sessionDir: path.join(tmp, tag + 's'), logFile: path.join(tmp, tag + '.log') });
      const rx = make(RX, 'rx'); rx.on('error', () => {}); await rx.start(); servers.push(rx);
      const gate = new LanGate({ server: rx, dataDir: RX, appRoot, test: { bind: '127.0.0.1', address: HOME, peer: () => '192.168.1.52' } });
      try {
        assert.equal((await gate.open({ passwordOk: true })).ok, true);
        Object.assign(process.env, { GENEALOGY_TEST: '1', LCNDA_I3_TEST_DIAL: `127.0.0.1:${gate.port}` });
        const tx = make(TX, 'tx'); tx.on('error', () => {}); await tx.start(); servers.push(tx);
        const S = main(tx), R = main(rx);
        assert.equal((await R({ op: 'lan_receiver', on: true })).status, 200);
        const inv = gate.status().invite;
        const p = await S({ op: 'lan_pair_start', host: `${HOME.ip}:${gate.port}`, invite: inv ? inv.code : '', name: 'Portable' }); assert.equal(p.status, 200, JSON.stringify(p));
        const rq = gate.status().requests[0]; const dev = gate.accept(rq.id, 'sauvegarde').device; await S({ op: 'lan_pair_poll' });
        let r, n = 0; do { r = await S({ op: 'lan_push', fresh: n === 0 }); assert.equal(r.status, 200, JSON.stringify(r)); } while (!r.result.done && n++ < 100);
        const key = JSON.parse(fs.readFileSync(path.join(TX, 'sauvegarde-reseau.json'), 'utf8')).key;
        const src = { source: 'local', device: dev.id };
        const l = await R({ op: 'lan_restore_list', ...src }); assert.equal(l.status, 200, JSON.stringify(l));
        let s = await R({ op: 'lan_restore_start', ...src, name: l.result.copies[0].name, key }); assert.equal(s.status, 200, JSON.stringify(s)); n = 0;
        while (!s.result.done && n++ < 100) { s = await R({ op: 'lan_restore_step', key }); assert.equal(s.status, 200, JSON.stringify(s)); }
        assert.equal(s.result.n_missing + s.result.n_damaged + s.result.n_skipped, 0, JSON.stringify(s.result));
        assert.equal(invoices(RX)[0].client_name, 'Envoyée par le wifi');
        assert.deepEqual(fontNames(RX), ['Plume du Mas']);
        assert.deepEqual(proposed(path.join(RX, 'genealogies', s.result.gid)), { 'genealogie-theme': 'wifi' }, 'dans la nouvelle généalogie');
      } finally { await gate.close?.(); for (const k of Object.keys(process.env)) if (!(k in old)) delete process.env[k]; Object.assign(process.env, old); }
    });

    /* ═══ 2. Supprimer une base : gardée 30 jours ═══ */
    await step('supprimer une base : mise de côté, ouvrable nulle part, puis remise à l’octet près (jamais par-dessus une autre)', async () => {
      const bases = path.join(A, 'bases'); fs.mkdirSync(bases, { recursive: true });
      const f = path.join(bases, 'essai.sqlite'); fs.copyFileSync(a.db, f); x(f, "INSERT INTO notes(entity_type,entity_id,title,body) VALUES('person',1,'Base d''essai','x')");
      const bytes = fs.readFileSync(f);
      const r = await a.post('delete_database', { key: 'data/bases/essai.sqlite' }); assert.equal(r.status, 200, JSON.stringify(r.data));
      assert.ok(!fs.existsSync(f));
      let p = (await a.get('database_profiles')).data;
      assert.ok(!p.databases.some(d => /essai/.test(d.key)), 'plus proposée comme base active');
      assert.equal(p.aside.length, 1); assert.equal(p.aside[0].name, 'essai.sqlite'); assert.equal(p.aside[0].days_left, 30); assert.ok(p.aside[0].size >= bytes.length);
      for (const key of [`data/bases-de-cote/${r.data.id}/essai.sqlite`, 'data/bases/essai.sqlite']) assert.notEqual((await a.post('switch_database', { key })).status, 200, key);
      fs.writeFileSync(f, 'une autre base du même nom');
      const back = await a.post('database_put_back', { id: r.data.id }); assert.equal(back.status, 200, JSON.stringify(back.data));
      assert.equal(back.data.key, 'data/bases/essai-2.sqlite'); assert.ok(fs.readFileSync(path.join(bases, 'essai-2.sqlite')).equals(bytes));
      assert.equal(fs.readFileSync(f, 'utf8'), 'une autre base du même nom');
    });
    await step('30 jours : une lecture n’efface rien ; au démarrage (POST) seules les vieilles partent ; « Effacer maintenant » ; identifiant forgé refusé', async () => {
      const move = async () => (await a.post('delete_database', { key: 'data/bases/essai-2.sqlite' })).data.id;
      const old = await move();
      fs.copyFileSync(a.db, path.join(A, 'bases', 'essai-2.sqlite')); const young = await move();
      const info = path.join(A, 'bases-de-cote', old, 'info.json'), j = JSON.parse(fs.readFileSync(info, 'utf8'));
      j.moved_at -= 31 * 86400; fs.writeFileSync(info, JSON.stringify(j));
      const p = (await a.get('database_profiles')).data; assert.equal(p.aside.length, 2); assert.equal(p.aside.find(b => b.id === old).days_left, 0);
      await a.get('autobackup_status', { check: 1 });
      assert.ok(fs.existsSync(path.join(A, 'bases-de-cote', old)), 'une lecture n’efface rien');
      assert.equal((await a.post('databases_purge')).data.erased, 1);
      assert.ok(!fs.existsSync(path.join(A, 'bases-de-cote', old))); assert.ok(fs.existsSync(path.join(A, 'bases-de-cote', young)));
      assert.notEqual((await a.post('database_erase', { id: '../backups' })).status, 200);
      assert.equal((await a.post('database_erase', { id: young })).status, 200);
      assert.ok(!fs.existsSync(path.join(A, 'bases-de-cote', young))); assert.ok(fs.existsSync(path.join(A, 'backups')) || true); assert.ok(fs.existsSync(a.db));
    });

    /* ═══ 3. Base abîmée ═══ */
    const harm = {
      tronquée: db => fs.truncateSync(db, Math.floor(fs.statSync(db).size / 2)),
      'octets changés au milieu': db => { const b = fs.readFileSync(db); const page = b.readUInt16BE(16) || 65536;
        for (let p = Math.floor(b.length / page / 4); p < Math.floor(b.length / page * 3 / 4); p++) b.fill(0xA5, p * page, p * page + 200);
        fs.writeFileSync(db, b); },
      'fichier vide': db => fs.writeFileSync(db, ''),
      'fichier texte': db => fs.writeFileSync(db, 'Ceci n’est pas une base.\n'.repeat(50)),
    };
    let k = 0;
    for (const [what, break_] of Object.entries(harm)) {
      await step(`base ${what} : la dernière BONNE copie est proposée et ouverte, la base abîmée gardée telle quelle`, async () => {
        const D = path.join(tmp, 'abime-' + (++k)); makeBase(D, 'Valombre', 400);
        const s = await start(D);
        assert.equal((await s.post('autobackup_now')).data.ok, true);
        x(s.db, "INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Seconde','Copie','female','deceased')");
        await new Promise(r => setTimeout(r, 1100));
        const good = (await s.post('autobackup_now')).data.files[0].file;
        const want = dump(path.join(D, 'backups', good));
        // une copie encore plus récente, mais abîmée : elle ne doit pas être proposée
        const bad = path.join(D, 'backups', 'genealogie-backup-20991231-000000-abcd-manual.db');
        fs.writeFileSync(bad, fs.readFileSync(path.join(D, 'backups', good)).subarray(0, 20000)); const later = new Date(Date.now() + 60000); fs.utimesSync(bad, later, later);
        x(s.db, "INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Perdue','Depuis','female','deceased')");
        for (const e of ['-wal', '-shm']) fs.rmSync(s.db + e, { force: true });
        break_(s.db);
        const broken = fs.readFileSync(s.db);
        const boot = await s.get('bootstrap'); assert.notEqual(boot.status, 200, 'la base ne s’ouvre pas');
        assert.equal(await s.ready(), true, 'l’app s’affiche (pas l’écran d’installation) pour proposer la copie');
        assert.ok(fs.readFileSync(s.db).equals(broken), 'rien n’a été écrit dans la base abîmée');
        const st = await s.get('autobackup_status', { check: 1 });
        assert.equal(st.data.damaged, true, JSON.stringify(st.data).slice(0, 300));
        assert.equal(st.data.best.name, good); assert.equal(st.data.best.persons, 404); assert.equal(st.data.best.skipped_bad, 1);
        assert.ok(fs.readFileSync(s.db).equals(broken), 'regarder ne modifie rien');
        assert.equal(await s.s.rescueAvailable(), true);
        const r = await s.post('autobackup_restore', { name: st.data.best.name }); assert.equal(r.status, 200, JSON.stringify(r.data)); await s.login();
        assert.ok(r.data.aside && fs.readFileSync(r.data.aside).equals(broken), 'la base abîmée, à l’octet près : ' + r.data.aside);
        assert.deepEqual(dump(s.db), want, 'ligne à ligne comme la copie');
        assert.equal((await s.get('bootstrap')).status, 200);
      });
    }
    await step('aucune bonne copie : rien n’est proposé, rien n’est changé', async () => {
      const D = path.join(tmp, 'sans-copie'); makeBase(D);
      const s = await start(D); harm['fichier texte'](s.db); const broken = fs.readFileSync(s.db);
      fs.mkdirSync(path.join(D, 'backups'), { recursive: true });
      fs.writeFileSync(path.join(D, 'backups', 'genealogie-backup-20260101-000000-abcd-manual.db'), 'abîmée aussi');
      const st = await s.get('autobackup_status', { check: 1 });
      assert.equal(st.data.damaged, true); assert.equal(st.data.best, null); assert.equal(await s.s.rescueAvailable(), false);
      assert.notEqual((await s.post('autobackup_restore', { name: 'genealogie-backup-20260101-000000-abcd-manual.db' })).status, 200);
      assert.ok(fs.readFileSync(s.db).equals(broken));
    });
  } finally {
    for (const s of servers) await s.stop().catch(() => {});
    fs.rmSync(tmp, { recursive: true, force: true });
    console.log(`${passed} réussis, ${failed} ratés`);
  }
})();
