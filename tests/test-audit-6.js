'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * Imports et fichiers abîmés :   node tests/test-audit-6.js   (AUDIT6_ONLY=gedcom : seulement les étapes de ce nom)
 * Un vrai « php -S » sur une base neuve (dossiers temporaires). Noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const phpPath = findPhp([devBundledPhp()]);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-audit6-'));
const dir = path.join(tmp, 'data'), sysTmp = path.join(tmp, 'systmp'), work = path.join(tmp, 'work');
for (const d of [path.join(dir, 'media'), sysTmp, work]) fs.mkdirSync(d, { recursive: true });
const SECRET = 'essai-' + crypto.randomBytes(8).toString('hex');
const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', TMPDIR: sysTmp, GENEALOGY_LOCAL_SECRET: SECRET };
const DB = path.join(dir, 'genealogy.sqlite');
let passed = 0, failed = 0;
async function step(name, fn) { if (process.env.AUDIT6_ONLY && !new RegExp(process.env.AUDIT6_ONLY, 'i').test(name)) return; try { fresh(); await fn(); passed++; console.log('  ✓ ' + name); } catch (e) { failed++; console.log('  ✗ ' + name + '\n      ' + (e && e.stack ? e.stack.split('\n').slice(0, 5).join('\n      ') : e)); } }
function php(code, ...args) {
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-d', 'memory_limit=512M', '-r', code, ...args], { cwd: appRoot, encoding: 'utf8', env, maxBuffer: 256 * 1048576 });
    if (r.status !== 0) throw new Error((r.stderr || r.stdout).trim().slice(0, 800));
    return r.stdout;
}
const sql = q => JSON.parse(php(`$d=new PDO('sqlite:'.$argv[1]);$d->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE,PDO::FETCH_ASSOC);echo json_encode($d->query($argv[2])->fetchAll(),JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE);`, DB, q));
const one = q => sql(q)[0] || {};
const count = t => Number(one(`SELECT count(*) AS n FROM ${t}`).n);
const exec = q => php(`$d=new PDO('sqlite:'.$argv[1]);$d->exec($argv[2]);`, DB, q);
php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null; require 'lib/bootstrap.php'; db();`);
const PRISTINE = path.join(tmp, 'neuve.sqlite'); // base neuve avant chaque étape
fs.copyFileSync(DB, PRISTINE);
function fresh() { for (const x of ['-wal', '-shm']) fs.rmSync(DB + x, { force: true }); fs.copyFileSync(PRISTINE, DB); for (const f of media()) fs.rmSync(path.join(dir, 'media', f), { force: true, recursive: true }); }
const media = () => fs.readdirSync(path.join(dir, 'media')).filter(f => !f.startsWith('.')).sort();
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });

/** une archive .zip : [[nom, contenu], …] dans cet ordre */
function zip(entries) {
    const spec = path.join(work, crypto.randomBytes(5).toString('hex') + '.json'), out = spec.replace(/json$/, 'zip');
    fs.writeFileSync(spec, JSON.stringify(entries.map(([n, c]) => [n, (Buffer.isBuffer(c) ? c : Buffer.from(c)).toString('base64')])));
    php(`$z=new ZipArchive();$z->open($argv[2],ZipArchive::CREATE|ZipArchive::OVERWRITE);foreach(json_decode(file_get_contents($argv[1]),true) as [$n,$c]){$z->addFromString($n,base64_decode($c));}$z->close();`, spec, out);
    return fs.readFileSync(out);
}
const HEAD = '0 HEAD\n1 SOUR ESSAI\n1 GEDC\n2 VERS 5.5.1\n2 FORM LINEAGE-LINKED\n1 CHAR UTF-8\n';
const ged = body => HEAD + body.replace(/^\n/, '') + '0 TRLR\n';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

(async () => {
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    let log = '';
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-d', 'upload_max_filesize=1G', '-d', 'post_max_size=1G', '-d', 'memory_limit=1024M', '-d', 'display_errors=0', '-d', 'log_errors=1', '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: ['ignore', 'ignore', 'pipe'] });
    proc.stderr.on('data', d => { log += d; });
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        const first = await fetch(base), cookie = (first.headers.get('set-cookie') || '').split(';')[0];
        const csrf = JSON.parse((await first.text()).match(/window\.INSTALL_CSRF = ("[^"]*")/)[1]);
        const parse = async r => { const t = await r.text(); try { return JSON.parse(t); } catch (_) { return { _raw: t.slice(0, 600) }; } };
        const post = async (action, body, headers = {}) => { const r = await fetch(`${base}api.php?action=${action}`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf, ...headers }, body: JSON.stringify({ ...body, csrf }) }); return { status: r.status, body: await parse(r) }; };
        const get = async q => (await fetch(`${base}api.php?${q}`, { headers: { Cookie: cookie } })).text();
        const upload = async (action, files, fields = {}) => { const fd = new FormData(); for (const [k, [b, n]] of Object.entries(files)) fd.append(k, new Blob([b]), n); fd.append('csrf', csrf); for (const [k, v] of Object.entries(fields)) fd.append(k, v); const r = await fetch(`${base}api.php?action=${action}`, { method: 'POST', headers: { Cookie: cookie, 'X-CSRF-Token': csrf }, body: fd }); return { status: r.status, body: await parse(r) }; };
        /** aperçu puis import, comme la fenêtre « Importer un arbre » */
        const imp = async (buf, name = 'arbre.ged') => { const p = await upload('import_preview', { file: [buf, name] }); assert.equal(p.status, 200, 'aperçu : ' + JSON.stringify(p.body).slice(0, 300)); const r = await post('import_pending', { token: p.body.token }); return { status: r.status, preview: p.body, ...r.body }; };
        const impOk = async (buf, name) => { const r = await imp(buf, name); assert.equal(r.status, 200, 'import : ' + JSON.stringify(r.error || r).slice(0, 300)); return r; };
        const names = () => sql("SELECT trim(first_name||' '||last_name) AS n FROM persons ORDER BY id").map(r => r.n);
        const parentsOf = first => sql(`SELECT trim(pa.first_name||' '||pa.last_name) AS n FROM family_children fc JOIN families f ON f.id=fc.family_id JOIN persons c ON c.id=fc.child_id JOIN persons pa ON pa.id IN (f.partner1_id,f.partner2_id) WHERE c.first_name='${first}' ORDER BY pa.id`).map(r => r.n);

        // ═══ GEDCOM ═══
        await step('gedcom : « ↶ Annuler » retire aussi les données d’autres logiciels gardées à part ; elles ne ressortent plus dans un export', async () => {
            const r = await impOk(ged(`
