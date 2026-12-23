#!/usr/bin/env node
'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📖 🕯 Récits et souvenirs dans la copie « 📤 Partager avec la famille », et leurs commentaires rapportés par fichier
 * (lib/family_share.php fs_texts, lib/famille_commente.php, assets/js/family-share-viewer.js, famille-commente.js, heritage-partage.js).
 *     node tests/test-famille-commente-recits.js      (sans navigateur : un vrai « php -S », la page de la copie jouée dans Node)
 *  - rien d'un vivant, d'une fiche confidentielle, d'un dossier ou du coin secret ; les noms retirés ; images réduites, sans EXIF ; plafonds ;
 *  - un commentaire écrit dans la copie (sur un passage, sur tout le texte) revient au bon endroit, même si le récit a changé ou disparu ;
 *  - un fichier fabriqué ou abîmé est refusé ; lire n'écrit rien ; chaque défaut remis exprès est attrapé.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
let passed = 0, failed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

const phpPath = findPhp([devBundledPhp()]);
if (!phpPath) { console.log('— PHP absent : essai sauté'); process.exit(0); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-fcr-')), dir = path.join(tmp, 'data'), mediaDir = path.join(tmp, 'media');
fs.mkdirSync(dir, { recursive: true }); fs.mkdirSync(mediaDir, { recursive: true });
const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: mediaDir, GENEALOGY_SKIP_REFERENCE: '1' };
const php = (code, ...args) => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code, ...args.map(String)], { cwd: appRoot, encoding: 'utf8', env, maxBuffer: 1 << 27 }); if (r.status !== 0) throw new Error((r.stderr || r.stdout || 'PHP').slice(0, 2000)); return r.stdout; };
/** ce qui ne doit jamais sortir, ni dans une phrase, ni dans un titre, ni dans un nom d'image */
const SECRETS = ['Hélène', 'Lucie', 'DURAND', 'VIVANT-XYZ', 'BOULANGERIE-XYZ', 'PRIVE-XYZ', 'CONDAMNATION-XYZ', 'SEUL-XYZ', 'CULTE-XYZ', 'DOSSIER-XYZ', 'COIN-XYZ', 'MASQUE-XYZ', 'ORIGINE-XYZ', 'SCELLE-XYZ', 'CADENAS-XYZ'];

php(String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
foreach (['bal','groupe','masque','dossier','conf','scelle','jardin'] as $i => $f) { $im = imagecreatetruecolor(2400, 1800); imagefill($im, 0, 0, imagecolorallocate($im, 40 * $i, 90, 60)); imagejpeg($im, MEDIA_DIR.'/'.$f.'.jpg', 90); }
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_private,is_start) VALUES
 (1,'Jean','MAZAUD','male','deceased',0,1),(2,'Marie','LACOMBE','female','deceased',0,0),(3,'Louis','MAZAUD','male','deceased',0,0),
 (4,'Hélène','MAZAUD','female','living',0,0),(5,'Paul','DURAND','male','deceased',1,0),(6,'Jeanne','LACOMBE','female','deceased',0,0),(7,'Lucie','MAZAUD','female','unknown',0,0)");
$pdo->exec("INSERT INTO places(id,name,country) VALUES(1,'Naves','France')");
$t = fn($g) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope='person' ORDER BY id LIMIT 1")->fetchColumn();
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES('person',?,?,?,?,1)");
foreach ([[1,'BIRT',1851],[1,'DEAT',1920],[2,'BIRT',1855],[2,'DEAT',1930],[3,'BIRT',1880],[3,'DEAT',1950],[4,'BIRT',1990],[5,'BIRT',1890],[5,'DEAT',1960],[6,'BIRT',1885],[6,'DEAT',1970],[7,'BIRT',1985]] as $e) { $ev->execute([$e[0], $t($e[1]), (string) $e[2], $e[2]]); }
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2),(2,3,6)");
$pdo->exec("INSERT INTO family_children(family_id,child_id,position) VALUES(1,3,1),(1,4,2),(2,7,1)");
$pdo->exec("INSERT INTO media(id,title,media_type,filename) VALUES(1,'Le bal du village','image','bal.jpg'),(2,'Groupe VIVANT-XYZ','image','groupe.jpg'),(3,'MASQUE-XYZ','image','masque.jpg'),(4,'DOSSIER-XYZ','image','dossier.jpg'),(5,'MASQUE-XYZ bis','image','conf.jpg'),(6,'SCELLE-XYZ','image','scelle.jpg'),(7,'Hélène au jardin','image','jardin.jpg')");
$pdo->exec("INSERT INTO media_tags(media_id,person_id) VALUES(2,4)");
require_once 'lib/visibilite.php'; vis_ensure($pdo);
$pdo->exec("INSERT INTO element_visibility(entity_type,entity_id,confidential,masked) VALUES('media',3,0,1),('media',5,1,0)");
recits_schema($pdo);
$b = $pdo->prepare('INSERT INTO person_biographies(person_id,text) VALUES(?,?)');
$b->execute([1, "Jean naît à Naves en 1851. Il garde les vaches dès sept ans.\n\nSa fille Hélène MAZAUD habite Tulle. Hélène tient la BOULANGERIE-XYZ. Il fauche les prés avec Antoine.\n\nIl se marie à Naves. 🔒 Il est condamné, CONDAMNATION-XYZ. Il meurt en 1920.\n\nIl parlait de Paul DURAND, PRIVE-XYZ. Il aimait la clairette &amp; le &lt;vin&gt; doux."]);
$b->execute([3, "Louis part au front en 1914.\nIl revient décoré."]); $b->execute([4, 'VIVANT-XYZ : le récit d’une vivante.']); $b->execute([5, 'PRIVE-XYZ : le récit d’un confidentiel.']);
$b->execute([6, str_repeat('Elle brodait des draps. ', 3000)]);
$m = $pdo->prepare('INSERT INTO family_memories(id,kind,title,content,origin_text,notes) VALUES(?,?,?,?,?,?)');
foreach ([[1,'story','La clairette de Jean',"Il chantait en fauchant.\nLe soir, il jouait de la vielle.\nLouis MAZAUD l’accompagnait, RECENT-XYZ."],[2,'story','Le secret VIVANT-XYZ','VIVANT-XYZ relié aussi à une vivante.'],[3,'story','Chez Paul PRIVE-XYZ','PRIVE-XYZ relié à un confidentiel.'],
  [4,'story','SEUL-XYZ','SEUL-XYZ relié à personne.'],[5,'quote','CULTE-XYZ','CULTE-XYZ « Ah ben ça ! »'],[6,'recipe','Le gâteau de Hélène MAZAUD','Paul DURAND apporta le vin PRIVE-XYZ. On dansa toute la nuit.'],[7,'tradition','La veillée de Louis','On écossait les châtaignes.'],[8,'story','🔒 Marqué à la main','CADENAS-XYZ']] as $r) { $m->execute([...$r, 'ORIGINE-XYZ', 'ORIGINE-XYZ']); }
