#!/usr/bin/env node
/* 📊 Tableurs joints aux médias (.xlsx, .ods, .csv) : upload.php → lib/tableurs.php → router.php, et le champ « 📎 Fichier » des blocs
 *  (assets/js/heritage-champs-medias.js, lib/champs_plus_medias.php ; réglage rangé sous « only »).
 *  1. Serveur (un vrai « php -S » avec router.php, une base neuve) :
 *     acceptés : un .xlsx, un .ods, un .csv UTF-8 et un .csv Latin-1 (rangés en « table », nom de fichier au hasard, fichier gardé intact) ;
 *     refusés, chacun avec un message clair en français : .xlsm, .xls, un .xlsx qui cache vbaProject.bin (un .xlsm renommé, ou une
 *     partie glissée), des liens externes, un objet OLE, un .ods à macros (Basic/), un faux .xlsx (PDF, EXE, ancien Excel renommés),
 *     une bombe ZIP (taux de compression, nombre d'entrées), un .csv avec des octets nuls, un PDF renommé en .csv.
 *  2. Servis : Content-Disposition attachment, le bon Content-Type, X-Content-Type-Options nosniff ; un CSV avec une apostrophe devant
 *     les cellules qui seraient calculées (= + - @), le fichier gardé sur le disque n'est pas touché ; l'aperçu (api.php?action=table_preview).
 *  3. Navigateur : le champ « Fichier » réglé sur « Tableurs » de bout en bout (éditeur → Remplir → upload.php → fiche → aperçu en texte
 *     échappé, formules montrées comme du texte, jamais de script) ; la visionneuse et les sortes de médias (📊, jamais une image) ;
 *     🔒 consultation : lecture seule, envoi refusé, un tableur relié à une personne vivante caché ; aucune erreur JavaScript.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-upload-tableurs.js */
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

