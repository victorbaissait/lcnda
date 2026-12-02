#!/usr/bin/env node
/* ⤓ Exporter la fiche d'une personne dans tous les formats (assets/js/app-fiche-exports.js) :
 *  1. dans Node : la fiche prête à écrire (événement 🔒 confidentiel jamais exporté, ni ses sources ni ses médias ; proches vivants
 *     et fiches confidentielles masqués au choix), Markdown, page web (rien n'est interprété), LaTeX (caractères échappés), CSV (une
 *     formule ne s'exécute pas), JSON, ePub, Word / LibreOffice / RTF / texte (app-texte-formats.js), l'adresse du GEDCOM ;
 *  2. le serveur : GEDCOM de cette personne seule, ou avec ses parents, conjoints et enfants (lib/gedcom.php, branch_mode person / famille) ;
 *  3. la page : « ⤓ » de la fiche → « Tous les formats… » → la fenêtre d'export commune ; Markdown, GEDCOM et dossier complet (.zip)
 *     téléchargés ; en mode consultation, ni GEDCOM ni dossier complet. Noms inventés.
 *   node tests/test-fiche-exports.js */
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
const F = require('../assets/js/app-fiche-exports.js');
const TX = require('../assets/js/app-texte-formats.js');
const SH = require('../assets/js/app-tableur-engine.js');

let fails = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 7).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const now = new Date().getFullYear();

const DETAIL = {
    person: {id: 7, first_name: 'Anselme', last_name: 'VERDALIN <script>alert(1)</script>', gender: 'male', living_status: 'deceased', birth_year: 1851, death_year: 1921, reference_number: '=1+1'},
    events: [
        {id: 1, scope: 'person', gedcom_tag: 'BIRT', type_label: 'Naissance', date_text: '4 avril 1851', year: 1851, place_name: 'Montbrisac', county: 'Cher'},
        {id: 2, scope: 'person', gedcom_tag: 'OCCU', type_label: 'Profession', date_text: '1880', year: 1880, description: 'Tonnelier & fils_{1}'},
        {id: 3, scope: 'person', gedcom_tag: 'RESI', type_label: 'Résidence', date_text: '1890', year: 1890, description: 'ADRESSE SECRÈTE', is_private: 1},
        {id: 4, scope: 'family', gedcom_tag: 'MARR', type_label: 'Mariage', date_text: '1878', year: 1878, place_name: 'Valfleuri', partner1_id: 7, partner2_id: 8},
        {id: 5, scope: 'person', gedcom_tag: 'DEAT', type_label: 'Décès', date_text: '1921', year: 1921},
    ],
    parents: [{id: 9, first_name: 'Hippolyte', last_name: 'VERDALIN', living_status: 'deceased', birth_year: 1820, death_year: 1880}],
    partners: [{id: 8, first_name: 'Clémence', last_name: 'ROUVENAC', living_status: 'deceased', birth_year: 1855, death_year: 1930}],
    children: [{id: 10, first_name: 'Octave', last_name: 'VERDALIN', living_status: 'unknown', birth_year: now - 40}, {id: 11, first_name: 'Rosine', last_name: 'VERDALIN', living_status: 'deceased', birth_year: 1880, death_year: 1950, is_private: 1}],
    siblings: [],
    notes: [{title: 'Souvenir', body: '<p>Il aimait <b>la pêche</b> &amp; les <i>cartes</i>.</p>'}],
    sources: [{title: 'Registre de Montbrisac', author: 'Mairie', page: 'f° 12', entity_type: 'event', entity_id: 1}, {title: 'Lettre cachée', entity_type: 'event', entity_id: 3}, {title: 'Recensement 1886', entity_type: 'person', entity_id: 7, url: 'javascript:alert(1)'}],
    media: [{id: 21, title: 'Portrait', filename: 'portrait.png', media_type: 'image', direct_person_link: 1, event_ids: ''}, {id: 22, title: 'Bail secret', filename: 'bail.png', media_type: 'image', direct_person_link: 0, event_ids: '3'}],
    biography: 'Anselme naquit à Montbrisac. Il a deux enfants : Octave VERDALIN et Rosine.',
};

