#!/usr/bin/env node
/* 🧩 Champs des blocs, lot H (assets/js/heritage-champs-plus-h.js, lib/champs_plus_h.php) :
 *  🤖 Calculé par l'app : 5 calculs en plus (communicabilité / publication en ligne, implexe, consanguinité, d'où vient son prénom, ses photos
 *  par âge) ; une sorte neuve : 🎵 air ou chanson notée (ABC, partition SVG, écoute) ; 📦 5 tout faits (mention marginale, reconnaissance,
 *  tutelle, inscription maritime, carrière) ; réglages : 🔄 recto / verso, ❝ citation selon un modèle, 🔊 codes phonétiques des variantes.
 *  1. Serveur : réglages rangés seulement s'ils servent ; valeurs nettoyées ; verso relu ; citation rédigée ; calculs acceptés.
 *  2. Navigateur : registre et palette ; tout faits ; « Remplir » (exemple, partition) ; affichage des calculs sur un enfant de cousins
 *     germains ; recto / verso ; citation ; consultation (kiosque) ; 390 px clair et sombre ; aucune erreur JavaScript.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-champs-plus-h.js */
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

const SAMPLE = 'T:Au clair de la lune\nM:4/4\nL:1/4\nQ:1/4=100\nK:C\nC C C D | E2 D2 | C E D D | C4 |\nC C C D | E2 D2 | C E D D | C4 |]\nw:Au clair de la lu-ne, mon a-mi Pier-rot';
const FIELDS = [
    {key: 'com', type: 'auto', label: 'Communicabilité', calc: 'communic'},
    {key: 'imp', type: 'auto', label: 'Implexe', calc: 'implexe'},
    {key: 'con', type: 'auto', label: 'Consanguinité', calc: 'consang'},
    {key: 'pre', type: 'auto', label: 'Prénom', calc: 'prenom'},
    {key: 'pho', type: 'auto', label: 'Photos', calc: 'photoages'},
    {key: 'var', type: 'auto', label: 'Variantes', calc: 'namevars', phon: true},
    {key: 'img', type: 'mediapick', label: 'Carte postale', rv: true},
    {key: 'src', type: 'sourceref', label: 'Source', cite: 'ee'},
    {key: 'air', type: 'tune', label: 'Berceuse'},
];
// 1×1 px PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-champsH-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    ['recto.png', 'verso.png', 'enfant.png', 'regiment.png', 'portrait.png', 'acte.png'].forEach(f => fs.writeFileSync(path.join(tmp, 'media', f), PNG));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    /* Pierre MAZAUD (1875-1940), enfant de cousins germains : Jean MAZAUD × Marie DURAND → Pierre MAZAUD (1825) et Louise MAZAUD (1828) ;
       Pierre × Catherine VALOMBRE → Louis MAZAUD ; Louise × Antoine LACOMBE → Anne LACOMBE ; Louis × Anne → Pierre (1875). Sa fille Sophie est vivante. */
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$P = function ($f, $l, $g, $st) use ($pdo) { $pdo->prepare('INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,?)')->execute([$f, $l, $g, $st]); return (int) $pdo->lastInsertId(); };
$ids = ['jean' => $P('Jean', 'MAZAUD', 'male', 'deceased'), 'marie' => $P('Marie', 'DURAND', 'female', 'deceased'), 'pgp' => $P('Pierre', 'MAZAUD', 'male', 'deceased'),
    'louise' => $P('Louise', 'MAZAUD', 'female', 'deceased'), 'cath' => $P('Catherine', 'VALOMBRE', 'female', 'deceased'), 'antoine' => $P('Antoine', 'LACOMBE', 'male', 'deceased'),
    'louis' => $P('Louis', 'MAZAUD', 'male', 'deceased'), 'anne' => $P('Anne', 'LACOMBE', 'female', 'deceased'), 'me' => $P('Pierre', 'MAZAUD', 'male', 'deceased'),
    'sophie' => $P('Sophie', 'MAZAUD', 'female', 'living')];