/* ─── les fichiers d'essai, faits ici (contenu inventé) ─── */
const CSV_OK = 'Nom;Prénom;Naissance;Note\r\nMAZAUD;Pierre;1812;=HYPERLINK("https://example.org/x","clic")\r\nLACOMBE;Jeanne;1815;+33 cmd\r\n"DURAND";"Louis";1840;"@SUM(A1)"\r\nVALOMBRE;Marie;-12;<img src=x onerror="window.__xss=1">\r\n';
const CSV_LATIN1 = Buffer.from('Nom;Lieu\r\nMAZAUD;Valombre-sur-Loire\r\nLACOMBE;\xc9pinal\r\n', 'latin1');
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');
const EXE = Buffer.concat([Buffer.from('MZ\x90\x00\x03\x00\x00\x00', 'latin1'), Buffer.alloc(200, 0x41)]);
const OLE = Buffer.concat([Buffer.from([0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1]), Buffer.alloc(504, 0)]);
const FIXTURES_PHP = String.raw`<?php
$dir = $argv[1];
function zipit(string $path, array $entries): void { $z = new ZipArchive(); $z->open($path, ZipArchive::CREATE | ZipArchive::OVERWRITE); foreach ($entries as $n => $c) { $z->addFromString($n, $c); if ($n === 'mimetype') { $z->setCompressionName($n, ZipArchive::CM_STORE); } } $z->close(); }
$main = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml';
$ct = fn(string $m, string $extra = '') => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' . $m . '"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' . $extra . '</Types>';
$cell = fn(string $r, string $v) => '<c r="' . $r . '" t="inlineStr"><is><t>' . $v . '</t></is></c>';
$sheet = '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1">' . $cell('A1', 'MAZAUD') . $cell('B1', 'Pierre') . '</row><row r="2">' . $cell('A2', 'LACOMBE') . $cell('B2', 'Jeanne') . '</row></sheetData></worksheet>';
$wbRels = fn(string $extra = '') => '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' . $extra . '</Relationships>';
$base = fn(string $m = '', string $ctExtra = '', string $relsExtra = '') => [
    '[Content_Types].xml' => $ct($m ?: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml', $ctExtra),
    '_rels/.rels' => '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml' => '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Baptêmes VALOMBRE" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels' => $wbRels($relsExtra),
    'xl/worksheets/sheet1.xml' => $sheet,
];
zipit("$dir/registre-mazaud.xlsx", $base());
zipit("$dir/macros-renomme.xlsx", $base('application/vnd.ms-excel.sheet.macroEnabled.main+xml', '<Default Extension="bin" ContentType="application/vnd.ms-office.vbaProject"/>') + ['xl/vbaProject.bin' => str_repeat("VBA\x01", 64)]);
zipit("$dir/vba-glisse.xlsx", $base() + ['xl/vbaProject.bin' => str_repeat("VBA\x01", 64)]);
zipit("$dir/classeur.xlsm", $base('application/vnd.ms-excel.sheet.macroEnabled.main+xml'));
zipit("$dir/liens-externes.xlsx", $base('', '', '<Relationship Id="rId9" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/externalLink" Target="externalLinks/externalLink1.xml"/>') + ['xl/externalLinks/externalLink1.xml' => '<externalLink/>']);
zipit("$dir/connexion-externe.xlsx", $base('', '', '<Relationship Id="rId8" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/oleObject" Target="file:///C:/autre.xlsx" TargetMode="External"/>'));
zipit("$dir/ole.xlsx", $base() + ['xl/embeddings/oleObject1.bin' => str_repeat("\xD0\xCF\x11\xE0", 32)]);
zipit("$dir/word-renomme.xlsx", ['[Content_Types].xml' => '<Types><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>', 'word/document.xml' => '<w:document/>']);
zipit("$dir/bombe.xlsx", $base() + ['xl/media/vide.bin' => str_repeat("\0", 30 * 1048576)]);
$many = $base(); for ($i = 0; $i < 2100; $i++) { $many["xl/x/p$i.xml"] = '<x/>'; } zipit("$dir/bombe-entrees.xlsx", $many);
$ods = fn(array $extra = [], string $content = '') => ['mimetype' => 'application/vnd.oasis.opendocument.spreadsheet',
    'META-INF/manifest.xml' => '<?xml version="1.0" encoding="UTF-8"?><manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2"><manifest:file-entry manifest:full-path="/" manifest:media-type="application/vnd.oasis.opendocument.spreadsheet"/><manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/></manifest:manifest>',
    'content.xml' => $content ?: '<?xml version="1.0" encoding="UTF-8"?><office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:script="urn:oasis:names:tc:opendocument:xmlns:script:1.0" office:version="1.2"><office:scripts/><office:body><office:spreadsheet><table:table table:name="DURAND"><table:table-row><table:table-cell office:value-type="string"><text:p>DURAND</text:p></table:table-cell><table:table-cell office:value-type="string"><text:p>Louis</text:p></table:table-cell></table:table-row></table:table></office:spreadsheet></office:body></office:document-content>'] + $extra;
zipit("$dir/registre-lacombe.ods", $ods());
zipit("$dir/macros.ods", $ods(['Basic/Standard/Module1.xml' => '<script:module/>', 'Basic/script-lc.xml' => '<x/>']));
zipit("$dir/dde.ods", $ods([], '<?xml version="1.0"?><office:document-content xmlns:office="o" xmlns:table="t"><office:body><office:spreadsheet><table:table table:name="A"><table:table-source xlink:href="file:///autre.ods"/></table:table></office:spreadsheet></office:body></office:document-content>'));
$bad = $ods(); $bad['mimetype'] = 'application/vnd.oasis.opendocument.text'; zipit("$dir/texte-renomme.ods", $bad);
echo 'ok';`;

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-tableurs-'));
    const media = path.join(tmp, 'media'), fx = path.join(tmp, 'fichiers'), scripts = path.join(tmp, 'scripts');
    [media, fx, scripts].forEach(d => fs.mkdirSync(d));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    fs.writeFileSync(path.join(scripts, 'fixtures.php'), FIXTURES_PHP);
    const gen = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-d', 'memory_limit=512M', path.join(scripts, 'fixtures.php'), fx], {encoding: 'utf8'});
    if (gen.status !== 0 || !/ok$/.test(gen.stdout)) { console.error(gen.stderr || gen.stdout); process.exit(1); }
    const F = n => fs.readFileSync(path.join(fx, n));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: media, GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Pierre','MAZAUD','male','deceased')"); $ids = ['pierre' => (int) $pdo->lastInsertId()];
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Jeanne','LACOMBE','female','living')"); $ids['jeanne'] = (int) $pdo->lastInsertId();
$d = save_custom_block_def($pdo, ['name' => 'Registres VALOMBRE', 'icon' => '📊', 'display' => 'always', 'repeatable' => 1, 'fields' => [['key' => 'classeur', 'type' => 'file', 'label' => 'Registre des baptêmes', 'only' => 'table']]]);
$ids['def'] = (int) $d['id'];
$pdo->prepare('INSERT OR IGNORE INTO custom_block_flags(block_id, person_id) VALUES(?, ?)')->execute([$ids['def'], $ids['pierre']]);
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-11'})); else fs.rmSync(kioskFile, {force: true}); };

    await t('le champ « Fichier » garde le réglage « Tableurs » sous la clé « only » (jamais « accept ») ; un tableur est relu dans la base, filtré par sorte', async () => {
        const out = JSON.parse(php(String.raw`$def = array_values(array_filter(custom_blocks_defs($pdo), fn($x) => (int) $x['id'] === ${ID.def}))[0]; echo json_encode($def['fields'][0]);`));
        assert.strictEqual(out.only, 'table'); assert.notStrictEqual(out.accept, 'table', '« accept » est l’ancien réglage du champ image (lib/heritage_more.php), jamais utilisé ici');
    });

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    let browser = null;
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
        let cookie = '';
        const html = await (await fetch(base).then(r => { cookie = (r.headers.getSetCookie?.() || [r.headers.get('set-cookie') || '']).map(c => c.split(';')[0]).filter(Boolean).join('; '); return r; })).text();
        const csrf = JSON.parse(html.match(/window\.INSTALL_CSRF = ("[^"]*")/)[1]);
        const upload = async (buf, name, type = 'application/octet-stream', pid = ID.pierre) => { const fd = new FormData(); fd.append('person_id', String(pid)); fd.append('csrf', csrf); fd.append('files[]', new Blob([buf], {type}), name);
            const r = await fetch(base + 'upload.php', {method: 'POST', headers: {Cookie: cookie, 'X-CSRF-Token': csrf}, body: fd}); return {status: r.status, body: await r.json().catch(() => ({}))}; };
        const row = id => JSON.parse(php(`$s = $pdo->prepare('SELECT id, media_type, filename, thumbnail, title FROM media WHERE id=?'); $s->execute([${Number(id)}]); echo json_encode($s->fetch(PDO::FETCH_ASSOC));`));
        const count = () => Number(php(`echo $pdo->query('SELECT count(*) FROM media')->fetchColumn();`));

        /* ═════════ 1. acceptés ═════════ */
        const OK = {};
        await t('acceptés : .xlsx, .ods, .csv (UTF-8 et Latin-1) — rangés en « table », nom au hasard, fichier gardé intact', async () => {
            for (const [key, buf, name, type] of [['xlsx', F('registre-mazaud.xlsx'), 'Registre MAZAUD.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
                ['ods', F('registre-lacombe.ods'), 'Registre LACOMBE.ods', 'application/vnd.oasis.opendocument.spreadsheet'],
                ['csv', Buffer.from(CSV_OK), 'Baptêmes VALOMBRE.csv', 'text/csv'], ['latin1', CSV_LATIN1, 'Lieux DURAND.csv', 'application/vnd.ms-excel']]) {
                const r = await upload(buf, name, type);
                assert.strictEqual(r.status, 200, `${name} : ${JSON.stringify(r.body)}`); assert.ok(r.body.ok && r.body.media?.length === 1);
                const m = row(r.body.media[0]); OK[key] = m;
                assert.strictEqual(m.media_type, 'table', name); assert.strictEqual(m.thumbnail, '', 'jamais de vignette');
                assert.match(m.filename, new RegExp(`^[a-f0-9]{32}\\.${key === 'latin1' ? 'csv' : key}$`), 'nom de fichier au hasard, côté serveur');
                assert.ok(fs.readFileSync(path.join(media, m.filename)).equals(buf), `${name} gardé tel quel`);
            }
        });

        /* ═════════ 2. refusés, avec un message clair ═════════ */
        await t('refusés : macros, ancien format, faux classeurs, liens externes, OLE, bombes ZIP, CSV binaire — un message clair en français, rien de gardé', async () => {
            const before = count(), filesBefore = fs.readdirSync(media).length;
            const cases = [
                [F('classeur.xlsm'), 'Comptes VALOMBRE.xlsm', /Format refusé : Comptes VALOMBRE\.xlsm\. Les classeurs \.xlsm peuvent contenir des macros/],
                [OLE, 'Vieux registre MAZAUD.xls', /Format refusé : .*\.xls\. Les classeurs \.xls peuvent contenir des macros ou sont d’un ancien format/],
                [F('classeur.xlsm'), 'Modèle.xltm', /Les classeurs \.xltm/],
                [OLE, 'Binaire.xlsb', /Les classeurs \.xlsb/],
                [F('macros-renomme.xlsx'), 'Registre DURAND.xlsx', /Registre DURAND\.xlsx est refusé : il contient des macros\./],
                [F('vba-glisse.xlsx'), 'Registre LACOMBE.xlsx', /est refusé : il contient des macros\./],
                [F('macros.ods'), 'Registre macros.ods', /est refusé : il contient des macros\./],
                [F('liens-externes.xlsx'), 'Liens.xlsx', /est refusé : il contient des liens vers d’autres fichiers/],
                [F('connexion-externe.xlsx'), 'Connexion.xlsx', /est refusé : il contient des liens vers d’autres fichiers/],
                [F('dde.ods'), 'Lien DDE.ods', /est refusé : il contient des liens vers d’autres fichiers/],
                [F('ole.xlsx'), 'Objet OLE.xlsx', /est refusé : il contient des objets OLE/],
                [PDF, 'Faux MAZAUD.xlsx', /Faux MAZAUD\.xlsx n’est pas un vrai classeur \.xlsx \(son contenu est celui d’un autre fichier, renommé\)/],
                [EXE, 'Programme.xlsx', /Programme\.xlsx n’est pas un vrai classeur \.xlsx/],
                [EXE, 'Programme.ods', /Programme\.ods n’est pas un vrai classeur \.ods/],
                [OLE, 'Ancien Excel.xlsx', /n’est pas un vrai classeur \.xlsx : c’est un ancien classeur Excel, ou un classeur protégé par un mot de passe/],
                [F('word-renomme.xlsx'), 'Lettre.xlsx', /n’est pas un vrai classeur \.xlsx : ce n’est pas un classeur Excel ordinaire/],
                [F('texte-renomme.ods'), 'Texte.ods', /son entrée « mimetype » n’est pas celle d’un classeur OpenDocument/],
                [F('bombe.xlsx'), 'Bombe.xlsx', /Bombe\.xlsx est refusé : une de ses parties est anormalement compressée \(bombe ZIP\)/],
                [F('bombe-entrees.xlsx'), 'Mille fichiers.xlsx', /est refusé : il contient 2\d{3} fichiers, bien plus qu’un classeur ordinaire \(bombe ZIP \?\)/],
                [Buffer.from('Nom;Prénom\r\nMAZAUD\0;Pierre\r\n'), 'Nul.csv', /Nul\.csv n’est pas un fichier \.csv lisible : il contient des octets nuls/],
                [PDF, 'Faux.csv', /Faux\.csv n’est pas un vrai fichier \.csv : c’est un fichier PDF renommé/],
                [Buffer.from('<html><script>alert(1)</script></html>'), 'Page.csv', /n’est pas un vrai fichier \.csv : c’est une page, un script/],
                [Buffer.from('Nom;Prénom\r\nMAZAUD\x07;Pierre\r\n'), 'Cloche.csv', /il contient des caractères de contrôle/],
                [Buffer.from('MAZAUD;Pierre'), 'Note.txt', /Format non accepté : Note\.txt/],
            ];
            for (const [buf, name, re] of cases) {
                const r = await upload(buf, name);
                assert.strictEqual(r.status, 422, `${name} refusé (${r.status} ${JSON.stringify(r.body)})`);
                assert.match(String(r.body.error || ''), re, `${name} : ${r.body.error}`);
            }
            assert.strictEqual(count(), before, 'aucun média créé'); assert.strictEqual(fs.readdirSync(media).length, filesBefore, 'aucun fichier gardé');
        });

        /* ═════════ 3. servis en téléchargement ═════════ */
        await t('servis : attachment, bon type, nosniff, sandbox ; un CSV avec une apostrophe devant les formules (le fichier gardé n’est pas touché)', async () => {
            for (const [key, type] of [['xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'], ['ods', 'application/vnd.oasis.opendocument.spreadsheet'], ['csv', 'text/csv; charset=utf-8'], ['latin1', 'text/csv; charset=windows-1252']]) {
                const r = await fetch(`${base}media/${OK[key].filename}`, {headers: {Cookie: cookie}});
                assert.strictEqual(r.status, 200);
                assert.match(r.headers.get('content-disposition') || '', /^attachment; filename="[a-f0-9]{32}\.(xlsx|ods|csv)"$/, key);
                assert.strictEqual(r.headers.get('content-type'), type, key);
                assert.strictEqual(r.headers.get('x-content-type-options'), 'nosniff', key);
                assert.match(r.headers.get('content-security-policy') || '', /sandbox/, key);
                const body = Buffer.from(await r.arrayBuffer());
                if (key === 'xlsx' || key === 'ods') assert.ok(body.equals(fs.readFileSync(path.join(media, OK[key].filename))), 'le classeur servi tel quel');
                if (key === 'csv') {
                    const txt = body.toString('utf8');
                    assert.match(txt, /MAZAUD;Pierre;1812;'=HYPERLINK\("https:\/\/example\.org\/x","clic"\)/); assert.match(txt, /LACOMBE;Jeanne;1815;'\+33 cmd/);
                    assert.match(txt, /"'@SUM\(A1\)"/, 'dans une cellule entre guillemets aussi'); assert.match(txt, /VALOMBRE;Marie;-12;/, 'un nombre négatif reste un nombre');
                    assert.strictEqual(fs.readFileSync(path.join(media, OK.csv.filename), 'utf8'), CSV_OK, 'le fichier gardé est intact');
                }
                if (key === 'latin1') assert.ok(body.equals(CSV_LATIN1), 'rien à neutraliser : le CSV Latin-1 servi tel quel');
            }
            const head = await fetch(`${base}media/${OK.csv.filename}`, {method: 'HEAD', headers: {Cookie: cookie}});
            assert.match(head.headers.get('content-disposition') || '', /^attachment/);
        });
        await t('aperçu (api.php?action=table_preview) : les premières lignes en texte, les formules marquées ; rien pour un .xlsx ni un média qui n’est pas un tableur', async () => {
            const get = async id => { const r = await fetch(`${base}api.php?action=table_preview&id=${id}`, {headers: {Cookie: cookie}}); return {status: r.status, body: await r.json()}; };
            const p = (await get(OK.csv.id)).body;
            assert.strictEqual(p.preview, true); assert.strictEqual(p.delimiter, ';'); assert.strictEqual(p.encoding, 'UTF-8');
            assert.deepStrictEqual(p.rows[0].map(c => c.v), ['Nom', 'Prénom', 'Naissance', 'Note']);
            assert.deepStrictEqual(p.rows[1][3], {v: '=HYPERLINK("https://example.org/x","clic")', f: true}); assert.deepStrictEqual(p.rows[3][3], {v: '@SUM(A1)', f: true});
            assert.deepStrictEqual(p.rows[4][2], {v: '-12', f: false}, 'un nombre n’est pas une formule');
            const l = (await get(OK.latin1.id)).body; assert.strictEqual(l.encoding, 'Windows-1252'); assert.strictEqual(l.rows[2][1].v, 'Épinal', 'Latin-1 relu en UTF-8');
            assert.strictEqual((await get(OK.xlsx.id)).body.preview, false);
            const img = await get(999999); assert.strictEqual(img.status, 404); assert.match(img.body.error, /Tableur introuvable/);
        });

        /* ═════════ 4. navigateur : le champ « Fichier » de bout en bout ═════════ */
        browser = await chromium.launch();
        const errs = [];
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}, acceptDownloads: true});
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        p.on('dialog', d => { errs.push('dialogue du navigateur : ' + d.message()); d.dismiss().catch(() => {}); });
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) console.log('  [console] ' + m.text().slice(0, 300)); });
        const ready = q => q.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_FIELDS?.get('file') && window.LCNDA_EXT?.tableurs && window.LCNDA_EXT?.maintenance?.block_editor && window.LCNDA_EXT?.openDialog, null, {timeout: 30000});
        await p.goto(base); await ready(p);
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; d.close(); })).then(() => sleep(200));
        const card = `#workspace section[data-cb-def="${ID.def}"]`;
        const openFiche = async () => { await closeDialogs(); await p.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.pierre); await p.waitForSelector(card, {timeout: 20000});
            await p.waitForFunction(s => { const e = document.querySelector(s); e?.scrollIntoView({block: 'center'}); return e && !e.classList.contains('is-lazy'); }, card, {timeout: 15000}); await sleep(400); };
        const D = 'dialog[open] form', fld = `${D} [data-fx="classeur"]`;

        await t('éditeur de blocs : « Quels fichiers accepter » propose « Tableurs (.xlsx, .ods, .csv) », réglé ici ; le champ « Un média de l’app » ne le propose pas', async () => {
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); });
            await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 20000});
            await p.click(`#workspace [data-h-be-edit="${ID.def}"]`); await p.waitForSelector('#workspace [data-fp]', {timeout: 10000}); await sleep(300);
            const sel = '#workspace [data-be-i]:has([data-be="label"][value="Registre des baptêmes"]) [data-be="only"]';
            assert.strictEqual(await p.$eval(sel, e => e.value), 'table');
            assert.match(await p.$eval(`${sel} option[value="table"]`, e => e.textContent), /Tableurs \(\.xlsx, \.ods, \.csv\)/);
            // « Un média de l’app » est réuni sous 🖼️ Médias et fichiers (tête « media » + réglage « comment ») depuis la fusion des doublons
            await p.click('#workspace [data-fp] [data-be-add="media"]'); await sleep(200);
            await p.selectOption('#workspace [data-be-fields] > [data-be-i]:last-child [data-be-variant]', 'mediapick'); await sleep(250);
            assert.strictEqual(await p.$eval('#workspace [data-be-fields] > [data-be-i]:last-child', e => e.dataset.beType), 'mediapick');
            const picks = await p.$$eval('#workspace [data-be-i][data-be-type="mediapick"] [data-be="only"] option', x => x.map(o => o.value));
            assert.ok(picks.length && !picks.includes('table'), 'pas pour « Un média de l’app » : ' + picks);
            await p.click('#workspace [data-be-cancel]'); await sleep(300);
        });

        let saved = null;
        await t('« Remplir » : un .xlsm refusé avec son message, puis un CSV envoyé par upload.php, enregistré en « table » sur la fiche', async () => {
            await openFiche();
            await p.$eval(`${card} [data-h-cb-edit="0"]`, b => b.click()); await p.waitForSelector(`${fld} [data-fx-ffile]`, {state: 'attached', timeout: 10000});
            assert.match(await p.$eval(`${fld} [data-fx-ffile]`, e => e.accept), /\.xlsx,\.ods,\.csv/, 'le choix de fichier propose les tableurs');
            await p.setInputFiles(`${fld} [data-fx-ffile]`, {name: 'Comptes MAZAUD.xlsm', mimeType: 'application/vnd.ms-excel.sheet.macroEnabled.12', buffer: F('classeur.xlsm')}); await sleep(900);
            assert.match(await p.evaluate(() => document.body.innerText), /Les classeurs \.xlsm peuvent contenir des macros/, 'le message d’upload.php');
            assert.strictEqual(await p.$eval(`${fld} input[type=hidden]`, e => e.value), '{}');
            await p.setInputFiles(`${fld} [data-fx-ffile]`, {name: 'Baptêmes VALOMBRE.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV_OK)});
            await p.waitForFunction(s => /Envoyé/.test(document.querySelector(s)?.textContent || ''), `${fld} [data-fx-fstate]`, {timeout: 10000});
            assert.ok(await p.$(`${fld} [data-fx-mprev] .h-fx-mtable a[download]`), 'aperçu : un lien de téléchargement, jamais un affichage');
            await p.click('dialog[open] .modal-actions button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('dialog[open] form [data-fx]'), null, {timeout: 20000});
            saved = JSON.parse(php(String.raw`echo $pdo->query('SELECT data_json FROM custom_block_entries ORDER BY id DESC LIMIT 1')->fetchColumn();`)).classeur;
            assert.ok(saved.id > 0 && saved.mt === 'table' && /^[a-f0-9]{32}\.csv$/.test(saved.f), JSON.stringify(saved));
        });
        await t('sur la fiche : 📊 lien ⤓ (download), aperçu en texte échappé, formules montrées comme du texte, aucun script exécuté', async () => {
            await p.waitForSelector(`${card} .h-fx-mtable a.h-fx-mfile[href="media/${saved.f}"][download]`, {timeout: 15000});
            assert.match(await p.textContent(`${card} .h-fx-mtable a.h-fx-mfile`), /📊 Baptêmes VALOMBRE ⤓/);
            assert.strictEqual(await p.$eval(`${card} .h-fx-mtable a.h-fx-mfile`, a => a.getAttribute('download')), 'Baptêmes VALOMBRE.csv', 'le téléchargement garde son extension');
            await p.click(`${card} details[data-fx-tprev] summary`);
            await p.waitForSelector(`${card} .h-fx-ttable td`, {timeout: 10000});
            const cells = await p.$$eval(`${card} .h-fx-ttable tr`, rs => rs.map(r => [...r.cells].map(c => ({t: c.textContent, f: c.classList.contains('is-formula'), html: c.innerHTML}))));
            assert.deepStrictEqual(cells[0].map(c => c.t), ['Nom', 'Prénom', 'Naissance', 'Note']);
            assert.deepStrictEqual([cells[1][3].t, cells[1][3].f], ['=HYPERLINK("https://example.org/x","clic")', true]);
            assert.deepStrictEqual([cells[2][3].t, cells[2][3].f], ['+33 cmd', true]); assert.strictEqual(cells[4][2].f, false);
            assert.strictEqual(cells[4][3].t, '<img src=x onerror="window.__xss=1">', 'le texte tel quel'); assert.match(cells[4][3].html, /^&lt;img/, 'échappé');
            assert.ok(!await p.$(`${card} .h-fx-ttable img, ${card} .h-fx-ttable a`), 'aucune balise venue du fichier');
            assert.match(await p.textContent(`${card} .h-fx-tprev`), /les formules sont montrées comme du texte/);
            const dl = await Promise.all([p.waitForEvent('download', {timeout: 10000}), p.click(`${card} .h-fx-mtable a.h-fx-mfile`)]).then(([d]) => d);
            const got = fs.readFileSync(await dl.path(), 'utf8'); assert.match(got, /;'=HYPERLINK/, 'le téléchargement : formules neutralisées');
            assert.strictEqual(await p.evaluate(() => window.__xss), undefined, 'aucun script');
        });
        await t('sortes de médias : 📊 TABLEUR, jamais une image ; la visionneuse montre le lien et l’aperçu, sans <img> ; anciens filtres gardés', async () => {
            const r = await p.evaluate(fn => { const A = window.LCNDA_APP; const it = {id: 1, media_type: 'table', filename: fn, title: 'Baptêmes'};
                return {kind: A.normalizedMediaType(it), byName: A.normalizedMediaType({filename: 'x.xlsx'}), pdf: A.normalizedMediaType({media_type: 'pdf'}), img: A.normalizedMediaType({filename: 'x.jpg'}),
                    label: A.mediaTypeShortLabel(it), prev: A.mediaPreviewHtml(it)}; }, saved.f);
            assert.deepStrictEqual([r.kind, r.byName, r.pdf, r.img, r.label], ['table', 'table', 'pdf', 'image', 'TABLEUR']);
            assert.ok(/📊/.test(r.prev) && !/<img/.test(r.prev), r.prev);
            await p.evaluate(([id, fn]) => window.LCNDA_APP.openLightbox([{id, media_type: 'table', filename: fn, title: 'Baptêmes VALOMBRE'}], 0, true), [saved.id, saved.f]);
            await p.waitForSelector('#lightbox-table:not([hidden]) .h-fx-ttable td', {timeout: 10000});
            assert.ok(await p.$eval('#lightbox-image', e => e.hidden && !e.getAttribute('src')), 'l’image de la visionneuse reste vide');
            assert.match(await p.textContent('#lightbox-table'), /ne s’ouvre pas dans l’app/);
            await p.keyboard.press('Escape'); await sleep(300); await closeDialogs();
        });

        /* ═════════ 5. 🔒 consultation ═════════ */
        await t('🔒 consultation : envoi refusé, un tableur relié à une personne vivante caché (fiche et aperçu), les autres restent lisibles', async () => {
            // le tableur est aussi relié à Jeanne LACOMBE, vivante
            php(String.raw`$pdo->prepare("INSERT INTO media_links(media_id, entity_type, entity_id, position) VALUES(?, 'person', ?, 1)")->execute([${saved.id}, ${ID.jeanne}]);`);
            kioskOn(true);
            try {
                const up = await upload(Buffer.from(CSV_OK), 'Kiosque.csv', 'text/csv'); assert.strictEqual(up.status, 423, JSON.stringify(up.body)); assert.match(up.body.error, /Mode consultation/);
                const hidden = await fetch(`${base}api.php?action=table_preview&id=${saved.id}`, {headers: {Cookie: cookie}}); assert.strictEqual(hidden.status, 404);
                const open = await fetch(`${base}api.php?action=table_preview&id=${OK.csv.id}`, {headers: {Cookie: cookie}}); assert.strictEqual(open.status, 200, 'relié seulement à Pierre MAZAUD (décédé) : lisible');
                const k = JSON.parse(php(String.raw`$b = array_values(array_filter(custom_blocks_for_person($pdo, ${ID.pierre}), fn($x) => (int) $x['id'] === ${ID.def}))[0]; echo json_encode($b['entries'][0]['data'] ?? null);`));
                assert.ok(!k || !k.classeur || !k.classeur.id, 'le champ est vide en consultation : ' + JSON.stringify(k));
                await p.reload(); await ready(p); await openFiche();
                assert.ok(!await p.$(`${card} .h-fx-mtable`), 'pas de lien vers le tableur à l’écran');
            } finally { kioskOn(false); }
        });

        await t('aucune erreur JavaScript', () => { assert.deepStrictEqual(errs, []); });
    } finally {
        if (browser) await browser.close().catch(() => {});
        proc.kill('SIGTERM');
        fs.rmSync(tmp, {recursive: true, force: true});
    }
    console.log(fails ? `\n${fails} échec(s)` : '\n✓ tout est bon');
    process.exit(fails ? 1 : 0);
})();