0 @I1@ INDI
1 NAME Paul /MAZAUD/
1 _MILIEU rural
2 _PRECISION ferme du Bois
0 @X1@ _PLACDEF
1 PLAC La Croix-Blanche
1 _INFO chez les LACOMBE
`));
            assert.match(await get('action=export_gedcom&version=5.5.1'), /La Croix-Blanche/, 'gardées à l’import, rendues à l’export');
            const u = await post('import_undo', { token: r.undo });
            assert.equal(u.status, 200, JSON.stringify(u.body));
            assert.equal(count('persons'), 0);
            assert.equal(count('gedcom_raw_extras'), 0, 'plus rien de cet import');
            assert.doesNotMatch(await get('action=export_gedcom&version=5.5.1'), /La Croix-Blanche|LACOMBE/);
        });
        await step('gedcom : un « HUSB » ou « WIFE » vide ne relie personne, même si une fiche n’a pas d’identifiant', async () => {
            const r = await impOk(ged(`
0 @I1@ INDI
1 NAME Paul /MAZAUD/
0 INDI
1 NAME Sans /IDENTIFIANT/
0 @F1@ FAM
1 HUSB
1 WIFE @@
1 CHIL @I1@
`));
            assert.equal(r.stats.persons, 2, 'les deux fiches sont gardées');
            assert.deepEqual(parentsOf('Paul'), []);
        });
        await step('gedcom : seulement des fiches sans identifiant : gardées, et la première est la personne n°1', async () => {
            const r = await impOk(ged('0 INDI\n1 NAME Rose /DURAND/\n0 INDI\n1 NAME Luc /DURAND/\n'));
            assert.deepEqual(names(), ['Rose DURAND', 'Luc DURAND']);
            assert.equal(r.stats.start_person.name, 'Rose DURAND');
        });
        await step('gedcom : deux familles avec le même identifiant : un enfant (FAMC) n’a qu’un couple de parents, et c’est dit', async () => {
            const r = await impOk(ged(`