$pdo->exec("INSERT INTO family_memory_people(memory_id,person_id) VALUES(1,1),(2,1),(2,4),(3,1),(3,5),(5,1),(6,1),(7,3),(8,1)");
$pdo->exec("INSERT INTO family_collection_media(collection_type,collection_id,media_id,position) VALUES('family_memory',1,1,0),('family_memory',1,2,1),('family_memory',1,3,2),('family_memory',1,4,3),('family_memory',1,5,4),('family_memory',1,6,5),('family_memory',1,7,6),('family_memory',2,1,0)");
require_once 'lib/enquete_modeles.php'; enqm_ensure($pdo);
$pdo->exec("INSERT INTO investigations(id,person_id,title) VALUES(1,1,'DOSSIER-XYZ')"); $pdo->exec("INSERT INTO investigation_conf(investigation_id,conf) VALUES(1,1)"); $pdo->exec("INSERT INTO investigation_media(investigation_id,media_id) VALUES(1,4)");
require_once 'lib/carnets_vie.php'; cv_schema($pdo); $pdo->exec("INSERT INTO cv_items(carnet,kind,title,data_json) VALUES('journal','ent','COIN-XYZ','{\"text\":\"COIN-XYZ\"}')");
if ($pdo->query("SELECT 1 FROM sqlite_master WHERE name='tresor_items'")->fetchColumn()) { $c = array_column($pdo->query('PRAGMA table_info(tresor_items)')->fetchAll(PDO::FETCH_ASSOC), 'name'); if (in_array('open_at', $c, true)) { $pdo->prepare("INSERT INTO tresor_items(kind,title,data_json,open_at) VALUES('letter','SCELLE-XYZ',?,'2099-01-01')")->execute([json_encode(['media' => [6]])]); } }
echo 'ok';`);

const dbFile = path.join(dir, 'genealogy.sqlite');
const run = (q, ...a) => php(`$p=new PDO('sqlite:'.$argv[1]);$p->exec('PRAGMA foreign_keys=ON');$p->prepare($argv[2])->execute(array_slice($argv,3));`, dbFile, q, ...a);
const rows = (q, ...a) => JSON.parse(php(`$p=new PDO('sqlite:'.$argv[1]);$s=$p->prepare($argv[2]);$s->execute(array_slice($argv,3));echo json_encode($s->fetchAll(PDO::FETCH_ASSOC));`, dbFile, q, ...a));
const fingerprint = () => php(`$p=new PDO('sqlite:'.$argv[1]);$h=json_encode($p->query("SELECT name,sql FROM sqlite_master ORDER BY name")->fetchAll(PDO::FETCH_NUM));foreach(['persons','media','person_biographies','family_memories','family_memory_people','family_collection_media','fcm_posts','fcm_copies','investigations'] as $t){try{$h.=$t.json_encode($p->query("SELECT * FROM $t")->fetchAll(PDO::FETCH_NUM));}catch(Throwable $e){}}echo sha1($h);`, dbFile);
const readZip = f => JSON.parse(php(`$z=new ZipArchive();$z->open($argv[1]);$o=[];for($i=0;$i<$z->numFiles;$i++){$n=$z->getNameIndex($i);$c=$z->getFromIndex($i);$s=str_ends_with($n,'.jpg')?getimagesizefromstring($c):[0,0];$o[$n]=['size'=>strlen($c),'w'=>$s[0],'text'=>preg_match('/\\.(html|txt)$/',$n)?$c:'','exif'=>str_contains($c,'Exif')];}echo json_encode($o);`, f));
const dataOf = html => JSON.parse(html.match(/<script id="fs-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const leaks = (s, skip = []) => SECRETS.filter(x => !skip.includes(x) && String(s).includes(x));

/* ═════ la page de la copie jouée dans Node : un petit document, juste ce que family-share-viewer.js demande ═════ */
class Nd {
    constructor(tag) { this.tagName = String(tag).toUpperCase(); this.kids = []; this.at = {}; this.ev = {}; this.className = ''; this.value = ''; this.hidden = false; this.parent = null; this.txt = null; }
    set textContent(v) { this.kids = []; this.txt = String(v); }
    get textContent() { return this.txt !== null && !this.kids.length ? this.txt : (this.txt || '') + this.kids.map(k => k.textContent).join(''); }
    appendChild(n) { this.kids.push(n); n.parent = this; return n; }
    setAttribute(k, v) { this.at[k] = String(v); if (k === 'value') this.value = String(v); if (k === 'id') this.id = String(v); }
    getAttribute(k) { return k in this.at ? this.at[k] : null; }
    addEventListener(k, f) { (this.ev[k] = this.ev[k] || []).push(f); }
    fire(k) { (this.ev[k] || []).forEach(f => f({ type: k, target: this, key: '', preventDefault() {} })); }
    click() { if (this.tagName === 'A' && this.at.download) { Nd.saved = { name: this.at.download, href: this.at.href }; } this.fire('click'); }
    focus() {} setSelectionRange() {} remove() { if (this.parent) this.parent.kids = this.parent.kids.filter(k => k !== this); }
    all(f, out = []) { for (const k of this.kids) { if (k instanceof Nd) { if (f(k)) out.push(k); k.all(f, out); } } return out; }
    cls(c) { return this.all(n => (' ' + n.className + ' ').includes(` ${c} `)); }
    querySelector(s) { return this.cls(s.slice(1))[0] || null; }
}
function openCopy(data, store = {}) {
    const app = new Nd('div'), body = new Nd('body'), blobs = []; app.id = 'fs-app'; body.appendChild(app);
    const listeners = {}, location = { hash: '' };
    const doc = { title: '', body, activeElement: null, createElement: x => new Nd(x), createTextNode: s => { const n = new Nd('#text'); n.textContent = s; return n; }, addEventListener() {}, removeEventListener() {}, querySelector: s => body.querySelector(s),
        getElementById: id => (id === 'fs-data' ? { textContent: JSON.stringify(data) } : body.all(n => n.id === id)[0] || null) };
    const win = { localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; } }, addEventListener: (k, f) => { listeners[k] = f; }, scrollTo() {} };
    vm.runInNewContext(read('assets/js/family-share-viewer.js'), { document: doc, window: win, location, history: { replaceState: (a, b, h) => { location.hash = h; } }, URL: { createObjectURL: b => { blobs.push(b); return 'blob:' + blobs.length; }, revokeObjectURL() {} }, Blob, setTimeout: () => 0, console, JSON, String, Number, Object, Math, Date, RegExp });
    const go = h => { location.hash = h; listeners.hashchange(); return app; };
    const button = s => app.all(n => n.tagName === 'BUTTON' && n.textContent.includes(s))[0];
    return { app, go, store, button, send: async () => { blobs.length = 0; button('Renvoyer mes commentaires').click(); return blobs.length ? blobs[0].text() : ''; } };
}
/** écrit dans une case (texte) */
const type = (ta, s) => { ta.value = s; ta.fire('input'); };

/* ═════ un défaut remis exprès : les deux fichiers du serveur recopiés, avec une phrase changée ═════ */
let nMut = 0;
function build(muts = [], { opts = {}, file = null, check = false } = {}) {
    const d = path.join(tmp, 'mut' + (++nMut)); fs.mkdirSync(d);
    for (const f of ['famille_commente.php', 'family_share.php']) {
        let s = read('lib/' + f);
        for (const [g, from, to] of muts) if (g === f) { assert.ok(s.includes(from), `le code a changé, défaut à revoir : ${from.slice(0, 80)}`); s = s.split(from).join(to); }
        s = s.split(`__DIR__ . '/famille_commente.php'`).join(JSON.stringify(path.join(d, 'famille_commente.php'))).split('__DIR__').join(JSON.stringify(path.join(appRoot, 'lib')));
        fs.writeFileSync(path.join(d, f), s);
    }
    return JSON.parse(php(String.raw`