$et = function ($tag, $label) use ($pdo) { $id = $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' AND scope='person' LIMIT 1")->fetchColumn();
    if (!$id) { $pdo->prepare("INSERT INTO event_types(scope,slug,label,gedcom_tag) VALUES('person',?,?,?)")->execute([strtolower($tag) . '_essai', $label, $tag]); $id = $pdo->lastInsertId(); } return (int) $id; };
$birt = $et('BIRT', 'Naissance'); $deat = $et('DEAT', 'Décès');
$E = function ($pid, $type, $date, $year) use ($pdo) { $pdo->prepare("INSERT INTO events(scope, person_id, event_type_id, date_text, year) VALUES('person',?,?,?,?)")->execute([$pid, $type, $date, $year]); };
foreach (['jean' => 1795, 'marie' => 1798, 'pgp' => 1825, 'louise' => 1828, 'cath' => 1826, 'antoine' => 1824, 'louis' => 1850, 'anne' => 1852, 'sophie' => 1960] as $k => $y) { $E($ids[$k], $birt, (string) $y, $y); }
$E($ids['me'], $birt, '12 mai 1875', 1875); $E($ids['me'], $deat, '1940', 1940);
$fam = function ($a, $b, array $kids) use ($pdo) { $pdo->prepare('INSERT INTO families(partner1_id, partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $pdo->lastInsertId();
    foreach ($kids as $k) { $pdo->prepare('INSERT INTO family_children(family_id, child_id) VALUES(?,?)')->execute([$f, $k]); } };
$fam($ids['jean'], $ids['marie'], [$ids['pgp'], $ids['louise']]); $fam($ids['pgp'], $ids['cath'], [$ids['louis']]); $fam($ids['antoine'], $ids['louise'], [$ids['anne']]);
$fam($ids['louis'], $ids['anne'], [$ids['me']]); $fam($ids['me'], null, [$ids['sophie']]);
$pdo->prepare("INSERT INTO name_variants(person_id, type, first_name, last_name, date_text, source_note) VALUES(?, 'variant', 'Pierre', 'MAZEAUD', '1896', 'registre matricule')")->execute([$ids['me']]);
$M = function ($t, $f, $date, $photo, $ref = '') use ($pdo, $ids) { $pdo->prepare("INSERT INTO media(title, media_type, filename, date_text, is_person_photo, document_reference) VALUES(?, 'image', ?, ?, ?, ?)")->execute([$t, $f, $date, $photo, $ref]);
    $id = (int) $pdo->lastInsertId(); $pdo->prepare("INSERT INTO media_links(media_id, entity_type, entity_id) VALUES(?, 'person', ?)")->execute([$id, $ids['me']]); return $id; };
$ids['m_reg'] = $M('Pierre au régiment', 'regiment.png', '3 juin 1896', 1); $ids['m_enf'] = $M('Pierre enfant', 'enfant.png', '1880', 1); $ids['m_por'] = $M('Portrait sans date', 'portrait.png', '', 1);
$ids['m_acte'] = $M('Acte de naissance MAZAUD', 'acte.png', '1875', 0, 'AD19 4E 272');
$pdo->prepare("INSERT INTO media(title, media_type, filename) VALUES('Carte de Tulle', 'image', 'recto.png')")->execute(); $ids['recto'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO media(title, media_type, filename) VALUES('Dos de la carte', 'image', 'verso.png')")->execute(); $ids['verso'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO sources(title, author, publication) VALUES('Registres paroissiaux de Tulle', 'Archives départementales de la Corrèze', 'Tulle')")->execute(); $ids['src'] = (int) $pdo->lastInsertId();
echo json_encode($ids, JSON_UNESCAPED_UNICODE);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/sophie/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };

    /* ═════════ 1. serveur ═════════ */
    let DEF = 0;
    await t('serveur : réglages rangés seulement s’ils servent ; 🎵 ABC nettoyé ; 🔄 verso relu dans la base ; ❝ citation rédigée ; les 5 calculs acceptés', async () => {
        const out = JSON.parse(php(String.raw`
$fields = json_decode(<<<'J'
${JSON.stringify([...FIELDS, {key: 'v2', type: 'auto', label: 'Fratrie', calc: 'siblings', phon: true}, {key: 'im2', type: 'mediapick', label: 'Image nue'}, {key: 's2', type: 'sourceref', label: 'Source nue', cite: 'pirate'}])}
J, true);
$d = save_custom_block_def($pdo, ['name' => 'Carnet MAZAUD', 'icon' => '🧩', 'display' => 'always', 'repeatable' => 1, 'fields' => $fields]);
$def = array_values(array_filter(custom_blocks_defs($pdo), fn($x) => (int) $x['id'] === (int) $d['id']))[0];
$raw = json_decode(<<<'J'
${JSON.stringify({img: {id: ID.recto, back: {id: ID.verso}}, im2: {id: ID.recto, back: {id: ID.verso}}, src: {id: ID.src, page: 'folio 12'}, air: SAMPLE + '\n\u0007'})}
J, true);
$id = save_custom_block_entry($pdo, ['block_id' => $d['id'], 'person_id' => ${ID.me}, 'data' => $raw])['id'];
$s = $pdo->prepare('SELECT data_json FROM custom_block_entries WHERE id=?'); $s->execute([$id]); $v = json_decode($s->fetchColumn(), true);
$text = []; $loaded = [];
foreach ($def['fields'] as $f) { $loaded[$f['key']] = champs_plus_load($pdo, $f, $v[$f['key']] ?? null); $text[$f['key']] = champs_plus_text($f, $loaded[$f['key']]); }
$tv = $GLOBALS['LCNDA_CHAMPS_PLUS']['tune']['value'];
echo json_encode(['id' => $d['id'], 'fields' => $def['fields'], 'v' => $v, 'l' => $loaded, 'text' => $text, 'types' => custom_field_types(), 'calcs' => CUSTOM_AUTO_CALCS,
    'nonote' => $tv(['type' => 'tune'], "T:Rien\nK:C"), 'fr' => cph_cite($pdo, ${ID.src}, 'folio 12', 'fr'), 'own' => cph_cite($pdo, ${ID.src}, '', 'own'), 'bad' => cph_cite($pdo, 99999, '', 'ee')], JSON_UNESCAPED_UNICODE);`));
        DEF = out.id;
        const by = Object.fromEntries(out.fields.map(f => [f.key, f]));
        assert.ok(out.types.includes('tune'), 'tune est une sorte connue du serveur');
        ['communic', 'implexe', 'consang', 'prenom', 'photoages', 'recto', 'verso', 'cite', 'soundex', 'phon', 'margin', 'career', 'maritime'].forEach(k => assert.ok(!out.types.includes(k), `${k} : pas une sorte`));
        ['communic', 'implexe', 'consang', 'prenom', 'photoages', 'namevars'].forEach(k => assert.ok(out.calcs.includes(k), `calcul ${k} accepté`));
        assert.deepStrictEqual(['com', 'imp', 'con', 'pre', 'pho'].map(k => by[k].calc), ['communic', 'implexe', 'consang', 'prenom', 'photoages']);
        assert.strictEqual(by.var.phon, true); assert.ok(!('phon' in by.v2), 'codes phonétiques : seulement pour les variantes du nom');
        assert.strictEqual(by.img.rv, true); assert.ok(!('rv' in by.im2), 'image nue : pas de verso');
        assert.strictEqual(by.src.cite, 'ee'); assert.ok(!('cite' in by.s2), 'modèle inconnu refusé');
        const v = out.v;
        assert.strictEqual(v.air.abc, SAMPLE, 'ABC : retours à la ligne gardés, caractère de contrôle retiré');
        assert.strictEqual(out.nonote, null, 'sans aucune note : rien de gardé');
        assert.deepStrictEqual([v.img.id, v.img.back.id, v.img.back.t], [ID.recto, ID.verso, 'Dos de la carte'], 'le verso relu dans la base');
        assert.ok(!v.im2.back, 'sans le réglage : pas de verso gardé');
        assert.deepStrictEqual(v.src, {id: ID.src, page: 'folio 12'});
        const l = out.l, x = out.text;
        assert.ok(l.src.cite && /Tulle/.test(l.src.cite), 'citation Evidence Explained : ' + l.src.cite); assert.strictEqual(x.src, l.src.cite, 'le texte simple = la citation');
        assert.ok(out.fr && out.fr !== l.src.cite, 'style classique différent : ' + out.fr); assert.ok(out.own, 'sans modèle propre : Evidence Explained'); assert.strictEqual(out.bad, '');
        assert.match(x.img, /\(verso : Dos de la carte\)$/); assert.ok(!/verso/.test(x.im2), x.im2);
        assert.match(x.air, /^Au clair de la lune \(notation ABC\) : T:Au clair de la lune \/ M:4\/4 \//);
        php(String.raw`$pdo->exec('DELETE FROM custom_block_entries');`);
    });

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const ready = q => q.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_FIELDS?.get('tune') && window.LCNDA_FIELDS?.get('sourceref')?.cph && window.LCNDA_EXT?.bpp?.cph && window.LCNDA_EXT?.champsPlusH
        && window.LCNDA_EXT?.toutFaits && window.LCNDA_EXT?.maintenance?.block_editor && window.LCNDA_EXT?.openDialog && window.LCNDA_EXT?.blocModels && window.LCNDA_EXT?.blockTemplates, null, {timeout: 30000});
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        p.on('dialog', d => { errs.push('dialogue du navigateur : ' + d.message()); d.dismiss().catch(() => {}); });
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) console.log('  [console] ' + m.text().slice(0, 300)); });
        await p.goto(base); await ready(p);
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; d.close(); })).then(() => sleep(200));
        const openEditor = async id => { await closeDialogs(); if (await p.$('#workspace [data-be-cancel]')) { await p.click('#workspace [data-be-cancel]'); await sleep(400); } await p.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await p.waitForSelector('#workspace [data-h-be-edit], #workspace [data-h-be-new]', {timeout: 20000});
            if (id) { await p.click(`#workspace [data-h-be-edit="${id}"]`); await p.waitForSelector('#workspace [data-fp]', {timeout: 10000}); await sleep(300); } };
        const card = () => `#workspace section[data-cb-def="${DEF}"]`;
        const shown = async (q = p) => { await q.waitForSelector(card(), {timeout: 20000}); await q.waitForFunction(s => { const e = document.querySelector(s); e?.scrollIntoView({block: 'center'}); return e && !e.classList.contains('is-lazy'); }, card(), {timeout: 15000}); };
        const openFiche = async () => { await closeDialogs(); await p.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.me); await shown(); await sleep(500); };

        await t('registre, palette et tout faits : une seule sorte neuve (🎵 tune, dans « Médias ») ; les réglages dans l’Éditeur ; 5 calculs ; 5 tout faits bien formés', async () => {
            const r = await p.evaluate(() => { const F = window.LCNDA_FIELDS, X = window.LCNDA_EXT, H = X.champsPlusH, NO = ['group', 'media', 'person_info', 'map', 'journey', 'widget', 'stat', 'auto', 'privnote'];
                const P = H.parseAbc('T:Essai\nK:G\nL:1/8\nF2 ^c/ _B =F | (3abc z2 |]'), S = H.parseAbc('');
                return {all: F.types(), cat: F.get('tune').cat, calcs: X.bpp.CALCS.map(c => c[0]),
                    sdx: ['MAZAUD', 'MAZEAUD', 'Durand', 'LACOMBE', 'Valombre', 'Éloïse', ''].map(H.soundexFr),
                    pub: [{living_status: 'living'}, {living_status: 'unknown', birth_year: 1950}, {living_status: 'deceased', birth_year: 1875}, {living_status: 'deceased', is_private: 1}, {living_status: 'unknown', birth_year: 1850}].map(x => H.publishRule(x).ok),
                    abc: {t: P.title, notes: P.ev.filter(e => e.k === 'n').map(e => e.heads[0].acc), durs: P.ev.filter(e => e.k !== 'bar').map(e => +e.dur.toFixed(4)), empty: S.ev.length, svg: /<svg[^>]*>.*<\/svg>/s.test(H.abcSvg('K:C\nCDEF|')), none: H.abcSvg('T:Rien\nK:C')},
                    tf: H.MORE_TF.map(tf => { const f = X.toutFaits.build(tf); if (!f) return {id: tf.id, bad: 'null'};
                        return {id: tf.id, type: f.type, n: f.sub.length, labels: f.sub.map(s => s.label), bad: f.sub.filter(s => NO.includes(s.type) || !F.get(s.type)).map(s => s.type).join(',')}; }),
                    tfIn: H.MORE_TF.every(x => X.toutFaits.TF.includes(x))};
            });
            assert.strictEqual(r.cat, 'media');
            ['communic', 'implexe', 'consang', 'prenom', 'photoages', 'recto', 'verso', 'cite', 'soundex', 'phon', 'image', 'margin', 'career', 'maritime', 'guardian', 'recognition'].forEach(k => assert.ok(!r.all.includes(k), `${k} : pas une sorte`));
            ['communic', 'implexe', 'consang', 'prenom', 'photoages', 'namevars'].forEach(k => assert.ok(r.calcs.includes(k), `calcul ${k}`));
            assert.strictEqual(new Set(r.calcs).size, r.calcs.length, 'aucun calcul en double');
            assert.deepStrictEqual(r.sdx, ['M830', 'M830', 'D653', 'L251', 'V451', 'E480', ''], 'Soundex français');
            assert.deepStrictEqual(r.pub, [false, false, true, false, true], 'publication en ligne : la règle des exports pour partager');
            assert.strictEqual(r.abc.t, 'Essai');
            assert.deepStrictEqual(r.abc.notes, [1, 1, -1, 0, 0, 0, 0], 'armure de sol (fa dièse), altérations écrites, bécarre');
            assert.deepStrictEqual(r.abc.durs, [0.25, 0.0625, 0.125, 0.125, 0.0833, 0.0833, 0.0833, 0.25], 'durées : L:1/8, /, triolet, silence');
            assert.strictEqual(r.abc.empty, 0); assert.ok(r.abc.svg, 'une partition SVG'); assert.strictEqual(r.abc.none, '', 'pas de note : pas de partition');
            assert.ok(r.tfIn, 'les 5 tout faits dans le catalogue');
            r.tf.forEach(x => { assert.strictEqual(x.type, 'group', x.id); assert.ok(!x.bad, `${x.id} : ${x.bad}`); assert.ok(x.n >= 2 && x.n <= 12, `${x.id} : ${x.n} sous-champs`); });
            const lab = id => r.tf.find(x => x.id === id).labels;
            assert.ok(lab('maritime').includes('Inscrit comme') && lab('maritime').length > 3, 'inscription maritime : le modèle « Marin ou pêcheur » repris : ' + lab('maritime'));
            assert.ok(lab('career').includes('Mouvement') && lab('career').length > 4, 'carrière : le bloc « Métiers » repris : ' + lab('career'));
            assert.ok(lab('margin').includes('Texte de la mention (tel qu’écrit)') && lab('guardian').includes('Subrogé tuteur') && lab('recognition').includes('Reconnu par'));

            await openEditor(DEF);
            assert.ok(await p.$('#workspace [data-fp-cat] [data-be-add="tune"]'), 'palette : tune');
            for (const id of ['margin', 'recognition', 'guardian', 'maritime', 'career']) assert.ok(await p.$(`#workspace [data-fp-cat="toutfaits"] [data-be-add="tf:${id}"]`), `palette : tout fait ${id}`);
            const names = await p.$$eval('#workspace [data-fp] [data-be-add]', bs => bs.map(b => (b.dataset.beAdd.startsWith('tfu:') ? '' : b.textContent.replace(/\s+/g, ' ').trim())).filter(Boolean));
            assert.strictEqual(new Set(names).size, names.length, 'aucun bouton en double dans la palette : ' + names.filter((n, i) => names.indexOf(n) !== i));
            const row = k => `#workspace [data-be-i]:has([data-be="label"][value="${k}"])`;
            assert.ok(await p.$(`${row('Variantes')} [data-be="phon"]:checked`), 'codes phonétiques cochés');
            assert.ok(await p.$eval(`${row('Variantes')} [data-fxh-phonrow]`, e => !e.hidden));
            assert.ok(await p.$eval(`${row('Implexe')} [data-fxh-phonrow]`, e => e.hidden), 'codes phonétiques : seulement pour les variantes du nom');
            assert.ok(await p.$(`${row('Carte postale')} [data-be="rv"]:checked`), 'recto / verso coché');
            assert.strictEqual(await p.$eval(`${row('Source')} [data-be="cite"]`, e => e.value), 'ee');
            assert.strictEqual(await p.$eval(`${row('Photos')} [data-be="calc"]`, e => e.value), 'photoages');
            await p.selectOption(`${row('Implexe')} [data-be="calc"]`, 'namevars');
            assert.ok(await p.$eval(`${row('Implexe')} [data-fxh-phonrow]`, e => !e.hidden), 'la case apparaît avec « variantes du nom »');
            await p.click('#workspace [data-be-add="tune"]'); await sleep(200);
            assert.ok(await p.$('#workspace [data-be-preview] [data-fx-type="tune"]'), 'aperçu : tune');
            await p.click('#workspace [data-be-cancel]'); await sleep(300);
        });

        await t('« Remplir » : 🎵 « Mettre un exemple » dessine la partition, ↶ Annuler rend les notes ; enregistré tel quel', async () => {
            await openFiche();
            await p.$eval(`${card()} [data-h-cb-edit="0"]`, b => b.click()); await p.waitForSelector('dialog[open] form [data-fx="air"]', {timeout: 10000});
            const D = 'dialog[open] form [data-fx="air"]';
            await p.fill(`${D} textarea`, 'K:C\nC D E F |'); await sleep(500);
            assert.ok(await p.$(`${D} [data-fxh-score] svg`), 'partition en direct');
            await p.click(`${D} [data-fxh-sample]`); await sleep(300);
            assert.strictEqual(await p.$eval(`${D} textarea`, e => e.value), SAMPLE);
            assert.match(await p.textContent(`${D} [data-fxh-score]`), /Au clair de la lune/);
            const heads = await p.$$eval(`${D} [data-fxh-score] svg ellipse`, e => e.length); assert.ok(heads >= 22, `${heads} têtes de notes`);
            const undo = '.ui-toast:has-text("Exemple mis à la place de tes notes") .ui-toast-btn';
            await p.waitForSelector(undo, {timeout: 5000}); await p.click(undo); await sleep(300);
            assert.strictEqual(await p.$eval(`${D} textarea`, e => e.value), 'K:C\nC D E F |', '↶ Annuler');
            await p.click(`${D} [data-fxh-sample]`); await sleep(200);
            await p.click('dialog[open] .modal-actions button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('dialog[open] form [data-fx]'), null, {timeout: 10000});
            await p.waitForFunction(s => !!document.querySelector(s + ' [data-fxh-tune] svg'), card(), {timeout: 15000});
            const saved = JSON.parse(php(String.raw`echo $pdo->query('SELECT data_json FROM custom_block_entries ORDER BY id DESC LIMIT 1')->fetchColumn();`));
            assert.deepStrictEqual(saved.air, {abc: SAMPLE});
            // recto / verso et source : posés côté serveur (les sélecteurs de médias et de sources ont leurs propres essais)
            php(String.raw`$id = (int) $pdo->query('SELECT id FROM custom_block_entries ORDER BY id DESC LIMIT 1')->fetchColumn(); $d = json_decode($pdo->query("SELECT data_json FROM custom_block_entries WHERE id=$id")->fetchColumn(), true);
$d['img'] = ['id' => ${ID.recto}, 'f' => 'recto.png', 't' => 'Carte de Tulle', 'mt' => 'image', 'back' => ['id' => ${ID.verso}, 'f' => 'verso.png', 't' => 'Dos de la carte', 'mt' => 'image']]; $d['src'] = ['id' => ${ID.src}, 'page' => 'folio 12'];
$pdo->prepare('UPDATE custom_block_entries SET data_json=? WHERE id=?')->execute([json_encode($d, JSON_UNESCAPED_UNICODE), $id]);`);
        });

        await t('l’affichage : communicabilité, implexe (Sosa 8 et 14), consanguinité F = 1/16, prénom du grand-père, photos par âge, codes phonétiques, recto / verso, citation', async () => {
            await openFiche();
            await p.waitForFunction(s => { const e = document.querySelector(s); return e && /F = 1\/16/.test(e.textContent) && /Sosa 8, 14/.test(e.textContent) && /grand-père/.test(e.textContent) && /Les autres délais/.test(e.textContent); }, card(), {timeout: 20000}).catch(() => {});
            const txt = await p.textContent(card());
            for (const re of [/🌍 Publication en ligne possible/, /Les autres délais/, /Dossier médical : 25 ans après le décès \(120 ans après la naissance si on ne connaît pas le décès\) · en 1965/, /Implexe : /, /Jean MAZAUD/, /Sosa 8, 14/,
                /Coefficient de consanguinité F = 1\/16/, /Marie DURAND/, /Son prénom \(Pierre\) vient probablement de/, /grand-père/, /Codes phonétiques/, /MAZEAUD/, /M830/, /❝/]) assert.ok(re.test(txt), re + ' :: ' + txt.slice(-2500));
            assert.ok(await p.$(`${card()} a[href*="legifrance"]`), 'le texte de loi ↗');
            const ages = await p.$$eval(`${card()} [data-bpp-calc="photoages"] .h-fxh-photos li strong`, l => l.map(x => x.textContent));
            assert.deepStrictEqual(ages, ['vers 5 ans', '21 ans', 'sans date'], 'les photos rangées par date, l’âge sous chacune ; l’acte scanné n’est pas une photo');
            assert.ok(!/Acte de naissance MAZAUD/.test(await p.textContent(`${card()} [data-bpp-calc="photoages"]`)));
            // 🔄
            const rv = `${card()} [data-fxh-rv]`;
            assert.ok(await p.$eval(`${rv} [data-fxh-face="b"]`, e => e.hidden), 'le verso caché d’abord');
            await p.click(`${rv} [data-fxh-turn]`);
            assert.deepStrictEqual(await p.$eval(rv, w => [w.querySelector('[data-fxh-face="a"]').hidden, w.querySelector('[data-fxh-face="b"]').hidden, w.querySelector('[data-fxh-turn]').getAttribute('aria-pressed')]), [true, false, 'true']);
            await p.click(`${rv} [data-fxh-turn]`); assert.ok(await p.$eval(`${rv} [data-fxh-face="b"]`, e => e.hidden), 'retourné encore : le recto');
            // ❝
            const cite = await p.textContent(`${card()} [data-fxh-citetext]`); assert.ok(/Tulle/.test(cite), cite); assert.ok(await p.$(`${card()} [data-fxh-copy]`));
            assert.ok(await p.$(`${card()} [data-fxh-tune] [data-fxh-layout]`), '📐 atelier de mise en page');
            assert.ok(!await p.$(`${card()} input, ${card()} textarea`), 'aucune case dans l’affichage');
            const r = await p.evaluate(() => { const F = window.LCNDA_FIELDS, A = window.LCNDA_APP, b = A.state.currentPerson.heritage.custom_blocks.find(x => x.name === 'Carnet MAZAUD'), e = b.entries[0];
                return Object.fromEntries(b.fields.map(f => [f.key, F.text(f, e.data[f.key], {entry: e, data: e.data, fields: b.fields, detail: A.state.currentPerson})])); });
            assert.match(r.img, /\(verso : Dos de la carte\)/); assert.strictEqual(r.src, cite); assert.match(r.air, /^Au clair de la lune \(notation ABC\) : /);
            // 📐 : l'atelier s'ouvre avec la partition
            await p.click(`${card()} [data-fxh-tune] [data-fxh-layout]`); await sleep(800);
            assert.ok(await p.evaluate(() => !!document.querySelector('dialog[open], .lk-editor, [data-lk-editor]')), 'l’atelier de mise en page s’ouvre');
            await closeDialogs();
        });

        await t('consultation (kiosque) : la fille vivante jamais nommée ; pas de pastilles, pas de 📐 ; lecture seule', async () => {
            kioskOn(true);
            try {
                const c2 = await browser.newContext({viewport: {width: 1280, height: 900}}); const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message));
                await q.goto(base); await ready(q);
                assert.ok(await q.evaluate(() => document.body.classList.contains('is-kiosk')), 'kiosque');
                await q.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.me); await shown(q);
                await q.waitForFunction(s => /F = 1\/16/.test(document.querySelector(s)?.textContent || ''), card(), {timeout: 20000}).catch(() => {});
                const txt = await q.textContent(card());
                assert.match(txt, /F = 1\/16/); assert.match(txt, /pastilles des actes ne sont pas montrées/);
                assert.ok(!/Sophie/.test(txt), 'Sophie (vivante) jamais nommée');
                assert.ok(!await q.$(`${card()} [data-h-cb-edit], ${card()} input, ${card()} select, ${card()} [data-fxh-layout]`), 'ni ✎ ni case ni 📐');
                assert.ok(await q.$(`${card()} [data-fxh-tune] [data-fxh-play]`), 'écouter reste possible :: ' + txt.slice(-1500));
                await c2.close();
            } finally { kioskOn(false); }
        });

        await t('390 px, clair et sombre : l’éditeur, « Remplir » (partition) et la fiche ne débordent pas', async () => {
            await ctx.close();
            for (const theme of ['light', 'dark']) {
                const c2 = await browser.newContext({viewport: {width: 390, height: 844}});
                const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message)); q.on('dialog', d => { errs.push('dialogue : ' + d.message()); d.dismiss().catch(() => {}); });
                await q.goto(base); await ready(q);
                await q.evaluate(th => { if (th === 'dark') { const d = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); d.preset = 'dark'; localStorage.setItem('genealogie-design', JSON.stringify(d)); window.LCNDA_APP.applyDesign?.(); document.documentElement.dataset.theme = 'dark'; } }, theme);
                const over = (sel) => q.evaluate(s => ({doc: document.documentElement.scrollWidth - window.innerWidth,
                    bad: [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 1 && !e.closest('.leaflet-container, .h-mini-map, .person-map-stage, datalist, .h-fxh-scroll'); }).slice(0, 5).map(e => (e.className?.baseVal ?? e.className ?? e.tagName) + '')}), sel);
                await q.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await q.waitForSelector(`#workspace [data-h-be-edit="${DEF}"]`, {timeout: 20000});
                await q.click(`#workspace [data-h-be-edit="${DEF}"]`); await q.waitForSelector('#workspace [data-fp]'); await sleep(500);
                await q.evaluate(() => document.querySelectorAll('#workspace .h-fx-beh').forEach(d => { d.open = true; }));
                let o = await over('#workspace .h-fp *, #workspace [data-be-fields] *, #workspace [data-be-preview] *');
                assert.ok(o.doc <= 1 && !o.bad.length, `${theme} éditeur : ${JSON.stringify(o)}`);
                await q.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.me); await q.waitForSelector(card(), {state: 'attached', timeout: 20000}); await sleep(600);
                await q.evaluate(() => document.querySelectorAll('#workspace .fsec.is-folded [data-fsec-fold]').forEach(b => b.click())); await sleep(500);
                await q.waitForFunction(s => { const e = document.querySelector(s); e?.scrollIntoView({block: 'center'}); return e && !e.classList.contains('is-lazy'); }, card(), {timeout: 15000});
                await q.waitForFunction(s => /F = 1\/16/.test(document.querySelector(s)?.textContent || ''), card(), {timeout: 20000}).catch(() => {});
                await q.evaluate(s => document.querySelectorAll(s + ' details').forEach(d => { d.open = true; }), card()); await sleep(300);
                o = await over(`${card()} *`); assert.ok(o.doc <= 1 && !o.bad.length, `${theme} fiche : ${JSON.stringify(o)}`);
                await q.$eval(`${card()} [data-h-cb-edit="0"]`, b => b.click()); await q.waitForSelector('dialog[open] form [data-fx="air"]'); await sleep(400);
                await q.evaluate(() => document.querySelectorAll('dialog[open] details').forEach(d => { d.open = true; })); await sleep(200);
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
