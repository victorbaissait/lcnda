#!/usr/bin/env node
/* 🧩 Champs des blocs, lot I (assets/js/heritage-champs-plus-i.js, lib/champs_plus_i.php) :
 *  🤖 Calculé par l'app : 6 calculs en plus (complétude de l'ascendance, descendants par génération, enfants laissés à son décès,
 *  veuvages et remariages, la famille cette année-là, le foyer à une date) ; réglages : 🎉 date d'une fête, 🔢 chiffres romains (date,
 *  nombre), 🔔 tournures anciennes de l'heure, ✂ extrait d'un son ou d'une vidéo (média de l'app, médias), 🌳 quartiers (mini-arbre sur
 *  4 générations) ; 📦 6 tout faits (nourrice, captivité, accident du travail, mandat local, coupure de presse, testament). Aucune sorte neuve.
 *  1. Serveur : réglages rangés seulement s'ils servent ; _said et _clips gardés seulement pour les champs réglés ; calculs acceptés.
 *  2. Navigateur : registre, palette et tout faits ; fonctions (chiffres romains, heures anciennes, extraits) ; l'Éditeur (réglages montrés
 *     avec leur calcul) ; « Remplir » (fête → vraie date, XIV → 14, « 3 heures de relevée » → 15 h, extraits) ; l'affichage des calculs sur
 *     une famille inventée ; consultation (kiosque : jamais une personne vivante) ; 390 px clair et sombre ; aucune erreur JavaScript.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-champs-plus-i.js */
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

const FIELDS = [
    {key: 'quand', type: 'date', label: 'Quand'},
    {key: 'asc', type: 'auto', label: 'Ascendance', calc: 'anccompl', gens: 4},
    {key: 'desc', type: 'auto', label: 'Descendance', calc: 'descgen', gens: 4},
    {key: 'orph', type: 'auto', label: 'Enfants laissés', calc: 'orphans'},
    {key: 'veuf', type: 'auto', label: 'Veuvages', calc: 'widow'},
    {key: 'y70', type: 'auto', label: 'En 1870', calc: 'yearfam', year: 1870},
    {key: 'ybl', type: 'auto', label: 'L’année du bloc', calc: 'yearfam'},
    {key: 'foy', type: 'auto', label: 'Foyer 1876', calc: 'household', year: 1876},
    {key: 'foy2', type: 'auto', label: 'Foyer 1888', calc: 'household', year: 1888},
    {key: 'quart', type: 'auto', label: 'Quartiers', calc: 'tree3', quarters: true},
    {key: 'dfe', type: 'date', label: 'Date de l’acte', feast: true, roman: true},
    {key: 'nro', type: 'number', label: 'Folio', roman: true},
    {key: 'tim', type: 'time', label: 'Heure de naissance', oldTime: true},
    {key: 'son', type: 'mediapick', label: 'Chanson', clip: true},
    {key: 'vid', type: 'media', label: 'Film', clip: true},
];
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-champsI-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    fs.writeFileSync(path.join(tmp, 'media', 'chant.ogg'), Buffer.alloc(16)); fs.writeFileSync(path.join(tmp, 'media', 'film.webm'), Buffer.alloc(16)); fs.writeFileSync(path.join(tmp, 'media', 'img.png'), PNG);
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    /* Pierre MAZAUD (4 avril 1840 – 12 mars 1890) : fils de Jean MAZAUD et Catherine VALOMBRE ; grands-parents paternels Étienne MAZAUD et
       Marguerite DURAND ; arrière-grand-père Jacques MAZAUD. Marié 1) le 10 juin 1865 à Marie DURAND (1845 – 3 février 1870) : Jean (1866),
       Louise (1868-1869) ; 2) le 15 avril 1872 à Anne LACOMBE (1850-1920) : Paul (1877), Sophie (1880). Paul → Louis (1900) → Claire (1960, vivante).
       Recensement de 1876 : Pierre, Anne, Jean et Rose VALOMBRE (domestique, sans fiche). Domicile en 1874 : rue de la Barrière, Tulle. */
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$P = function ($f, $l, $g, $st) use ($pdo) { $pdo->prepare('INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,?)')->execute([$f, $l, $g, $st]); return (int) $pdo->lastInsertId(); };
$ids = ['jacques' => $P('Jacques', 'MAZAUD', 'male', 'deceased'), 'etienne' => $P('Étienne', 'MAZAUD', 'male', 'deceased'), 'marg' => $P('Marguerite', 'DURAND', 'female', 'deceased'),
    'jean' => $P('Jean', 'MAZAUD', 'male', 'deceased'), 'cath' => $P('Catherine', 'VALOMBRE', 'female', 'deceased'), 'me' => $P('Pierre', 'MAZAUD', 'male', 'deceased'), 'antoine' => $P('Antoine', 'MAZAUD', 'male', 'deceased'),
    'marie' => $P('Marie', 'DURAND', 'female', 'deceased'), 'anne' => $P('Anne', 'LACOMBE', 'female', 'deceased'), 'jean2' => $P('Jean', 'MAZAUD', 'male', 'unknown'), 'louise' => $P('Louise', 'MAZAUD', 'female', 'deceased'),
    'paul' => $P('Paul', 'MAZAUD', 'male', 'unknown'), 'sophie' => $P('Sophie', 'MAZAUD', 'female', 'unknown'), 'louis' => $P('Louis', 'MAZAUD', 'male', 'unknown'), 'claire' => $P('Claire', 'MAZAUD', 'female', 'living')];
