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

    /* ═════════ ⚙ « Choisir ce qu'on prend » (dans Node) ═════════ */
    const ALL = F.PARTS.map(x => x[0]);
    const pickOf = (on = {}, more = {}) => ({on, order: ALL, ev: {tags: null, from: null, to: null}, media: {images: 'auto', size: 'm'}, ...more});
    await t('⚙ sans rien choisir (ou un choix « comme d’habitude ») : la sortie est exactement celle d’avant', async () => {
        for (const privacy of ['hide', 'show']) {
            const a = F.buildModel(DETAIL, {privacy}), b = F.buildModel(DETAIL, {privacy, pick: pickOf({identity: true, 'family.parents': true, photo: false})}); b.exported = a.exported;
            assert.ok(F.pickIsDefault(pickOf({identity: true})), 'choix par défaut reconnu');
            assert.equal(F.toMarkdown(b), F.toMarkdown(a)); assert.equal(F.toHtml(b), F.toHtml(a)); assert.equal(F.toLatex(b), F.toLatex(a)); assert.equal(F.toJson(b, DETAIL), F.toJson(a, DETAIL));
        }
    });
    await t('⚙ « Sources » et « Médias » décochés : absents du HTML, du Markdown et du JSON ; le reste est là', async () => {
        const mm = F.buildModel(DETAIL, {privacy: 'hide', pick: pickOf({sources: false, media: false})});
        const md = F.toMarkdown(mm), html = F.toHtml(mm), j = JSON.parse(F.toJson(mm, DETAIL));
        for (const x of [md, html, JSON.stringify(j)]) { assert.ok(!x.includes('Registre de Montbrisac') && !x.includes('Recensement 1886'), 'sans les sources'); assert.ok(!x.includes('Portrait'), 'sans les médias'); }
        assert.ok(!/## Sources|## Médias/.test(md)); assert.ok(!/<h2>Sources|<h2>Médias/.test(html)); assert.ok(!('sources' in j.fiche) && !('media' in j.fiche), 'pas même vides dans le JSON');
        assert.match(md, /## Événements/); assert.match(html, /<h2>Notes<\/h2>/); assert.ok(j.fiche.events.length);
    });
    await t('⚙ période et sortes d’événements : le CSV ne garde que les naissances et mariages de 1850 à 1880', async () => {
        const mm = F.buildModel(DETAIL, {privacy: 'hide', pick: pickOf({}, {ev: {tags: ['BIRT', 'MARR', 'DEAT'], from: 1850, to: 1880}})});
        const rows = F.eventRows(mm); assert.deepEqual(rows.slice(1).map(r => r[0]), ['Naissance', 'Mariage']);
        assert.equal(F.toCsv(rows).split('\r\n').length, 3);
    });
    await t('⚙ l’ordre choisi et les parties « en plus » (chronologie, métiers, lieux, arbre) ; HTML, Markdown, LaTeX', async () => {
        const order = ['events', 'identity', ...ALL.filter(k => !['events', 'identity'].includes(k))];
        const mm = F.buildModel(DETAIL, {privacy: 'show', pick: pickOf({chronology: true, occupations: true, places: true, tree: true}, {order})});
        const md = F.toMarkdown(mm); assert.ok(md.indexOf('## Événements') < md.indexOf('## Identité'), 'événements avant identité');
        assert.match(md, /## Chronologie[\s\S]*\*\*1851\*\* — Naissance — Montbrisac, Cher \(0 ans\)/); assert.match(md, /## Métiers\n\n- Tonnelier & fils\\_\{1\} \(1880\)/); assert.match(md, /## Lieux/); assert.match(md, /## Arbre/);
        assert.match(F.toHtml(mm), /<h2>Chronologie<\/h2>/); assert.match(F.toLatex(mm), /\\section\*\{Métiers\}/);
    });
    await t('🔒 vie privée d’abord : avec toutes les parties (arbre, enquêtes…), l’enfant vivant et la fiche confidentielle restent masqués', async () => {
        const on = Object.fromEntries(ALL.map(k => [k, true]));
        const D2 = {...DETAIL, investigations: [{title: 'Où vit Octave VERDALIN ?', status: 'open'}], census: [{year: 1886, occupation: 'Tonnelier', place_name: 'Montbrisac'}]};
        const mm = F.buildModel(D2, {privacy: 'hide', pick: pickOf(on, {order: [...ALL].reverse()})});
        for (const x of [F.toMarkdown(mm), F.toHtml(mm), F.toLatex(mm), F.toJson(mm, D2)]) { assert.ok(!x.includes('Octave'), 'enfant vivant masqué'); assert.ok(!x.includes('Rosine'), 'fiche confidentielle masquée'); assert.ok(!x.includes('SECRÈTE')); }
        assert.match(F.toMarkdown(mm), /Où vit Personne vivante \?/);
    });
    await t('📤 la fenêtre commune : HTML → Markdown (titres, listes, tableaux, liens http seulement) et LaTeX, XHTML sans rien d’actif', async () => {
        const md = F.htmlToMd('<h1>Rapport DURAND</h1><p>Un <b>gras</b> et 2*3</p><ul><li>un</li><li>deux</li></ul><table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>x|y</td></tr></table><a href="javascript:alert(1)">mal</a><a href="https://exemple.org">bon</a><script>alert(1)</script>');
        assert.match(md, /^# Rapport DURAND/); assert.match(md, /\*\*gras\*\* et 2\\\*3/); assert.match(md, /- un\n- deux/); assert.match(md, /\| A \| B \|\n\| --- \| --- \|\n\| 1 \| x\\\|y \|/);
        assert.ok(!md.includes('javascript') && !md.includes('alert')); assert.match(md, /\[bon\]\(https:\/\/exemple\.org\)/);
        const tex = F.mdToLatex(md, 'Rapport'); assert.match(tex, /\\textbf\{gras\} et 2\*3/); assert.match(tex, /\\begin\{itemize\}/); assert.ok(!/[^\\]&/.test(tex.replace(/\\&/g, '')));
        const x = F.toXhtml('<p>a&nbsp;b<br><img src="a.png" onerror="alert(1)"></p><script>alert(2)</script>'); assert.equal(x, '<p>a&#160;b<br/><img src="a.png"/></p>');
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
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            await p.click('.person-hero [data-pa-export-menu]'); await p.waitForSelector('.ui-actmenu');
            const items = await p.$$eval('.ui-actmenu button', x => x.map(y => y.textContent.replace(/\s+/g, ' ').trim()));
            await p.locator('.ui-actmenu button', {hasText: 'Tous les formats'}).click(); await p.waitForSelector('dialog.ui-export[open]');
            return items;
        };
        const download = async (fmt, setup = null) => {
            await p.click(`dialog.ui-export[open] .ui-export-fmt[data-fmt="${fmt}"]`); if (setup) await setup();
            const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 20000}), p.click('dialog.ui-export[open] [data-ui-go]')]).catch(async e => { console.log('DBG', JSON.stringify(await p.evaluate(() => [document.querySelector('[data-ui-err]')?.textContent, [...document.querySelectorAll('.toast')].map(x => x.textContent).join('|'), [...document.querySelectorAll('dialog[open]')].map(d => d.className).join(',')]))); throw e; });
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
        /* ═════════ ⚙ et 📤 dans la page ═════════ */
        const X = 'dialog.ui-export[open]';
        const closeAll = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        await t('page : « ⚙ Choisir ce qu’on prend » fermé au départ ; sans rien choisir, le Markdown est celui d’avant', async () => {
            await p.evaluate(() => { localStorage.removeItem('lcnda-export-choix-fiche-personne'); }); await closeAll();
            await openDialog();
            assert.equal(await p.$eval(`${X} details.ui-xp`, d => d.open), false, 'fermé');
            assert.match(await p.$eval(`${X} details.ui-xp summary`, s => s.textContent), /Choisir ce qu’on prend.*facultatif/);
            const r = await download('md', () => p.selectOption(`${X} [data-ui-fsel="privacy"]`, 'show'));
            const ref = await p.evaluate(() => { const F = window.LCNDA_FICHE_EXPORTS, d = window.LCNDA_APP.state.currentPerson; return F.toMarkdown(F.buildModel(d, {privacy: 'show'})); });
            assert.equal(r.buf.toString('utf8').replace(/le \d\d\/\d\d\/\d{4}/g, ''), ref.replace(/le \d\d\/\d\d\/\d{4}/g, ''));
        });
        await t('page : « Sources » et « Médias » décochés → absents du HTML, du Markdown et du JSON ; le choix est retenu', async () => {
            await openDialog();
            await p.click(`${X} details.ui-xp summary`);
            await p.uncheck(`${X} [data-xp-on="sources"]`); await p.uncheck(`${X} [data-xp-on="media"]`);
            assert.match(await p.textContent(`${X} [data-xp-sum]`), /sur/);
            const html = (await download('html')).buf.toString('utf8');
            assert.ok(!/<h2>Médias/.test(html) && !html.includes('Portrait d’Anselme'), 'html sans médias'); assert.ok(!/<h2>Sources/.test(html)); assert.match(html, /<h2>Événements/);
            await openDialog();
            assert.equal(await p.isChecked(`${X} [data-xp-on="sources"]`), false, 'retenu'); assert.equal(await p.isChecked(`${X} [data-xp-on="media"]`), false);
            const md = (await download('md')).buf.toString('utf8'); assert.ok(!/## Médias|## Sources/.test(md)); assert.match(md, /## Événements/);
            await openDialog(); const j = JSON.parse((await download('json')).buf.toString('utf8'));
            assert.ok(!('media' in j.fiche) && !('sources' in j.fiche));
            const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('lcnda-export-choix-fiche-personne')));
            assert.equal(saved.on.sources, false);
        });
        await t('page : la période et les sortes d’événements filtrent le CSV ; pour le CSV, seules ces cases sont montrées', async () => {
            await openDialog(); await p.click(`${X} .ui-export-fmt[data-fmt="csv"]`);
            await p.click(`${X} details.ui-xp summary`);
            assert.ok(await p.$eval(`${X} [data-xp-list]`, l => l.hidden), 'pas de parties pour un CSV'); assert.ok(!(await p.$eval(`${X} [data-xp-ev]`, l => l.hidden)));
            await p.evaluate(() => document.querySelectorAll('dialog.ui-export[open] [data-xp-tag]').forEach(i => { i.checked = i.dataset.xpTag === 'DEAT' || i.dataset.xpTag === 'BIRT'; i.dispatchEvent(new Event('change', {bubbles: true})); }));
            await p.fill(`${X} [data-xp-from]`, '1900');
            const csv = (await download('csv')).buf.toString('utf8').replace(/^﻿/, '').split('\r\n');
            assert.equal(csv.length, 2, csv.join(' / ')); assert.match(csv[1], /^Décès;1921/);
        });
        await t('page : « Comme la fiche affichée » prend les blocs visibles, dans l’ordre de la fiche ; ↺ Tout revient au départ', async () => {
            await p.evaluate(id => { const A = window.LCNDA_APP; const s = A.personBlockSettings(id); A.savePersonBlockSettings({...s, hidden: [...s.hidden, 'notes'], order: ['sources', ...s.order.filter(k => k !== 'sources')]}, id); }, ID.me);
            await openDialog(); await p.click(`${X} .ui-export-fmt[data-fmt="md"]`); await p.click(`${X} details.ui-xp summary`);
            await p.click(`${X} [data-xp-shown]`);
            assert.equal(await p.isChecked(`${X} [data-xp-on="notes"]`), false, 'notes cachées sur la fiche');
            assert.equal(await p.isChecked(`${X} [data-xp-on="sources"]`), true);
            const order = await p.$$eval(`${X} [data-xp-key]`, l => l.map(x => x.dataset.xpKey)); assert.equal(order[0], 'sources', order.join());
            const md = (await download('md')).buf.toString('utf8'); assert.ok(!/## Notes/.test(md)); assert.ok(md.indexOf('## Sources') < md.indexOf('## Identité') || !md.includes('## Identité'), 'sources en tête');
            await openDialog(); await p.click(`${X} details.ui-xp summary`); await p.click(`${X} [data-xp-reset]`);
            assert.equal(await p.isChecked(`${X} [data-xp-on="media"]`), true); assert.match(await p.textContent(`${X} [data-xp-sum]`), /tout/);
            assert.equal(await p.evaluate(() => localStorage.getItem('lcnda-export-choix-fiche-personne')), null, 'choix oublié');
            await p.evaluate(id => { localStorage.removeItem(`genealogie-person-blocks-${id}`); }, ID.me); await closeAll();
        });
        await t('page : 🔒 un proche vivant caché le reste quel que soit le choix (toutes les parties, arbre compris)', async () => {
            await openDialog(); await p.click(`${X} .ui-export-fmt[data-fmt="md"]`); await p.click(`${X} details.ui-xp summary`); await p.click(`${X} [data-xp-all]`);
            const md = (await download('md', () => p.selectOption(`${X} [data-ui-fsel="privacy"]`, 'hide'))).buf.toString('utf8');
            assert.match(md, /## Arbre/); assert.ok(!md.includes('Octave'), 'enfant vivant caché'); assert.match(md, /Personne vivante/);
            await p.evaluate(() => localStorage.removeItem('lcnda-export-choix-fiche-personne'));
        });
        await p.waitForFunction(() => { const L = window.LCNDA_EXT?.sendTargets || []; return ['textdoc', 'keynote', 'sheet'].every(k => L.find(t => t.key === k)?.ready()); }, null, {timeout: 30000});
        const sendTo = async (tool, sel) => {
            await closeAll(); await openDialog();
            await p.selectOption(`${X} [data-ui-fsel="privacy"]`, 'hide');
            await p.click(`${X} [data-xp-tool="${tool}"]`);
            await p.waitForSelector(sel, {timeout: 20000}).catch(async e => { console.log('DBG2', errs, await p.evaluate(() => [[...document.querySelectorAll('.toast')].map(x => x.textContent).join('|'), [...document.querySelectorAll('dialog[open]')].map(d => d.className).join(',')])); throw e; }); await p.waitForTimeout(400);
            return p.$eval(sel, d => d.textContent + ' ' + [...d.querySelectorAll('input, textarea')].map(i => i.value).join(' '));
        };
        await t('page : 📤 les cartes des outils, et l’envoi vers le Traitement de texte, le Tableur et la Présentation ouvre l’outil avec la fiche', async () => {
            await openDialog();
            const cards = await p.$$eval(`${X} [data-xp-tool]`, l => l.map(b => b.dataset.xpTool));
            for (const k of ['textdoc', 'keynote', 'sheet', 'other']) assert.ok(cards.includes(k), `${k} dans ${cards}`);
            assert.match(await p.textContent(`${X} .ui-xp-send`), /Ou l’envoyer dans un outil de l’app/);
            const wp = await sendTo('textdoc', 'dialog.wp-dlg[open]'); assert.match(wp, /Anselme VERDALIN/); assert.ok(!wp.includes('Octave'), 'privacy');
            const xl = await sendTo('sheet', '.xl-dlg[open]'); assert.match(xl, /Événement|Naissance/);
            const kn = await sendTo('keynote', '.kn-dlg[open]'); assert.match(kn, /Anselme VERDALIN/);
            await closeAll();
        });
        await t('390 px en mode sombre : la fenêtre, le repli ouvert et les cartes tiennent, au clavier aussi', async () => {
            await p.setViewportSize({width: 390, height: 800}); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            await openDialog(); await p.click(`${X} .ui-export-fmt[data-fmt="html"]`); await p.focus(`${X} details.ui-xp summary`); await p.keyboard.press('Enter');
            assert.ok(await p.$eval(`${X} details.ui-xp`, d => d.open), 'ouvert au clavier');
            await p.focus(`${X} [data-xp-key="bio"] [data-xp-down]`);
            console.log('DBG3', JSON.stringify(await p.evaluate(() => [document.activeElement?.outerHTML?.slice(0, 160), document.activeElement?.offsetParent ? 'vis' : 'hid'])));
            await p.keyboard.press('Enter');
            const ord = await p.$$eval(`${X} [data-xp-key]`, l => l.map(x => x.dataset.xpKey)); assert.ok(ord.indexOf('bio') > ord.indexOf('events'), '↓ au clavier ' + ord.join());
            assert.equal(await p.evaluate(() => document.activeElement?.closest('[data-xp-key]')?.dataset.xpKey), 'bio', 'le focus suit la partie');
            const r = await p.evaluate(() => { const d = document.querySelector('dialog.ui-export[open]'); const c = d.querySelector('.ui-xp-card'); return {w: d.getBoundingClientRect().width, sw: document.documentElement.scrollWidth, dw: d.scrollWidth, cw: d.clientWidth, bg: getComputedStyle(d.querySelector('.ui-xp')).backgroundColor, card: c ? c.getBoundingClientRect().right : 0}; });
            assert.ok(r.w <= 390 && r.sw <= 392 && r.dw <= r.cw + 1 && r.card <= 390, JSON.stringify(r));
            assert.notEqual(r.bg, 'rgb(255, 255, 255)', 'fond sombre');
            if (process.env.SHOT) await p.screenshot({path: process.env.SHOT + '-390-sombre.png', fullPage: false});
            await p.keyboard.press('Escape'); await p.evaluate(() => { document.documentElement.removeAttribute('data-theme'); localStorage.removeItem('lcnda-export-choix-fiche-personne'); }); await p.setViewportSize({width: 1280, height: 900});
        });
        await t('aucune erreur JavaScript', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true});
    }
    console.log(fails ? `${fails} essai(s) en échec sur ${passed + fails}` : `Les exports de la fiche marchent (${passed} essais).`);
    process.exit(fails ? 1 : 0);
})();