(async () => {
    /* ═════════ 1. dans Node ═════════ */
    await t('la fiche prête à écrire : un événement 🔒 confidentiel ne sort pas, ni sa source ni son média', async () => {
        const m = F.buildModel(DETAIL, {privacy: 'show'});
        assert.deepEqual(m.events.map(e => e.tag), ['BIRT', 'OCCU', 'MARR', 'DEAT']);
        assert.ok(!JSON.stringify(m).includes('SECRÈTE') && !JSON.stringify(m).includes('Lettre cachée') && !JSON.stringify(m).includes('Bail secret'));
        assert.deepEqual(m.media.map(x => x.title), ['Portrait']);
        assert.equal(m.events.find(e => e.tag === 'MARR').with, 'Clémence ROUVENAC', 'le mariage dit avec qui');
        assert.equal(m.sources.find(s => s.title === 'Recensement 1886').url, '', 'un lien « javascript: » n’est pas gardé');
        assert.equal(m.notes[0].body, 'Il aimait la pêche & les cartes.');
    });
    await t('« Masqués (pour partager) » : un enfant probablement vivant et une fiche confidentielle perdent leur nom et leurs dates ; « Montrés » les garde', async () => {
        const hide = F.buildModel(DETAIL, {privacy: 'hide'}), show = F.buildModel(DETAIL, {privacy: 'show'});
        assert.deepEqual(hide.children.map(c => [c.name, c.life, c.id]), [['Personne vivante', '', 0], ['Fiche confidentielle', '', 0]]);
        assert.deepEqual(show.children.map(c => c.name), ['Octave VERDALIN', 'Rosine VERDALIN']);
        assert.equal(hide.parents[0].name, 'Hippolyte VERDALIN', 'un parent décédé reste nommé');
        assert.equal(hide.bio, 'Anselme naquit à Montbrisac. Il a deux enfants : Personne vivante et Fiche confidentielle.', 'la biographie ne les nomme plus');
        assert.match(show.bio, /Octave VERDALIN et Rosine/);
        assert.ok(!F.toMarkdown(hide).includes('Octave') && !F.toHtml(hide).includes('Octave') && !F.toLatex(hide).includes('Octave') && !F.toJson(hide, DETAIL).includes('Octave'));
        assert.ok(F.probablyLiving({living_status: 'unknown', birth_year: now - 30})); assert.ok(!F.probablyLiving({living_status: 'unknown', birth_year: now - 30, death_year: now - 2}));
    });
    const m = F.buildModel(DETAIL, {privacy: 'hide'});
    await t('Markdown : titres, identité, événements, famille, notes, sources ; les caractères Markdown échappés', async () => {
        const md = F.toMarkdown(m);
        assert.match(md, /^# Anselme VERDALIN \\<script\\>alert\(1\)\\<\/script\\>/);
        assert.match(md, /- \*\*Naissance\*\* : 4 avril 1851 à Montbrisac, Cher/);
        assert.match(md, /Tonnelier & fils\\_\{1\}/); assert.match(md, /## Famille[\s\S]*### Parents[\s\S]*Hippolyte VERDALIN \(1820–1880\)/);
        assert.match(md, /1\. \*\*Registre de Montbrisac\*\*, Mairie, f° 12/);
    });
    await t('page web : rien n’est interprété (nom avec <script>), mode sombre et largeur de téléphone prévus', async () => {
        const html = F.toHtml(m);
        assert.ok(!/<script>/i.test(html)); assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
        assert.match(html, /prefers-color-scheme:dark/); assert.match(html, /max-width:600px/); assert.match(html, /<meta name="viewport"/);
    });
    await t('LaTeX : & _ { } # % $ échappés, une section par partie', async () => {
        const tex = F.toLatex(m);
        assert.match(tex, /\\documentclass/); assert.match(tex, /Tonnelier \\& fils\\_\\\{1\\\}/); assert.match(tex, /\\section\*\{Événements\}/);
        assert.ok(!/[^\\]&/.test(tex.replace(/\\&/g, '')), 'aucun & nu');
    });
    await t('CSV des événements : une case qui commence par = + - @ ne devient pas une formule', async () => {
        const rows = F.eventRows(m); assert.deepEqual(rows[0], ['Événement', 'Date', 'Année', 'Lieu', 'Avec', 'Précisions']);
        assert.equal(F.csvCell('=1+1'), "'=1+1"); assert.equal(F.csvCell('a;b'), '"a;b"');
        const csv = F.toCsv(rows); assert.ok(csv.startsWith('﻿')); assert.equal(csv.split('\r\n').length, 5);
    });
    await t('JSON : format nommé, sans l’événement confidentiel', async () => {
        const j = JSON.parse(F.toJson(m, DETAIL));
        assert.equal(j.format, 'lcnda-fiche-personne'); assert.equal(j.privacy, 'hide');
        assert.deepEqual(j.events.map(e => e.id), [1, 2, 4, 5]);
    });
    await t('Word, LibreOffice, RTF, texte : faits depuis le Markdown par le traitement de texte de l’app', async () => {
        const r = TX.fromMarkdown(F.toMarkdown(m)), doc = r.doc || r;
        const docx = Buffer.from(await (await TX.toDocx(doc)).arrayBuffer()), odt = Buffer.from(await (await TX.toOdt(doc)).arrayBuffer());
        assert.equal(docx.slice(0, 2).toString(), 'PK'); assert.equal(odt.slice(0, 2).toString(), 'PK');
        const w = await SH.unzip(docx); const xml = new TextDecoder().decode(await w.read('word/document.xml'));
        assert.match(xml, /Anselme VERDALIN/); assert.match(xml, /Montbrisac/); assert.ok(!xml.includes('SECRÈTE'));
        assert.match(TX.toRtf(doc), /^\{\\rtf1/); assert.match(TX.toText(doc), /Anselme VERDALIN/);
    });
    await t('ePub : « mimetype » en premier et non compressé, une page XHTML bien formée', async () => {
        const files = F.epubFiles(m); assert.equal(files[0].name, 'mimetype'); assert.ok(files[0].store);
        const page = files.find(f => f.name === 'OEBPS/fiche.xhtml').data;
        assert.ok(!/<br>|<img [^>]*[^/]>/.test(page), 'XHTML'); assert.match(page, /xmlns="http:\/\/www.w3.org\/1999\/xhtml"/);
        const z = Buffer.from(await (await SH.makeZip(files, 'application/epub+zip')).arrayBuffer());
        assert.equal(z.slice(30, 38).toString(), 'mimetype'); assert.equal(z.readUInt16LE(8), 0, 'stocké tel quel');
    });
    await t('GEDCOM : l’adresse de l’export de l’app (cette personne, sa famille, ses ancêtres ou descendants ; « pour partager » au choix)', async () => {
        const u = new URL(F.gedcomUrl(7, {scope: 'famille', privacy: 'hide', version: '7', base: 'http://x/'}));
        assert.deepEqual([u.searchParams.get('action'), u.searchParams.get('branch_mode'), u.searchParams.get('branch_person'), u.searchParams.get('share'), u.searchParams.get('gedcom_version')], ['export_gedcom', 'famille', '7', '1', '7']);
        assert.equal(new URL(F.gedcomUrl(7, {scope: '../etc', privacy: 'show', base: 'http://x/'})).searchParams.get('branch_mode'), 'person', 'une portée inconnue : la personne seule');
        assert.equal(F.zipName('Acte / de « naissance »', '.png', new Set(['acte-de-naissance.png'])), 'acte-de-naissance-2.png');
    });

    /* ═════════ 2 et 3. le serveur et la page ═════════ */
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-fexp-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$tag = function ($t) use ($pdo) { $s = $pdo->prepare('SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1'); $s->execute([$t]); return (int) $s->fetchColumn(); };
$per = function ($f, $l, $g, $st, $evs = [], $priv = 0) use ($pdo, $tag) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,?)")->execute([$f, $l, $g, $st, $priv]); $id = (int) $pdo->lastInsertId();
    foreach ($evs as $e) { [$t, $d, $p] = $e + [2 => 0]; $pdo->prepare("INSERT INTO events(scope, person_id, event_type_id, year, date_text, is_private, description) VALUES('person',?,?,?,?,?,?)")->execute([$id, $tag($t), (int) substr($d, -4), $d, $p, $p ? 'ADRESSE SECRÈTE' : '']); } return $id; };
$fam = function ($a, $b, $kids) use ($pdo) { $pdo->prepare('INSERT INTO families(partner1_id, partner2_id) VALUES(?,?)')->execute([$a, $b ?: null]); $f = (int) $pdo->lastInsertId(); foreach ($kids as $i => $k) { $pdo->prepare('INSERT INTO family_children(family_id, child_id, position) VALUES(?,?,?)')->execute([$f, $k, $i]); } return $f; };
$gp = $per('Barnabé', 'VERDALIN', 'male', 'deceased', [['BIRT', '1790'], ['DEAT', '1850']]);
$pa = $per('Hippolyte', 'VERDALIN', 'male', 'deceased', [['BIRT', '1820'], ['DEAT', '1880']]);
$ma = $per('Eulalie', 'FONTANGES', 'female', 'deceased', [['BIRT', '1825']]);
$me = $per('Anselme', 'VERDALIN', 'male', 'deceased', [['BIRT', '4 avril 1851'], ['RESI', '1890', 1], ['DEAT', '1921']]);
$wi = $per('Clémence', 'ROUVENAC', 'female', 'deceased', [['BIRT', '1855']]);
$ch = $per('Octave', 'VERDALIN', 'male', 'living', [['BIRT', '1990']]);
$gc = $per('Lison', 'VERDALIN', 'female', 'deceased', [['BIRT', '1912']]);
$fam($gp, 0, [$pa]); $fam($pa, $ma, [$me]); $fam($me, $wi, [$ch]); $fam($ch, 0, [$gc]);
$im = imagecreatetruecolor(40, 30); imagefill($im, 0, 0, imagecolorallocate($im, 200, 180, 150)); imagepng($im, MEDIA_DIR . '/portrait-anselme.png');
$pdo->prepare("INSERT INTO media(title, media_type, filename, thumbnail) VALUES('Portrait d’Anselme','image','portrait-anselme.png','portrait-anselme.png')")->execute();
$pdo->prepare("INSERT INTO media_links(media_id, entity_type, entity_id, position) VALUES(?, 'person', ?, 1)")->execute([(int) $pdo->lastInsertId(), $me]);
echo json_encode(['me' => $me, 'ch' => $ch, 'gp' => $gp]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/"me"/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const indis = ged => [...ged.matchAll(/^0 @[^@]+@ INDI\r?\n1 NAME (.*)$/gm)].map(x => x[1].replace(/\//g, '').replace(/\s+/g, ' ').trim()).sort();
    const browser = await chromium.launch();
    const errs = [];
    try {
        await t('serveur : GEDCOM de cette personne seule ; avec ses parents, conjoints et enfants ; « pour partager » rend l’enfant vivant anonyme', async () => {
            const g1 = await (await fetch(`${base}api.php?action=export_gedcom&branch_mode=person&branch_person=${ID.me}&include_living=1`)).text();
            assert.match(g1, /^0 HEAD/); assert.deepEqual(indis(g1), ['Anselme VERDALIN']); assert.ok(!/^0 @F/m.test(g1), 'pas de famille avec une seule personne');
            const g2 = await (await fetch(`${base}api.php?action=export_gedcom&branch_mode=famille&branch_person=${ID.me}&include_living=1`)).text();
            assert.deepEqual(indis(g2), ['Anselme VERDALIN', 'Clémence ROUVENAC', 'Eulalie FONTANGES', 'Hippolyte VERDALIN', 'Octave VERDALIN']);
            assert.ok(!g2.includes('Barnabé') && !g2.includes('Lison'), 'ni grand-parent ni petit-enfant');
            const g3 = await (await fetch(`${base}api.php?action=export_gedcom&branch_mode=famille&branch_person=${ID.me}&share=1&include_living=1`)).text();
            assert.ok(!g3.includes('Octave'), 'l’enfant vivant est anonyme pour partager'); assert.ok(!g3.includes('SECRÈTE'), 'événement confidentiel');
        });

        const ctx = await browser.newContext({viewport: {width: 1280, height: 900}, acceptDownloads: true});
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        await p.goto(base + '#personnes'); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_FICHE_EXPORTS && window.LCNDA_UI?.openExportDialog, null, {timeout: 30000}).catch(async e => { console.log(await p.evaluate(() => ({csrf: !!window.LCNDA_APP?.state?.csrf, fe: !!window.LCNDA_FICHE_EXPORTS, ui: !!window.LCNDA_UI?.openExportDialog}))); console.log(errs); throw e; });
        const openPerson = async id => { await p.evaluate(i => { window.LCNDA_SHEET_LAZY_OFF = true; return window.LCNDA_APP.openPersonById(i); }, id); await p.waitForFunction(i => window.LCNDA_APP.state.currentPerson?.person?.id === i && document.querySelector('.person-hero [data-pa-export-menu]'), id, {timeout: 20000}); };
        const openDialog = async () => {
            await p.click('.person-hero [data-pa-export-menu]'); await p.waitForSelector('.ui-actmenu');
            const items = await p.$$eval('.ui-actmenu button', x => x.map(y => y.textContent.replace(/\s+/g, ' ').trim()));
            await p.locator('.ui-actmenu button', {hasText: 'Tous les formats'}).click(); await p.waitForSelector('dialog.ui-export[open]');
            return items;
        };
        const download = async (fmt, setup = null) => {
            await p.click(`dialog.ui-export[open] .ui-export-fmt[data-fmt="${fmt}"]`); if (setup) await setup();
            const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 20000}), p.click('dialog.ui-export[open] [data-ui-go]')]);
            const file = path.join(tmp, dl.suggestedFilename()); await dl.saveAs(file); return {name: dl.suggestedFilename(), buf: fs.readFileSync(file)};
        };
        await openPerson(ID.me);
        await t('page : « ⤓ » de la fiche → PDF, « Tous les formats… », JSON, Personnaliser, Fiche familiale ; la fenêtre propose 15 formats', async () => {
            const items = await openDialog();
            assert.ok(items.some(x => /PDF/.test(x)) && items.some(x => /JSON/.test(x)) && items.some(x => /Fiche familiale/.test(x)) && items.some(x => /Personnaliser/.test(x)));
            const fm = await p.$$eval('dialog.ui-export[open] .ui-export-fmt', x => x.map(b => b.dataset.fmt));
            assert.deepEqual(fm, ['pdf', 'html', 'md', 'docx', 'odt', 'rtf', 'txt', 'tex', 'json', 'epub', 'ged', 'csv', 'xlsx', 'ics', 'zip']);
            if (process.env.SHOT) await p.screenshot({path: process.env.SHOT + '-dialog.png'});
        });
        await t('page : Markdown téléchargé, « Masqués (pour partager) » : sans l’événement confidentiel, l’enfant vivant sans son nom', async () => {
            const r = await download('md', () => p.selectOption('dialog.ui-export[open] [data-ui-fsel="privacy"]', 'hide'));
            const md = r.buf.toString('utf8');
            assert.match(r.name, /\.md$/); assert.match(md, /^# Anselme VERDALIN/); assert.match(md, /Eulalie FONTANGES/);
            assert.ok(!md.includes('SECRÈTE')); assert.ok(!md.includes('Octave'), 'enfant vivant masqué'); assert.match(md, /Personne vivante/);
        });
        await t('page : GEDCOM « avec ses parents, conjoints et enfants », choix montrés seulement pour ce format', async () => {
            await openDialog();
            await p.click('dialog.ui-export[open] .ui-export-fmt[data-fmt="md"]');
            assert.ok(await p.evaluate(() => document.querySelector('dialog.ui-export[open] [data-ui-field="scope"]').hidden), 'pas de portée pour le Markdown');
            const r = await download('ged', async () => { assert.ok(!(await p.evaluate(() => document.querySelector('dialog.ui-export[open] [data-ui-field="scope"]').hidden))); await p.selectOption('dialog.ui-export[open] [data-ui-fsel="scope"]', 'famille'); await p.selectOption('dialog.ui-export[open] [data-ui-fsel="privacy"]', 'show'); });
            const g = r.buf.toString('utf8'); assert.match(r.name, /\.ged$/); assert.match(g, /^0 HEAD/);
            assert.deepEqual(indis(g), ['Anselme VERDALIN', 'Clémence ROUVENAC', 'Eulalie FONTANGES', 'Hippolyte VERDALIN', 'Octave VERDALIN']);
        });
        await t('page : 📦 dossier complet (.zip) : fiche.html avec l’image, fiche.md, fiche.json, evenements.csv, sources.txt, fiche.ged, medias/, LISEZ-MOI.txt', async () => {
            await openDialog();
            const r = await download('zip');
            const z = await p.evaluate(async b64 => { const u8 = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); const zz = await window.LCNDA_SHEET.unzip(u8.buffer); const names = zz.names;
                const txt = async n => new TextDecoder().decode(await zz.read(n)); return {names, html: await txt('fiche.html'), ged: await txt('fiche.ged'), readme: await txt('LISEZ-MOI.txt')}; }, r.buf.toString('base64'));
            for (const n of ['fiche.html', 'fiche.md', 'fiche.json', 'evenements.csv', 'sources.txt', 'fiche.ged', 'LISEZ-MOI.txt']) assert.ok(z.names.includes(n), `${n} dans ${z.names}`);
            const img = z.names.find(n => /^medias\/portrait-d-anselme\.png$/.test(n)); assert.ok(img, 'le portrait dans medias/ ' + z.names);
            assert.ok(z.html.includes(`src="${img}"`), 'la page montre l’image du dossier'); assert.match(z.ged, /^0 HEAD/); assert.match(z.readme, /fiche\.html/);
            assert.ok(!z.html.includes('SECRÈTE'));
        });
        await t('mode consultation : la fenêtre n’a ni GEDCOM ni dossier complet, et les proches vivants sont toujours masqués', async () => {
            await p.evaluate(() => document.body.classList.add('is-kiosk'));
            await openDialog();
            const fm = await p.$$eval('dialog.ui-export[open] .ui-export-fmt', x => x.map(b => b.dataset.fmt));
            assert.ok(!fm.includes('ged') && !fm.includes('zip') && fm.includes('md'));
            assert.equal(await p.$('dialog.ui-export[open] [data-ui-fsel="privacy"]'), null, 'pas de choix : masqués');
            const md = (await download('md')).buf.toString('utf8'); assert.ok(!md.includes('Octave'));
            await p.evaluate(() => document.body.classList.remove('is-kiosk'));
        });
        await t('largeur de téléphone : la fenêtre tient sans défilement horizontal', async () => {
            await p.setViewportSize({width: 375, height: 760}); await openDialog();
            const r = await p.evaluate(() => { const d = document.querySelector('dialog.ui-export[open]'); return {w: d.getBoundingClientRect().width, sw: document.documentElement.scrollWidth}; });
            assert.ok(r.w <= 375 && r.sw <= 380, JSON.stringify(r));
            await p.keyboard.press('Escape'); await p.setViewportSize({width: 1280, height: 900});
        });
        await t('aucune erreur JavaScript', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true});
    }
    console.log(fails ? `${fails} essai(s) en échec sur ${passed + fails}` : `Les exports de la fiche marchent (${passed} essais).`);
    process.exit(fails ? 1 : 0);
})();
