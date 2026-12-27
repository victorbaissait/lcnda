'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 💡 Idées inattendues 2 (lot b, 11 à 20 ; maquette docs/design/idees-inattendues-2.html ; app-inattendues-2b*.js, heritage-inattendues-2b-*.js) :
 *     flock … timeout 1200 node tests/test-inattendues-2b.js
 *  1. les calculs (Node) : 🎼 la hauteur des notes (YIN) sur des sons fabriqués ici (44,1 / 48 / 16 kHz) → les bonnes notes et
 *     durées ; MusicXML (structure) ; MIDI relu ; la partition SVG (une note cliquable par note, sans police) ; 🏷️ le contenu
 *     des codes QR (adresse de l'app ou liste, relue, bornée) ; 🧭 les codes des étapes ; 🗺️ la carte ancienne (aller-retour) ;
 *     🌳 la disposition 3D ; 📰 les liens (seulement Gallica, RetroNews, Europeana, les Archives : par les constructeurs de l'app) ;
 *     📽️ les présents par branche ;
 *  2. le serveur : une GET n'écrit rien ; les quatre sortes (tune, pano, trail, cousbook) ; 🔒 consultation : livre d'or caché,
 *     un air lié à une personne vivante caché ; un invité du réseau ne peut rien écrire ;
 *  3. le navigateur (Playwright ; sinon sauté) : chaque page une fois (aucune écriture en l'ouvrant), étiquettes (pas de vivant
 *     imprimé), air fredonné de bout en bout (un son → les notes → gardé), presse (liens ↗, aucune requête au dehors), arbre 3D,
 *     390 px sans défilement de côté, sombre ; consultation et invité : lecture seule, pas de vivant ; aucune erreur JS ni CSP.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const zlib = require('node:zlib');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const C = require('../assets/js/app-inattendues-2b-core.js');
const SO = require('../assets/js/app-sources-ouvertes-core.js');

const appRoot = path.resolve(__dirname, '..');
const GATE = 'porte-essai-inattendues-2b';
let failed = 0, passed = 0;
const ONLY = (process.env.I2B_ONLY || '').split('|').filter(Boolean); let inBrowser = false; // pour déboguer quelques épreuves du navigateur (I2B_ONLY=« a|b ») ; par défaut : toutes
const t = async (name, fn) => { if (ONLY.length && inBrowser && !ONLY.some(o => name.includes(o))) return; try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const finish = () => { console.log(`\n${passed} réussi(s), ${failed} échec(s)`); if (failed) process.exit(1); console.log('Tout est bon.'); process.exit(0); };

/* ───────── des airs fabriqués ici : [midi|null, secondes] ───────── */
function tune(seq, sr, {vibrato = 0, noise = 0} = {}) {
    const n = Math.round(seq.reduce((s, x) => s + x[1], 0) * sr), out = new Float32Array(n); let i = 0, ph = 0, seed = 7;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 - 0.5;
    seq.forEach(([m, d]) => { const len = Math.round(d * sr), f0 = m == null ? 0 : C.m2f(m);
        for (let k = 0; k < len; k++, i++) { if (!f0) { out[i] = noise * rnd(); continue; } const f = f0 * (1 + vibrato * Math.sin(2 * Math.PI * 5 * k / sr)); ph += 2 * Math.PI * f / sr;
            const env = Math.min(1, k / (0.01 * sr), (len - k) / (0.01 * sr)); out[i] = env * (0.5 * Math.sin(ph) + 0.2 * Math.sin(2 * ph) + 0.1 * Math.sin(3 * ph)) + noise * rnd(); } });
    return out;
}
function wav(samples, sr) {
    const data = Buffer.alloc(samples.length * 2); samples.forEach((v, i) => data.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(v * 30000))), i * 2));
    const fmt = Buffer.alloc(24); fmt.write('fmt ', 0); fmt.writeUInt32LE(16, 4); fmt.writeUInt16LE(1, 8); fmt.writeUInt16LE(1, 10); fmt.writeUInt32LE(sr, 12); fmt.writeUInt32LE(sr * 2, 16); fmt.writeUInt16LE(2, 20); fmt.writeUInt16LE(16, 22);
    const dh = Buffer.alloc(8); dh.write('data', 0); dh.writeUInt32LE(data.length, 4); const body = Buffer.concat([Buffer.from('WAVE'), fmt, dh, data]);
    const rh = Buffer.alloc(8); rh.write('RIFF', 0); rh.writeUInt32LE(body.length, 4); return Buffer.concat([rh, body]);
}
/** une image PNG unie (la carte ancienne, la photo à 360°) */
function png(w, h, rgb) {
    const crc = b => { let c, k, t = []; for (let n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } let x = 0xFFFFFFFF; for (const v of b) x = t[(x ^ v) & 255] ^ (x >>> 8); return (x ^ 0xFFFFFFFF) >>> 0; };
    const chunk = (ty, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(ty), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
    const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
    const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = (rgb[0] + x) & 255; raw[o + 1] = (rgb[1] + y) & 255; raw[o + 2] = rgb[2]; }
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const SEQ = [[69, 0.5], [72, 0.5], [76, 0.5], [74, 1], [null, 0.5], [71, 0.5], [67, 0.5], [null, 0.25], [60, 1]];
const WANT = [69, 72, 76, 74, 71, 67, 60];

(async () => {
    /* ═════ 1. les calculs ═════ */
    for (const sr of [44100, 48000, 16000]) {
        await t(`🎼 YIN : un air chanté à ${sr} Hz → les bonnes notes, les silences, le tempo`, async () => {
            const r = C.transcribe(tune(SEQ, sr), sr, {bpm: 120});
            assert.deepEqual(r.notes.map(n => n.midi), WANT);
            assert.equal(C.toText(r.score), '69:4 72:4 76:4 74:8 r:4 71:4 67:4 r:2 60:8');
        });
    }
    await t('🎼 un air un peu faux (vibrato, souffle) et le tempo trouvé tout seul', async () => {
        const r = C.transcribe(tune(SEQ, 44100, {vibrato: 0.012, noise: 0.02}), 44100, {});
        assert.deepEqual(r.notes.map(n => n.midi), WANT);
        assert.ok(r.score.bpm >= 100 && r.score.bpm <= 140, String(r.score.bpm));
        assert.deepEqual(C.transcribe(new Float32Array(44100), 44100, {}).notes, [], 'le silence : aucune note');
    });
    await t('🎼 MusicXML : partition 3.1, une mesure de 4/4 complète, clé de sol, la bonne hauteur (C5 = do 5) et la barre finale', async () => {
        const sc = {bpm: 90, beats: 4, notes: C.fromText('72:4 74:4 r:4 61:4 67:16')};
        const x = C.musicXml(sc, {title: 'Air de Rose & co'});
        assert.match(x, /^<\?xml/); assert.match(x, /<score-partwise version="3\.1">/); assert.match(x, /<work-title>Air de Rose &amp; co<\/work-title>/);
        assert.equal((x.match(/<measure /g) || []).length, 2); assert.equal((x.match(/<note>/g) || []).length, 5);
        assert.match(x, /<step>C<\/step><octave>5<\/octave>/); assert.match(x, /<step>C<\/step><alter>1<\/alter><octave>4<\/octave>/);
        assert.match(x, /<clef><sign>G<\/sign><line>2<\/line><\/clef>/); assert.match(x, /<per-minute>90<\/per-minute>/); assert.match(x, /light-heavy/);
        const tie = C.musicXml({bpm: 90, beats: 4, notes: C.fromText('r:12 69:8')}); assert.match(tie, /<tie type="start"\/>/); assert.match(tie, /<tie type="stop"\/>/);
    });
    await t('🎹 MIDI : en-tête, tempo, notes relues aux bons instants (480 tics la noire)', async () => {
        const sc = {bpm: 120, beats: 3, notes: C.fromText('60:4 r:4 64:8 67:2')};
        const b = C.midiFile(sc); assert.equal(Buffer.from(b.slice(0, 4)).toString(), 'MThd');
        const r = C.readMidi(b); assert.equal(r.ppq, 480); assert.equal(r.tempo, 500000);
        assert.deepEqual(r.notes, [{m: 60, on: 0, off: 480}, {m: 64, on: 960, off: 1920}, {m: 67, on: 1920, off: 2160}]);
    });
    await t('🎼 la partition SVG : une note cliquable par note (data-n), la note choisie marquée, aucune police', async () => {
        const sc = {bpm: 90, beats: 4, notes: C.fromText('69:4 70:2 r:2 74:8 60:16')}, s = C.scoreSvg(sc, {sel: 1, title: 'Berceuse'});
        assert.match(s, /^<svg/); assert.equal((s.match(/class="i2b-note/g) || []).length, 5); assert.match(s, /data-n="1" class="i2b-note is-sel"/);
        assert.ok(!/font-face|@import|url\(/.test(s));
        assert.ok(C.scoreSvg({bpm: 90, beats: 4, notes: C.fromText(Array(60).fill('67:4').join(' '))}, {width: 360}).length > 0, 'beaucoup de notes, étroit');
    });
    await t('🏷️ le code QR : l’adresse de la boîte (relue), ou la liste bornée en octets avec « … (+n) »', async () => {
        const a = C.boxPayload({name: 'Boîte A / grenier', base: 'http://192.168.1.20:8080/#dashboard', mode: 'app'});
        assert.equal(a.text, 'http://192.168.1.20:8080/#tresors/etiquettes-archives?boite=Bo%C3%AEte%20A%20%2F%20grenier');
        assert.equal(C.boxFromText(a.text), 'Boîte A / grenier');
        const items = Array.from({length: 40}, (_, i) => `Acte de baptême n° ${i} de Paul LACOMBE`);
        const x = C.boxPayload({name: 'Classeur bleu', items, mode: 'text', max: 400});
        assert.ok(C.utf8Len(x.text) <= 400, String(C.utf8Len(x.text))); assert.match(x.text, /^📦 Classeur bleu\n• Acte/); assert.match(x.text, /… \(\+\d+\)$/); assert.ok(x.cut > 0);
        global.LCNDA_EXT = {}; // le générateur de l'app encode bien ce texte
        const boxes = C.boxes([{id: 1, title: 'Livret', class_number: 'P-1', storage_location: 'Boîte A', people: [{id: 2}]}, {id: 2, title: 'Lettres', storage_location: 'boîte a '}], [{id: 9, title: 'Montre', location_text: 'Grenier'}, {id: 8, title: 'Rien', location_text: ''}]);
        assert.deepEqual(boxes.map(b => [b.name, b.papers.length, b.objects.length, b.people.length]), [['Boîte A', 2, 0, 1], ['Grenier', 0, 1, 0]]);
    });
    await t('🧭 les codes des étapes : 6 signes, différents d’une étape à l’autre, lus dans un QR ou tapés', async () => {
        const c0 = C.stepCode(12, 0, 4242), c1 = C.stepCode(12, 1, 4242);
        assert.match(c0, /^[A-Z2-9]{6}$/); assert.notEqual(c0, c1); assert.equal(C.stepCode(12, 0, 4242), c0);
        assert.ok(C.stepMatch(C.stepPayload(12, 0, 4242), 12, 0, 4242)); assert.ok(C.stepMatch(c0.toLowerCase(), 12, 0, 4242));
        assert.ok(!C.stepMatch(C.stepPayload(12, 1, 4242), 12, 0, 4242)); assert.ok(!C.stepMatch('', 12, 0, 4242));
        assert.ok(Math.abs(C.dist(45, 1, 45.001, 1) - 111.2) < 1);
    });
    await t('🗺️ la carte ancienne : image → monde → image (même calcul que la Carte)', async () => {
        const T6 = [7e-5, 0, 0, 7e-5, C.lngToX(1.76), C.latToY(45.28)];
        const [x, y] = C.applyT(T6, 120, 40), uv = C.invertT(T6, x, y); assert.ok(Math.abs(uv[0] - 120) < 1e-6 && Math.abs(uv[1] - 40) < 1e-6);
        const on = C.onOldMap(T6, 45.275, 1.765); assert.ok(on[0] > 0 && on[1] > 0);
    });
    await t('🌐 360° : direction ↔ point de l’image (aller-retour)', async () => {
        for (const [yaw, pitch] of [[0, 0], [90, 30], [-170, -60]]) { const [u, v] = C.dirToUv(yaw, pitch), [a, b] = C.uvToDir(u, v); assert.ok(Math.abs(((a - yaw + 540) % 360) - 180) < 1e-6 && Math.abs(b - pitch) < 1e-6, `${yaw},${pitch}`); }
    });
    await t('🌳 la disposition 3D : ancêtres au-dessus, descendants en dessous, chacun une fois, bornée', async () => {
        const byId = new Map([[1, {father: 2, mother: 3}], [2, {father: 4}], [3, {}], [4, {}]]), kids = new Map([[2, [1]], [3, [1]], [4, [2]]]);
        const up = C.layout3d(byId, kids, 1, {mode: 'up'}); assert.deepEqual(up.map(n => n.id).sort(), [1, 2, 3, 4]); assert.ok(up.filter(n => n.gen > 0).every(n => n.y > 0));
        const down = C.layout3d(byId, kids, 4, {mode: 'down'}); assert.deepEqual(down.map(n => n.id), [4, 2, 1]); assert.ok(down.slice(1).every(n => n.y < 0));
        assert.equal(C.layout3d(byId, kids, 1, {max: 2}).length, 2);
    });
    await t('📰 les liens : par les constructeurs de l’app (Gallica daté, RetroNews, Europeana, les Archives) — aucun autre site', async () => {
        assert.deepEqual(C.dateWindow('1911-03-28', 'semaine'), {from: '1911/03/28', to: '1911/04/04', y: 1911});
        assert.deepEqual(C.dateWindow('1911-12-30', 'jour'), {from: '1911/12/30', to: '1911/12/30', y: 1911});
        assert.deepEqual(C.dateWindow('1911-02', 'semaine'), {from: '1911/02/01', to: '1911/02/28', y: 1911});
        assert.deepEqual(C.dateWindow('1911', 'jour'), {from: '1911/01/01', to: '1911/12/31', y: 1911});
        const dept = {code: '19', name: 'Corrèze', url: 'https://www.archives.correze.fr/recherche/etat-civil'};
        const L = C.pressLinks(SO, {commune: 'Saint-Valombre, Corrèze', iso: '1911-03-28', win: 'semaine', dept});
        assert.ok(L.length >= 3, JSON.stringify(L));
        const hosts = L.map(l => new URL(l.url).hostname); assert.ok(hosts.every(h => /(^|\.)(gallica\.bnf\.fr|retronews\.fr|europeana\.eu|archives\.correze\.fr)$/.test(h)), hosts.join());
        const g = L.find(l => l.key === 'gallica'); assert.ok(g); const gu = decodeURIComponent(g.url);
        assert.match(gu, /Saint-Valombre/); assert.match(gu, /1911\/03\/28/); assert.match(gu, /1911\/04\/04/); assert.ok(!/Corrèze/.test(gu), 'seulement la commune');
        assert.ok(L.find(l => l.key === 'retronews').paid); assert.ok(L.find(l => l.key === 'ad').ad);
        assert.deepEqual(C.pressLinks(SO, {commune: '', iso: '1911-03-28'}), []);
        assert.equal(C.deptOf([dept], 'correze')?.code, '19');
    });
    await t('📽️ les présents par branche (invités seulement)', async () => {
        const f = C.branchFill([{branch_id: 5, invited: 1, present: 1, first_name: 'Lou'}, {branch_id: 5, invited: 1, present: 0}, {branch_id: 6, invited: 0, present: 1}, {branch_id: 99, invited: 1, present: 1, first_name: 'Zoé'}], [{id: 5, name: 'Branche de Paul'}, {id: 6, name: 'Branche de Rose'}]);
        assert.equal(f.invited, 3); assert.equal(f.present, 2); assert.deepEqual(f.branches.map(b => [b.name, b.present, b.invited]), [['Branche de Paul', 1, 2], ['Branche de Rose', 0, 0], ['', 1, 1]]);
    });

    /* ═════ 2. le serveur ═════ */
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent : serveur et navigateur sautés'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'inattendues-2b-'));
    const dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    fs.writeFileSync(path.join(dir, 'media', 'carte-ancienne.png'), png(200, 100, [200, 180, 120]));
    fs.writeFileSync(path.join(dir, 'media', 'sphere.png'), png(256, 128, [80, 120, 200]));
    fs.writeFileSync(path.join(dir, 'media', 'portrait-paul.png'), png(40, 50, [120, 90, 60]));
    const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', GENEALOGY_GATE_SECRET: GATE, PHP_CLI_SERVER_WORKERS: '4'});
    const php = code => spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    const T6 = JSON.stringify([7e-5, 0, 0, 7e-5, C.lngToX(1.76), C.latToY(45.28)]);
    const seed = php(String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO places(id,name,county,country,latitude,longitude) VALUES(1,'Saint-Valombre','Corrèze','France',45.275,1.765),(2,'Lacombe-sur-Vézère','Corrèze','France',45.30,1.80)");
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES
 (1,'Jeanne','MAZAUD','female','living',1),(2,'Paul','LACOMBE','male','deceased',0),(3,'Rose','DURAND','female','deceased',0),
 (4,'Louis','LACOMBE','male','living',0),(5,'Léon','LACOMBE','male','deceased',0),(6,'Marie','VALOMBRE','female','deceased',0),
 (7,'Camille','LACOMBE','female','living',0),(8,'Henri','DURAND','male','deceased',0),(9,'Berthe','MAZAUD','female','deceased',0),
 (10,'Émile','LACOMBE','male','deceased',0),(11,'Adèle','DURAND','female','deceased',0)");
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(20,2,3),(21,5,6),(22,4,NULL),(23,8,9),(24,10,11)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(20,1),(20,4),(21,2),(22,7),(23,3),(24,5)");
$t = fn($g) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope IN ('person','family') ORDER BY (scope='family') LIMIT 1")->fetchColumn();
$tf = fn($g) => (int) ($pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$g' AND scope='family' LIMIT 1")->fetchColumn() ?: $t($g));
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id) VALUES(?,?,?,?,?,?,?,?)");
foreach ([[2,'BIRT','1911-03-28',1],[2,'DEAT','1980-01-10',1],[3,'BIRT','1915-07-02',2],[3,'DEAT','1990-05-05',1],[5,'BIRT','1880-02-14',1],[5,'DEAT','1950-11-11',1],
          [6,'BIRT','1885-09-09',2],[6,'DEAT','1960-03-03',2],[8,'BIRT','1888-04-04',2],[8,'DEAT','1944-08-08',2],[9,'BIRT','1890-12-12',1],[9,'DEAT','1970-06-06',1],
          [10,'BIRT','1850-01-01',1],[10,'DEAT','1920-01-01',1],[11,'BIRT','1855-05-05',2],[11,'DEAT','1925-05-05',2],[1,'BIRT','1950-06-01',1],[4,'BIRT','1953-02-02',1],[7,'BIRT','1980-10-10',2]] as [$pid,$g,$d,$pl]) {
  $ev->execute(['person',$pid,null,$t($g),$d,(int) substr($d,0,4),$d,$pl]); }
$ev->execute(['family',null,20,$tf('MARR'),'1938-06-10',1938,'1938-06-10',1]);
$pdo->exec("INSERT INTO media(id,title,media_type,filename) VALUES(50,'Cassini','image','carte-ancienne.png'),(51,'La cuisine en 360°','image','sphere.png')");
$pdo->prepare("INSERT INTO old_maps(id,title,year_text,media_id,img_w,img_h,transform) VALUES(1,'Cassini de Saint-Valombre','1760',50,200,100,?)")->execute(['${T6}']);
$pdo->exec("INSERT INTO family_papers(id,class_number,title,storage_location,people_json) VALUES(1,'P-1','Livret de famille de Paul','Boîte A','[2]'),(2,'P-2','Carnet de Jeanne','Classeur bleu','[1]')");
$pdo->exec("INSERT INTO family_objects(id,title,location_text,holder_person_id) VALUES(1,'Montre de gousset','Boîte A',NULL)");
echo 'ok';`);
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const sql = q => { const r = php(`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); echo json_encode($p->query(${JSON.stringify(q)})->fetchAll(PDO::FETCH_ASSOC));`); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return JSON.parse(r.stdout); };
    const tableN = name => sql(`SELECT count(*) AS n FROM sqlite_master WHERE name='${name}'`)[0].n;
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    let cookie = '';
    const html = await (await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r; })).text();
    const csrf = JSON.parse(html.match(/window\.INSTALL_CSRF = ("[^"]*")/)[1]);
    const LAN = {'x-carnet-gate': GATE, 'x-carnet-device': '0123456789abcdef', 'x-carnet-device-name': 'Tablette'};
    const getRaw = async (action, q = {}, extra = {}) => { const r = await fetch(`${base}api.php?action=${action}&${new URLSearchParams(q)}`, {headers: {Cookie: cookie, ...extra}}); return {status: r.status, body: await r.json().catch(() => ({}))}; };
    const post = async (action, body, extra = {}) => { const r = await fetch(`${base}api.php?action=${action}`, {method: 'POST', headers: {Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf, ...extra}, body: JSON.stringify({...body, csrf})}); return {status: r.status, body: await r.json().catch(() => ({}))}; };
    const save = async item => { const r = await post('tresor_write', {op: 'save', item}); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body.id ?? r.body.result?.id; };
    const kiosk = async on => { const r = await post(on ? 'kiosk_enter' : 'kiosk_exit', {password: 'secret1'}); assert.equal(r.status, 200, JSON.stringify(r.body)); };
    const ids = {};
    let browserDone = Promise.resolve();
    try {
        await t('🔒 une GET n’écrit rien : les quatre sortes lues sur une base neuve, sans ligne ajoutée', async () => {
            const before = tableN('tresor_items') ? sql('SELECT count(*) AS n FROM tresor_items')[0].n : 0;
            for (const kind of ['tune', 'pano', 'trail', 'cousbook']) { const r = await getRaw('tresors', {kind}); assert.equal(r.status, 200); assert.deepEqual(r.body.items, []); }
            assert.equal((await getRaw('tresor_tree')).status, 200); assert.equal((await getRaw('old_maps')).status, 200);
            const after = tableN('tresor_items') ? sql('SELECT count(*) AS n FROM tresor_items')[0].n : 0; assert.equal(after, before);
        });
        await t('💾 les quatre sortes s’enregistrent (air, photo à 360°, jeu de piste, livre d’or), une sorte inconnue est refusée', async () => {
            ids.tune = await save({kind: 'tune', title: 'Berceuse de Rose', person_id: 3, data: {score: '69:4 72:4 r:4 76:8', bpm: 90, beats: 4}});
            ids.tuneLiving = await save({kind: 'tune', title: 'Air de Jeanne', person_id: 1, data: {score: '60:4', bpm: 90, beats: 4}});
            ids.pano = await save({kind: 'pano', title: 'La cuisine', data: {media_id: 51, file: 'sphere.png', spots: [{yaw: 10, pitch: 0, label: 'Paul', person_id: 2}, {yaw: 50, pitch: 0, label: 'Jeanne', person_id: 1}]}});
            ids.trail = await save({kind: 'trail', title: 'Le jeu de piste de Saint-Valombre', data: {seed: 4242, steps: [{spot: 'la fontaine', how: 'qr', q: 'Où est né Paul ?', options: ['Saint-Valombre', 'Paris'], answer: 0}], treasure: 'le goûter'}});
            ids.book = await save({kind: 'cousbook', title: 'Cousinade — Lou', body: 'Merci pour cette belle journée !', data: {cid: 1, author: 'Lou', ok: true}});
            assert.ok(ids.tune && ids.pano && ids.trail && ids.book);
            const r = await getRaw('tresors', {kind: 'tune'}); assert.deepEqual(r.body.items.find(x => x.id === ids.tune).data.score, '69:4 72:4 r:4 76:8');
            assert.notEqual((await post('tresor_write', {op: 'save', item: {kind: 'inconnu', title: 'x'}})).status, 200);
        });
        await t('🔒 consultation : le livre d’or (vivants d’aujourd’hui) caché, l’air lié à Jeanne (vivante) caché, rien ne s’écrit', async () => {
            await kiosk(true);
            try {
                assert.deepEqual((await getRaw('tresors', {kind: 'cousbook'})).body.items || [], []);
                const tunes = (await getRaw('tresors', {kind: 'tune'})).body.items || []; assert.ok(tunes.some(x => x.id === ids.tune)); assert.ok(!tunes.some(x => x.id === ids.tuneLiving));
                const tree = (await getRaw('tresor_tree')).body; assert.ok(!tree.people.some(p => p.id === 1 || p.id === 7), 'pas de vivant');
                assert.notEqual((await post('tresor_write', {op: 'save', item: {kind: 'tune', title: 'x', data: {}}})).status, 200);
            } finally { await kiosk(false); }
        });
        await t('🌐 invité du réseau : il lit, il ne peut rien écrire', async () => {
            const r = await getRaw('tresors', {kind: 'pano'}, LAN); assert.equal(r.status, 200);
            const w = await fetch(`${base}api.php?action=tresor_write`, {method: 'POST', headers: {'Content-Type': 'application/json', ...LAN}, body: JSON.stringify({op: 'save', item: {kind: 'tune', title: 'x'}})}); assert.notEqual(w.status, 200);
        });
        await t('🎉 une cousinade pour l’écran (ancêtre : Paul ; deux présents)', async () => {
            const r = await post('cousinade_write', {op: 'save', title: 'Cousinade des LACOMBE', ancestor_id: 2, date_text: '15 août 2027'}); assert.equal(r.status, 200, JSON.stringify(r.body));
            ids.cous = r.body.id ?? r.body.result?.id; assert.ok(ids.cous, JSON.stringify(r.body));
            const g = (await getRaw('cousinade', {op: 'get', id: ids.cous})).body; assert.ok(Array.isArray(g.guests), JSON.stringify(g).slice(0, 300));
            const gids = g.guests.map(x => x.id);
            if (gids.length) { await post('cousinade_write', {op: 'guests_set', cousinade_id: ids.cous, field: 'invited', values: Object.fromEntries(gids.map(i => [i, 1]))});
                await post('cousinade_write', {op: 'guests_set', cousinade_id: ids.cous, field: 'present', values: Object.fromEntries(gids.slice(0, 2).map(i => [i, 1]))}); }
            const g2 = (await getRaw('cousinade', {op: 'get', id: ids.cous})).body; ids.present = g2.guests.filter(x => x.present).length;
        });

        /* ═════ 3. le navigateur ═════ */
        let chromium = null;
        if (!process.env.I2B_SKIP_BROWSER) try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({chromium} = require('playwright')); } catch (__) { /* sauté */ } }
        if (!chromium) console.log('— Playwright absent : partie navigateur sautée');
        else browserDone = (async () => {
            inBrowser = true;
            const browser = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']});
            const errors = [];
            const noScroll = async (p, what) => { const o = await p.evaluate(() => ({sw: document.documentElement.scrollWidth, iw: innerWidth})); assert.ok(o.sw <= o.iw + 1, `défilement de côté (${what}) : ${o.sw} > ${o.iw}`); };
            const open = async (vp, {dark = false, headers = null} = {}) => {
                const ctx = await browser.newContext({viewport: vp, colorScheme: dark ? 'dark' : 'light', ...(headers ? {extraHTTPHeaders: headers} : {})});
                if (!headers) await ctx.addCookies([{name: cookie.split('=')[0], value: cookie.split('=').slice(1).join('='), url: base}]);
                const p = await ctx.newPage(); p.__out = []; p.__posts = [];
                p.on('pageerror', e => errors.push('pageerror ' + e.message));
                p.on('console', m => { if (m.type() === 'error' && !/net::|Failed to load resource|favicon|WebGL|GPU|swiftshader/i.test(m.text())) errors.push('console ' + m.text()); });
                p.on('request', r => { if (!r.url().startsWith(base) && !/^(data|blob):/.test(r.url())) p.__out.push(r.url()); if (r.method() === 'POST') p.__posts.push(r.url()); });
                await p.addInitScript(() => { document.addEventListener('securitypolicyviolation', e => { (window.__csp = window.__csp || []).push(e.violatedDirective + ' ' + e.blockedURI); }); });
                await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
                p.setDefaultTimeout(90000); await p.goto(base, {waitUntil: 'domcontentloaded', timeout: 180000}); await p.waitForFunction(() => window.LCNDA_APP?.setModule && window.LCNDA_EXT?.tresors?.open && window.LCNDA_EXT?.i2b, null, {timeout: 180000});
                if (dark) { await p.evaluate(() => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({...A.readDesignSettings(), preset: 'dark'})); }); await p.reload({waitUntil: 'domcontentloaded', timeout: 180000}); await p.waitForFunction(() => window.LCNDA_EXT?.i2b, null, {timeout: 180000}); }
                return {ctx, p};
            };
            const go = async (p, key) => {
                await p.evaluate(k => window.LCNDA_EXT.tresors.open(k), key);
                await p.waitForFunction(() => { const h = document.querySelector('.i2b-page'); return h && h.children.length && !/On prépare/.test(h.textContent); }, null, {timeout: 30000});
                await p.waitForTimeout(250);
            };
            const KEYS = ['etiquettes-archives', 'balade-carte-ancienne', 'jeu-de-piste', 'visite-360', 'ecran-cousinade', 'livre-or-cousinade', 'album-cousins', 'arbre-3d', 'air-fredonne', 'ce-jour-la-commune'];
            const posts = p => p.__posts.filter(u => /tresor_write|cousinade_write|carnets_vie_write/.test(u)).length;
            try {
                await t('🖥 chaque page s’ouvre une fois (chargée à la demande), sans rien écrire ni rien demander au dehors', async () => {
                    const {ctx, p} = await open({width: 1440, height: 900});
                    try {
                        assert.equal(await p.evaluate(() => window.LCNDA_LAZY.ready('inattendues2b')), false, 'pas chargé au démarrage');
                        for (const k of KEYS) { await go(p, k); assert.ok(await p.$('.i2b-page'), k); }
                        assert.equal(await p.evaluate(() => window.LCNDA_LAZY.ready('inattendues2b')), true);
                        assert.equal(posts(p), 0, 'aucune écriture à l’ouverture'); assert.deepEqual(p.__out, [], 'rien au dehors');
                        assert.deepEqual(await p.evaluate(() => window.__csp || []), []);
                    } finally { await ctx.close(); }
                });
                await t('🏷️ étiquettes : les boîtes, le contenu, le code ; Paul (décédé) imprimé, Jeanne (vivante) jamais ; la boîte ouverte par son adresse', async () => {
                    const {ctx, p} = await open({width: 1280, height: 900});
                    try {
                        await go(p, 'etiquettes-archives');
                        const txt = await p.textContent('.i2b-page'); assert.match(txt, /Boîte A/); assert.match(txt, /Classeur bleu/);
                        const svg = await p.$eval('.i2b-sheet', el => el.innerHTML), said = svg.match(/<text[^>]*>[^<]*<\/text>/g)?.join(' ') || svg.slice(0, 300); assert.ok(/Livret de famille de Paul/.test(svg), said); assert.match(svg, /Montre de gousset/); assert.match(svg, /Paul LACOMBE/); assert.ok(!/Jeanne MAZAUD/.test(svg), 'pas de vivant');
                        await p.check('input[name=mode][value=texte]'); await p.check('input[name=fmt][value=dos]');
                        assert.match(await p.$eval('.i2b-sheet', el => el.innerHTML), /viewBox="0 0 210 297"/);
                        // comme un code QR lu au téléphone : l’adresse de la boîte ouverte telle quelle, dans une page neuve
                        // (about:blank d’abord : un simple changement de # ne recharge pas la page)
                        await p.goto('about:blank'); await p.goto(base + '#tresors/etiquettes-archives?boite=Bo%C3%AEte%20A', {waitUntil: 'domcontentloaded', timeout: 180000});
                        await p.waitForSelector('[data-i2b-box]', {timeout: 120000}); assert.match(await p.textContent('[data-i2b-box]'), /Livret de famille de Paul/);
                        assert.match(await p.evaluate(() => location.hash), /^#tresors\/etiquettes-archives\?boite=/, 'l’adresse reste entière (favori, page rechargée)');
                        // un autre écran, puis ← du navigateur : la boîte, pas l'accueil des Trésors
                        await p.evaluate(() => window.LCNDA_APP.setModule('listes')); await p.waitForFunction(() => window.LCNDA_APP.state.module === 'listes' && !document.querySelector('[data-i2b-box]'), null, {timeout: 60000});
                        await p.goBack(); await p.waitForSelector('[data-i2b-box]', {timeout: 60000});
                    } finally { await ctx.close(); }
                });
                await t('🎼 air fredonné de bout en bout : un son → les notes et la partition → une note corrigée → gardé (MusicXML, MIDI prêts)', async () => {
                    const {ctx, p} = await open({width: 1280, height: 900});
                    try {
                        await go(p, 'air-fredonne');
                        const b64 = wav(tune(SEQ, 22050), 22050).toString('base64');
                        await p.evaluate(async s => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); await window.LCNDA_EXT.I2B.hum.analyse(u.buffer); }, b64);
                        await p.waitForSelector('[data-i2b-score] svg', {timeout: 20000});
                        assert.deepEqual(await p.evaluate(() => window.LCNDA_EXT.I2B.hum.score.notes.filter(n => n.m != null).map(n => n.m)), WANT);
                        await p.click('[data-i2b-score] [data-n="0"]'); await p.click('[data-i2b-n="up"]');
                        assert.equal(await p.evaluate(() => window.LCNDA_EXT.I2B.hum.score.notes[0].m), 70);
                        await p.fill('[data-i2b-title]', 'Berceuse de la grand-mère'); await p.click('[data-i2b-save]');
                        await p.waitForFunction(() => /Berceuse de la grand-mère/.test(document.querySelector('[data-i2b-tunes]')?.textContent || ''), null, {timeout: 10000});
                        const row = sql("SELECT data_json FROM tresor_items WHERE kind='tune' AND title='Berceuse de la grand-mère'"); assert.equal(row.length, 1); assert.match(JSON.parse(row[0].data_json).score, /^70:4 72:4 76:4 74:8/);
                        const x = await p.evaluate(() => { const C = window.LCNDA_I2B_CORE, s = window.LCNDA_EXT.I2B.hum.score; return [C.musicXml(s).length, C.midiFile(s).length]; }); assert.ok(x[0] > 500 && x[1] > 40);
                        if ((await p.$('[data-tr-export]'))) { await p.click('[data-tr-export]'); await p.waitForTimeout(200); await p.keyboard.press('Escape'); }
                    } finally { await ctx.close(); }
                });
                await t('📰 ce jour-là : la commune et la date d’un événement → liens ↗ vers Gallica, RetroNews, Europeana ; rien demandé au dehors', async () => {
                    const {ctx, p} = await open({width: 1280, height: 900});
                    try {
                        await go(p, 'ce-jour-la-commune');
                        await p.selectOption('[data-i2b-pr] select[name=place]', '1'); await p.fill('[data-i2b-pr] input[name=date]', '1911-03-28'); await p.dispatchEvent('[data-i2b-pr] input[name=date]', 'change');
                        await p.waitForSelector('.i2b-links a[href*="gallica.bnf.fr"]');
                        const hrefs = await p.$$eval('.i2b-links a', a => a.map(x => [x.href, x.target, x.rel]));
                        assert.ok(hrefs.every(([h, tg, rel]) => /^https:\/\/([\w-]+\.)*(gallica\.bnf\.fr|retronews\.fr|europeana\.eu|[\w.-]+)\//.test(h) && tg === '_blank' && /noopener/.test(rel)), JSON.stringify(hrefs));
                        assert.match(decodeURIComponent(hrefs[0][0]), /Saint-Valombre/);
                        assert.match(await p.textContent('[data-i2b-fam]'), /Paul LACOMBE/, 'la naissance de Paul ce jour-là');
                        assert.deepEqual(p.__out, []);
                    } finally { await ctx.close(); }
                });
                await t('🧭 jeu de piste : préparer (énigmes de l’arbre), jouer : mauvais code refusé, bon code → énigme → étape suivante', async () => {
                    const {ctx, p} = await open({width: 1280, height: 900});
                    try {
                        await go(p, 'jeu-de-piste');
                        await p.fill('[data-i2b-trail] textarea[name=spots]', 'la fontaine\nle lavoir');
                        await p.click('[data-i2b-trail] button[type=submit]');
                        await p.waitForFunction(() => document.querySelectorAll('[data-i2b-play]').length >= 2, null, {timeout: 10000});
                        const tr = sql("SELECT id, data_json FROM tresor_items WHERE kind='trail' ORDER BY id DESC LIMIT 1")[0], d = JSON.parse(tr.data_json);
                        assert.equal(d.steps.length, 2); assert.ok(d.steps.every(s => s.q && s.options.length >= 3 && s.answer >= 0));
                        assert.ok(!/Jeanne|Camille|Louis/.test(JSON.stringify(d.steps)), 'pas de vivant dans les énigmes');
                        await p.click(`[data-i2b-play="${tr.id}"]`); await p.waitForSelector('[data-i2b-code] input');
                        await p.fill('[data-i2b-code] input', 'ZZZZZZ'); await p.press('[data-i2b-code] input', 'Enter');
                        assert.ok(!(await p.$('[data-i2b-ans]')));
                        const code = await p.evaluate(([id, seed]) => window.LCNDA_I2B_CORE.stepCode(id, 0, seed), [Number(tr.id), d.seed]);
                        await p.fill('[data-i2b-code] input', code); await p.press('[data-i2b-code] input', 'Enter');
                        await p.waitForSelector('[data-i2b-ans]'); await p.click(`[data-i2b-ans="${d.steps[0].answer}"]`);
                        await p.waitForFunction(() => /2 sur 2|2 of 2/.test(document.querySelector('[data-i2b-playing]')?.textContent || ''));
                    } finally { await ctx.close(); }
                });
                await t('📽️ écran de la cousinade et 🖊️ livre d’or : arbre des présents, résultats, mot écrit ici → gardé → ↶', async () => {
                    const {ctx, p} = await open({width: 1280, height: 900});
                    try {
                        await go(p, 'ecran-cousinade');
                        await p.click('[data-i2b-scene="arbre"]'); await p.waitForSelector('[data-i2b-big] svg');
                        assert.match(await p.textContent('[data-i2b-big]'), new RegExp(`${ids.present} présents`));
                        await p.click('[data-i2b-scene="resultats"]'); await p.waitForSelector('.i2b-results');
                        await go(p, 'livre-or-cousinade');
                        await p.fill('[data-i2b-add] input[name=author]', 'Lou'); await p.fill('[data-i2b-add] textarea[name=text]', 'Quelle belle fête au village !');
                        await p.click('[data-i2b-add] button[type=submit]'); await p.waitForFunction(() => /Quelle belle fête/.test(document.querySelector('[data-i2b-book]')?.textContent || ''));
                        assert.equal(sql("SELECT count(*) AS n FROM tresor_items WHERE kind='cousbook' AND body LIKE 'Quelle belle%'")[0].n, 1);
                    } finally { await ctx.close(); }
                });
                await t('🃏 album des cousins : les vivants sous Paul (Jeanne, Louis, Camille), à imprimer seulement', async () => {
                    const {ctx, p} = await open({width: 1280, height: 900});
                    try {
                        await go(p, 'album-cousins');
                        await p.evaluate(() => { const f = document.querySelector('[data-i2b-alb]'); const i = f.elements.anc; i.value = '2'; f.dispatchEvent(new Event('change', {bubbles: true})); });
                        await p.waitForFunction(() => document.querySelectorAll('.i2b-vign').length === 3);
                        const txt = await p.textContent('.i2b-album'); assert.match(txt, /Jeanne/); assert.match(txt, /Camille/); assert.ok(!/Paul|Rose/.test(txt), 'seulement les vivants');
                        const exp = await p.$('[data-tr-export]'); assert.equal(exp, null, 'ni export ni médias');
                    } finally { await ctx.close(); }
                });
                await t('🌳 arbre 3D et 🌐 360° : dessinés (ou un message clair sans WebGL), points de la photo', async () => {
                    const {ctx, p} = await open({width: 1280, height: 900});
                    try {
                        await go(p, 'arbre-3d'); await p.waitForFunction(() => document.querySelector('.i2b-3d canvas') || /WebGL|3D/.test(document.querySelector('.i2b-3d')?.textContent || ''), null, {timeout: 20000});
                        await go(p, 'visite-360'); await p.waitForSelector('[data-i2b-sphere]', {timeout: 20000}); await p.waitForTimeout(600);
                        const hot = await p.$$eval('[data-i2b-hot]', a => a.map(x => x.textContent)); assert.ok(hot.some(h => /Paul/.test(h)), JSON.stringify(hot));
                    } finally { await ctx.close(); }
                });
                for (const [name, vp, dark] of [['390', {width: 390, height: 844}, false], ['sombre', {width: 1280, height: 900}, true]]) {
                    await t(`🎨 ${name} : chaque page s’affiche, rien ne dépasse, aucune erreur`, async () => {
                        const {ctx, p} = await open(vp, {dark});
                        try { for (const k of KEYS) { await go(p, k); if (name === '390') await noScroll(p, k); const larges = await p.$$eval('.file-pick input[type=file]', l => l.map(e => e.offsetWidth).filter(w => w > 2)); assert.deepEqual(larges, [], `champ « fichier » caché trop large (${k})`); } assert.deepEqual(await p.evaluate(() => window.__csp || []), []); }
                        finally { await ctx.close(); }
                    });
                }
                await t('🔒 consultation (navigateur) : album et écran réservés, pas de vivant, aucune écriture', async () => {
                    await kiosk(true);
                    try {
                        const {ctx, p} = await open({width: 1280, height: 900});
                        try {
                            for (const k of KEYS) { await go(p, k); const txt = await p.textContent('.i2b-page'); assert.ok(!/Jeanne|Camille/.test(txt), `${k} : vivant`); }
                            await go(p, 'album-cousins'); assert.ok(!(await p.$('.i2b-album'))); await go(p, 'ecran-cousinade'); assert.ok(!(await p.$('[data-i2b-screen]')));
                            await go(p, 'air-fredonne'); assert.ok(!(await p.$('[data-i2b-rec]')));
                            assert.equal(posts(p), 0);
                        } finally { await ctx.close(); }
                    } finally { await kiosk(false); }
                });
                await t('📱 invité du réseau (390 px) : lecture seule, liens en texte (rien ouvert d’ici), aucun POST, aucune requête au dehors', async () => {
                    const {ctx, p} = await open({width: 390, height: 844}, {headers: LAN});
                    try {
                        await go(p, 'ce-jour-la-commune'); await p.selectOption('[data-i2b-pr] select[name=place]', '1'); await p.fill('[data-i2b-pr] input[name=date]', '1911-03-28'); await p.dispatchEvent('[data-i2b-pr] input[name=date]', 'change');
                        await p.waitForSelector('.i2b-links code'); assert.equal(await p.$('.i2b-links a'), null);
                        await go(p, 'livre-or-cousinade'); assert.ok(!(await p.$('[data-i2b-add]')));
                        await go(p, 'balade-carte-ancienne'); assert.equal(await p.$('input[name=bg][value=map]'), null, 'pas de fond en ligne pour un invité');
                        await go(p, 'jeu-de-piste'); assert.ok(!(await p.$('[data-i2b-trail]')));
                        await noScroll(p, 'invité'); assert.equal(posts(p), 0); assert.deepEqual(p.__out, []);
                    } finally { await ctx.close(); }
                });
                await t('aucune erreur JS', async () => { assert.deepEqual(errors, []); });
            } finally { await browser.close(); }
        })();
        await browserDone;
    } finally {
        await browserDone.catch(() => {}); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true});
    }
    finish();
})().catch(e => { console.error(e); process.exit(1); });