0 @I1@ INDI
1 NAME Jean /MAZAUD/
1 SEX M
0 @I2@ INDI
1 NAME Marie /LACOMBE/
1 SEX F
0 @I3@ INDI
1 NAME Luc /DURAND/
1 SEX M
0 @I4@ INDI
1 NAME Rose /VALOMBRE/
1 SEX F
0 @I5@ INDI
1 NAME Paul /MAZAUD/
1 FAMC @F1@
0 @F1@ FAM
1 HUSB @I1@
1 WIFE @I2@
0 @F1@ FAM
1 HUSB @I3@
1 WIFE @I4@
`));
            assert.equal(r.stats.families, 2, 'les deux familles sont gardées');
            assert.deepEqual(parentsOf('Paul'), ['Jean MAZAUD', 'Marie LACOMBE']);
            assert.ok(r.stats.warnings.some(w => /familles ont le même identifiant @F1@/.test(w)), JSON.stringify(r.stats.warnings));
        });
        await step('gedcom : deux fiches (ou deux familles) avec le même identifiant : chacune garde ses propres données d’un autre logiciel', async () => {
            await impOk(ged(`
0 @I1@ INDI
1 NAME Jean /MAZAUD/
0 @I1@ INDI
1 NAME Luc /DURAND/
1 _MILIEU forain
0 @F1@ FAM
1 HUSB @I1@
0 @F1@ FAM
1 _UNION libre
`));
            const rows = sql("SELECT x.tag, trim(p.first_name||' '||p.last_name) AS n, x.family_id FROM gedcom_raw_extras x LEFT JOIN persons p ON p.id=x.person_id ORDER BY x.id");
            const fam = sql('SELECT id FROM families ORDER BY id').map(f => f.id);
            assert.deepEqual(rows, [{ tag: '_MILIEU', n: 'Luc DURAND', family_id: null }, { tag: '_UNION', n: null, family_id: fam[1] }]);
        });
        await step('gedcom : un enfant cité plusieurs fois par la même famille n’y est relié qu’une fois', async () => {
            const r = await impOk(ged(`
0 @I1@ INDI
1 NAME Jean /MAZAUD/
0 @I2@ INDI
1 NAME Paul /MAZAUD/
1 FAMC @F1@
0 @I3@ INDI
1 NAME Rose /MAZAUD/
0 @F1@ FAM
1 HUSB @I1@
1 CHIL @I2@
1 CHIL @I3@
1 CHIL @I2@
1 CHIL @I2@
`));
            assert.equal(count('family_children'), 2);
            assert.equal(r.stats.children_links, 2);
        });
        await step('gedcom : des coordonnées impossibles ne sont pas gardées (le lieu, si) ; les bonnes le sont', async () => {
            await impOk(ged(`