$et = function ($tag, $label, $scope = 'person') use ($pdo) { $id = $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' AND scope='$scope' LIMIT 1")->fetchColumn();
    if (!$id) { $pdo->prepare('INSERT INTO event_types(scope,slug,label,gedcom_tag) VALUES(?,?,?,?)')->execute([$scope, strtolower($tag) . '_essai', $label, $tag]); $id = $pdo->lastInsertId(); } return (int) $id; };
$birt = $et('BIRT', 'Naissance'); $deat = $et('DEAT', 'Décès'); $resi = $et('RESI', 'Domicile'); $marr = $et('MARR', 'Mariage', 'family');
$E = function ($pid, $type, $date, $year) use ($pdo) { $pdo->prepare("INSERT INTO events(scope, person_id, event_type_id, date_text, year) VALUES('person',?,?,?,?)")->execute([$pid, $type, $date, $year]); };
foreach (['jacques' => 1755, 'etienne' => 1785, 'marg' => 1788, 'jean' => 1810, 'cath' => 1815, 'antoine' => 1842, 'marie' => 1845, 'anne' => 1850, 'louise' => 1868, 'louis' => 1900, 'claire' => 1960] as $k => $y) { $E($ids[$k], $birt, (string) $y, $y); }
foreach (['jacques' => 1820, 'etienne' => 1850, 'marg' => 1860, 'jean' => 1875, 'cath' => 1880, 'louise' => 1869, 'anne' => 1920] as $k => $y) { $E($ids[$k], $deat, (string) $y, $y); }
$E($ids['me'], $birt, '4 avril 1840', 1840); $E($ids['me'], $deat, '12 mars 1890', 1890); $E($ids['marie'], $deat, '3 février 1870', 1870);
$E($ids['jean2'], $birt, '2 mai 1866', 1866); $E($ids['paul'], $birt, '20 juillet 1877', 1877); $E($ids['sophie'], $birt, '8 septembre 1880', 1880);
$pdo->prepare("INSERT INTO places(name) VALUES('Tulle')")->execute(); $tulle = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO events(scope, person_id, event_type_id, date_text, year, place_id, description) VALUES('person',?,?,?,?,?,?)")->execute([$ids['me'], $resi, '1874', 1874, $tulle, 'rue de la Barrière']);
$fam = function ($a, $b, array $kids, $mdate = null, $my = null) use ($pdo, $marr) { $pdo->prepare('INSERT INTO families(partner1_id, partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $pdo->lastInsertId();
    foreach ($kids as $k) { $pdo->prepare('INSERT INTO family_children(family_id, child_id) VALUES(?,?)')->execute([$f, $k]); }
    if ($mdate) { $pdo->prepare("INSERT INTO events(scope, family_id, event_type_id, date_text, year) VALUES('family',?,?,?,?)")->execute([$f, $marr, $mdate, $my]); } return $f; };
$fam($ids['jacques'], null, [$ids['etienne']]); $fam($ids['etienne'], $ids['marg'], [$ids['jean']]); $fam($ids['jean'], $ids['cath'], [$ids['me'], $ids['antoine']]);
$fam($ids['me'], $ids['marie'], [$ids['jean2'], $ids['louise']], '10 juin 1865', 1865); $fam($ids['me'], $ids['anne'], [$ids['paul'], $ids['sophie']], '15 avril 1872', 1872);
$fam($ids['paul'], null, [$ids['louis']]); $fam($ids['louis'], null, [$ids['claire']]);
$pdo->prepare("INSERT INTO census_records(year, address, place_id) VALUES(1876, 'rue de la Barrière', ?)")->execute([$tulle]); $cr = (int) $pdo->lastInsertId();
$CM = function ($pid, $name, $pos, $age, $prim = 0) use ($pdo, $cr) { $pdo->prepare('INSERT INTO census_members(census_id, person_id, display_name, household_position, age_text, is_primary) VALUES(?,?,?,?,?,?)')->execute([$cr, $pid, $name, $pos, $age, $prim]); };
$CM($ids['me'], '', 'chef', '36', 1); $CM($ids['anne'], '', 'épouse', '26'); $CM($ids['jean2'], '', 'fils', '10'); $CM(null, 'Rose VALOMBRE', 'domestique', '18');
$pdo->prepare("INSERT INTO media(title, media_type, filename) VALUES('Chanson de Pierre', 'audio', 'chant.ogg')")->execute(); $ids['chant'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO media(title, media_type, filename) VALUES('Film de la noce', 'video', 'film.webm')")->execute(); $ids['film'] = (int) $pdo->lastInsertId();
echo json_encode($ids, JSON_UNESCAPED_UNICODE);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/claire/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-12'})); else fs.rmSync(kioskFile, {force: true}); };

    /* ═════════ 1. serveur ═════════ */
    let DEF = 0;
    await t('serveur : réglages rangés seulement s’ils servent ; _said et _clips gardés seulement pour les champs réglés ; les 6 calculs acceptés, aucune sorte neuve', async () => {
        const junk = [{key: 'j1', type: 'auto', label: 'Mauvais 1', calc: 'yearfam', gens: 5, quarters: true}, {key: 'j2', type: 'auto', label: 'Mauvais 2', calc: 'anccompl', year: 1870, gens: 99},
            {key: 'j3', type: 'auto', label: 'Mauvais 3', calc: 'namevars', quarters: true}, {key: 'j4', type: 'text', label: 'Texte', clip: true, roman: true, feast: true}, {key: 'j5', type: 'date', label: 'Date nue'},
            {key: 'j6', type: 'auto', label: 'Mauvais 6', calc: 'household', year: 99999}];
        const out = JSON.parse(php(String.raw`
$fields = json_decode(<<<'J'
${JSON.stringify([...FIELDS, ...junk])}
J, true);
$d = save_custom_block_def($pdo, ['name' => 'Carnet de Pierre', 'icon' => '🧩', 'display' => 'always', 'repeatable' => 1, 'fields' => $fields]);
$def = array_values(array_filter(custom_blocks_defs($pdo), fn($x) => (int) $x['id'] === (int) $d['id']))[0];
$raw = json_decode(<<<'J'
${JSON.stringify({quand: '20 juillet 1877', dfe: '12 novembre 1750', nro: '14', tim: '15:00', j4: 'x', j5: '1750',
        _said: {dfe: 'lendemain de la Saint-Martin MDCCL', tim: '3 heures de relevée', j4: 'non', j5: 'non', quand: 'non'}, _clips: {son: {s: 5, e: 12}, vid: {s: 60, e: 0}, j4: {s: 1, e: 2}}})}
J, true);
$id = save_custom_block_entry($pdo, ['block_id' => $d['id'], 'person_id' => ${ID.me}, 'data' => $raw])['id'];
$bad = json_decode(<<<'J'
${JSON.stringify({_clips: {son: {s: 30, e: 10}, vid: {s: -5, e: 'x'}}, _said: {dfe: '\u0007'}})}
J, true);
$id2 = save_custom_block_entry($pdo, ['block_id' => $d['id'], 'person_id' => ${ID.me}, 'data' => $bad])['id'];
$s = $pdo->prepare('SELECT data_json FROM custom_block_entries WHERE id=?'); $s->execute([$id]); $v = json_decode($s->fetchColumn(), true); $s->execute([$id2]); $v2 = json_decode($s->fetchColumn(), true);
echo json_encode(['id' => $d['id'], 'fields' => $def['fields'], 'v' => $v, 'v2' => $v2, 'types' => custom_field_types(), 'calcs' => CUSTOM_AUTO_CALCS], JSON_UNESCAPED_UNICODE);`));
        DEF = out.id;
        const by = Object.fromEntries(out.fields.map(f => [f.key, f]));
        ['anccompl', 'descgen', 'orphans', 'widow', 'yearfam', 'household'].forEach(k => { assert.ok(out.calcs.includes(k), `calcul ${k} accepté`); assert.ok(!out.types.includes(k), `${k} : pas une sorte`); });
        ['roman', 'feast', 'oldTime', 'clip', 'quarters', 'clipping', 'will', 'nursing'].forEach(k => assert.ok(!out.types.includes(k), `${k} : pas une sorte`));
        assert.deepStrictEqual([by.asc.calc, by.asc.gens, by.desc.gens, by.y70.year, by.foy.year, by.quart.quarters], ['anccompl', 4, 4, 1870, 1876, true]);
        assert.ok(!('year' in by.ybl), 'pas d’année : la 1re date du bloc');
        assert.ok(!('gens' in by.j1) && !('quarters' in by.j1), 'générations et quartiers : pas pour « la famille cette année-là »');
        assert.ok(!('year' in by.j2) && by.j2.gens === 15, 'année : pas pour la complétude ; générations bornées à 15');
        assert.ok(!('quarters' in by.j3), 'quartiers : seulement le mini-arbre');
        assert.ok(!('year' in by.j6), 'année impossible refusée');
        assert.ok(!('clip' in by.j4) && !('roman' in by.j4) && !('feast' in by.j4), 'un texte n’a pas ces réglages');
        assert.ok(!('feast' in by.j5) && !('roman' in by.j5), 'date nue');
        assert.deepStrictEqual([by.dfe.feast, by.dfe.roman, by.nro.roman, by.tim.oldTime, by.son.clip, by.vid.clip], [true, true, true, true, true, true]);
        const v = out.v;
        assert.deepStrictEqual(v._said, {dfe: 'lendemain de la Saint-Martin MDCCL', tim: '3 heures de relevée'}, 'la mention écrite : seulement pour les champs réglés');
        assert.deepStrictEqual(v._clips, {son: {s: 5, e: 12}, vid: {s: 60, e: 0}}, 'les extraits : seulement les médias réglés');
        assert.strictEqual(v.nro, 14); assert.strictEqual(v.tim, '15:00'); assert.strictEqual(v.dfe, '12 novembre 1750');
        assert.ok(!out.v2._clips && !out.v2._said, 'fin avant le début, valeurs illisibles, caractère de contrôle : rien de gardé ' + JSON.stringify(out.v2));
        php(String.raw`$pdo->exec('DELETE FROM custom_block_entries');`);
    });

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const ready = q => q.waitForFunction(() => { const F = window.LCNDA_FIELDS, X = window.LCNDA_EXT; return window.LCNDA_APP?.state?.csrf && F?.get('date')?.cpi && F.get('time')?.cpi && F.get('number')?.cpi && F.get('mediapick')?.cpi && F.get('media')?.cpi && F.get('auto')?.cpi
        && X?.bpp?.cpi && X?.champsPlusI && X?.toutFaits && X?.feastDate && X?.maintenance?.block_editor && X?.openDialog && X?.blocModels && X?.blockTemplates; }, null, {timeout: 30000});
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        p.on('dialog', d => { errs.push('dialogue du navigateur : ' + d.message()); d.dismiss().catch(() => {}); });
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|media|MEDIA/.test(m.text())) console.log('  [console] ' + m.text().slice(0, 300)); });
        await p.goto(base); await ready(p);
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; d.close(); })).then(() => sleep(200));
        const openEditor = async id => { await closeDialogs(); if (await p.$('#workspace [data-be-cancel]')) { await p.click('#workspace [data-be-cancel]'); await sleep(400); } await p.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await p.waitForSelector('#workspace [data-h-be-edit], #workspace [data-h-be-new]', {timeout: 20000});
            if (id) { await p.click(`#workspace [data-h-be-edit="${id}"]`); await p.waitForSelector('#workspace [data-fp]', {timeout: 10000}); await sleep(300); } };
        const card = () => `#workspace section[data-cb-def="${DEF}"]`;
        const shown = async (q = p) => { await q.waitForSelector(card(), {timeout: 20000}); await q.waitForFunction(s => { const e = document.querySelector(s); e?.scrollIntoView({block: 'center'}); return e && !e.classList.contains('is-lazy'); }, card(), {timeout: 15000}); };
        const openFiche = async () => { await closeDialogs(); await p.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.me); await shown(); await sleep(500); };

        await t('registre, palette et tout faits : aucune sorte neuve ; 6 calculs sans doublon ; chiffres romains, heures anciennes, extraits ; 6 tout faits bien formés', async () => {
            const r = await p.evaluate(() => { const F = window.LCNDA_FIELDS, X = window.LCNDA_EXT, I = X.champsPlusI, NO = ['group', 'media', 'person_info', 'map', 'journey', 'widget', 'stat', 'auto', 'privnote'];
                return {all: F.types(), calcs: X.bpp.CALCS.map(c => c[0]),
                    rom: ['XIV', 'MDCCL', 'iiij', 'vj', 'iiijxx', 'IIII', 'MCMXIV', 'abc', ''].map(I.fromRoman), toR: [14, 1750, 1914, 0, 5000].map(I.toRoman),
                    rd: [I.romanDateIn('le XIV mai MDCCL'), I.romanDateIn('vers la mi-août MDCCL'), I.romanDateOut('14 mai 1750')],
                    ot: ['3 heures de relevée', 'trois heures et demie de relevée', 'à l’Angélus du soir', 'à minuit', 'midi et demi', 'onze heures du soir', 'deux heures de la nuit', '7 heures moins le quart du matin', '15h30', 'bonjour']
                        .map(s => { const x = I.oldTime(s); return x ? `${x.h}:${x.m}${x.approx ? '~' : ''}` : null; }),
                    sec: ['1:20', '80', '2 min 5', '1:02:03', 'x', ''].map(I.secOf),
                    feast: [I.dateIn({feast: true}, 'lendemain de la Saint-Martin 1750').v, I.dateIn({feast: true, roman: true}, 'Pâques MDCCCII').v, I.dateIn({feast: true}, '12 mai 1885').v, I.dateIn({}, 'Pâques 1802').v],
                    tf: I.MORE_TF.map(tf => { const f = X.toutFaits.build(tf); if (!f) return {id: tf.id, bad: 'null'};
                        return {id: tf.id, type: f.type, n: f.sub.length, labels: f.sub.map(s => s.label), types: f.sub.map(s => s.type), bad: f.sub.filter(s => NO.includes(s.type) || !F.get(s.type)).map(s => s.type).join(',')}; }),
                    tfIn: I.MORE_TF.every(x => X.toutFaits.TF.includes(x))};
            });
            ['anccompl', 'descgen', 'orphans', 'widow', 'yearfam', 'household', 'roman', 'feast', 'oldtime', 'clip', 'quarters', 'nursing', 'captivity', 'workaccident', 'office', 'clipping', 'will'].forEach(k => assert.ok(!r.all.includes(k), `${k} : pas une sorte`));
            ['anccompl', 'descgen', 'orphans', 'widow', 'yearfam', 'household', 'tree3', 'communic'].forEach(k => assert.ok(r.calcs.includes(k), `calcul ${k}`));
            assert.strictEqual(new Set(r.calcs).size, r.calcs.length, 'aucun calcul en double');
            assert.deepStrictEqual(r.rom, [14, 1750, 4, 6, 80, 4, 1914, 0, 0], 'chiffres romains, « iiij », « iiijxx »');
            assert.deepStrictEqual(r.toR, ['XIV', 'MDCCL', 'MCMXIV', '', '']);
            assert.deepStrictEqual(r.rd, ['le 14 mai 1750', 'vers la mi-août 1750', 'XIV mai MDCCL'], '« mi » n’est pas un nombre romain');
            assert.deepStrictEqual(r.ot, ['15:0', '15:30', '18:0~', '0:0', '12:30', '23:0', '2:0', '6:45', '15:30', null], 'heures anciennes');
            assert.deepStrictEqual(r.sec, [80, 80, 125, 3723, null, '']);
            assert.deepStrictEqual(r.feast, ['12 novembre 1750', '18 avril 1802', '12 mai 1885', 'Pâques 1802'], 'une fête → la vraie date ; sans le réglage, rien ne change');
            assert.ok(r.tfIn, 'les 6 tout faits dans le catalogue');
            r.tf.forEach(x => { assert.strictEqual(x.type, 'group', x.id); assert.ok(!x.bad, `${x.id} : ${x.bad}`); assert.ok(x.n >= 4 && x.n <= 12, `${x.id} : ${x.n} sous-champs`); });
            const tf = id => r.tf.find(x => x.id === id);
            assert.ok(tf('nursing').labels.includes('Nourrice') && tf('nursing').labels.includes('Salaire de la nourrice'), 'nourrice : le bloc « Enfant placé » repris : ' + tf('nursing').labels);
            assert.ok(tf('captivity').labels.includes('Situation') && tf('captivity').labels.includes('Fait prisonnier à'), 'captivité : le modèle « Prisonnier » repris : ' + tf('captivity').labels);
            assert.ok(tf('office').types.includes('titleq'), 'mandat : le champ « Titre, qualité, fonction » repris');
            assert.ok(tf('clipping').types.includes('url') && tf('clipping').types.includes('mediapick'));
            assert.ok(tf('will').labels.includes('Exécuteur testamentaire') && tf('will').labels.includes('Notaire'));

            await openEditor(DEF);
            for (const id of ['nursing', 'captivity', 'workaccident', 'office', 'clipping', 'will']) assert.ok(await p.$(`#workspace [data-fp-cat="toutfaits"] [data-be-add="tf:${id}"]`), `palette : tout fait ${id}`);
            const names = await p.$$eval('#workspace [data-fp] [data-be-add]', bs => bs.map(b => (b.dataset.beAdd.startsWith('tfu:') ? '' : b.textContent.replace(/\s+/g, ' ').trim())).filter(Boolean));
            assert.strictEqual(new Set(names).size, names.length, 'aucun bouton en double dans la palette : ' + names.filter((n, i) => names.indexOf(n) !== i));
            const row = k => `#workspace [data-be-i]:has([data-be="label"][value="${k}"])`;
            const hid = (k, r2) => p.$eval(`${row(k)} [data-fxi-row="${r2}"]`, e => e.hidden);
            assert.deepStrictEqual([await hid('Ascendance', 'gens'), await hid('Ascendance', 'year'), await hid('Ascendance', 'quarters')], [false, true, true], 'complétude : le nombre de générations');
            assert.deepStrictEqual([await hid('En 1870', 'gens'), await hid('En 1870', 'year'), await hid('Quartiers', 'quarters')], [true, false, false], 'année ; quartiers');
            assert.strictEqual(await p.$eval(`${row('En 1870')} [data-be="year"]`, e => e.value), '1870');
            assert.ok(await p.$(`${row('Quartiers')} [data-be="quarters"]:checked`));
            await p.selectOption(`${row('Ascendance')} [data-be="calc"]`, 'household');
            assert.deepStrictEqual([await hid('Ascendance', 'gens'), await hid('Ascendance', 'year')], [true, false], 'le réglage suit le calcul choisi');
            for (const [k, prop] of [['Date de l’acte', 'feast'], ['Date de l’acte', 'roman'], ['Folio', 'roman'], ['Heure de naissance', 'oldTime'], ['Chanson', 'clip'], ['Film', 'clip']]) assert.ok(await p.$(`${row(k)} [data-be="${prop}"]:checked`), `${k} : ${prop} coché`);
            assert.ok(!await p.$(`${row('Quand')} [data-be="feast"]:checked`), 'date nue : pas cochée');
            await p.click('#workspace [data-be-cancel]'); await sleep(300);
        });

        await t('« Remplir » : 🎉 la fête → la vraie date, 🔢 XIV → 14, 🔔 « 3 heures de relevée » → 15 h, ✂ extraits ; enregistré avec la mention écrite', async () => {
            await openFiche();
            await p.$eval(`${card()} [data-h-cb-edit="0"]`, b => b.click()); await p.waitForSelector('dialog[open] form [data-fx="dfe"]', {timeout: 10000});
            const D = k => `dialog[open] form [data-fx="${k}"]`;
            await p.fill(`${D('quand')} input[name="f_quand"]`, '20 juillet 1877');
            await p.fill(`${D('dfe')} input[name="f_dfe"]`, 'lendemain de la Saint-Martin MDCCL'); await sleep(300);
            assert.match(await p.textContent(`${D('dfe')} [data-fxi-dateout]`), /Sera enregistré : 12 novembre 1750/);
            await p.fill(`${D('nro')} input[name="f_nro"]`, 'XIV'); await sleep(300);
            assert.match(await p.textContent(`${D('nro')} [data-fxi-numout]`), /XIV \(14\)/);
            await p.fill(`${D('tim')} [data-fxi-saidt]`, '3 heures de relevée'); await sleep(200);
            assert.strictEqual(await p.$eval(`${D('tim')} input[name="f_tim"]`, e => e.value), '15:00', 'l’heure se met toute seule');
            assert.match(await p.$eval(`${D('tim')} .ui-hm-input`, e => e.value), /^15 h( 00)?$/, 'et la case visible le dit'); // (case texte « 14 h 30 » : app-saisies.js)
            assert.match(await p.textContent(`${D('tim')} [data-fxi-timeout]`), /15 h 00/);
            await p.fill(`${D('son')} [data-fxi-cs]`, '0:05'); await p.fill(`${D('son')} [data-fxi-ce]`, '0:12');
            await p.fill(`${D('vid')} [data-fxi-cs]`, '1:00');
            await p.click('dialog[open] .modal-actions button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('dialog[open] form [data-fx]'), null, {timeout: 10000});
            await sleep(800);
            const saved = JSON.parse(php(String.raw`echo $pdo->query('SELECT data_json FROM custom_block_entries ORDER BY id DESC LIMIT 1')->fetchColumn();`));
            assert.deepStrictEqual([saved.dfe, saved.nro, saved.tim, saved.quand], ['12 novembre 1750', 14, '15:00', '20 juillet 1877']);
            assert.deepStrictEqual(saved._said, {dfe: 'lendemain de la Saint-Martin MDCCL', tim: '3 heures de relevée'});
            assert.deepStrictEqual(saved._clips, {son: {s: 5, e: 12}, vid: {s: 60, e: 0}});
            // le son et la vidéo : posés côté serveur (les sélecteurs de médias ont leurs propres essais)
            php(String.raw`$id = (int) $pdo->query('SELECT id FROM custom_block_entries ORDER BY id DESC LIMIT 1')->fetchColumn(); $d = json_decode($pdo->query("SELECT data_json FROM custom_block_entries WHERE id=$id")->fetchColumn(), true);
$d['son'] = ['id' => ${ID.chant}, 'f' => 'chant.ogg', 't' => 'Chanson de Pierre', 'mt' => 'audio'];
$pdo->prepare('UPDATE custom_block_entries SET data_json=? WHERE id=?')->execute([json_encode($d, JSON_UNESCAPED_UNICODE), $id]);
try { $pdo->prepare("INSERT INTO family_collection_media(collection_type, collection_id, media_id, role, position) VALUES('custom_block_entry', ?, ?, 'vid', 0)")->execute([$id, ${ID.film}]); } catch (Throwable $e) { fwrite(STDERR, $e->getMessage()); exit(1); }`);
            // rouvrir : la mention reste tant que la date ne change pas
            await openFiche();
            await p.$eval(`${card()} [data-h-cb-edit]:not([data-h-cb-edit="0"])`, b => b.click()); await p.waitForSelector('dialog[open] form [data-fx="dfe"]', {timeout: 10000}); await sleep(300);
            assert.strictEqual(await p.$eval(`${D('dfe')} input[name="f_dfe"]`, e => e.value), '12 novembre 1750');
            assert.strictEqual(await p.$eval(`${D('son')} [data-fxi-cs]`, e => e.value), '0:05');
            await p.click('dialog[open] .modal-actions button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('dialog[open] form [data-fx]'), null, {timeout: 10000}); await sleep(800);
            const again = JSON.parse(php(String.raw`echo $pdo->query('SELECT data_json FROM custom_block_entries ORDER BY id DESC LIMIT 1')->fetchColumn();`));
            assert.deepStrictEqual(again._said, saved._said, 'enregistré de nouveau sans rien changer : la mention écrite reste');
            assert.deepStrictEqual(again._clips, saved._clips);
        });

        await t('l’affichage : complétude, descendants (nombres), enfants laissés, veuvages, l’année 1870 et celle du bloc, le foyer (recensement, probable), quartiers ; fête, romains, heure, extraits', async () => {
            await openFiche();
            await p.waitForFunction(s => { const e = document.querySelector(s); return e && /Ascendance connue/.test(e.textContent) && /descendants connus/.test(e.textContent) && /Quartiers connus/.test(e.textContent); }, card(), {timeout: 20000}).catch(() => {});
            const txt = await p.textContent(card());
            for (const re of [/Ascendance connue : 35,7 % sur 3 générations \(5 ancêtres sur 14 places\)/, /6 descendants connus sur 3 générations/,
                /À son décès \(12 mars 1890\) : 3 enfants en vie/, /\(1 mort avant\)/, /2 de moins de 15 ans : orphelins de père/, /Paul MAZAUD — 12 ans/, /Sophie MAZAUD — 9 ans/,
                /2 unions, 1 remariage/, /veuf ou veuve le 3 février 1870/, /remarié\(e\) 2 ans, 2 mois et 12 jours après/, /écart d’âge : 10 ans/, /le conjoint lui a survécu/,
                /En 1870, il ou elle avait environ 30 ans\./, /décès — Marie DURAND \(conjoint\)/, /En 1877, il ou elle avait environ 37 ans/, /naissance — Paul MAZAUD \(enfant\)/, /l’année de « Quand » dans ce bloc/,
                /Recensement de 1876/, /Sous le même toit : 4 personnes/, /Rose VALOMBRE/, /domestique/, /Foyer probable en 1888/, /Domicile noté : rue de la Barrière, Tulle \(1874\)/,
                /Quartiers connus : 1 sur 8/, /Jacques MAZAUD/,
                /12 novembre 1750 · XII novembre MDCCL/, /écrit : « lendemain de la Saint-Martin MDCCL »/, /XIV \(14\)/, /15 h 00/, /écrit : « 3 heures de relevée »/, /extrait de 0:05 à 0:12/, /extrait à partir de 1:00/])
                assert.ok(re.test(txt), re + ' :: ' + txt.slice(0, 4000));
            assert.ok(!/Claire/.test(txt), 'la descendance : des nombres, jamais un nom');
            const foy2 = await p.textContent(`${card()} [data-bpp-calc="household"]:last-of-type`).catch(() => '');
            const all2 = await p.$$eval(`${card()} [data-bpp-calc="household"]`, l => l.map(x => x.textContent));
            assert.ok(all2.some(x => /Foyer probable en 1888/.test(x) && /Anne LACOMBE/.test(x) && /Sophie MAZAUD/.test(x) && !/Jean MAZAUD \(fils\)/.test(x)), 'foyer probable : l’épouse, les enfants de moins de 21 ans ' + all2.join(' | ') + foy2);
            assert.strictEqual(await p.$$eval(`${card()} [data-bpp-calc="tree3"] .h-fxf-gen`, g => g.map(x => x.children.length).join(',')), '8,4,2,1', '4 générations : 8 quartiers');
            assert.match(await p.$eval(`${card()} audio[data-fxi-cs]`, e => e.getAttribute('src')), /chant\.ogg#t=5,12$/, 'le son : l’extrait');
            assert.match(await p.$eval(`${card()} video[data-fxi-cs]`, e => e.getAttribute('src')), /film\.webm#t=60$/, 'la vidéo : l’extrait');
            assert.ok(!await p.$(`${card()} input, ${card()} textarea`), 'aucune case dans l’affichage');
            const r = await p.evaluate(() => { const F = window.LCNDA_FIELDS, A = window.LCNDA_APP, b = A.state.currentPerson.heritage.custom_blocks.find(x => x.name === 'Carnet de Pierre'), e = b.entries[0];
                return Object.fromEntries(b.fields.map(f => [f.key, F.text(f, e.data[f.key], {entry: e, data: e.data, fields: b.fields, detail: A.state.currentPerson})])); });
            assert.strictEqual(r.dfe, '12 novembre 1750 (XII novembre MDCCL) (« lendemain de la Saint-Martin MDCCL »)');
            assert.strictEqual(r.nro, 'XIV (14)'); assert.strictEqual(r.tim, '15 h 00 (« 3 heures de relevée »)'); assert.strictEqual(r.son, 'Chanson de Pierre (extrait de 0:05 à 0:12)');
        });

        await t('consultation (kiosque) : jamais Claire (vivante) ; lecture seule', async () => {
            kioskOn(true);
            try {
                const c2 = await browser.newContext({viewport: {width: 1280, height: 900}}); const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message));
                await q.goto(base); await ready(q);
                assert.ok(await q.evaluate(() => document.body.classList.contains('is-kiosk')), 'kiosque');
                await q.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.me); await shown(q);
                await q.waitForFunction(s => /descendants connus/.test(document.querySelector(s)?.textContent || '') && /Quartiers connus/.test(document.querySelector(s)?.textContent || ''), card(), {timeout: 20000}).catch(() => {});
                const txt = await q.textContent(card());
                assert.match(txt, /6 descendants connus/); assert.match(txt, /Recensement de 1876/); assert.match(txt, /2 unions/);
                assert.ok(!/Claire/.test(txt), 'Claire (vivante) jamais nommée');
                assert.ok(!await q.$(`${card()} [data-h-cb-edit], ${card()} input, ${card()} select`), 'ni ✎ ni case');
                await c2.close();
            } finally { kioskOn(false); }
        });

        await t('390 px, clair et sombre : l’éditeur, « Remplir » et la fiche ne débordent pas', async () => {
            await ctx.close();
            for (const theme of ['light', 'dark']) {
                const c2 = await browser.newContext({viewport: {width: 390, height: 844}});
                const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message)); q.on('dialog', d => { errs.push('dialogue : ' + d.message()); d.dismiss().catch(() => {}); });
                await q.goto(base); await ready(q);
                await q.evaluate(th => { if (th === 'dark') { const d = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); d.preset = 'dark'; localStorage.setItem('genealogie-design', JSON.stringify(d)); window.LCNDA_APP.applyDesign?.(); document.documentElement.dataset.theme = 'dark'; } }, theme);
                const over = (sel) => q.evaluate(s => ({doc: document.documentElement.scrollWidth - window.innerWidth,
                    bad: [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 1 && !e.closest('.leaflet-container, .h-mini-map, .person-map-stage, datalist, .h-fxi-scroll'); }).slice(0, 5).map(e => (e.className?.baseVal ?? e.className ?? e.tagName) + '')}), sel);
                await q.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await q.waitForSelector(`#workspace [data-h-be-edit="${DEF}"]`, {timeout: 20000});
                await q.click(`#workspace [data-h-be-edit="${DEF}"]`); await q.waitForSelector('#workspace [data-fp]'); await sleep(500);
                await q.evaluate(() => document.querySelectorAll('#workspace .h-fx-beh').forEach(d => { d.open = true; }));
                let o = await over('#workspace .h-fp *, #workspace [data-be-fields] *, #workspace [data-be-preview] *');
                assert.ok(o.doc <= 1 && !o.bad.length, `${theme} éditeur : ${JSON.stringify(o)}`);
                await q.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.me); await q.waitForSelector(card(), {state: 'attached', timeout: 20000}); await sleep(600);
                await q.evaluate(() => document.querySelectorAll('#workspace .fsec.is-folded [data-fsec-fold]').forEach(b => b.click())); await sleep(500);
                await q.waitForFunction(s => { const e = document.querySelector(s); e?.scrollIntoView({block: 'center'}); return e && !e.classList.contains('is-lazy'); }, card(), {timeout: 15000});
                await q.waitForFunction(s => /Quartiers connus/.test(document.querySelector(s)?.textContent || '') && /Ascendance connue/.test(document.querySelector(s)?.textContent || ''), card(), {timeout: 20000}).catch(() => {});
                await q.evaluate(s => document.querySelectorAll(s + ' details').forEach(d => { d.open = true; }), card()); await sleep(300);
                o = await over(`${card()} *`); assert.ok(o.doc <= 1 && !o.bad.length, `${theme} fiche : ${JSON.stringify(o)}`);
                await q.$eval(`${card()} [data-h-cb-edit="0"]`, b => b.click()); await q.waitForSelector('dialog[open] form [data-fx="dfe"]'); await sleep(400);
                await q.fill('dialog[open] form [data-fx="dfe"] input[name="f_dfe"]', 'le lendemain de la Saint-Martin MDCCL'); await q.fill('dialog[open] form [data-fx="tim"] [data-fxi-saidt]', 'à l’Angélus du soir'); await sleep(300);
                o = await over('dialog[open] *'); assert.ok(o.doc <= 1 && !o.bad.length, `${theme} « Remplir » : ${JSON.stringify(o)}`);
                if (theme === 'dark') assert.strictEqual(await q.evaluate(() => document.documentElement.dataset.theme), 'dark');
                await c2.close();
            }
        });

        await t('aucune erreur JavaScript, jamais de dialogue du navigateur', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        await browser.close(); proc.kill();
        fs.rmSync(tmp, {recursive: true, force: true});
    }
    console.log(fails ? `\n${fails} essai(s) en échec` : '\nTous les essais passent.');
    process.exit(fails ? 1 : 0);
})();
