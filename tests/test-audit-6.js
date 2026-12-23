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

        // ═══ bases d'autres logiciels ═══
        const sqliteFile = q => { const p = path.join(work, crypto.randomBytes(5).toString('hex') + '.sqlite'); php(`$d=new PDO('sqlite:'.$argv[1]);$d->setAttribute(PDO::ATTR_ERRMODE,PDO::ERRMODE_EXCEPTION);$d->exec($argv[2]);`, p, q); return fs.readFileSync(p); };
        const heredis = rows => sqliteFile(`CREATE TABLE Notes (CodeID integer PRIMARY KEY, Note text, NoteRTF text);
CREATE TABLE Individus (CodeID integer PRIMARY KEY, XrefUnionParents integer, Noms text DEFAULT '', Prenoms text DEFAULT '', Prefixe text DEFAULT '', Suffixe text DEFAULT '', Profession text DEFAULT '', Sexe integer DEFAULT 0, Numero text DEFAULT '', Confidentiel boolean DEFAULT 0, Surnom text DEFAULT '', Titre text DEFAULT '', XrefNote integer, XrefNoteRecherche integer);
CREATE TABLE Unions (CodeID integer PRIMARY KEY, XrefEpoux integer, XrefEpouse integer, XrefNote integer);
CREATE TABLE LiensIndividuParents (CodeID integer PRIMARY KEY, XrefIndividu integer, XrefUnionParents integer, TypePere integer DEFAULT 0, TypeMere integer DEFAULT 0);
CREATE TABLE Lieux (CodeID integer PRIMARY KEY, CodeLieu text DEFAULT '', Ville text DEFAULT '', Departement text DEFAULT '', Region text DEFAULT '', Pays text DEFAULT '', Latitude double DEFAULT 2000000.0, Longitude double DEFAULT 2000000.0, XrefNote integer);
CREATE TABLE Subdivisions (CodeID integer PRIMARY KEY, Titre text DEFAULT '', Latitude double DEFAULT 2000000.0, Longitude double DEFAULT 2000000.0, XrefLieu integer);
CREATE TABLE Evenements (CodeID integer PRIMARY KEY, EventType integer DEFAULT 0, XrefLieu integer, XrefSubdivision integer, DateGed text DEFAULT '', Titre text DEFAULT '', Cause text DEFAULT '', XrefNote integer, XrefIndividuProprio integer, XrefUnionProprio integer);
CREATE TABLE LienIndividuEvenement (CodeID integer PRIMARY KEY, XrefEvenement integer, XrefIndividuOrig integer, TypeLienIndividu integer DEFAULT 0, Commentaire text DEFAULT '', Age text DEFAULT '', Titre text DEFAULT '');
CREATE TABLE Medias (CodeID integer PRIMARY KEY, FilePath text DEFAULT '', FileName text DEFAULT '', DateGed text DEFAULT '', XrefNote integer);
CREATE TABLE LiensMediaIndividu (CodeID integer PRIMARY KEY, XrefMedia integer, Ordre integer DEFAULT 0, MediaPrincipal boolean DEFAULT 0, XrefIndividu integer);
${rows}`);
        const mft = rows => zip([['F.mftpkg/database', sqliteFile(`CREATE TABLE Z_PRIMARYKEY (Z_ENT INTEGER PRIMARY KEY, Z_NAME VARCHAR);
INSERT INTO Z_PRIMARYKEY VALUES (15,'Person'),(14,'Family'),(25,'PersonEvent'),(24,'FamilyEvent'),(28,'Place'),(19,'MediaPicture'),(6,'Note'),(53,'ConclusionPersonEventType'),(52,'ConclusionFamilyEventType');
CREATE TABLE ZBASEOBJECT (Z_PK INTEGER PRIMARY KEY, Z_ENT INTEGER, ZFIRSTNAME VARCHAR, ZLASTNAME VARCHAR, ZGENDER INTEGER, ZMAN INTEGER, ZWOMAN INTEGER, ZCONCLUSIONTYPE INTEGER, ZCONCLUSIONTYPE1 INTEGER, ZPERSON1 INTEGER, ZFAMILY INTEGER, ZDATE2 VARCHAR, ZASSIGNEDPLACE INTEGER, ZPLACE VARCHAR, ZCOORDINATE INTEGER, ZTITLE VARCHAR, ZPICTUREFILEIDENTIFIER VARCHAR, ZTHUMBNAILFILEIDENTIFIER VARCHAR, Z7_OBJECT INTEGER, ZTEXT VARCHAR, ZDATE VARCHAR);
CREATE TABLE ZADDITIONALNAME (Z_PK INTEGER PRIMARY KEY, ZPERSON INTEGER, ZFIRSTNAME VARCHAR, ZLASTNAME VARCHAR);
CREATE TABLE ZCHILDRELATION (Z_PK INTEGER PRIMARY KEY, ZFAMILY INTEGER, ZCHILD INTEGER, ZRELATIONTYPETOMANINFAMILY INTEGER, ZRELATIONTYPETOWOMANINFAMILY INTEGER, ZCUSTOMORDER FLOAT);
CREATE TABLE ZCONCLUSIONTYPE (Z_PK INTEGER PRIMARY KEY, Z_ENT INTEGER, ZIDENTIFIER VARCHAR, ZTYPENAME VARCHAR, ZGEDCOMTAG VARCHAR, ZISUSERCREATED INTEGER, ZISENABLED INTEGER);
INSERT INTO ZCONCLUSIONTYPE VALUES (40,53,'Birth','Naissance','BIRT',0,1);
CREATE TABLE ZCOORDINATE (Z_PK INTEGER PRIMARY KEY, ZLATITUDEDEGREES FLOAT, ZLONGITUDEDEGREES FLOAT);
CREATE TABLE ZMEDIARELATION (Z_PK INTEGER PRIMARY KEY, ZBASEMEDIA INTEGER, ZMEDIACONTAINER INTEGER, Z8_MEDIACONTAINER INTEGER);
${rows}`)], ['F.mftpkg/resources/portrait.png', PNG], ['F.mftpkg/resources/petit.png', PNG]]);
        const TREE = (a, b) => `INSERT INTO ZBASEOBJECT (Z_PK,Z_ENT,ZFIRSTNAME,ZLASTNAME,ZGENDER) VALUES (1,15,${a},'MAZAUD',0),(2,15,'Rose','DURAND',1),(3,15,${b},'MAZAUD',0);
INSERT INTO ZBASEOBJECT (Z_PK,Z_ENT,ZMAN,ZWOMAN) VALUES (10,14,1,2); INSERT INTO ZCHILDRELATION VALUES (1,10,3,0,0,0);
INSERT INTO ZBASEOBJECT (Z_PK,Z_ENT,ZCONCLUSIONTYPE1,ZPERSON1,ZDATE2) VALUES (20,25,40,1,'12.03.1850');
INSERT INTO ZBASEOBJECT (Z_PK,Z_ENT,ZTITLE,ZPICTUREFILEIDENTIFIER,ZTHUMBNAILFILEIDENTIFIER) VALUES (30,19,'Portrait','portrait.png','petit.png'); INSERT INTO ZMEDIARELATION VALUES (1,30,1,15);`;
        const screens = async () => { for (const q of ['action=bootstrap', 'action=list&type=persons', 'action=list&type=places', 'action=search&q=MAZAUD', 'action=person&id=' + one('SELECT min(id) AS i FROM persons').i]) { const t = await get(q); assert.ok(!/^\{"error"/.test(t), q + ' → ' + t.slice(0, 160)); } };
        await step('bases : un texte abîmé (pas de l’UTF-8) dans un fichier Hérédis ou MacFamilyTree est relu ; listes, recherche et fiches s’affichent', async () => {
            await impOk(heredis("INSERT INTO Individus(CodeID,Noms,Prenoms,Sexe) VALUES (1,'MAZAUD',CAST(X'4CE96F6E' AS TEXT),109),(2,'DURAND','Zoé',102);INSERT INTO Lieux(CodeID,Ville,Departement) VALUES (1,'Ussac',CAST(X'436F7272E87A65' AS TEXT));INSERT INTO Evenements(CodeID,EventType,XrefLieu,DateGed,XrefIndividuProprio) VALUES (1,4,1,'12 MAR 1851',1);"), 'a.heredis');
            assert.deepEqual(names(), ['Léon MAZAUD', 'Zoé DURAND']); assert.equal(one('SELECT county AS c FROM places').c, 'Corrèze'); await screens();
            fresh(); await impOk(mft(TREE("'Éloi'", "CAST(X'4CE96F6E' AS TEXT)")), 'f.zip');
            assert.deepEqual(names(), ['Éloi MAZAUD', 'Rose DURAND', 'Léon MAZAUD']); await screens();
        });
        await step('bases : Hérédis et MacFamilyTree — personne n’est son propre ancêtre ni en couple avec soi-même, une position impossible n’est pas gardée', async () => {
            const h = await impOk(heredis("INSERT INTO Individus(CodeID,Noms,Prenoms) VALUES (1,'MAZAUD','Jean'),(2,'MAZAUD','Paul');INSERT INTO Unions VALUES (1,1,NULL,NULL),(2,2,NULL,NULL),(3,1,1,NULL);INSERT INTO LiensIndividuParents(CodeID,XrefIndividu,XrefUnionParents) VALUES (1,2,1),(2,1,2),(3,1,1);INSERT INTO Lieux(CodeID,Ville,Latitude,Longitude) VALUES (1,'Ussac',999,-999),(2,'Donzenac',45.23,1.52);INSERT INTO Evenements(CodeID,EventType,XrefLieu,XrefIndividuProprio) VALUES (1,4,1,1),(2,4,2,2);"), 'b.heredis');
            assert.deepEqual(parentsOf('Paul'), ['Jean MAZAUD']); assert.deepEqual(parentsOf('Jean'), []); assert.equal(h.stats.loops_skipped, 3); assert.equal(count('families WHERE partner1_id=partner2_id'), 0);
            assert.deepEqual(sql('SELECT name,latitude AS a,longitude AS b FROM places ORDER BY name'), [{ name: 'Donzenac', a: 45.23, b: 1.52 }, { name: 'Ussac', a: null, b: null }]);
            fresh();
            const m = await impOk(mft(TREE("'Jean'", "'Paul'") + "INSERT INTO ZBASEOBJECT (Z_PK,Z_ENT,ZMAN,ZWOMAN) VALUES (11,14,3,3);INSERT INTO ZCHILDRELATION VALUES (2,11,1,0,0,0);INSERT INTO ZCOORDINATE VALUES (1,999,-999);INSERT INTO ZBASEOBJECT (Z_PK,Z_ENT,ZPLACE,ZCOORDINATE) VALUES (40,28,'Ussac',1);"), 'f.zip');
            assert.deepEqual(parentsOf('Paul'), ['Jean MAZAUD', 'Rose DURAND']); assert.deepEqual(parentsOf('Jean'), []); assert.equal(m.stats.loops_skipped, 2);
            assert.deepEqual(sql('SELECT latitude AS a,longitude AS b FROM places'), [{ a: null, b: null }]);
        });
        await step('bases : un second arbre MacFamilyTree entre à côté du premier ; chacun s’annule sans toucher à l’autre', async () => {
            const both = async () => [(await impOk(mft(TREE("'Jean'", "'Paul'")), 'f.zip')).undo, (await impOk(mft(TREE("'Louis'", "'Marc'")), 'g.zip')).undo];
            const undo = async token => assert.equal((await post('import_undo', { token })).status, 200);
            const [a, b] = await both();
            assert.deepEqual(names(), ['Jean MAZAUD', 'Rose DURAND', 'Paul MAZAUD', 'Louis MAZAUD', 'Rose DURAND', 'Marc MAZAUD']); assert.deepEqual(parentsOf('Marc'), ['Louis MAZAUD', 'Rose DURAND']);
            assert.equal(count("event_types WHERE slug='naissance-40'"), 1); assert.equal(count('events'), 2);
            await undo(b); assert.deepEqual(names(), ['Jean MAZAUD', 'Rose DURAND', 'Paul MAZAUD']); assert.deepEqual(parentsOf('Paul'), ['Jean MAZAUD', 'Rose DURAND']); assert.deepEqual(media(), ['petit.png', 'portrait.png'], 'la photo sert encore au premier');
            await undo(a); assert.equal(count('persons'), 0); assert.deepEqual(media(), []);
            fresh(); const [c] = await both(); await undo(c); assert.deepEqual(names(), ['Louis MAZAUD', 'Rose DURAND', 'Marc MAZAUD']); assert.equal(count('events'), 1); assert.deepEqual(media(), ['petit.png', 'portrait.png'], 'la photo sert encore au second');
        });
        // ═══ archives ═══
        const ONE = n => ged(`\n0 @I1@ INDI\n1 NAME ${n} /MAZAUD/\n`);
        await step('archive : faite par le Finder du Mac (« __MACOSX/._arbre.ged »), l’arbre entre quel que soit son nom', async () => {
            for (const n of ['arbre.ged', 'zz.ged', 'export/geneanet.ged', 'A.ged', 'mazaud-2026.ged', './famille Mazaud.ged']) {
                fresh(); const junk = '__MACOSX/' + (n.includes('/') ? n.replace(/[^/]*$/, '') : '') + '._' + path.posix.basename(n);
                for (const list of [[[n, ONE('Jean')], [junk, Buffer.from([0, 5, 22, 7, 0, 2, 0, 0])]], [[junk, Buffer.from([0, 5, 22, 7, 0, 2, 0, 0])], [n, ONE('Jean')]]]) { fresh(); const r = await impOk(zip(list), 'a.zip'); assert.equal(r.preview.persons, 1); assert.deepEqual(names(), ['Jean MAZAUD'], n); }
            }
            fresh(); const h = heredis("INSERT INTO Individus(CodeID,Noms,Prenoms) VALUES (1,'MAZAUD','Jean');");
            for (const list of [[['E.hmw/E.heredis', h], ['__MACOSX/E.hmw/._E.heredis', Buffer.alloc(120, 5)]], [['__MACOSX/A.hmw/._A.heredis', Buffer.alloc(120, 5)], ['A.hmw/A.heredis', h]]]) { fresh(); await impOk(zip(list), 'h.zip'); assert.deepEqual(names(), ['Jean MAZAUD']); }
        });
        await step('archive : plusieurs GEDCOM — l’import prend celui que l’aperçu a compté, et le dit', async () => {
            for (const [x, y] of [['a.ged', 'b.ged'], ['b.ged', 'a.ged'], ['2020/arbre.ged', '2026/arbre.ged'], ['vieux.ged', 'neuf.ged'], ['z.ged', 'sous/y.ged']]) {
                fresh(); const r = await impOk(zip([[x, ONE('Jean')], [y, ged('\n0 @I1@ INDI\n1 NAME Paul /DURAND/\n0 @I2@ INDI\n1 NAME Rose /DURAND/\n')]]), 'a.zip');
                assert.equal(r.preview.persons, 1); assert.deepEqual(names(), ['Jean MAZAUD'], x + ' + ' + y); assert.ok(r.preview.notices.some(n => n.kind === 'warn' && /2 fichiers GEDCOM/.test(n.text) && n.text.includes(path.posix.basename(x))), JSON.stringify(r.preview.notices));
            }
        });
        // ═══ médias ═══
        await step('médias : un import qui échoue après la copie des photos n’en laisse aucune ; « ↶ Annuler » n’efface jamais un fichier déjà là avant', async () => {
            const twice = "\n0 @F1@ FAM\n1 HUSB @I1@\n1 NOTE même note\n1 NOTE même note\n", photo = "\n0 @I1@ INDI\n1 NAME Jean /MAZAUD/\n1 OBJE\n2 FILE photo.png\n";
            const cases = [[zip([['arbre.ged', ged(photo + twice.slice(1))], ['photo.png', PNG]]), 'a.zip', 'notes(body)'],
                [zip([['E.hmw/E.heredis', heredis("INSERT INTO Individus(CodeID,Noms,Prenoms) VALUES (1,'MAZAUD','Jean');INSERT INTO Medias(CodeID,FileName) VALUES (1,'portrait.png');INSERT INTO LiensMediaIndividu(CodeID,XrefMedia,XrefIndividu) VALUES (1,1,1),(2,1,1);")], ['E.hmw/Media/#1/portrait.png', PNG]]), 'h.zip', 'media_links(entity_type,entity_id)'],
                [mft(TREE("'Jean'", "'Paul'") + 'INSERT INTO ZMEDIARELATION VALUES (2,30,1,15);'), 'f.zip', 'media_links(entity_type,entity_id)']];
            for (const [buf, name, cols] of cases) {
                fresh(); const ok = await impOk(buf, name); assert.ok(media().length, name + ' : photo copiée'); assert.equal((await post('import_undo', { token: ok.undo })).status, 200); assert.deepEqual(media(), [], name);
                exec(`CREATE UNIQUE INDEX panne ON ${cols}`); const r = await imp(buf, name); assert.notEqual(r.status, 200, name + ' : la panne d’essai doit arrêter l’import'); assert.equal(count('persons'), 0); assert.deepEqual(media(), [], name + ' : fichiers laissés');
            }
            fresh(); fs.writeFileSync(path.join(dir, 'media', 'deja-la.png'), PNG);
            const r = await impOk(ged("\n0 @I1@ INDI\n1 NAME Jean /MAZAUD/\n1 OBJE\n2 FILE deja-la.png\n")); assert.equal(one('SELECT filename AS f FROM media').f, 'deja-la.png');
            assert.equal((await post('import_undo', { token: r.undo })).status, 200); assert.equal(count('media'), 0); assert.deepEqual(media(), ['deja-la.png']);
        });
        await step('disque : un fichier reçu ou copié qui ne tient pas ne laisse pas sa moitié ; tous les envois passent par la même fonction', async () => {
            for (const f of ['upload.php', ...fs.readdirSync(path.join(appRoot, 'lib')).filter(x => x.endsWith('.php')).map(x => 'lib/' + x)]) { if (['lib/fichier_recu.php', 'lib/backup.php'].includes(f)) continue; assert.ok(!/\bmove_uploaded_file\s*\(/.test(fs.readFileSync(path.join(appRoot, f), 'utf8')), f + ' : ranger par received_file_keep()'); }
            if (process.platform === 'win32') return;
            const big = path.join(work, 'gros.bin'), out = path.join(work, 'sortie'); fs.writeFileSync(big, Buffer.alloc(3 * 1048576, 7)); fs.mkdirSync(out, { recursive: true });
            // « ulimit -f » : aucun fichier de plus d'1 Mo ne peut être écrit (comme un disque plein au milieu de la copie)
            const code = `define('MEDIA_DIR',$argv[2]);class LcndaBadInput extends RuntimeException{}function i18n_t($s,$v=[]){return $s;}require 'lib/fichier_recu.php';require 'lib/imports.php';
$a=false;try{$a=received_file_keep($argv[1],$argv[2].'/a.bin');}catch(LcndaBadInput $e){}$b=ImportMedia::copy($argv[1],'b.bin');echo json_encode([$a,$b,array_values(array_diff(scandir($argv[2]),['.','..']))]);`;
            const run = limit => spawnSync('/bin/sh', ['-c', `trap '' XFSZ; ${limit} exec "$0" "$@"`, phpPath, ...phpRuntimeArgs(phpPath), '-d', 'display_errors=0', '-r', code, big, out], { cwd: appRoot, encoding: 'utf8', env });
            assert.equal(run('ulimit -f 2048;').stdout, '[false,false,[]]'); assert.equal(run('').stdout, '[true,true,["a.bin","b.bin"]]');
        });
        // ═══ comparer, analyser ═══
        await step('comparer deux GEDCOM : une fiche sans événement et un homonyme sont comptés ; seule la fiche changée est dite changée', async () => {
            const g = (...p) => ged('\n' + p.map(([n, b], i) => `0 @I${i + 1}@ INDI\n1 NAME ${n}\n${b ? `1 BIRT\n2 DATE ${b}\n` : ''}`).join(''));
            const cmp = async (a, b) => { const r = await upload('compare_gedcom', { file_a: [a, 'a.ged'], file_b: [b, 'b.ged'] }); assert.equal(r.status, 200); const s = r.body.summary; return [s.persons_added, s.persons_removed, s.dates_changed, (r.body.dates_changed || []).map(x => `${x.before.birth}→${x.after.birth}`).join()]; };
            const J = ['Jean /MAZAUD/', '1850'], J2 = ['Jean /MAZAUD/', '1880'], R = ['Rose /DURAND/'];
            assert.deepEqual(await cmp(g(J), g(J, R)), [1, 0, 0, '']); assert.deepEqual(await cmp(g(J, R), g(J)), [0, 1, 0, '']); assert.deepEqual(await cmp(g(J), g(J, J2)), [1, 0, 0, '']);
            assert.deepEqual(await cmp(g(J, J2), g(['Jean /MAZAUD/', '1881'], J)), [0, 0, 1, '1880→1881']); assert.deepEqual(await cmp(g(J, J2, R), g(R, J2, J)), [0, 0, 0, '']);
        });
        await step('analyser un CSV : Windows-1252, UTF-16, point-virgule — en-têtes lus, jamais d’erreur du serveur', async () => {
            const t = 'Prénom;Nom\r\nLéa;DURAND\r\nPaul;MAZAUD\r\n';
            for (const [k, b] of [['UTF-8', Buffer.from(t)], ['BOM', Buffer.from('\ufeff' + t)], ['Windows-1252', Buffer.from(t, 'latin1')], ['UTF-16', Buffer.from('\ufeff' + t, 'utf16le')]]) { const r = await upload('import_analyse', { file: [b, 'a.csv'] }); assert.equal(r.status, 200, k); assert.deepEqual([r.body.headers, r.body.row_count], [['Prénom', 'Nom'], 2], k); }
        });
        await step('dossier : un sous-dossier interdit à côté du .ged ouvert sur place n’empêche pas de trouver les photos', async () => {
            if (process.platform === 'win32') return;
            const src = fs.readFileSync(path.join(appRoot, 'api.php'), 'utf8').match(/function gedimport_index_media_dir\([\s\S]*?\n\}\n/)[0];
            const d = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-dossier-')); fs.mkdirSync(path.join(d, 'interdit')); fs.mkdirSync(path.join(d, 'photos')); fs.writeFileSync(path.join(d, 'photos', 'Jean.png'), PNG); fs.chmodSync(d, 0o755); fs.chmodSync(path.join(d, 'photos'), 0o755); fs.chmodSync(path.join(d, 'interdit'), 0o000);
            try {
                const root = process.getuid && process.getuid() === 0; // root lit tout : essai fait sous un compte sans droit
                const r = spawnSync(phpPath, ['-d', 'display_errors=1', '-r', src + 'echo json_encode(array_keys(gedimport_index_media_dir($argv[1])));', d], { encoding: 'utf8', cwd: '/', env: { PATH: process.env.PATH }, ...(root ? { uid: 65534, gid: 65534 } : {}) });
                if (r.error) return; // changement de compte impossible ici
                assert.equal(r.stdout.trim(), '["jean.png"]', r.stderr);
            } finally { fs.chmodSync(path.join(d, 'interdit'), 0o755); fs.rmSync(d, { recursive: true, force: true }); }
        });

        // ═══ images et textes ═══
        await step('image : un petit PNG qui annonce une image immense n’est jamais décodé (tourner, musée, entraînement, IA) ; il est gardé intact', async () => {
            const crcT = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
            const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), c = Buffer.alloc(4); let v = -1; for (const x of b) v = crcT[(v ^ x) & 255] ^ v >>> 8; l.writeUInt32BE(d.length); c.writeUInt32BE((v ^ -1) >>> 0); return Buffer.concat([l, b, c]); };
            const side = 7300, ih = Buffer.alloc(13); ih.writeUInt32BE(side, 0); ih.writeUInt32BE(side, 4); ih[8] = 1; // 53 millions de points, noir et blanc
            const big = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', ih), chunk('IDAT', require('node:zlib').deflateSync(Buffer.alloc(side * (Math.ceil(side / 8) + 1)))), chunk('IEND', Buffer.alloc(0))]);
            assert.ok(big.length < 20000, 'un tout petit fichier : ' + big.length);
            exec("INSERT INTO persons(id,first_name,last_name,gender) VALUES(1,'Jean','MAZAUD','male')");
            assert.equal((await post('save_media_limits', { mpx: 50 })).status, 200);
            const fd = new FormData(); fd.append('files[]', new Blob([big]), 'plan.png'); fd.append('csrf', csrf); fd.append('person_id', '1'); fd.append('title', 'Grand plan');
            const up = await (await fetch(base + 'upload.php', { method: 'POST', headers: { Cookie: cookie, 'X-CSRF-Token': csrf }, body: fd })).json(); assert.match(String(up.notice), /très grande/);
            const file = one('SELECT filename FROM media').filename;
            const r = await post('rotate_media_image', { media_id: up.media[0], direction: 'right' });
            assert.equal(r.status, 422, JSON.stringify(r).slice(0, 200)); assert.match(r.body.error, /très grande \(7300 × 7300/);
            const out = JSON.parse(php(String.raw`require 'lib/bootstrap.php'; db(); require_once 'lib/museum.php'; require_once 'lib/atelier_entrainer.php'; require_once 'lib/enquete_photo.php'; $f=$argv[1]; $p=MEDIA_DIR.'/'.$f; $o=[];
                $o['musee']=museum_shrunk_image($p,2400)[2]; $o['ligne']=txi_crop_line($f,['x'=>10,'y'=>10,'w'=>200,'h'=>40],sys_get_temp_dir().'/l.png'); try { ep_ai_image($p); $o['ia']='lue'; } catch (Throwable $e) { $o['ia']=$e->getMessage(); } echo json_encode($o);`, file));
            assert.equal(out.musee, 'png', 'le musée la prend telle quelle'); assert.equal(out.ligne, false); assert.match(out.ia, /très grande/);
            assert.ok(fs.readFileSync(path.join(dir, 'media', file)).equals(big), 'l’image est gardée telle quelle');
        });
        await step('psd : un fichier coupé est refusé avec des mots ; un petit fichier qui annonce des calques ou des canaux immenses ne remplit pas la mémoire', async () => {
            const P = require('../assets/js/heritage-psd.js'), clear = /abîmé ou incomplet|image trop grande/;
            const W = 40, H = 30, comp = new Uint8ClampedArray(W * H * 4).fill(200), flat = P.write({ w: W, h: H, composite: comp, layers: [] });
            assert.equal(P.read(flat).w, W); assert.throws(() => P.read(flat.slice(0, Math.floor(flat.length * 0.6))), clear); assert.throws(() => P.read(flat.slice(0, 40)), clear);
            const two = P.write({ w: W, h: H, composite: comp, layers: [{ name: 'Été', rgba: comp, opacity: 1, visible: true, blend: 'source-over' }, { name: 'deux', rgba: comp, opacity: 1, visible: true, blend: 'multiply' }] });
            assert.equal(P.read(two).layers.length, 2); assert.equal(P.read(two.slice(0, two.length - 500)).layers.length, 2, 'l’image aplatie manque : les calques entrent quand même'); assert.throws(() => P.read(two.slice(0, Math.floor(two.length / 3))), clear);
            const trap = (nch, n, w, h, dim) => { const b = [], u16 = v => b.push(v >> 8 & 255, v & 255), u32 = v => b.push(v >>> 24, v >>> 16 & 255, v >>> 8 & 255, v & 255), s = t => { for (const c of t) b.push(c.charCodeAt(0)); };
                s('8BPS'); u16(1); b.push(0, 0, 0, 0, 0, 0); u16(nch); u32(dim); u32(dim); u16(8); u16(3); u32(0); u32(0); const k = b.length;
                if (n) { u16(n); for (let i = 0; i < n; i++) { u32(0); u32(0); u32(h); u32(w); u16(1); u16(0); u32(2); s('8BIM'); s('norm'); b.push(255, 0, 0, 0); u32(12); u32(0); u32(0); b.push(0, 0, 0, 0); } for (let i = 0; i < n; i++) u16(0); const L = b.splice(k); u32(L.length + 4); u32(L.length); for (const x of L) b.push(x); } else u32(0);
                u16(1); for (let i = 0; i < 900; i++) b.push(0); return Uint8Array.from(b); };
            for (const [name, f] of [['calques', trap(3, 3, 5000, 5000, 16)], ['un calque de 40 milliards de points', trap(3, 1, 200000, 200000, 16)], ['canaux', trap(40, 0, 0, 0, 3000)]]) { const t0 = Date.now(); assert.throws(() => P.read(f), clear, name); assert.ok(Date.now() - t0 < 400, name + ' : refusé avant de prendre la mémoire'); }
        });
        await step('textes : un CSV ou un texte enregistré par Excel ou Windows (Windows-1252, UTF-16) garde ses accents ; un autre tableau n’est pas un dépouillement', async () => {
            const S = require('../assets/js/app-tableur-engine.js'), D = path.join(appRoot, 'assets/js/'), src = fs.readFileSync(D + 'app-recherche.js', 'utf8');
            const fnSrc = src.slice(src.indexOf('function parseDelimitedCsv(text){'), src.indexOf('\n    }\n', src.indexOf('function parseDelimitedCsv(text){')) + 6), read = new Function('return (' + fnSrc.trim() + ')')(), cols = new Function('return ' + src.match(/ARCHIVE_DIGEST_CSV_COLUMNS=(\[[^\]]*\])/)[1])();
            const csv = 'Ville;Prénom;Nom;Annotation\r\nSaint-Clément;Étienne;LACOMBE;reçu à l’étude\r\n';
            const win = Buffer.from(csv.replace('’', '\u0092'), 'latin1');
            for (const [name, b] of [['UTF-8', Buffer.from(csv)], ['Windows-1252', win], ['UTF-16', Buffer.concat([Buffer.from([255, 254]), Buffer.from(csv, 'utf16le')])]]) assert.deepEqual(read(S.decodeBytes(new Uint8Array(b)).text), [{ ville: 'Saint-Clément', prenom: 'Étienne', nom: 'LACOMBE', annotation: 'reçu à l’étude' }], name);
            const useful = rows => rows.filter(x => cols.some(n => x[n]));
            assert.equal(useful(read(csv)).length, 1); assert.equal(useful(read('Date;Libellé;Montant\n01/02/2024;Loyer;12\n02/02/2024;Eau;5\n')).length, 0, 'un relevé de banque'); assert.equal(useful(read(crypto.randomBytes(3000).toString('latin1'))).length, 0, 'n’importe quoi');
            assert.match(src, /rows=all\.filter\(item=>ARCHIVE_DIGEST_CSV_COLUMNS\.some/); assert.match(src, /undoToast\(message,\{undo:async\(\)=>\{for\(const id of ids\)await api\('ro_digest_trash'/);
            // partout où l'app ouvre un tableau ou un texte choisi, elle passe par le même décodage (un fichier LCNDA en JSON est toujours en UTF-8)
            const asked = { 'app-recherche.js': 1, 'heritage-diagram-course-donnees.js': 1, 'heritage-diagram-cartes-plus7.js': 1, 'heritage-diagram-kinds.js': 1, 'heritage-tresors-papiers.js': 1, 'heritage-keynote.js': 1, 'heritage-successoral-plus2b.js': 1, 'heritage-inattendues-2a-b.js': 1, 'heritage-transcribe-v4b.js': 1, 'heritage-studio-av.js': 1, 'heritage-diagrams.js': 1, 'heritage-recueil-table.js': 1, 'heritage-atelier-plus2.js': 1, 'app-podcasts.js': 1 };
            for (const f of Object.keys(asked)) { const s = fs.readFileSync(D + f, 'utf8'); assert.match(s, /LCNDA_SHEET\b[\s\S]{0,60}decodeBytes\((new Uint8Array\()?await [\w.[\]]+\.arrayBuffer\(\)\)?\)\.text/, f); }
        });
        await step('fichiers compressés piégés : diaporama, KMZ, relief GeoTIFF, profil de couleur, police — 40 Ko qui se gonflent à 40 Mo et plus sont refusés, avec des mots', async () => {
            const zlib = require('node:zlib'), J = path.join(appRoot, 'assets/js/'), S = require(J + 'app-tableur-engine.js'), blank = Buffer.alloc(40e6, 32), raw = zlib.deflateRawSync(blank, { level: 9 }), zl = zlib.deflateSync(blank, { level: 9 }), bad7 = Buffer.from('07ffffffffffff', 'hex');
            const one = (name, body, says) => { const n = Buffer.from(name), h = Buffer.alloc(30), d = Buffer.alloc(46), e = Buffer.alloc(22); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(8, 8); h.writeUInt32LE(body.length, 18); h.writeUInt32LE(says, 22); h.writeUInt16LE(n.length, 26); d.writeUInt32LE(0x02014b50, 0); d.writeUInt16LE(8, 10); d.writeUInt32LE(body.length, 20); d.writeUInt32LE(says, 24); d.writeUInt16LE(n.length, 28); const cd = Buffer.concat([d, n]); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(1, 8); e.writeUInt16LE(1, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(30 + n.length + body.length, 16); return Uint8Array.from(Buffer.concat([h, n, body, cd, e])); };
            const src = f => fs.readFileSync(J + f, 'utf8'), fnOf = (f, start) => { const s = src(f), a = s.indexOf(start), ind = /^( *)/.exec(s.slice(s.lastIndexOf('\n', a) + 1))[1]; assert.ok(a > 0, f + ' : ' + start); return s.slice(a, s.indexOf('\n' + ind + '}\n', a) + ind.length + 2); };
            const i18n = x => x, win = { LCNDA_SHEET: S, DecompressionStream }, big = /trop gros|trop gros une fois|bombe zip/, broken = /abîmé|ne peut pas être ouvert/;
            await assert.rejects(S.unzip(one('a.xml', raw, 100)).then(z => z.read('a.xml')), big, 'xlsx, ods, docx, odt'); await assert.rejects(S.unzip(one('a.xml', bad7, 100)).then(z => z.read('a.xml')), broken);
            const kn = new Function('i18n', 'window', 'return (' + fnOf('heritage-keynote.js', 'async function unzip(buf) {') + ')')(i18n, win);
            await assert.rejects(kn(one('ppt/presentation.xml', raw, 100).buffer).then(z => z.read('ppt/presentation.xml')), big, 'pptx, odp'); await assert.rejects(kn(one('ppt/presentation.xml', bad7, 100).buffer).then(z => z.read('ppt/presentation.xml')), broken);
            const kmz = new Function('bad', 'KML_MAX', 'return (' + fnOf('heritage-diagram-cartes-plus9.js', 'async function unzipKml(u8) {') + ')')(m => new Error(m), 1e6);
            await assert.rejects(kmz(one('doc.kml', raw, 100)), big, 'kmz'); await assert.rejects(kmz(one('doc.kml', bad7, 100)), broken); assert.equal(await kmz(one('doc.kml', zlib.deflateRawSync(Buffer.from('<kml>Été</kml>')), 100)), '<kml>Été</kml>');
            const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); return Buffer.concat([l, Buffer.from(t), d, Buffer.alloc(4)]); }, icc = z => new Uint8Array(Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', Buffer.alloc(13)), chunk('iCCP', Buffer.concat([Buffer.from('x\0\0'), z])), chunk('IEND', Buffer.alloc(0))]));
            for (const r of [() => null, require]) { const png = new Function('req', 'ascii', 'root', 'return (' + fnOf('app-infos-fichier-lire.js', 'async function pngIcc(u) {') + ')')(r, (u, a, n) => Buffer.from(u.subarray(a, a + n)).toString('latin1'), win); await assert.rejects(png(icc(zl))); assert.equal((await png(icc(zlib.deflateSync(Buffer.alloc(500))))).bytes.length, 500); }
            const font = new Function('root', 'return (' + fnOf('app-fonts.js', 'async function inflate(bytes') + ')')(win); assert.equal(await font(new Uint8Array(zl), 4096), null); assert.equal((await font(new Uint8Array(zlib.deflateSync(Buffer.from('nom'))), 3)).length, 3);
            const tiff = z => { const tags = [[256, 4, 4], [257, 4, 4], [258, 3, 32], [259, 3, 8], [262, 3, 1], [273, 4, 8], [277, 3, 1], [278, 4, 4], [279, 4, z.length], [339, 3, 3]], at = 8 + z.length + z.length % 2, b = Buffer.alloc(at + 70 + tags.length * 12); b.write('II'); b.writeUInt16LE(42, 2); b.writeUInt32LE(at, 4); z.copy(b, 8); b.writeUInt16LE(tags.length, at); tags.forEach(([t, y, v], i) => { const o = at + 2 + i * 12; b.writeUInt16LE(t, o); b.writeUInt16LE(y, o + 2); b.writeUInt32LE(1, o + 4); if (y === 3) b.writeUInt16LE(v, o + 8); else b.writeUInt32LE(v, o + 8); }); return b; };
            const sig = require(J + 'heritage-carte-libre-sig.js'); for (const z of [zl, bad7]) await assert.rejects(sig.parseGeoTIFF(tiff(z)), /abîmé ou incomplet/, 'GeoTIFF'); await assert.rejects(sig.parseGeoTIFF(tiff(zlib.deflateSync(Buffer.alloc(64)))), /sans géoréférence/, 'un vrai bloc se lit (il ne manque que la position)');
        });
        await step('liens : travail à deux (paquet d’un cousin) — personne n’y devient son propre ancêtre ni son propre conjoint, et c’est dit ; un lien retourné par le cousin passe', async () => {
            exec("INSERT INTO persons(id,first_name,last_name,gender) VALUES(1,'Jean','MAZAUD','male'),(2,'Pierre','MAZAUD','male'),(3,'Anne','LACOMBE','female')");
            exec("INSERT INTO families(id,partner1_id) VALUES(1,1)"); exec('INSERT INTO family_children(family_id,child_id) VALUES(1,2)');
            assert.equal((await post('sync_start', { author: 'Louise' })).status, 200);
            const base_uid = JSON.parse(one("SELECT value FROM app_settings WHERE key='lcnda-sync'").value).base_uid, uid = (t, id) => one(`SELECT uid FROM ${t} WHERE id=${id}`).uid, jean = uid('persons', 1), pierre = uid('persons', 2), anne = uid('persons', 3), fam = uid('families', 1), link = one('SELECT uid FROM family_children').uid;
            let n = 0; const id = () => String(++n).padStart(20, 'a');
            const send = async changes => { const p = await upload('sync_preview', { file: [Buffer.from(JSON.stringify({ format: 'lcnda-changes', version: 1, base_uid, package_uid: 'p' + id(), author: 'Louis', changes })), 'a.json'] }); assert.equal(p.status, 200, JSON.stringify(p.body)); const r = await post('sync_apply', { token: p.body.token, accepted: p.body.items.map(i => i.index) }); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body; };
            const links = () => sql("SELECT c.first_name||' ← '||p.first_name AS l FROM family_children fc JOIN families f ON f.id=fc.family_id JOIN persons c ON c.id=fc.child_id JOIN persons p ON p.id IN (f.partner1_id,f.partner2_id) ORDER BY 1").map(r => r.l), f2 = id();
            let r = await send([{ tbl: 'families', uid: f2, op: 'create', before: null, after: { partner1_id: pierre, partner2_id: null } }, { tbl: 'family_children', uid: id(), op: 'create', before: null, after: { family_id: f2, child_id: jean } }]);
            assert.deepEqual(r.errors, ['Jean MAZAUD serait son propre ancêtre : lien avec Pierre MAZAUD non fait.']); assert.deepEqual(links(), ['Pierre ← Jean']);
            r = await send([{ tbl: 'families', uid: id(), op: 'create', before: null, after: { partner1_id: anne, partner2_id: anne } }]); assert.match(r.errors.join(), /Anne LACOMBE serait en couple avec sa propre fiche/); assert.equal(count('families'), 2);
            r = await send([{ tbl: 'families', uid: fam, op: 'update', before: { partner1_id: jean, partner2_id: null }, after: { partner1_id: pierre, partner2_id: null } }]); assert.match(r.errors.join(), /Pierre MAZAUD serait son propre ancêtre/); assert.deepEqual(links(), ['Pierre ← Jean']);
            // le cousin a retourné le lien (le père était le fils) : l'ancien s'en va, le nouveau entre
            r = await send([{ tbl: 'family_children', uid: id(), op: 'create', before: null, after: { family_id: f2, child_id: jean } }, { tbl: 'family_children', uid: link, op: 'delete', before: { family_id: fam, child_id: pierre }, after: null }]);
            assert.deepEqual(r.errors, []); assert.deepEqual(links(), ['Jean ← Pierre']);
            // la même règle quand deux ordinateurs se mélangent tout seuls, et pour un conflit réglé en « prendre l'autre »
            const src = fs.readFileSync(path.join(appRoot, 'lib/sync_dossier.php'), 'utf8'); assert.match(src, /sync_apply_core\(\$pdo, \$pkg\['changes'\]/); assert.match(src, /'update', \$theirs, \$errors, true[,)]/);
        });
        await step('coffre d’un cousin : la même copie rangée plusieurs fois n’efface pas les plus anciennes ; un fichier abîmé est refusé avec des mots', async () => {
            const copy = (when, body) => Buffer.concat([Buffer.from(`LCNDA-COFFRE-2\n{"owner":"Louise MAZAUD","created_at":"${when}","base_uid":"${'ab'.repeat(16)}","salt":"x","iv":"y"}\n`), Buffer.alloc(900, body)]);
            const [A, B, C] = [copy('2026-10-01T10:00:00+00:00', 'a'), copy('2026-11-01T10:00:00+00:00', 'b'), copy('2026-12-01T10:00:00+00:00', 'c')], where = path.join(dir, 'coffre-cousins'), held = () => fs.readdirSync(where).map(f => fs.readFileSync(path.join(where, f)).at(-1)).map(c => String.fromCharCode(c)).sort().join('');
            fs.rmSync(where, { recursive: true, force: true });
            for (const f of [A, B, C, C, C]) assert.equal((await upload('vault_store', { file: [f, 'copie.lcnda-coffre'] })).status, 200);
            assert.equal(held(), 'abc', 'les trois copies différentes sont toujours là'); assert.equal(count('cousin_vault'), 3);
            assert.equal((await upload('vault_store', { file: [copy('2026-12-20T10:00:00+00:00', 'd'), 'copie.lcnda-coffre'] })).status, 200); assert.equal(held(), 'bcd', 'une nouvelle copie remplace la plus ancienne');
            for (const f of [Buffer.alloc(0), Buffer.from('bonjour'), A.subarray(0, 60)]) { const r = await upload('vault_store', { file: [f, 'copie.lcnda-coffre'] }); assert.equal(r.status, 422); assert.match(r.body.error, /pas une copie chiffrée|abîmée/); }
            assert.equal((await upload('vault_open', { file: [A, 'copie.lcnda-coffre'] }, { password: 'une phrase bien longue' })).status, 422); assert.equal(held(), 'bcd');
        });
        await step('pack de modèles 3D : un petit ZIP ne prend jamais toute la mémoire ; un modèle mal écrit est laissé de côté avec des mots ; les chemins « \\ » de Windows passent', async () => {
            const glb = () => { const j = Buffer.from('{"asset":{"version":"2.0"}}'.padEnd(28)), h = Buffer.alloc(20); h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(20 + j.length, 8); h.writeUInt32LE(j.length, 12); h.writeUInt32LE(0x4e4f534a, 16); return Buffer.concat([h, j]); };
            const pack = async entries => { const up = await upload('house_pack_upload', { file: [zip(entries), 'pack.zip'] }); assert.equal(up.status, 200, JSON.stringify(up.body).slice(0, 200)); const r = await post('house_pack_import', { token: up.body.result.token, paths: up.body.result.items.map(i => i.path), license: 'CC0', finish: true }); assert.equal(r.status, 200, 'le serveur répond : ' + JSON.stringify(r.body).slice(0, 200)); return r.body.result; };
            let r = await pack([['chaise.gltf', JSON.stringify({ asset: { version: '2.0' }, buffers: Array.from({ length: 60 }, () => ({ uri: 'z.bin' })) })], ['z.bin', Buffer.alloc(25e6)]]); assert.deepEqual(r.errors, ['chaise.gltf : Modèle trop gros (30 Mo au plus).']);
            r = await pack([['a.gltf', '{"asset":1,"buffers":5,"bufferViews":[3]}'], ['meubles\\table.glb', glb()]]); assert.deepEqual(r.errors, ['a.gltf : Ce glTF est illisible.']); assert.deepEqual(r.items.map(i => i.name), ['Table']);
            const none = await upload('house_pack_upload', { file: [Buffer.alloc(0), 'pack.zip'] }); assert.match(none.body.error, /pas un ZIP/);
        });
        await step('archive abîmée (clé USB qui s’use) : la sauvegarde se rouvre quand même, et ce qui est abîmé est dit — base, photos, arbre d’un paquet', async () => {
            exec("INSERT INTO persons(id,first_name,last_name,gender) VALUES(1,'Jean','MAZAUD','male'),(2,'Louis','LACOMBE','male')"); exec("INSERT INTO media(title,media_type,filename) VALUES('A','image','aa.jpg'),('B','image','bb.jpg'),('C','document','cc.pdf')");
            const base0 = path.join(work, 'copie.db'); fs.rmSync(base0, { force: true }); php(`$d=new PDO('sqlite:'.$argv[1]);$d->exec('VACUUM main INTO '.$d->quote($argv[2]));`, DB, base0);
            // une archive rangée sans compression, puis une lettre changée dedans (l'empreinte de l'archive, elle, ne change pas)
            const store = entries => { const spec = path.join(work, 'spec.json'), out = path.join(work, 'sauvegarde.zip'); fs.rmSync(out, { force: true }); fs.writeFileSync(spec, JSON.stringify(entries.map(([n, b, m]) => [n, Buffer.from(b).toString('base64'), m || 'store']))); php(`$z=new ZipArchive();$z->open($argv[2],ZipArchive::CREATE);foreach(json_decode(file_get_contents($argv[1]),true) as [$n,$b,$m]){$z->addFromString($n,base64_decode($b));if($m==='store'){$z->setCompressionName($n,ZipArchive::CM_STORE);}}$z->close();`, spec, out); return fs.readFileSync(out); };
            const swap = (zipped, a, b) => { const o = Buffer.from(zipped), i = o.indexOf(a); assert.ok(i > 0 && a.length === b.length, a); o.write(b, i, 'latin1'); return o; };
            const jpg = c => Buffer.concat([Buffer.from('ffd8ffe000104a46494600010100000100010000', 'hex'), Buffer.alloc(5000, c), Buffer.from('ffd9', 'hex')]), db0 = fs.readFileSync(base0), good = store([['genealogie.db', db0], ['media/aa.jpg', jpg('a')], ['media/bb.jpg', jpg('b')], ['media/cc.pdf', '%PDF-1.4 ' + 'x'.repeat(4000), 'deflate']]);
            const open = async b => { fresh(); return upload('import_package', { file: [b, 'sauvegarde.zip'] }); };
            let r = await open(good); assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.stats.warnings, undefined, 'intacte : rien à dire'); assert.equal(media().length, 3);
            r = await open(swap(good, 'b'.repeat(40), 'b'.repeat(20) + 'X' + 'b'.repeat(19))); assert.equal(r.status, 200); assert.match(r.body.stats.warnings.join(), /Fichiers abîmés dans cette archive .*: bb\.jpg\./); assert.equal(media().length, 3); assert.deepEqual(names(), ['Jean MAZAUD', 'Louis LACOMBE']);
            const cut = Buffer.from(good); cut[good.indexOf('media/cc.pdf') + 12] = 0x07; r = await open(cut); assert.equal(r.status, 200, 'un PDF illisible n’empêche pas de retrouver le reste : ' + JSON.stringify(r.body)); assert.match(r.body.stats.warnings.join(), /cc\.pdf/); assert.deepEqual(media(), ['aa.jpg', 'bb.jpg']);
            r = await open(swap(good, 'LACOMBE', 'LACOMXE')); assert.equal(r.status, 200); assert.match(r.body.stats.warnings.join(), /La base de cette sauvegarde a été abîmée/); assert.equal(count('persons'), 2);
            const dead = Buffer.from(good); dead.fill(0x55, good.indexOf('SQLite format 3') + 4096, good.indexOf('SQLite format 3') + 40000); r = await open(dead); assert.equal(r.status, 422); assert.match(r.body.error, /Cette sauvegarde est abîmée/); assert.equal(count('persons'), 0); assert.deepEqual(media(), []);
            // un arbre reçu en paquet : même contrôle
            fresh(); const pack = store([['arbre.ged', ged('0 @I1@ INDI\n1 NAME Jean /MAZAUD/\n1 SEX M\n0 @I2@ INDI\n1 NAME Louis /DURAND/\n1 SEX M\n')]]);
            r = await impOk(pack, 'arbre.zip'); assert.ok(!/abîmés/.test(JSON.stringify(r.stats.warnings || [])));
            fresh(); r = await impOk(swap(pack, 'DURAND', 'DURXND'), 'arbre.zip'); assert.match(JSON.stringify(r.stats.warnings), /Fichiers abîmés dans cette archive .*arbre\.ged/);
        });
        await step('médias coupés en route (clé USB retirée, téléchargement interrompu) : gardés, et l’avis le dit ; un fichier entier n’en a jamais', async () => {
            exec("INSERT INTO persons(id,first_name,last_name,gender) VALUES(1,'Jean','MAZAUD','male')");
            const made = JSON.parse(php("$i=imagecreatetruecolor(300,200);for($k=0;$k<900;$k++){imagesetpixel($i,mt_rand(0,299),mt_rand(0,199),mt_rand(0,0xffffff));}$o=[];foreach(['jpeg','png','webp'] as $f){ob_start();('image'.$f)($i);$o[$f]=base64_encode(ob_get_clean());}echo json_encode($o);")), B = k => Buffer.from(made[k], 'base64');
            const box = (t, d) => { const h = Buffer.alloc(8); h.writeUInt32BE(8 + d.length); h.write(t, 4, 'latin1'); return Buffer.concat([h, d]); };
            const film = Buffer.concat([box('ftyp', Buffer.from('isom\x00\x00\x02\x00isommp41', 'latin1')), box('mdat', Buffer.alloc(4000, 1)), box('moov', Buffer.alloc(300))]), pdf = Buffer.from('%PDF-1.4\n' + '1 0 obj<<>>endobj\n'.repeat(60) + 'startxref\n0\n%%EOF\n');
            const thumb = B('jpeg').subarray(0, 60), exif = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0, 68]), Buffer.from('Exif\0\0', 'latin1'), thumb.subarray(0, 58), Buffer.from([0xff, 0xd9]), B('jpeg').subarray(2)]); // une photo avec sa petite vignette, qui a sa propre fin
            const send = async (b, n) => { const fd = new FormData(); fd.append('files[]', new Blob([b]), n); fd.append('person_id', '1'); fd.append('csrf', csrf); const r = await fetch(base + 'upload.php', { method: 'POST', headers: { Cookie: cookie, 'X-CSRF-Token': csrf }, body: fd }), j = await r.json(); assert.equal(r.status, 200, n + JSON.stringify(j)); return j.notice || ''; };
            for (const [n, b] of [['photo.jpg', B('jpeg')], ['appareil.jpg', exif], ['carte.png', B('png')], ['tableau.webp', B('webp')], ['film.mp4', film], ['acte.pdf', pdf], ['animee.jpg', Buffer.concat([B('jpeg'), Buffer.alloc(200000, 7)])]]) {
                assert.equal(await send(b, n), '', n + ' : entier, rien à dire');
                if (n === 'animee.jpg') continue;
                for (const k of [.5, .9]) assert.match(await send(b.subarray(0, Math.floor(b.length * k)), n), new RegExp(n.replace('.', '\\.') + ' : Ce fichier semble coupé avant la fin'), `${n} coupé à ${k * 100} %`);
            }
            assert.equal(count('media'), 7 + 12, 'les fichiers coupés sont gardés');
        });
        await step('livret de famille et proposition d’un cousin : un homonyme relié ne fait de personne son propre ancêtre, ni un couple avec sa propre fiche', async () => {
            exec("INSERT INTO persons(id,first_name,last_name,gender) VALUES(1,'Jean','MAZAUD','male'),(2,'Marie','DURAND','female'),(3,'Pierre','MAZAUD','male'),(4,'Louis','MAZAUD','male'),(5,'Rose','LACOMBE','female')");
            exec('INSERT INTO families(id,partner1_id,partner2_id) VALUES(10,1,NULL),(11,3,NULL),(12,4,2)'); exec('INSERT INTO family_children(family_id,child_id) VALUES(10,3),(11,4)'); // Jean → Pierre → Louis, et Louis avec Marie
            const links = () => sql('SELECT family_id,child_id FROM family_children ORDER BY family_id,child_id').map(x => x.family_id + ':' + x.child_id).join(' ') + ' | ' + count('families'), before = links();
            const book = async (wife, child, keys) => { let r = await post('save_booklet', { data: { husband: { written_name: 'Louis', person_id: 4 }, wife: { written_name: 'Marie', person_id: wife }, marriage_date: '1880', children: [{ written_name: 'Jean', person_id: child }] } }); assert.equal(r.status, 200, JSON.stringify(r.body)); return post('apply_booklet', { id: r.body.result.id, keys }); };
            let r = await book(2, 1, ['child:0:parents']);
            assert.ok(r.status >= 400 && /Jean MAZAUD serait son propre ancêtre/.test(r.body.error), 'le grand-père en enfant : ' + JSON.stringify(r.body)); assert.equal(links(), before);
            r = await book(4, 5, ['marriage']); assert.ok(r.status >= 400 && /en couple avec sa propre fiche/.test(r.body.error), 'époux et épouse sur la même fiche : ' + JSON.stringify(r.body)); assert.equal(links(), before);
            r = await book(2, 5, ['child:0:parents']); assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(links(), '10:3 11:4 12:5 | 3', 'un vrai enfant est relié'); exec('DELETE FROM family_children WHERE child_id=5');
            await post('fc_write', { op: 'refuse', id: 0 }); // les tables des propositions
            const accept = async (rel, who, link) => { exec(`INSERT INTO fc_proposals(account_id,account_name,kind,person_id,field,new_json,status,created_ts) VALUES(1,'Anne DURAND','personne',${who},'${rel}','{"first_name":"Jean","last_name":"MAZAUD","gender":"male"}','attente',1766000000)`); return post('fc_write', { op: 'accept', id: Number(one('SELECT max(id) AS n FROM fc_proposals').n), choice: 'link', link_to: link }); };
            for (const [rel, who, link, re, why] of [['enfant', 4, 1, /propre ancêtre/, 'enfant = le grand-père'], ['enfant', 4, 2, /propre ancêtre/, 'enfant = l’épouse'], ['parent', 1, 4, /propre ancêtre/, 'parent = le petit-fils'], ['conjoint', 4, 1, /ancêtre et le descendant/, 'conjoint = le grand-père']]) {
                r = await accept(rel, who, link); assert.ok(r.status >= 400 && re.test(r.body.error), why + ' : ' + r.status + ' ' + JSON.stringify(r.body)); assert.equal(links(), before, why);
            }
            assert.equal(sql("SELECT id FROM fc_proposals WHERE status<>'attente'").length, 0, 'les propositions refusées restent à traiter');
            r = await accept('enfant', 4, 5); assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(links(), '10:3 11:4 12:5 | 3', 'une bonne fiche est reliée');
        });
        await step('disque plein : un téléchargement de données s’arrête et le dit (le même morceau n’est pas redemandé sans fin), un colis ne range pas une photo coupée', async () => {
            const libs = { bases_officielles_dl: 'bo', brevets_annuaires: 'ba', elections: 'elections', gov: 'gov', grands_packs: 'gp', histoire: 'hist', lieux_patrimoine: 'lp', meteo_dl: 'meteo', prenoms_pays: 'pp', sources_n1: 'tn', telech_a: 'telech_a_osm' };
            for (const f of fs.readdirSync(path.join(appRoot, 'lib')).filter(x => x.endsWith('.php'))) assert.ok(!/fwrite\(\$out, \$bytes\);/.test(fs.readFileSync(path.join(appRoot, 'lib', f), 'utf8')), `lib/${f} : ajouter un morceau téléchargé par received_file_append()`);
            if (process.platform === 'win32') return;
            const net = path.join(work, 'net'), id = 'ab'.repeat(12); fs.mkdirSync(net, { recursive: true }); fs.writeFileSync(path.join(net, 'x.pack'), Buffer.alloc(5 * 1048576, 7));
            const photo = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(3 * 1048576, 5)]), part = path.join(work, 'colis.zip'); fs.writeFileSync(part, zip([['m/1', photo]]));
            const code = `require 'lib/bootstrap.php';foreach(['i18n','meteo','bases_officielles','grands_packs','colis','fichier_recu',...array_keys($L=json_decode($argv[1],true))] as $l)require_once "lib/$l.php";$id=$argv[2];$o=[];
$up=['bo'=>'bo_upload_path','ba'=>'ba_upload_path','elections'=>'elections_upload_path','gov'=>'gov_upload_path','gp'=>'gp_upload_path','hist'=>'hist_upload_path','lp'=>'lp_upload_path','meteo'=>'meteo_upload_path','pp'=>'pp_upload_path','tn'=>'tn_upload_path','telech_a_osm'=>'ta_osm_upload'];
foreach($L as $p){$f=$up[$p]($id);file_put_contents($f,'');file_put_contents(substr($f,0,-5).'.dl',json_encode(['parts'=>[['name'=>'x.pack','size'=>5242880]],'name'=>'x.pack','size'=>5242880,'pack'=>$argv[5],'key'=>TN_KEYS[0],'kind'=>'x']));
$n=0;try{while(++$n<5){$r=("{$p}_dl_step")(['id'=>$id]);if($r['done'])break;}$o[$p]=$r['done']?'fini':'sans fin';}catch(RuntimeException $e){$o[$p]=$e->getMessage();}}
$sha=hash('sha256',file_get_contents($argv[4]));try{$o['colis']=filesize(MEDIA_DIR.'/'.colis_extract(['parts'=>[1=>$argv[3]]],[[1,'m/1']],'jpg',$sha,''));}catch(RuntimeException $e){$o['colis']=$e->getMessage();}$o['media']=count(glob(MEDIA_DIR.'/*.jpg'));echo json_encode($o,JSON_UNESCAPED_UNICODE);`;
            const raw = path.join(work, 'photo.jpg'); fs.writeFileSync(raw, photo);
            const testEnv = { ...env, GENEALOGY_TEST: '1', ...Object.fromEntries(['BO', 'BA', 'ELECTIONS', 'GOV', 'GP', 'HIST', 'LP', 'METEO', 'PRENOMS', 'TN', 'TELECHA'].map(k => [`LCNDA_TEST_${k}_DIR`, net])) };
            const run = limit => { for (const f of media()) fs.rmSync(path.join(dir, 'media', f)); const r = spawnSync('/bin/sh', ['-c', `trap '' XFSZ; ${limit} exec "$0" "$@"`, phpPath, ...phpRuntimeArgs(phpPath), '-d', 'display_errors=0', '-d', 'memory_limit=512M', '-r', code, JSON.stringify(libs), id, part, raw, 'tl-essai'], { cwd: appRoot, encoding: 'utf8', env: testEnv }); assert.equal(r.status, 0, r.stderr + r.stdout); return JSON.parse(r.stdout); };
            const all = (v, colis, n) => ({ ...Object.fromEntries(Object.values(libs).map(p => [p, v])), colis, media: n }), full = 'Pas assez de place sur le disque.';
            assert.deepEqual(run('ulimit -f 4096;'), all(full, full, 0)); // aucun fichier de plus de 2 Mo : comme un disque qui se remplit
            assert.deepEqual(run(''), all('fini', photo.length, 1));
        });
        await step('arbre GeneWeb, tableau, liste, carte, musique : un octet abîmé (ou un fichier coupé au milieu d’un « é ») ne casse pas tous les accents', async () => {
            let gw = 'encoding: utf-8\n\n'; for (let i = 0; i < 12; i++) gw += `fam MAZAUD Désiré.${i} 1850 + LACOMBE Zoé.${i} 1855\nbeg\n- h François.${i} 1880\nend\n\n`;
            const whole = Buffer.from(gw), i = whole.indexOf('é'), hole = (b, k) => Buffer.concat([b.subarray(0, k + 1), Buffer.from(' '), b.subarray(k + 2)]);
            for (const b of [hole(whole, i), whole.subarray(0, whole.lastIndexOf('é') + 1)]) {
                fresh(); const p = await upload('import_preview', { file: [b, 'arbre.gw'] }); assert.equal(p.status, 200, JSON.stringify(p.body).slice(0, 300)); assert.match(JSON.stringify(p.body), /caractères du fichier sont abîmés/, 'l’aperçu le dit');
                await impOk(b, 'arbre.gw'); assert.equal(Number(one("SELECT count(*) AS n FROM persons WHERE first_name IN ('Désiré','Zoé','François')").n) >= 33, true, names().slice(0, 5).join()); assert.equal(names().filter(n => /Ã[©§]/.test(n)).length, 0);
            }
            const js = f => require(path.join(appRoot, 'assets/js', f)), had = 'window' in globalThis; globalThis.window ??= globalThis;
            const read = { tableur: b => js('app-tableur-engine.js').decodeBytes(b).text, liste: b => js('app-listes-perso-core.js').decodeBytes(b).text, musique: b => js('app-musique-core.js').decodeText(b) };
            const csv = 'nom;prénom\n' + 'Désiré;Hélène\n'.repeat(30), b = Buffer.from(csv);
            for (const [k, f] of Object.entries(read)) {
                for (const x of [b, hole(b, b.lastIndexOf('è')), b.subarray(0, b.lastIndexOf('é') + 1), Buffer.from(csv, 'latin1')]) assert.equal(f(x).slice(0, 25), 'nom;prénom\nDésiré;Hélène\n'.slice(0, 25), k);
                assert.equal(f(Buffer.from('nom\nRené', 'latin1')), 'nom\nRené', k + ' : un vrai fichier Windows, un seul accent');
            }
            assert.doesNotMatch(fs.readFileSync(path.join(appRoot, 'assets/js/app-carte-formats-core.js'), 'utf8'), /catch \(_\) \{ return new TextDecoder\('windows-1252'\)\.decode\(u\); \}/);
            if (!had) delete globalThis.window;
        });
        await step('textes : un fichier qui n’est pas du JSON : la phrase de l’app, jamais le message technique du navigateur', async () => {
            const src = f => fs.readFileSync(path.join(appRoot, 'assets/js', f + '.js'), 'utf8'), fake = t => ({ text: async () => t });
            for (const f of ['heritage-atelier-donnees', 'heritage-boards-plus-b', 'heritage-diagram-cartes-plus3', 'heritage-diagram-donnees', 'heritage-tresors-mes-atelier', 'heritage-widgets', 'heritage-diagrams', 'heritage-tabs']) {
                const s = src(f), m = /await ([\w.[\]]+)\.text\(\)\.then\(JSON\.parse\)\.catch\(\(\) => null\)/.exec(s);
                assert.ok(m, f + ' : lecture qui ne plante pas'); assert.doesNotMatch(s, /JSON\.parse\(await [\w.[\]]+\.text\(\)\)/, f);
                const read = new Function('f0', `return (async () => ${m[0].replace(m[1] + '.text', 'f0.text')})();`);
                for (const bad of ['', 'abc', '<html>', '{"a":1', '0 HEAD\n']) assert.equal(await read(fake(bad)), null, f + ' : ' + JSON.stringify(bad));
                assert.deepEqual(await read(fake('{"a":[1]}')), { a: [1] }, f);
            }
            for (const f of ['heritage-diagram-kinds', 'heritage-traitement-texte-fichiers', 'heritage-outils-ecran']) assert.match(src(f), /try \{[^{}]{0,120}JSON\.parse\([^{}]{0,120}\} catch \(_\) \{/, f);
        });
        await step('plus de vingt photos d’un coup : l’app les range toutes ; un serveur réglé plus bas refuse tout avec des mots, jamais une partie sans le dire', async () => {
            const jpg = Buffer.from(php("$i=imagecreatetruecolor(60,40);ob_start();imagejpeg($i);echo base64_encode(ob_get_clean());"), 'base64');
            const send = async (root, head, n, file = 'upload.php', field = 'files[]') => { const fd = new FormData(); fd.append('person_id', '1'); fd.append('csrf', head.csrf); for (let k = 1; k <= n; k++) fd.append(field, new Blob([jpg, 'n' + k]), `photo-${k}.jpg`); const r = await fetch(root + file, { method: 'POST', headers: { Cookie: head.cookie, 'X-CSRF-Token': head.csrf }, body: fd }); return { status: r.status, body: await r.json() }; };
            exec("INSERT INTO persons(id,first_name,last_name,gender) VALUES(1,'Jean','MAZAUD','male')");
            const had = media().length; let r = await send(base, { cookie, csrf }, 34); assert.equal(r.status, 422, JSON.stringify(r.body).slice(0, 200)); assert.match(r.body.error, /Trop de fichiers d’un coup : 20 au plus à la fois\. Rien n’a été ajouté/); assert.equal(count('media'), 0); assert.equal(media().length, had);
            r = await send(base, { cookie, csrf }, 25, 'api.php?action=photomap_upload'); assert.equal(r.status, 422); assert.match(r.body.error, /Trop de fichiers d’un coup/);
            r = await send(base, { cookie, csrf }, 20); assert.equal(r.status, 200, JSON.stringify(r.body).slice(0, 200)); assert.equal(count('media'), 20);
            // l'app installée : la limite de son serveur (electron/php-server.js)
            const most = Number((/'max_file_uploads=(\d+)'/.exec(fs.readFileSync(path.join(appRoot, 'electron/php-server.js'), 'utf8')) || [])[1] || 20); assert.ok(most >= 1000, 'limite de l’app : ' + most);
            fresh(); exec("INSERT INTO persons(id,first_name,last_name,gender) VALUES(1,'Jean','MAZAUD','male')");
            const p2 = await freePort(), base2 = `http://127.0.0.1:${p2}/`, app = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-d', 'max_file_uploads=' + most, '-d', 'display_errors=0', '-S', `127.0.0.1:${p2}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
            try {
                for (let i = 0; i < 100; i++) { try { await fetch(base2 + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
                const page = await fetch(base2), head = { cookie: (page.headers.get('set-cookie') || '').split(';')[0], csrf: JSON.parse((await page.text()).match(/window\.INSTALL_CSRF = ("[^"]*")/)[1]) };
                r = await send(base2, head, 34); assert.equal(r.status, 200, JSON.stringify(r.body).slice(0, 200)); assert.equal(count('media'), 34);
            } finally { app.kill('SIGKILL'); }
        });
        await step('PHP arrêté net (mémoire ou temps épuisés par un fichier énorme) : une phrase, jamais une réponse vide ; un film d’enquête plus gros que la mémoire de PHP est rangé entier', async () => {
            const p2 = await freePort(), base2 = `http://127.0.0.1:${p2}/`, small = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-d', 'memory_limit=40M', '-d', 'upload_max_filesize=1G', '-d', 'post_max_size=1G', '-d', 'display_errors=0', '-S', `127.0.0.1:${p2}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
            try {
                for (let i = 0; i < 100; i++) { try { await fetch(base2 + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
                const page = await fetch(base2), head = { cookie: (page.headers.get('set-cookie') || '').split(';')[0], csrf: JSON.parse((await page.text()).match(/window\.INSTALL_CSRF = ("[^"]*")/)[1]) };
                const huge = Buffer.alloc(44 * 1048576, '0123456789abcdef,;\n');
                const send = async (action, name, fields = {}) => { const fd = new FormData(); fd.append('csrf', head.csrf); for (const [k, v] of Object.entries(fields)) fd.append(k, v); fd.append('file', new Blob([huge]), name); const r = await fetch(`${base2}api.php?action=${action}`, { method: 'POST', headers: { Cookie: head.cookie, 'X-CSRF-Token': head.csrf }, body: fd }); const t = await r.text(); let body; try { body = JSON.parse(t); } catch (_) { body = { _raw: t.slice(0, 200) }; } return { status: r.status, body }; };
                for (const [action, name] of [['import_preview', 'arbre.ged'], ['verify_gedcom', 'film.mp4'], ['import_analyse', 'x.json']]) { const r = await send(action, name); assert.equal(r.status, 500, action); assert.match(String(r.body.error), /a manqué de mémoire/, action + ' : ' + JSON.stringify(r.body)); }
                Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypmp42\0\0\0\0mp42isom')]).copy(huge);
                const r = await send('ep_write', 'film.mp4', { op: 'zv_upload' }); assert.equal(r.status, 200, JSON.stringify(r.body).slice(0, 300));
                assert.deepEqual(media(), [r.body.media.filename], 'un seul fichier, rien à moitié écrit à côté'); assert.ok(fs.readFileSync(path.join(dir, 'media', r.body.media.filename)).equals(huge), 'le film est entier');
            } finally { small.kill('SIGKILL'); }
            const late = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-d', 'display_errors=0', '-r', "require 'lib/bootstrap.php'; json_answer_when_php_stops(); echo ''; set_time_limit(1); while (true) { $x = 1; }"], { cwd: appRoot, encoding: 'utf8', env });
            assert.match(String((() => { try { return JSON.parse(late.stdout).error; } catch (_) { return late.stdout + late.stderr; } })()), /Trop long : l’app s’est arrêtée avant la fin/);
        });
        await step('gedcom : lignes en retrait ou finies par « \\r » : accents gardés, et « Vérifier », « Comparer », « Convertir » le lisent comme l’import ; un autre fichier ne se compare pas', async () => {
            const lines = ['0 HEAD', '1 SOUR ESSAI', '2 VERS 14.0', '1 GEDC', '2 VERS 5.5.1', '2 FORM LINEAGE-LINKED', '1 CHAR IBM DOS', '0 @I1@ INDI', '1 NAME D\x82sir\x82 /MAZAUD/', '1 BIRT', '2 DATE 1 MAR 1850', '0 @I2@ INDI', '1 NAME Rose /DURAND/', '0 @S1@ SOUR', '1 TITL Registre', '0 TRLR'];
            const make = (indent, eol) => Buffer.from(lines.map(l => indent.repeat(Number(l[0])) + l).join(eol) + eol, 'latin1');
            const plain = make('', '\n');
            for (const [what, buf] of [['retrait', make('  ', '\r\n')], ['tabulations', make('\t', '\n')], ['Mac', make('', '\r')], ['Mac en retrait', make('  ', '\r')]]) {
                fresh(); await impOk(buf); assert.deepEqual(names(), ['Désiré MAZAUD', 'Rose DURAND'], what + ' : import'); assert.equal(count('sources'), 1);
                const v = (await upload('verify_gedcom', { file: [buf, 'a.ged'] })).body; assert.deepEqual([v.errors, v.valid, v.version, v.is_gedcom7, v.counts.INDI], [[], true, '5.5.1', false, 2], what + ' : ' + JSON.stringify(v).slice(0, 300));
                const c = (await upload('compare_gedcom', { file_a: [plain, 'a.ged'], file_b: [buf, 'b.ged'] })).body; assert.deepEqual(Object.values(c.summary || { e: c.error }), [0, 0, 0, 0, 0], what + ' : comparé');
                const fd = new FormData(); fd.append('csrf', csrf); fd.append('target', 'utf8'); fd.append('file', new Blob([buf]), 'a.ged');
                const u = await (await fetch(base + 'api.php?action=conv_gedcom', { method: 'POST', headers: { Cookie: cookie, 'X-CSRF-Token': csrf }, body: fd })).text();
                assert.deepEqual(u.split(/[\r\n]+/).filter(l => /CHAR/.test(l)).map(l => l.trim()), ['1 CHAR UTF-8'], what + ' : une seule ligne CHAR'); assert.match(u, /Désiré/);
            }
            for (const [a, b, n] of [[plain, Buffer.alloc(3000, 7), 'film.mp4'], [plain, Buffer.alloc(0), 'vide.ged']]) { const r = await upload('compare_gedcom', { file_a: [a, 'a.ged'], file_b: [b, n] }); assert.equal(r.status, 422, JSON.stringify(r.body).slice(0, 200)); assert.match(r.body.error, new RegExp('^' + n + ' : Ce fichier n’est pas un GEDCOM')); }
            // 👁 Regarder un fichier : la version du GEDCOM, pas celle du logiciel
            const src = fs.readFileSync(path.join(appRoot, 'assets/js/app-outils-b-regarder.js'), 'utf8'), fn = /function gedSummary\(text\) \{[\s\S]*?\n    \}\n/.exec(src)[0], g = new Function(fn + 'return gedSummary;')()(make('  ', '\n').toString('latin1'));
            assert.deepEqual([g.vers, g.soft, g.chars, g.people.length, g.cnt.SOUR], ['5.5.1', 'ESSAI', 'IBM DOS', 2, 1]);
        });
        await step('ADN : deux correspondances du même nom dans un fichier : l’aperçu dit que la deuxième n’est pas prise, et compte juste ; rien à dire pour les segments', async () => {
            const src = fs.readFileSync(path.join(appRoot, 'assets/js/heritage-dna.js'), 'utf8'), cut = (a, b) => { const i = src.indexOf(a); assert.ok(i >= 0, a); const j = src.indexOf(b, i); assert.ok(j > i, b); return src.slice(i, j); };
            const code = cut('    const FIELDS = [[', '    /** ⤓ Segments d\'un test pour DNA Painter'), i18n = (t, v = {}) => String(t).replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m), plural = (n, a, b) => `${n} ${n > 1 ? (b || a + 's') : a}`;
            const csv = t => String(t).trim().split('\n').map(l => l.split(',')), win = { LCNDA_UI: { openImportDialog: cfg => cfg }, LCNDA_SHEET: { decodeBytes: b => ({ text: Buffer.from(b).toString('utf8') }), parseCSV: csv } };
            const open = new Function('window', 'ext', 'esc', 'i18n', 'plural', 'data', 'toast', 'go', 'kitName', 'filt', 'post', 'refresh', code + '\nreturn importDialog;')(win, {}, String, i18n, plural, { kits: [{ id: 1, label: 'Test' }] }, () => {}, () => {}, k => k.label, () => ({ kit: 1 }), null, null);
            const look = text => open([]).analyze([{ name: 'a.csv', size: text.length, arrayBuffer: async () => new TextEncoder().encode(text) }]);
            let a = await look('DNA Match ID,Name,Total cM shared,Number of shared segments\nA1,Jean MAZAUD,45.2,3\nA2,Rose DURAND,30,2\nA3,Jean MAZAUD,12.5,1\nA4,Jean MAZAUD,9,1\n');
            assert.equal(a.count, 2); assert.match(a.notices.map(n => n.text).join('\n'), /^2 lignes de ce fichier : le nom est déjà pris/m);
            a = await look('DNA Match ID,Name,Total cM shared,Number of shared segments\nA1,Jean MAZAUD,45.2,3\nA2,Rose DURAND,30,2\n'); assert.doesNotMatch(a.notices.map(n => n.text).join('\n'), /déjà pris/);
            a = await look('Name,Surname,Total cM shared,Number of shared segments\nJean,MAZAUD,45.2,3\nJean,DURAND,30,2\n'); assert.equal(a.count, 2, 'prénom et nom dans deux colonnes : deux personnes'); assert.doesNotMatch(a.notices.map(n => n.text).join('\n'), /déjà pris/);
            a = await look('Display Name,Chromosome Number,Chromosome Start Point,Chromosome End Point,Genetic Distance\nJean MAZAUD,1,100,200,12\nJean MAZAUD,2,100,200,8\n'); assert.doesNotMatch(a.notices.map(n => n.text).join('\n'), /déjà pris/, 'une ligne par segment');
        });
        await step('PDF abîmé, vide ou protégé par un mot de passe : une phrase de l’app dans tous les écrans qui en ouvrent un ; un PDF ordinaire s’ouvre comme avant', async () => {
            const src = f => fs.readFileSync(path.join(appRoot, 'assets/js', f + '.js'), 'utf8'), V = path.join(appRoot, 'assets/vendor/pdfjs/');
            const helper = /const clearPdf = ext\.clearPdf = (lib => \(\{[\s\S]*?\}\));\n/.exec(src('heritage-pdf-editor')); assert.ok(helper, 'les messages clairs sont là');
            for (const f of ['app-outils-b-regarder', 'heritage-inattendues-2a']) assert.match(src(f), /return ext\.clearPdf\?\.\(m\) \|\| m;/, f);
            const code = `globalThis.DOMMatrix??=class{};globalThis.Path2D??=class{};globalThis.ImageData??=class{};
                const m=await import(${JSON.stringify('file://' + V + 'pdf.min.mjs')});m.GlobalWorkerOptions.workerSrc=${JSON.stringify('file://' + V + 'pdf.worker.min.mjs')};
                const i18n=t=>t,lib=(${helper[1]})(m),enc=s=>new TextEncoder().encode(s),H='<'+'41'.repeat(32)+'>',say=async b=>{try{return (await lib.getDocument({data:b,isEvalSupported:false,verbosity:0}).promise).numPages;}catch(e){return e.message;}};
                const page='1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\\n';
                console.log(JSON.stringify([await say(enc('%PDF-1.4\\n'+page+'trailer<</Root 1 0 R/Size 4>>\\n%%EOF')),await say(enc('%PDF-1.4\\n'+'xyz '.repeat(500))),await say(new Uint8Array(0)),await say(enc('%PDF-1.4\\n'+page+'4 0 obj<</Filter/Standard/V 1/R 2/O '+H+'/U '+H+'/P -4>>endobj\\ntrailer<</Root 1 0 R/Size 5/Encrypt 4 0 R/ID['+H+H+']>>\\n%%EOF'))]));process.exit(0);`;
            const r = spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', timeout: 60000 }), out = JSON.parse(r.stdout.trim().split('\n').pop());
            assert.equal(out[0], 1, 'un PDF ordinaire'); assert.match(out[1], /^Ce PDF est abîmé/); assert.match(out[2], /^Ce PDF est abîmé/); assert.match(out[3], /^Ce PDF est protégé par un mot de passe/);
        });
        await step('archives : quelques octets de .bz2 qui deviennent des dizaines de Mo : arrêtés pendant la décompression, avec une phrase ; un .bz2 ordinaire s’ouvre', async () => {
            const read = f => fs.readFileSync(path.join(appRoot, f), 'utf8'), wasm = fs.readFileSync(path.join(appRoot, 'assets/vendor/7z-wasm/7zz.wasm')), seven = (await import(require('node:url').pathToFileURL(path.join(appRoot, 'assets/vendor/7z-wasm/7zz.es6.js')).href)).default;
            const src = read('assets/js/app-archives-engine.js'), at = "(await import(vurl('7z-wasm/7zz.es6.js'))).default"; assert.ok(src.includes(at)); let wrote = 0;
            const mod = { exports: {} }, make = async o => { const sz = await seven({ ...o, wasmBinary: wasm }), w = sz.FS.write; sz.FS.write = (...a) => { wrote += a[3]; return w(...a); }; return sz; };
            new Function('module', 'exports', 'require', 'globalThis', '__make', src.replace(at, '__make'))(mod, mod.exports, require, { LCNDA_SHEET: require(path.join(appRoot, 'assets/js/app-tableur-engine.js')) }, make);
            const AR = mod.exports, open = (b64, name) => AR.open(new File([Buffer.from(b64, 'base64')], name)), loc = globalThis.location; globalThis.location = { href: 'http://x/' };
            try {
                const good = await open('QlpoOTFBWSZTWXNTIWsAAJXXlAAQQAUkAgIQPiSeAAAgCAAgAJAoAMRppo0E1VRoDJoNPSMoaw3hwhzh1htDSGcO0NIZ0NKHyGsOMMoe4YhnDEOUPkN6GIbQxD7DeH6hnDEP4u5IpwoSDmpkLWA=', 'acte.txt.bz2'); assert.match(Buffer.from(await good.read(good.entries[0].path)).toString('utf8'), /^Acte de Désiré MAZAUD/);
                wrote = 0; const bad = await open('QlpoOTFBWSZTWVfG138BQUFAgMAAAAEACCAAMMwFKaZAkCbFAkCeLuSKcKEgr42u/g==', 'registre.bz2'); // 40 Mo de zéros
                await assert.rejects(() => bad.read(bad.entries[0].path), /archive refusée : elle se décompresse en beaucoup trop gros/); assert.ok(wrote < 4 * 1048576, 'arrêté tout de suite, pas après : ' + wrote);
            } finally { if (loc === undefined) delete globalThis.location; else globalThis.location = loc; }
        });
        const up = (action, buf, name, fields = {}) => upload(action, { file: [buf, name] }, fields);
        const spoil = (buf, name) => { const b = Buffer.from(buf), at = b.indexOf(Buffer.from(name)) + name.length + 1500; for (let i = 0; i < 6; i++) b[at + i] ^= 0xff; return b; }; // quelques octets changés au milieu d'une photo du .zip
        const JPEG = Buffer.concat([Buffer.from('ffd8ffe000104a46494600010100000100010000', 'hex'), crypto.randomBytes(6000), Buffer.from('ffd9', 'hex')]);
        await step('dossier de succession archivé : ↶ remet la même photo (pas en double) ; une photo abîmée dans l’archive est dite ; ↶ d’une reprise retire ses photos, une reprise ratée aussi', async () => {
            fs.writeFileSync(path.join(dir, 'media', 'acte-lacombe.jpg'), JPEG);
            exec("INSERT INTO persons(id, first_name, last_name, living_status) VALUES(1,'Robert','LACOMBE','deceased'),(2,'Jeanne','DURAND','deceased'),(3,'Paul','LACOMBE','deceased');INSERT INTO families(id, partner1_id, partner2_id) VALUES(1,1,2);INSERT INTO family_children(family_id, child_id) VALUES(1,3);INSERT INTO media(id, filename, title, media_type) VALUES(1,'acte-lacombe.jpg','Acte de décès','image');INSERT INTO media_links(media_id, entity_type, entity_id) VALUES(1,'person',1)");
            const w = async b => { const r = await post('successoral_write', b); assert.equal(r.status, 200, JSON.stringify(r.body).slice(0, 300)); return r.body.result; };
            const id = (await w({ op: 'save', deceased_id: 1, number: '2026-020' })).id; for (const p of [2, 3]) await w({ op: 'attach', case_id: id, person_id: p, role: 'heir' });
            await w({ op: 'state', id, state: 'clos' }); const a = await w({ op: 'archive_file', id, keep_addresses: 1 }); assert.equal(count('persons'), 0);
            const file = fs.readFileSync(path.join(dir, 'backups', 'succ-archives', a.token)), linked = () => sql("SELECT m.id, m.filename FROM media m JOIN media_links l ON l.media_id=m.id JOIN persons p ON p.id=l.entity_id AND l.entity_type='person' AND p.last_name='LACOMBE'");
            const undone = await w({ op: 'reimport', token: a.token, to: '' }); // ↶ Annuler l'archivage
            assert.deepEqual([count('persons'), count('media'), media(), linked(), undone.warnings], [3, 1, ['acte-lacombe.jpg'], [{ id: 1, filename: 'acte-lacombe.jpg' }], []]);
            await w({ op: 'reimport_undo', case_id: undone.case_id }); assert.deepEqual([count('persons'), count('media'), media()], [0, 1, ['acte-lacombe.jpg']], 'une photo qui était là avant reste');
            // sur un autre ordinateur : la photo n'y est pas, et l'archive a été abîmée en route
            const bring = async buf => (await up('successoral_write', buf, a.file, { op: 'reimport_upload' })).body.result.token;
            exec('DELETE FROM media'); fs.rmSync(path.join(dir, 'media', 'acte-lacombe.jpg'));
            const good = await w({ op: 'reimport', token: await bring(file), to: '' }); assert.deepEqual([good.warnings, media(), count('media')], [[], ['acte-lacombe.jpg'], 1]); assert.deepEqual(fs.readFileSync(path.join(dir, 'media', 'acte-lacombe.jpg')), JPEG);
            await w({ op: 'reimport_undo', case_id: good.case_id }); assert.deepEqual([count('persons'), count('media'), media()], [0, 0, []]);
            const hurt = await w({ op: 'reimport', token: await bring(spoil(file, 'medias/acte-lacombe.jpg')), to: '' }); assert.match(hurt.warnings.join(' '), /abîmés.*acte-lacombe\.jpg/);
            await w({ op: 'reimport_undo', case_id: hurt.case_id }); assert.deepEqual([count('persons'), count('media'), media()], [0, 0, []]);
            // un dossier.json tordu : la reprise échoue après avoir posé la photo ; rien ne reste
            const f = path.join(work, 'tordu.zip'); fs.writeFileSync(f, file); php(`$z=new ZipArchive();$z->open($argv[1]);$j=json_decode($z->getFromName('dossier.json'),true);foreach($j['family_children'] as &$x){unset($x['child_id']);}unset($x);$j['deadlines']=['x'];$z->addFromString('dossier.json',json_encode($j));$z->close();`, f);
            const ko = await post('successoral_write', { op: 'reimport', token: await bring(fs.readFileSync(f)), to: '' }); assert.ok(ko.status >= 400, JSON.stringify(ko.body)); assert.deepEqual([count('persons'), count('media'), media()], [0, 0, []]);
        });
        await step('musée reçu, visite aux archives rapportée du téléphone : une photo abîmée dans le .zip est dite, le reste est rangé', async () => {
            const box = zip([['musee.json', JSON.stringify({ type: 'lcnda-musee', title: 'Musée MAZAUD', rooms: [{ key: 'a', name: 'Salon', items: [{ kind: 'photo', title: 'Noces', image: 'fichiers/1.jpg' }, { kind: 'photo', title: 'La ferme', image: 'fichiers/2.jpg' }] }] })], ['fichiers/1.jpg', JPEG], ['fichiers/2.jpg', Buffer.from(JPEG).reverse()]]);
            const ok = await up('museum_import', box, 'm.lcnda-musee.zip'); assert.deepEqual([ok.status, ok.body.warnings], [200, []], JSON.stringify(ok.body));
            const ko = await up('museum_import', spoil(box, 'fichiers/2.jpg'), 'm.lcnda-musee.zip'); assert.equal(ko.status, 200); assert.match(ko.body.warnings.join(' '), /abîmés.*2\.jpg/); assert.doesNotMatch(ko.body.warnings.join(' '), /1\.jpg/);
            assert.equal(sql('SELECT i.id FROM museum_items i JOIN museum_rooms r ON r.id=i.room_id WHERE r.museum_id=' + Number(ko.body.id)).length, 2);
            const w = async (b, action = 'compl_write') => { const r = await post(action, b); assert.equal(r.status, 200, JSON.stringify(r.body).slice(0, 300)); return r.body.result; }, C = require(path.join(appRoot, 'assets/js/heritage-complements-core.js'));
            const ad = (await w({ name: 'Archives départementales de la Corrèze', kind: 'ad', dept_code: '19', city: 'Tulle' }, 'save_archive_service')).id;
            const plan = await w({ op: 'visite_prepare', service_id: ad, date: '2026-12-01', items: [{ cote: '2 E 145/7', title: 'Naissance', place: 'Tulle', kind: 'birth' }] }), page = (await w({ op: 'visite_render', id: plan.id })).data;
            const items = [{ id: page.items[0].id, result: 'found', note: 'Acte n° 14', photos: ['p1.jpg', 'p2.jpg'], at: '' }], results = JSON.stringify({ format: 'lcnda-visite', version: 1, visit: page.visit, checksum: page.checksum, saved_at: new Date().toISOString(), items, extra: [], sum: C.fnv(JSON.stringify([items, []])) });
            const phone = spoil(zip([['results.json', results], ['photos/p1.jpg', JPEG], ['photos/p2.jpg', Buffer.concat([JPEG.subarray(0, 40), Buffer.from(JPEG).reverse()])]]), 'photos/p2.jpg');
            const seen = await up('compl_write', phone, 'v.zip', { op: 'visite_analyze' }); assert.equal(seen.status, 200, JSON.stringify(seen.body));
            const put = await up('compl_write', phone, 'v.zip', { op: 'visite_import', choices: JSON.stringify(seen.body.result.rows.map(r => ({ key: r.key, on: true }))) }); assert.equal(put.status, 200, JSON.stringify(put.body));
            assert.equal(put.body.result.media, 2); assert.match(put.body.result.warnings.join(' '), /abîmés.*p2\.jpg/); assert.doesNotMatch(put.body.result.warnings.join(' '), /p1\.jpg/);
        });
        await step('gedcom : « Convertir en UTF-8 » un fichier sans ligne CHAR garde sa première ligne « 0 HEAD » ; le fichier rendu se réimporte', async () => {
            const src = '0 HEAD\r\n1 SOUR ESSAI\r\n1 GEDC\r\n2 VERS 5.5.1\r\n0 @I1@ INDI\r\n1 NAME Désiré /MAZAUD/\r\n0 TRLR\r\n', fd = new FormData(); fd.append('file', new Blob([src]), 'vieux.ged'); fd.append('target', 'utf8'); fd.append('csrf', csrf);
            const r = await fetch(`${base}api.php?action=conv_gedcom`, { method: 'POST', headers: { Cookie: cookie, 'X-CSRF-Token': csrf }, body: fd }), out = await r.text(); assert.equal(r.status, 200, out.slice(0, 200));
            assert.deepEqual(out.split(/\r?\n/).slice(0, 4), ['0 HEAD', '1 CHAR UTF-8', '1 SOUR ESSAI', '1 GEDC']);
            await impOk(Buffer.from(out), 'vieux-utf8.ged'); assert.deepEqual(names(), ['Désiré MAZAUD']);
        });
        await step('liens : dossier de succession repris d’un fichier tordu — personne n’y devient son propre ancêtre ni son propre conjoint, et c’est dit ; un dossier juste revient entier', async () => {
            exec("INSERT INTO persons(id, first_name, last_name, living_status) VALUES(1,'Robert','LACOMBE','deceased'),(2,'Jeanne','DURAND','deceased'),(3,'Paul','LACOMBE','deceased'),(4,'Louis','LACOMBE','deceased');INSERT INTO families(id, partner1_id, partner2_id) VALUES(1,1,2),(2,3,NULL);INSERT INTO family_children(family_id, child_id) VALUES(1,3),(2,4)");
            const w = async b => { const r = await post('successoral_write', b); assert.equal(r.status, 200, JSON.stringify(r.body).slice(0, 300)); return r.body.result; };
            const id = (await w({ op: 'save', deceased_id: 1, number: '2026-021' })).id; for (const p of [2, 3, 4]) await w({ op: 'attach', case_id: id, person_id: p, role: 'heir' });
            await w({ op: 'state', id, state: 'clos' }); const a = await w({ op: 'archive_file', id, keep_addresses: 1 }), file = fs.readFileSync(path.join(dir, 'backups', 'succ-archives', a.token));
            const f = path.join(work, 'boucle.zip'); fs.writeFileSync(f, file); php(`$z=new ZipArchive();$z->open($argv[1]);$j=json_decode($z->getFromName('dossier.json'),true);foreach($j['families'] as &$x){if((int)$x['id']===1){$x['partner2_id']=$x['partner1_id'];}}unset($x);$j['family_children'][]=['family_id'=>2,'child_id'=>1]+$j['family_children'][0];$z->addFromString('dossier.json',json_encode($j));$z->close();`, f);
            const links = () => [parentsOf('Robert'), parentsOf('Paul'), parentsOf('Louis'), Number(one('SELECT count(*) AS n FROM families WHERE partner1_id=partner2_id').n)];
            const good = await w({ op: 'reimport', token: (await up('successoral_write', file, a.file, { op: 'reimport_upload' })).body.result.token, to: '' }); assert.deepEqual([good.warnings, links()], [[], [[], ['Robert LACOMBE', 'Jeanne DURAND'], ['Paul LACOMBE'], 0]]);
            await w({ op: 'reimport_undo', case_id: good.case_id });
            const bad = await w({ op: 'reimport', token: (await up('successoral_write', fs.readFileSync(f), a.file, { op: 'reimport_upload' })).body.result.token, to: '' });
            assert.deepEqual(links(), [[], ['Robert LACOMBE'], ['Paul LACOMBE'], 0]); assert.match(bad.warnings.join(' '), /serait en couple avec sa propre fiche/); assert.match(bad.warnings.join(' '), /serait son propre ancêtre/);
        });
    } finally {
        try { proc.kill('SIGKILL'); } catch (_) { /* déjà arrêté */ }
        try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) { /* rien */ }
    }
    console.log(`\n${passed} réussis, ${failed} échoués.`);
    process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) { /* rien */ } process.exit(1); });