0 @I1@ INDI
1 NAME Paul /MAZAUD/
1 BIRT
2 PLAC Limoges, France
3 MAP
4 LATI N999.5
4 LONG E99999
1 DEAT
2 PLAC Tulle, France
3 MAP
4 LATI N45.2678
4 LONG E1.7706
1 BURI
2 PLAC Apia, Samoa
3 MAP
4 LATI S13.8333
4 LONG W171.7667
`));
            assert.deepEqual(sql("SELECT name, latitude, longitude FROM places WHERE name IN ('Limoges','Tulle','Apia') ORDER BY name"), [
                { name: 'Apia', latitude: -13.8333, longitude: -171.7667 }, { name: 'Limoges', latitude: null, longitude: null }, { name: 'Tulle', latitude: 45.2678, longitude: 1.7706 }]);
        });
        await step('gedcom : une date ISO impossible (« 1850-13-45 ») reste écrite telle quelle', async () => {
            await impOk(ged('0 @I1@ INDI\n1 NAME Paul /MAZAUD/\n1 BIRT\n2 DATE 1850-13-45\n1 DEAT\n2 DATE 1900-02-03\n1 BURI\n2 DATE 1900-00-00\n'));
            assert.deepEqual(sql('SELECT date_text, year FROM events ORDER BY id').map(e => [e.date_text, e.year]), [['1850-13-45', 1850], ['3 février 1900', 1900], ['1900', 1900]]);
        });
        const accents = '0 @I1@ INDI\n1 NAME René /LÉVÊQUE/\n1 NOTE né à Orléans\n0 @I2@ INDI\n1 NAME Zoé /MAZAUD/\n';
        await step('gedcom : un fichier UTF-8 coupé au milieu d’une lettre, ou avec un octet abîmé, garde tous ses autres accents', async () => {
            const cut = Buffer.concat([Buffer.from(HEAD + accents + '0 @I3@ INDI\n1 NAME Aimé /DURAND/\n1 NOTE caf'), Buffer.from([0xC3])]);
            const r = await impOk(cut);
            assert.deepEqual(names(), ['René LÉVÊQUE', 'Zoé MAZAUD', 'Aimé DURAND']);
            assert.deepEqual(sql('SELECT body FROM notes ORDER BY id').map(n => n.body), ['né à Orléans', 'caf']);
            assert.ok(r.stats.warnings.some(w => /abîmé/.test(w)), 'c’est dit : ' + JSON.stringify(r.stats.warnings));
            fresh();
            await impOk(Buffer.concat([Buffer.from(HEAD + accents + '0 @I3@ INDI\n1 NAME Aim'), Buffer.from([0xE9]), Buffer.from(' /DURAND/\n0 TRLR\n')]));
            assert.deepEqual(names(), ['René LÉVÊQUE', 'Zoé MAZAUD', 'Aimé DURAND'], 'un mot en Latin-1 au milieu de l’UTF-8 : relu aussi');
            fresh();
            await impOk(Buffer.concat([Buffer.from([0xEF, 0xBB, 0xBF]), Buffer.from(HEAD + accents), Buffer.from([0x31, 0x20, 0x4E, 0x4F, 0x54, 0x45, 0x20, 0xE9, 0x0A]), Buffer.from('0 TRLR\n')]));
            assert.deepEqual(names(), ['René LÉVÊQUE', 'Zoé MAZAUD'], 'avec la marque UTF-8 au début');
        });
        await step('gedcom : une lettre accentuée coupée en deux par une ligne CONC est recollée', async () => {
            const b = Buffer.concat([Buffer.from(HEAD + accents + '0 @I3@ INDI\n1 NAME Aimé /DURAND/\n1 NOTE il tenait un caf'), Buffer.from([0xC3]), Buffer.from('\r\n2 CONC '), Buffer.from([0xA9]), Buffer.from(' à Limoges\n0 TRLR\n')]);
            const r = await impOk(b);
            assert.deepEqual(names(), ['René LÉVÊQUE', 'Zoé MAZAUD', 'Aimé DURAND']);
            assert.deepEqual(sql('SELECT body FROM notes ORDER BY id').map(n => n.body), ['né à Orléans', 'il tenait un café à Limoges']);
            assert.ok(!r.stats.warnings.some(w => /abîmé/.test(w)), 'rien n’est perdu : aucun avertissement');
            const v = await upload('verify_gedcom', { file: [b, 'a.ged'] });
            assert.match(v.body.encoding, /^UTF-8/);
        });
        await step('gedcom : un fichier en Windows-1252 (même avec « É » devant un guillemet) est toujours lu comme avant', async () => {
            await impOk(Buffer.from(HEAD + '0 @I1@ INDI\n1 NAME René /LÉVÊQUE/\n1 NOTE dit «\u00a0l’ÉGARÉ\u00a0», né à Orléans\n0 TRLR\n'.replace('’', "'"), 'latin1'));
            assert.deepEqual(names(), ['René LÉVÊQUE']);
            assert.equal(one('SELECT body FROM notes').body, "dit «\u00a0l'ÉGARÉ\u00a0», né à Orléans");
        });

        // ═══ Gramps, GEDCOM-X, KML ═══
        const GRAMPS = (first, dtd = '', enc = 'UTF-8') => `<?xml version="1.0" encoding="${enc}"?>${dtd}<database xmlns="http://gramps-project.org/xml/1.7.1/"><header><created date="2026-01-01" version="5.1"/></header><people><person handle="_p1" id="I1"><gender>M</gender><name type="Birth Name"><first>${first}</first><surname>MAZAUD</surname></name></person></people></database>`;
        const DTD = '<!DOCTYPE database [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "&a;&a;&a;&a;&a;&a;&a;&a;&a;&a;">]>';
        await step('xml : une déclaration cachée par l’encodage (UTF-16, UTF-7) est refusée partout ; un fichier ordinaire passe', async () => {
            const cjk = t => Buffer.from(t.length % 2 ? t + ' ' : t, 'latin1').toString('utf16le');
            const u16 = t => Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(t, 'utf16le')]);
            const u7 = t => t.replace(/<!(DOCTYPE|ENTITY)/g, '+ADwAIQ-$1');
            for (const [buf, name] of [[u16(GRAMPS('&b;', DTD + `<!--${cjk('<database ')}-->`, 'UTF-16')), 'a.gramps'], [Buffer.from(u7(GRAMPS('&b;', DTD, 'UTF-7'))), 'b.gramps'],
                [Buffer.from(u7(`<?xml version="1.0" encoding="UTF-7"?>${DTD.replace('database', 'gedcomx')}<gedcomx xmlns="http://gedcomx.org/v1/"><person id="p1"><name><nameForm><fullText>&b;</fullText></nameForm></name></person></gedcomx>`)), 'c.xml']]) {
                const r = await upload('import_preview', { file: [buf, name] });
                assert.equal(r.status, 422, name + ' : ' + JSON.stringify(r.body).slice(0, 200));
                assert.match(r.body.error, /UTF-8/);
            }
            const kml = `<?xml version="1.0" encoding="UTF-7"?>${DTD.replace('database', 'kml')}<kml xmlns="http://www.opengis.net/kml/2.2"><Placemark><name>&b;</name><Point><coordinates>1.26,45.83</coordinates></Point></Placemark></kml>`;
            const k = await post('places_geo_analyse', { text: u7(kml) });
            assert.equal(k.status, 422); assert.match(k.body.error, /UTF-8/);
            const ok = await impOk(Buffer.from(GRAMPS('René')), 'ok.gramps');
            assert.equal(ok.stats.persons, 1); assert.deepEqual(names(), ['René MAZAUD']);
            assert.equal((await impOk(Buffer.from(GRAMPS('Zoé', '', 'ISO-8859-1'), 'latin1'), 'latin.gramps')).stats.persons, 1, 'Latin-1 déclaré : lu');
        });
        await step('gramps : un paquet .gpkg avec une entrée spéciale démesurée est refusé avec une phrase claire, sans remplir la mémoire', async () => {
            const tar = path.join(work, 'gros.gpkg'), dest = path.join(work, 'gpkg'); fs.mkdirSync(dest, { recursive: true });
            const head = (name, size, type) => { const h = Buffer.alloc(512); h.write(name, 0); h.write('0000644\0', 100); h.write(size.toString(8).padStart(11, '0') + '\0', 124); h.write(type, 156); h.write('ustar\0' + '00', 257); return h; };
            const big = 150 * 1048576, gr = Buffer.from(GRAMPS('Paul')), pad = Buffer.alloc((512 - gr.length % 512) % 512);
            for (const [type, want] of [['L', /anormal/], ['x', /anormal/], ['g', /data\.gramps/], ['3', /data\.gramps/]]) {
                fs.writeFileSync(tar, require('node:zlib').gzipSync(Buffer.concat([head('x', big, type), Buffer.alloc(big), head('data.gramps', gr.length, '0'), gr, pad, Buffer.alloc(1024)]), { level: 1 }));
                const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-d', 'memory_limit=96M', '-r', "require 'lib/bootstrap.php'; require 'lib/gedcom.php'; require 'lib/imports.php'; try { echo gramps_unpack_gpkg($argv[1], $argv[2]); } catch (Throwable $e) { echo $e->getMessage(); }", tar, dest], { cwd: appRoot, encoding: 'utf8', env });
                assert.equal(r.status, 0, type + ' : ' + (r.stderr || r.stdout).slice(0, 300)); assert.match(r.stdout, want, type);
            }
        });

        // ═══ relier à des fiches déjà là : fusion, relevés, tableau de personnes, arbres en ligne ═══
        const person = first => Number(one(`SELECT id FROM persons WHERE first_name='${first}'`).id);
        const kin = () => sql("SELECT trim(c.first_name) AS c, group_concat(trim(p.first_name)) AS p FROM family_children fc JOIN families f ON f.id=fc.family_id JOIN persons c ON c.id=fc.child_id LEFT JOIN persons p ON p.id IN (f.partner1_id,f.partner2_id) GROUP BY fc.id ORDER BY c.id").map(r => `${r.c} ← ${String(r.p).split(',').sort().join(',')}`);
        const FATHER = ged(`