require 'lib/bootstrap.php'; $pdo = db(); require_once 'lib/gedcom.php'; require_once 'lib/visibilite.php'; require_once 'lib/comptes_famille.php';
$api = file_get_contents('api.php'); $at = strpos($api, 'function person_select(): string'); eval(substr($api, $at, strpos($api, "\n}\n", $at) + 3 - $at)); $at = strpos($api, 'function export_death_cutoff_year(): ?int'); eval(substr($api, $at, strpos($api, "\n}\n", $at) + 3 - $at)); // les deux seules fonctions d'api.php dont la copie a besoin
$cut = json_decode($argv[2], true)['cutoff'] ?? ''; if ($cut !== '') { $_GET['death_cutoff_year'] = $cut; }
require $argv[1].'/famille_commente.php'; require $argv[1].'/family_share.php';
private_events_shadow($pdo); vis_shadow($pdo, true, true, false); // les mêmes vues que fc_publish_build : les photos des dossiers 🔐 sont retirées et comptées par family_share_build
$o = json_decode($argv[2], true);
if ($argv[3] !== '') { echo json_encode(fcm_import_read($pdo, ['file' => file_get_contents($argv[3])])); return; }
$p = family_share_build($pdo, fs_options($o + ['photos' => '1', 'docs' => '1', 'notes' => '1', 'recits' => '1'])); $c = '';
try { family_share_check($p); } catch (Throwable $e) { $c = $e->getMessage(); }
echo json_encode(['data' => $p['data'], 'summary' => $p['summary'], 'check' => $c, 'files' => count($p['files'])], JSON_INVALID_UTF8_SUBSTITUTE);`, d, JSON.stringify(opts), file || ''));
}

(async () => {
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const server = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`; let cookie = '', csrf = '';
    try {
        for (let i = 0; i < 150; i++) { try { const r = await fetch(base); const h = await r.text(); if (r.ok && /INSTALL_CSRF/.test(h)) { cookie = (r.headers.getSetCookie?.() || []).map(c => c.split(';')[0]).join('; '); csrf = (/window\.INSTALL_CSRF = "([^"]+)"/.exec(h) || [])[1] || ''; break; } } catch (_) {} await new Promise(r => setTimeout(r, 400)); }
        assert.ok(csrf, 'le serveur d’essai ne répond pas');
        const get = (action, q = {}) => fetch(`${base}api.php?${new URLSearchParams({ action, ...q })}`, { headers: { cookie } });
        const owner = async (op, d = {}) => { const r = await fetch(`${base}api.php?action=fc_write`, { method: 'POST', headers: { cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: JSON.stringify({ csrf, op, ...d }) }); return { ...(await r.json().catch(() => ({}))), status: r.status }; };
        const items = async () => (await (await get('fc_comments')).json()).items;
        const ALL = { photos: '1', docs: '1', notes: '1', recits: '1', living: 'hide', title: 'Les MAZAUD' };
        const zip = async q => { const r = await get('family_share_export', q); const b = Buffer.from(await r.arrayBuffer()); assert.equal(r.status, 200, b.toString().slice(0, 400)); const f = path.join(tmp, 'copie.zip'); fs.writeFileSync(f, b); const z = readZip(f); return { z, html: z['index.html'].text, data: dataOf(z['index.html'].text) }; };
        const token = (await owner('fcm_copy_new', { title: 'Les MAZAUD' })).token;
        assert.match(String(token), /^[a-f0-9]{20}$/);
        const before = fingerprint();
        let copy = null, jean = null, clairette = null;

        await t('1. la copie contient les récits et les souvenirs permis, et rien d’un vivant, d’un confidentiel, d’un dossier, du coin secret', async () => {
            copy = await zip({ ...ALL, comments: token }); const x = copy.data.texts;
            assert.deepEqual(x.map(y => y.k), ['recit', 'recit', 'recit', 'souvenir', 'souvenir', 'souvenir']);
            const nm = i => copy.data.people.find(p => p.i === i);
            jean = x.find(y => y.k === 'recit' && nm(y.p[0]).f === 'Jean'); clairette = x.find(y => y.t === 'La clairette de Jean');
            assert.equal(jean.x, 'Jean naît à Naves en 1851. Il garde les vaches dès sept ans.\n\n[passage retiré] [passage retiré] Il fauche les prés avec Antoine.\n\nIl se marie à Naves. Il meurt en 1920.\n\n[passage retiré] Il aimait la clairette & le <vin> doux.');
            assert.deepEqual(x.filter(y => y.k === 'souvenir').map(y => y.t).sort(), ['La clairette de Jean', 'La veillée de Louis', 'Un souvenir'], 'le titre qui nomme une vivante devient neutre');
            assert.equal(x.find(y => y.t === 'Un souvenir').x, '[passage retiré] On dansa toute la nuit.');
            assert.deepEqual(leaks(copy.html), []); assert.deepEqual(leaks(Object.keys(copy.z).join()), []);
            assert.ok(x.every(y => /^[a-f0-9]{16}$/.test(y.ck))); assert.equal(new Set(x.map(y => y.ck)).size, 6);
        });
        await t('2. « prénom seulement » : le prénom sur sa fiche, jamais une phrase sur elle ; sans la case : aucun texte, et rien pour une demande qui n’en parle pas', async () => {
            const f = await zip({ ...ALL, living: 'first', comments: token }); assert.ok(f.data.people.some(p => p.lv && p.f === 'Hélène')); assert.deepEqual(leaks(JSON.stringify(f.data.texts)), []); assert.deepEqual(leaks(f.html, ['Hélène', 'Lucie']), []);
            const no = await zip({ ...ALL, recits: '0' }); assert.equal(no.data.texts, undefined); assert.doesNotMatch(no.html, /vielle|châtaignes|dès sept ans/);
            const q = { ...ALL }; delete q.recits; assert.equal((await (await get('family_share_preview', q)).json()).summary.recits, 0, 'la mise en ligne (fc_publish_build) ne les demande pas');
            assert.doesNotMatch(read('lib/comptes_famille_en_ligne.php'), /recits/);
        });
        await t('3. images : réduites, sans EXIF ; celle où une vivante est repérée, la masquée, la confidentielle, celle du dossier et de la lettre scellée restent, comme celle dont le titre nomme une vivante', async () => {
            const jpg = Object.keys(copy.z).filter(n => n.endsWith('.jpg')); assert.deepEqual(jpg.sort(), ['photos/m1.jpg', 'photos/t1.jpg']);
            assert.equal(copy.z['photos/m1.jpg'].w, 1600); assert.equal(copy.z['photos/t1.jpg'].w, 360); assert.ok(jpg.every(n => !copy.z[n].exif));
            assert.deepEqual(clairette.md, [0]); assert.equal(copy.data.media[0].t, 'Le bal du village');
            assert.equal((await zip({ ...ALL, photos: '0', docs: '0' })).data.media.length, 0);
        });
        await t('4. résumé avant de fabriquer, branche choisie, texte trop long coupé et dit ; réglage « Personne » respecté', async () => {
            const s = (await (await get('family_share_preview', ALL)).json()).summary;
            assert.deepEqual([s.recits, s.souvenirs, s.texts_skipped_hidden, s.texts_skipped_alone, s.passages_removed], [3, 3, 5, 1, 4], JSON.stringify(s));
            const long = copy.data.texts.find(y => y.cut); assert.equal([...long.x].length, 60000); assert.ok(copy.html.length < 400000);
            const b = await zip({ ...ALL, branches: JSON.stringify([{ mode: 'ascendants', person: 1, generations: 3 }]) }); assert.deepEqual(b.data.texts.map(y => y.t || y.k), ['recit', 'La clairette de Jean', 'Un souvenir'], 'ni le récit ni la veillée de Louis');
            const was = await owner('settings', { settings: { textes: 'non' } }); assert.equal(was.status, 200, JSON.stringify(was));
            const n = (await (await get('family_share_preview', ALL)).json()).summary; assert.equal(n.texts_off, 1); assert.equal(n.recits + n.souvenirs, 0);
            await owner('settings', { settings: was.prev || { textes: 'notes' } }); assert.equal((await (await get('family_share_preview', ALL)).json()).summary.recits, 3);
        });
        await t('4 bis. « cacher aussi les décès récents » vaut pour les récits et les souvenirs : ni ceux de ces personnes, ni une phrase qui les nomme', async () => {
            assert.match(clairette.x, /RECENT-XYZ/); const c = await zip({ ...ALL, death_cutoff_year: '1940' });
            assert.deepEqual(c.data.texts.map(y => y.t || y.k), ['recit', 'La clairette de Jean', 'Un souvenir']); assert.doesNotMatch(JSON.stringify(c.data.texts), /Louis|RECENT-XYZ|front en 1914|brodait/);
        });
        await t('4 ter. la fenêtre « Partager » : la case cochée au départ comme les photos, retenue, envoyée ; le résumé dit ce qui reste', async () => {
            const summary = (await (await get('family_share_preview', ALL)).json()), store = {}, asked = [];
            const open = async () => {
                const parts = {}, part = s => s === '[data-fs-crit]' ? null : (parts[s] = parts[s] || { innerHTML: '', hidden: false, ev: {}, addEventListener(k, f) { this.ev[k] = f; }, querySelector: () => null });
                let dlg = null; const plural = (n, a, b) => `${n} ${n > 1 ? b || a + 's' : a}`;
                const win = { LCNDA_APP: { escapeHtml: s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'), plural, pickerField: () => '', api: async (a, p) => { asked.push(p); return summary; } }, LCNDA_UI: {}, LCNDA_EXT: { openDialog: o => { dlg = o; return o; } } };
                vm.runInNewContext(read('assets/js/heritage-partage.js'), { window: win, document: { getElementById: () => null, querySelector: () => null }, localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } }, setTimeout: f => { f(); return 0; }, clearTimeout() {}, URL, location: { href: 'http://x/' }, console });
                win.LCNDA_FAMILY_SHARE.open(); dlg.onOpen({ querySelector: part }); await new Promise(r => setTimeout(r, 30));
                return { body: dlg.body, sum: () => part('[data-fs-summary]').innerHTML, tick: async (name, on) => { part('.h-dialog-body').ev.change({ target: { name, checked: on, closest: () => null } }); await new Promise(r => setTimeout(r, 30)); } };
            };
            const a = await open(); assert.match(a.body, /name="recits" checked> 📖 Les récits et les souvenirs/); assert.equal(asked.at(-1).recits, 1);
            assert.match(a.sum(), /Récits : 3 · souvenirs : 3/); assert.match(a.sum(), /laissés de côté : 5 \(ils parlent/); assert.match(a.sum(), /laissés de côté : 1 \(reliés à personne/); assert.match(a.sum(), /Passages retirés[^<]*: 4 /);
            await a.tick('recits', false); assert.equal(asked.at(-1).recits, 0); assert.doesNotMatch(a.sum(), /📖/); assert.doesNotMatch((await open()).body, /name="recits" checked/, 'le choix est retenu');
        });
        await t('5. lire n’écrit rien : résumé, copie et liste des commentaires laissent la base telle quelle', async () => {
            const a = fingerprint(); await zip({ ...ALL, comments: token }); await items(); assert.equal(fingerprint(), a); assert.equal(typeof before, 'string');
        });

        /* ═════ la page de la copie, puis le retour ═════ */
        let page = null, sent = '';
        await t('6. la page de la copie : liste, un texte par page, liens depuis la fiche ; rien n’est posé comme du HTML', async () => {
            page = openCopy(copy.data); assert.ok(page.app.textContent.includes('Récits et souvenirs'));
            let a = page.go('#recits'); assert.equal(a.cls('fs-main')[0].cls('fs-plink').length, 6); assert.ok(a.textContent.includes('Le récit de Jean MAZAUD'));
            const p = copy.data.people.find(y => y.f === 'Jean'); a = page.go('#p/' + p.i); assert.ok(a.textContent.includes('Son récit et ses souvenirs')); assert.ok(a.all(n => n.at.href === '#texte/' + (copy.data.texts.indexOf(jean) + 1)).length);
            a = page.go('#texte/' + (copy.data.texts.indexOf(jean) + 1)); assert.equal(a.cls('fs-tx-p').length, 4); assert.equal(a.cls('fs-tx-b').length, 4); assert.ok(a.textContent.includes('le <vin> doux'));
            assert.doesNotMatch(read('assets/js/family-share-viewer.js'), /\.innerHTML|insertAdjacentHTML|outerHTML|document\.write/); assert.deepEqual(leaks(a.textContent), []);
            a = page.go('#texte/99'); assert.ok(a.textContent.includes('Récits et souvenirs'), 'une adresse inconnue ne casse rien');
            const plain = openCopy({ ...copy.data, comments: undefined, texts: copy.data.texts.map(({ ck, ...y }) => y) }); assert.equal(plain.go('#texte/1').cls('fs-tx-b').length, 0);
            assert.ok(!openCopy({ ...copy.data, texts: undefined }).app.textContent.includes('Récits'), 'une copie sans récits : pas d’onglet vide');
        });
        await t('7. un mot sur un passage, un mot sur tout le récit, un sur un souvenir : gardés dans le navigateur, puis renvoyés avec leur passage', async () => {
            let a = page.go('#texte/' + (copy.data.texts.indexOf(jean) + 1));
            const r2 = a.cls('fs-tx-row'); assert.equal(r2[1].cls('fs-rv-c')[0].hidden, true); r2[1].cls('fs-tx-b')[0].click(); assert.equal(r2[1].cls('fs-rv-c')[0].hidden, false);
            type(r2[1].cls('fs-rv-c')[0], 'Antoine était son voisin.'); type(r2[0].cls('fs-rv-c')[0], 'Oui !'); type(r2[2].cls('fs-rv-c')[0], 'Oui !');
            type(a.cls('fs-cm')[0].cls('fs-rv-c')[0], 'Quel beau récit.');
            a = page.go('#texte/' + (copy.data.texts.indexOf(clairette) + 1)); type(a.cls('fs-tx-row')[1].cls('fs-rv-c')[0], 'La vielle est chez moi.');
            const long = copy.data.texts.findIndex(y => y.cut); a = page.go('#texte/' + (long + 1)); type(a.cls('fs-tx-row')[0].cls('fs-rv-c')[0], 'Elle brodait bien.'); assert.ok(a.textContent.includes('trop longue pour cette copie'));
            const again = openCopy(copy.data, page.store); assert.ok(again.go('#texte/' + (copy.data.texts.indexOf(jean) + 1)).cls('fs-rv-c').some(n => n.value === 'Antoine était son voisin.'), 'retrouvé en rouvrant la copie');
            sent = await page.send(); const j = JSON.parse(sent); assert.equal(j.items.length, 6); assert.ok(j.items.every(i => /^[a-f0-9]{16}$/.test(i.r) && (i.q === undefined || i.q.length <= 300))); assert.ok(j.items.some(i => i.q && i.q.endsWith('…')));
        });
        await t('8. retour dans l’app : chaque commentaire retrouve son récit, son souvenir et son passage', async () => {
            const a = await owner('fcm_import_analyze', { file: sent }); assert.equal(a.status, 200, JSON.stringify(a)); assert.equal(a.items.length, 6); assert.deepEqual([a.unknown, a.bad, a.already, a.code], [0, 0, 0, 0]);
            assert.ok(a.items.every(i => i.quote_changed === false), JSON.stringify(a.items.filter(i => i.quote_changed)));
            const v = a.items.find(i => i.text === 'Antoine était son voisin.'); assert.equal(v.page.kind, 'recit'); assert.equal(v.page.person, 1); assert.match(v.page.title, /Jean MAZAUD/); assert.match(v.quote, /fauche les prés/);
            assert.equal(a.items.filter(i => i.text === 'Oui !').length, 2, 'le même mot sur deux passages reste deux commentaires'); assert.equal(a.items.find(i => i.text.startsWith('La vielle')).page.title, 'La clairette de Jean');
        });
        await t('9. le récit a changé, un autre est effacé, le souvenir est supprimé : « ce passage a changé », jamais perdu', async () => {
            run('UPDATE person_biographies SET text=? WHERE person_id=1', 'JEAN naît à Naves,\nen 1851 ; il garde les vaches dès sept ans.\n\nIl moissonne avec son cousin. Il se marie à Naves. Il meurt en 1920.');
            run('DELETE FROM person_biographies WHERE person_id=6'); run('DELETE FROM family_memories WHERE id=1');
            const a = await owner('fcm_import_analyze', { file: sent }); assert.equal(a.items.length, 6, JSON.stringify(a)); assert.equal(a.unknown, 0);
            const by = s => a.items.filter(i => i.text === s);
            assert.equal(by('Antoine était son voisin.')[0].quote_changed, true); assert.deepEqual(by('Oui !').map(i => i.quote_changed), [false, false], 'majuscules, ponctuation, retours à la ligne : le passage est retrouvé'); assert.equal(by('Quel beau récit.')[0].quote_changed, false);
            const b = by('Elle brodait bien.')[0]; assert.equal(b.page.gone, true); assert.equal(b.page.person, 6); assert.match(b.page.title, /Jeanne/); const m = by('La vielle est chez moi.')[0]; assert.equal(m.page.gone, true); assert.equal(m.page.kind, 'souvenir'); assert.match(m.quote, /jouait de la vielle/);
            const r = await owner('fcm_import', { file: sent, choices: Object.fromEntries(a.items.map((i, k) => [i.uid, k % 2 ? 'accept' : 'later'])) }); assert.equal(r.status, 200, JSON.stringify(r)); assert.equal(r.counts.accept + r.counts.later, 6);
            const l = await items(); assert.equal(l.length, 6); const x = l.find(i => i.text === 'Antoine était son voisin.'); assert.equal(x.quote_changed, true); assert.match(x.quote, /fauche les prés avec Antoine/); assert.equal(x.page.person, 1);
            assert.equal((await owner('fcm_import_analyze', { file: sent })).already, 6); assert.equal((await owner('fcm_import_undo', { no: r.no })).removed, 6); assert.equal((await items()).length, 0);
        });
        const ck = () => jean.ck, file = (list, o = {}) => JSON.stringify({ format: 'lcnda-commentaires', v: 1, token, from: 'Claire', date: '2026-12-01', items: list, ...o });
        const CODE = ['<script>x</script>', 'a <img src=x onerror=alert(1)>', '<svg/onload=alert(1)>', '<a href="javascript:alert(1)">x</a>', '<b onclick = "x">y</b>', '<iframe src=//x>'];
        await t('10. fichier fabriqué ou abîmé : refusé ou mis de côté, et rien n’est écrit', async () => {
            const a0 = fingerprint();
            for (const bad of ['', sent.slice(0, 200), sent.replace('lcnda-commentaires', 'autre'), file({ a: 1 }), file([{ r: ck(), c: 'x' }], { token: 'b'.repeat(20) }), file([{ r: ck(), c: 'x' }], { from: '<img src=x onerror=alert(1)>' }), file(Array(2001).fill({ r: ck(), c: 'x' })), 'x'.repeat(620 * 1024), '['.repeat(9000)]) assert.equal((await owner('fcm_import_analyze', { file: bad })).status, 422, bad.slice(0, 60));
            const r = await owner('fcm_import_analyze', { file: file([{ r: 'f'.repeat(16), c: 'x', q: 'y' }, { r: '1 OR 1=1', c: 'x' }, { r: ck(), c: 'x', q: ['a'] }, { r: ck(), c: 'x', q: { a: 1 } }, ...CODE.map(c => ({ r: ck(), c })), { r: ck(), c: 'Bien', q: CODE[1] }, { r: ck(), c: 'Je t’aime <3, <i>vraiment</i>, 2 < 3', q: 'Un passage <inventé>' }]) });
            assert.equal(r.status, 200); assert.deepEqual([r.items.length, r.unknown, r.bad, r.code], [1, 1, 3, 7], JSON.stringify(r)); assert.equal(r.items[0].quote_changed, true, 'un passage inventé est signalé'); assert.equal(r.items[0].text, 'Je t’aime <3, <i>vraiment</i>, 2 < 3');
            const q = await owner('fcm_import_analyze', { file: file([{ r: ck(), c: 'y'.repeat(9000), q: 'z '.repeat(9000) }, { r: copy.data.people[0].ck, c: 'Sur la fiche', q: 'pas de passage ici' }]) }); assert.equal(q.items[0].text.length, 2000); assert.ok(q.items[0].quote.length <= 300); assert.equal(q.items[1].quote, '');
            assert.equal((await owner('fcm_import_analyze', { file: file([{ r: ck(), c: 'Elle le dit.', q: 'Hélène MAZAUD habite Tulle' }]) })).items[0].names_hidden, true, 'le passage compte aussi pour les noms cachés'); assert.equal(fingerprint(), a0);
        });
        await t('11. la fenêtre d’import de l’app montre le passage en texte, et dit « ce passage a changé »', async () => {
            const win = { LCNDA_UI: { openImportDialog: o => o }, LCNDA_EXT: {} }, doc = { addEventListener() {}, documentElement: { lang: 'fr' } };
            const answer = await owner('fcm_import_analyze', { file: file([{ r: ck(), c: 'Bien <3', q: 'Un <i>passage</i> disparu' }, { r: ck(), c: '<script>1</script>' }]) });
            vm.runInNewContext(read('assets/js/famille-commente.js'), { window: win, document: doc, console, Number, String, Error, Promise, Date, URL });
            win.LCNDA_EXT.siteFamilial = { write: async () => answer };
            const a = await win.LCNDA_EXT.familleCommente.importFile({}).analyze([{ size: 10, text: async () => 'x' }]);
            assert.match(a.preview, /<blockquote class="fcm-quote">« Un &lt;i&gt;passage&lt;\/i&gt; disparu »<\/blockquote>/); assert.match(a.preview, /Ce passage a changé depuis/); assert.match(a.preview, /Bien &lt;3/); assert.doesNotMatch(a.preview, /<i>|<script/); assert.ok(a.notices.some(n => /1 avec du code de page web/.test(n.text)));
        });

        /* ═════ un défaut remis exprès doit être attrapé ═════ */
        run('UPDATE person_biographies SET text=? WHERE person_id=1', "Jean naît à Naves en 1851.\n\nSa fille Hélène MAZAUD habite Tulle. Hélène tient la BOULANGERIE-XYZ.\n\nIl se marie. 🔒 Il est condamné, CONDAMNATION-XYZ. Il meurt en 1920.\n\nIl parlait de Paul DURAND, PRIVE-XYZ.");
        run("INSERT INTO family_memories(id,kind,title,content) VALUES(1,'story','La clairette de Jean','Il chantait en fauchant. Louis MAZAUD l’accompagnait, RECENT-XYZ.')"); run('INSERT INTO family_memory_people(memory_id,person_id) VALUES(1,1)');
        const S = 'family_share.php', C = 'famille_commente.php';
        await t('12. sans défaut, le même montage ne laisse rien passer (sinon les défauts ci-dessous ne prouveraient rien)', async () => { const b = build(); assert.equal(b.check, ''); assert.deepEqual(leaks(JSON.stringify(b.data)), []); assert.equal(b.files, 1); });
        for (const [name, muts, secret, cutoff = ''] of [
            ['les phrases qui nomment quelqu’un ne sont plus retirées', [[C, "'text' => $r->passages($t, [$id])]", "'text' => $t]"]], 'BOULANGERIE-XYZ'],
            ['le lecteur de la copie devient quelqu’un qui voit tout', [[S, "'role' => 'lire', 'scope_kind'", "'role' => 'gerer', 'scope_kind'"]], 'BOULANGERIE-XYZ'],
            ['les phrases 🔒 restent', [[S, "$x = bio_strip_private($t['text'])", "$x = $t['text']"], [C, "$t = bio_strip_private($t);", ''],], 'CONDAMNATION-XYZ'],
            ['un souvenir relié à une vivante part', [[S, 'if (array_filter($w, static fn($p) => isset($hidden[$p]))) {', 'if (false) {'], [C, 'foreach ($who as $p) { if (!$r->full($p)) { return null; } }', '']], 'VIVANT-XYZ'],
            ['le récit d’une fiche cachée part', [[S, 'foreach (array_keys($num) as $id) { if (isset($bio[$id]) && $open($id)) {', '$num[4] = 90; $num[5] = 91; foreach (array_keys($num) as $id) { if (isset($bio[$id])) {'], [C, 'if (!$r->full($id) || !fc_has_table($pdo', 'if (!fc_has_table($pdo']], 'VIVANT-XYZ'],
            ['la copie oublie les décès récents', [[S, 'new FcmReader($pdo, $a, $hidden)', 'new FcmReader($pdo, $a)']], 'RECENT-XYZ', '1940'],
            ['les phrases cultes partent', [[S, "WHERE kind<>'quote' ORDER", 'ORDER']], 'CULTE-XYZ'],
            ['un souvenir relié à personne part', [[S, "if (!$w) { $sum['texts_skipped_alone']++; continue; }", 'if (!$w) { $w = [1]; }'], [C, 'if (!$who) { return null; }', '']], 'SEUL-XYZ'],
            ['un souvenir au titre marqué 🔒 part', [[S, "if (str_contains((string) $mm['title'], trim(BIO_PRIVATE_MARK))) {", 'if (false) {']], 'CADENAS-XYZ'],
            ['l’image d’un dossier confidentiel suit son souvenir', [[S, "if (isset($never[$mid])) { $sum['media_skipped_sealed']++; continue; }", '']], 'DOSSIER-XYZ'],
            ['une photo reliée à personne, dont le titre nomme une vivante, suit son souvenir', [[S, "if ($r->names((string) $m['title'], $w)) {", 'if (false) {']], 'Hélène'],
        ]) await t('défaut remis : ' + name + ' → attrapé', async () => { if (cutoff) assert.ok(!JSON.stringify(build([], { opts: { cutoff } }).data).includes(secret), 'sans défaut, rien ne passe'); const b = build(muts, { opts: { cutoff } }); assert.ok(JSON.stringify(b.data).includes(secret), 'le défaut n’a pas été vu : ' + JSON.stringify(b.data.texts).slice(0, 400)); });
        await t('défaut remis : dernier contrôle — un récit d’une personne vivante, une phrase 🔒 → rien n’est fabriqué', async () => {
            assert.match(build([[S, "$x = bio_strip_private($t['text'])", "$x = $t['text']"], [C, "$t = bio_strip_private($t);", '']]).check, /Rien n’a été fabriqué/);
            assert.match(build([[S, "$row = ['k' => $kind, 'p' => array_values(array_map(static fn($p) => $num[$p], $people)), 'x' => $x];", "$row = ['k' => $kind, 'p' => [999], 'x' => $x];"]]).check, /Rien n’a été fabriqué/);
        });
        await t('défaut remis : l’import ne regarde plus le code, le repère ou le passage → attrapé', async () => {
            const f = path.join(tmp, 'x.json'); fs.writeFileSync(f, file([{ r: ck(), c: CODE[1] }, { r: ck(), c: 'Bien', q: 'Un passage disparu' }, { r: 'e'.repeat(16), c: 'x' }]));
            const ok = build([], { file: f }); assert.deepEqual([ok.items.length, ok.code, ok.unknown, ok.items[0].quote_changed], [1, 1, 1, true]);
            assert.equal(build([[C, 'if (fcm_has_code($txt) || fcm_has_code($quote)) { $code++; continue; }', '']], { file: f }).code, 0);
            assert.equal(build([[C, "if ($quote === '' || !in_array($kind, ['recit', 'souvenir', 'transcription'], true)) { return false; }", 'return false;']], { file: f }).items[0].quote_changed, false);
        });
    } finally { server.kill(); }

    /* ═════ traductions ═════ */
    await t('13. chaque texte neuf a sa ligne en 8 langues ; la page de la copie reçoit exactement les siens', async () => {
        const tsv = read('assets/i18n/src/famille-commente-recits.tsv').split('\n').filter(l => l && !l.startsWith('#')).map(l => l.split(' ¦ ')); assert.equal(tsv[0].join(' '), 'fr en es de it pt pl nl');
        for (const l of tsv) { assert.equal(l.length, 8, l[0]); const vars = s => (s.match(/\{\w+\}/g) || []).sort().join(); l.forEach(c => { assert.ok(c.trim(), l[0]); assert.equal(vars(c), vars(l[0]), l[0]); }); }
        const known = new Set(fs.readdirSync(path.join(appRoot, 'assets/i18n/src')).filter(f => f.endsWith('.tsv')).flatMap(f => read('assets/i18n/src/' + f).split('\n').map(l => l.split(/ ¦ |\t/)[0])));
        const words = [...read('lib/family_share.php').match(/const FS_WORDS = \[([\s\S]*?)\];/)[1].matchAll(/'((?:[^'\\]|\\.)*)'/g)].map(m => m[1]);
        const used = new Set([...read('assets/js/family-share-viewer.js').matchAll(/\bT\((?:x\.k === 'recit' \? )?'([^']+)'(?: : '([^']+)')?/g)].flatMap(m => [m[1], m[2]].filter(Boolean)));
        assert.deepEqual([...used].filter(w => !words.includes(w)), []); assert.deepEqual(words.filter(w => !used.has(w)), []); assert.deepEqual(words.filter(w => !known.has(w)), []);
        for (const f of ['assets/js/heritage-partage.js', 'assets/js/famille-commente.js']) for (const m of read(f).matchAll(/\b(?:t|i18n)\('((?:[^'\\]|\\.)+)'/g)) assert.ok(known.has(m[1]), `${f} : « ${m[1]} » sans traduction`);
        assert.doesNotMatch(read('assets/js/family-share-viewer.js') + read('assets/js/heritage-partage.js') + read('assets/js/famille-commente.js'), /\b(?:alert|confirm|prompt)\(|\son[a-z]+=["']/);
    });
    if (process.env.FCR_GARDER) { console.log('gardé :', tmp); } else { fs.rmSync(tmp, { recursive: true, force: true }); }
    console.log(`\n${passed} réussis, ${failed} échoués`); process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