0 @I1@ INDI
1 NAME Jean /MAZAUD/
1 SEX M
1 FAMS @F1@
0 @I2@ INDI
1 NAME Paul /MAZAUD/
1 SEX M
1 FAMC @F1@
0 @I3@ INDI
1 NAME Luc /MAZAUD/
1 SEX M
1 FAMC @F1@
0 @F1@ FAM
1 HUSB @I1@
1 CHIL @I2@
1 CHIL @I3@
`);
        const REVERSE = ged(`
0 @I1@ INDI
1 NAME Paul /MAZAUD/
1 SEX M
1 FAMS @F1@
0 @I2@ INDI
1 NAME Jean /MAZAUD/
1 SEX M
1 FAMC @F1@
0 @F1@ FAM
1 HUSB @I1@
1 CHIL @I2@
`);
        const row = (k, first, last, sex = 'male') => ({ k, first, last, sex, events: {} });
        await step('liens : fusion d’un arbre reçu — personne n’y devient son propre ancêtre ni son propre conjoint, et c’est dit', async () => {
            await impOk(FATHER);
            const merge = async (text, target) => {
                const a = await upload('merge_gedcom_analyse', { file: [Buffer.from(text), 'cousin.ged'] }); assert.equal(a.status, 200);
                return post('merge_gedcom_apply', { token: a.body.token, origin: 'Cousin', decisions: Object.fromEntries(a.body.rows.map(r => [r.id, { action: 'same', target: person(target[r.person.first_name]) }])) });
            };
            const r = await merge(REVERSE, { Paul: 'Paul', Jean: 'Jean' });
            assert.equal(r.status, 200, JSON.stringify(r.body)); assert.deepEqual(kin(), ['Paul ← Jean', 'Luc ← Jean']); assert.match(r.body.skipped.join(), /Jean MAZAUD/);
            const c = await merge(ged(`
0 @I1@ INDI
1 NAME Jean /MAZAUD/
1 FAMS @F1@
0 @I2@ INDI
1 NAME Rose /DURAND/
1 FAMS @F1@
0 @F1@ FAM
1 HUSB @I1@
1 WIFE @I2@
1 MARR
2 DATE 1870
`), { Jean: 'Jean', Rose: 'Jean' });
            assert.equal(c.status, 200); assert.equal(count('families WHERE partner1_id=partner2_id'), 0); assert.match(c.body.skipped.join(), /sa propre fiche/);
        });
        await step('liens : relevé et tableau de personnes — même règle, l’import va au bout', async () => {
            await impOk(FATHER);
            const act = { type: 'N', date: '12 mai 1850', commune: 'Ussac', dept: 'Corrèze', people: [{ role: 'sujet', first: 'Jean', last: 'MAZAUD' }, { role: 'pere', first: 'Paul', last: 'MAZAUD' }] };
            const r = await post('releves_import', { label: 'essai', acts: [act], links: { '0:0': { mode: 'link', id: person('Jean') }, '0:1': { mode: 'link', id: person('Paul') } } });
            assert.equal(r.status, 200, JSON.stringify(r.body)); assert.deepEqual(kin(), ['Paul ← Jean', 'Luc ← Jean']); assert.equal(r.body.result.skipped.length, 1);
            fresh();
            const t = await post('people_table_import', { label: 't', persons: [row('r1', 'Jean', 'MAZAUD'), row('r2', 'Paul', 'MAZAUD'), row('r3', 'Anne', 'LACOMBE', 'female')], families: [{ a: 'r1', b: null, children: ['r2'] }, { a: 'r2', b: 'r3', children: ['r1'] }] });
            assert.equal(t.status, 200, JSON.stringify(t.body)); assert.deepEqual(kin(), ['Paul ← Jean']); assert.equal(t.body.result.skipped.length, 1);
            fresh(); await impOk(FATHER); const j = person('Jean');
            const two = await post('people_table_import', { label: 't', persons: [row('r1', 'Jean', 'MAZAUD'), row('r2', 'Jean', 'MAZAUD'), row('r3', 'Rose', 'MAZAUD', 'female')], families: [{ a: 'r1', b: 'r2', children: ['r3'] }], same: { r1: j, r2: j } });
            assert.equal(two.status, 200, JSON.stringify(two.body)); assert.equal(count('families WHERE partner1_id=partner2_id'), 0); assert.ok(kin().includes('Rose ← Jean'));
        });
        await step('liens : « ↶ Annuler » un relevé, un tableau ou une branche reliée rend à l’enfant le père qu’il avait avant', async () => {
            const acts = [{ type: 'N', date: '12 mai 1850', commune: 'Ussac', dept: 'Corrèze', people: [{ role: 'sujet', first: 'Paul', last: 'MAZAUD' }, { role: 'mere', first: 'Rose', last: 'DURAND' }] }];
            await impOk(FATHER);
            const r = await post('releves_import', { label: 'essai', acts, links: { '0:0': { mode: 'link', id: person('Paul') }, '0:1': { mode: 'create' } } });
            assert.deepEqual(kin(), ['Paul ← Jean,Rose', 'Luc ← Jean']);
            assert.equal((await post('releves_undo', { token: r.body.result.undo })).status, 200); assert.deepEqual(kin(), ['Paul ← Jean', 'Luc ← Jean']); assert.equal(count('persons'), 3);
            const t = await post('people_table_import', { label: 't', persons: [row('r2', 'Paul', 'MAZAUD'), row('r3', 'Rose', 'DURAND', 'female')], families: [{ a: 'r3', b: null, children: ['r2'] }], same: { r2: person('Paul') } });
            assert.deepEqual(kin(), ['Paul ← Jean,Rose', 'Luc ← Jean']);
            assert.equal((await post('import_undo', { token: t.body.result.undo })).status, 200); assert.deepEqual(kin(), ['Paul ← Jean', 'Luc ← Jean']);
            // la mère est déjà une fiche : placée à la place libre du père seul, puis retirée ; et relier une branche isolée
            exec("INSERT INTO persons(first_name,last_name,gender) VALUES('Rose','DURAND','female')");
            exec("DELETE FROM family_children WHERE child_id=(SELECT id FROM persons WHERE first_name='Luc')");
            const f0 = JSON.stringify(sql('SELECT * FROM families'));
            const r2 = await post('releves_import', { label: 'essai', acts, links: { '0:0': { mode: 'link', id: person('Paul') }, '0:1': { mode: 'link', id: person('Rose') } } });
            assert.deepEqual(kin(), ['Paul ← Jean,Rose']);
            await post('releves_undo', { token: r2.body.result.undo }); assert.equal(JSON.stringify(sql('SELECT * FROM families')), f0);
            fresh(); await impOk(FATHER); exec("INSERT INTO persons(first_name,last_name,gender) VALUES('Rose','DURAND','female')");
            const b = await post('isoles_link', { person_id: person('Paul'), related_id: person('Rose'), relation_type: 'parent' });
            assert.equal(b.status, 200, JSON.stringify(b.body)); assert.deepEqual(kin(), ['Paul ← Jean,Rose', 'Luc ← Jean']);
            assert.equal((await post('isoles_link_undo', { token: (b.body.result || b.body).token })).status, 200); assert.deepEqual(kin(), ['Paul ← Jean', 'Luc ← Jean']);
        });
        await step('liens : acte transcrit relié à l’envers (père et fils inversés, ou reliés à la même fiche) — l’acte entre, le lien impossible non, et c’est dit', async () => {
            await impOk(FATHER); const jean = person('Jean'), paul = person('Paul');
            const who = (key, first, id, role) => ({ key, action: 'link', person_id: id, first, last: 'MAZAUD', role, sex: 'm' });
            for (const father of [who('p2', 'Paul', paul, 'pere'), who('p2', 'Jean', jean, 'pere')]) {
                const r = await post('act_import_apply', { people: [who('p1', 'Jean', jean, 'sujet'), father], relations: [{ type: 'parents', child: 'p1', father: 'p2', mother: '' }], event: { kind: 'naissance', date: '1850', place: 'Ussac' }, source: { title: 'Acte' } });
                assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.result.events, 1); assert.deepEqual(kin(), ['Paul ← Jean', 'Luc ← Jean']); assert.match((r.body.result.loops || []).join(), /Jean MAZAUD/);
            }
        });
        await step('liens : arbre en ligne qui dit l’inverse du tien — le lien est refusé avec les noms, rien n’est changé', async () => {
            const dated = t => t.replace(/(1 NAME (Jean|Paul) \/MAZAUD\/)/g, (m, l, n) => `${l}\n1 BIRT\n2 DATE ${n === 'Jean' ? 1820 : 1850}`); // mêmes années : reconnus sans demander
            await impOk(dated(FATHER));
            const r = await upload('enligne_receive', { file: [Buffer.from(dated(REVERSE)), 'geneanet.ged'] }, { site: 'geneanet' });
            assert.equal(r.status, 200, JSON.stringify(r.body).slice(0, 300));
            const l = sql("SELECT id FROM ael_lines WHERE status='pending' AND kind='child'"); assert.ok(l.length, 'une ligne « lien » proposée');
            const a = await post('enligne_apply', { ids: l.map(x => x.id) });
            assert.equal(a.status, 422, JSON.stringify(a.body)); assert.match(a.body.error, /Jean MAZAUD.*ancêtre.*Paul MAZAUD/); assert.deepEqual(kin(), ['Paul ← Jean', 'Luc ← Jean']);
        });

    } finally {
        try { proc.kill('SIGKILL'); } catch (_) { /* déjà arrêté */ }
        try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) { /* rien */ }
    }
    console.log(`\n${passed} réussis, ${failed} échoués.`);
    process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) { /* rien */ } process.exit(1); });
