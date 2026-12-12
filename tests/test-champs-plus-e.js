#!/usr/bin/env node
/* 🧩 Champs des blocs, lot E (assets/js/heritage-champs-plus-e.js, lib/champs_plus_e.php) : des RÉGLAGES de sortes qui existaient déjà
 *  (📅 jour de la semaine, saison ; 🎂 âge réel, espérance de vie ; 🔢 unité, « sur 20 » ; 🎯 certitude expliquée ; 📋 cascade, priorité ;
 *  📍 Insee, distance au lieu de naissance, carte ancienne ; 🏠 ancien nom de rue ; 🧭 trajet en étapes ; 🧭 liens : lieu, étiquette, liste,
 *  recherche enregistrée, « à jour » ; 🕓 saisi par / relu par ; 🤖 fratrie, âge des parents, variantes du nom, signatures) et une sorte
 *  neuve : ⇅ classement par préférence.
 *  1. Serveur : réglages rangés seulement s'ils servent, valeurs nettoyées, liens « à jour » (🔒 consultation : jamais un vivant), lieu.
 *  2. Navigateur : palette (une seule sorte neuve, pas de doublon) ; « Remplir » de bout en bout ; affichage ; texte ; consultation ;
 *     390 px clair et sombre sans débordement ; aucune erreur JavaScript.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-champs-plus-e.js */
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
    {key: 'quand', type: 'date', label: 'Quand', wday: true, season: true},
    {key: 'age', type: 'ageat', label: 'Âge déclaré', vsreal: true, lifeexp: true},
    {key: 'poids', type: 'number', label: 'Poids', unit: 'kg'},
    {key: 'note', type: 'number', label: 'Note', outOf: '20'},
    {key: 'cert', type: 'certainty', label: 'Certitude', explain: true},
    {key: 'ou', type: 'select', label: 'Où', cascade: true, options: ['Nouvelle-Aquitaine > Corrèze > Tulle', 'Nouvelle-Aquitaine > Corrèze > Brive', 'Occitanie > Lot > Cahors']},
    {key: 'prio', type: 'select', label: 'Priorité', prio: true, options: ['haute', 'moyenne', 'basse']},
    {key: 'lieu', type: 'place', label: 'Lieu', insee: true, bdist: true, oldmap: 'cassini'},
    {key: 'adr', type: 'address', label: 'Adresse', oldstreet: true},
    {key: 'route', type: 'trip', label: 'Route', multi: true},
    {key: 'pan', type: 'applink', label: 'Panier', kinds: 'basket', live: true},
    {key: 'rech', type: 'applink', label: 'Recherche', kinds: 'search', live: true},
    {key: 'qui', type: 'stamps', label: 'Saisie', by: true, rev: true},
    {key: 'rang', type: 'ranking', label: 'Préférences', options: ['la mer', 'la montagne', 'la campagne']},
    {key: 'fra', type: 'auto', label: 'Fratrie', calc: 'siblings'},
    {key: 'par', type: 'auto', label: 'Parents', calc: 'parentsage'},
    {key: 'var', type: 'auto', label: 'Variantes', calc: 'namevars'},
    {key: 'sig', type: 'auto', label: 'Signatures', calc: 'signs'},
];

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-champsE-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$P = function ($f, $l, $g, $st) use ($pdo) { $pdo->prepare('INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,?)')->execute([$f, $l, $g, $st]); return (int) $pdo->lastInsertId(); };
$ids = ['pierre' => $P('Pierre', 'MAZAUD', 'male', 'deceased'), 'jean' => $P('Jean', 'MAZAUD', 'male', 'deceased'), 'marie' => $P('Marie', 'LACOMBE', 'female', 'deceased'),
    'louis' => $P('Louis', 'MAZAUD', 'male', 'deceased'), 'anne' => $P('Anne', 'MAZAUD', 'female', 'living')];
$et = function ($tag, $label) use ($pdo) { $id = $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' AND scope='person' LIMIT 1")->fetchColumn();
    if (!$id) { $pdo->prepare("INSERT INTO event_types(scope,slug,label,gedcom_tag) VALUES('person',?,?,?)")->execute([strtolower($tag) . '_essai', $label, $tag]); $id = $pdo->lastInsertId(); } return (int) $id; };
$birt = $et('BIRT', 'Naissance');
$pdo->exec("INSERT INTO places(name, county, country, latitude, longitude, admin4_code) VALUES('Tulle', 'Corrèze', 'France', 45.2671, 1.7703, '19272')"); $ids['tulle'] = (int) $pdo->lastInsertId();
$E = function ($pid, $date, $year, $pl = null) use ($pdo, $birt) { $pdo->prepare("INSERT INTO events(scope, person_id, event_type_id, date_text, year, place_id) VALUES('person',?,?,?,?,?)")->execute([$pid, $birt, $date, $year, $pl]); };
$E($ids['pierre'], '12 mai 1885', 1885, $ids['tulle']); $E($ids['jean'], '3 mars 1850', 1850); $E($ids['marie'], '1855', 1855); $E($ids['louis'], '1883', 1883); $E($ids['anne'], '1890', 1890);
$pdo->prepare('INSERT INTO families(partner1_id, partner2_id) VALUES(?,?)')->execute([$ids['jean'], $ids['marie']]); $fam = (int) $pdo->lastInsertId();
foreach (['louis', 'pierre', 'anne'] as $k) { $pdo->prepare('INSERT INTO family_children(family_id, child_id) VALUES(?,?)')->execute([$fam, $ids[$k]]); }
$pdo->prepare("INSERT INTO name_variants(person_id, type, first_name, last_name, date_text, source_note) VALUES(?, 'variant', 'Pierre', 'MAZEAUD', '1905', 'acte de mariage, Tulle')")->execute([$ids['pierre']]);
$pdo->exec("INSERT INTO media(title, media_type, filename) VALUES('Mariage MAZAUD 1910', 'image', 'sig-essai.png')"); $mid = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO media_tags(media_id, person_id, x, y, w, h, tag_type) VALUES(?,?,10,10,40,20,'signature')")->execute([$mid, $ids['pierre']]);
$pdo->exec("CREATE TABLE IF NOT EXISTS cx_baskets (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
$pdo->exec("CREATE TABLE IF NOT EXISTS cx_basket_items (id INTEGER PRIMARY KEY AUTOINCREMENT, basket_id INTEGER NOT NULL, kind TEXT NOT NULL DEFAULT 'datum', ref_id INTEGER NOT NULL DEFAULT 0, title TEXT NOT NULL DEFAULT '', value TEXT NOT NULL DEFAULT '', data_json TEXT NOT NULL DEFAULT '', origin_json TEXT NOT NULL DEFAULT '', position INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
$pdo->exec("INSERT INTO cx_baskets(name) VALUES('Mariage MAZAUD 1910')"); $ids['basket'] = (int) $pdo->lastInsertId();
foreach (['pierre', 'anne'] as $i => $k) { $pdo->prepare("INSERT INTO cx_basket_items(basket_id, kind, ref_id, title, position) VALUES(?, 'person', ?, '', ?)")->execute([$ids['basket'], $ids[$k], $i]); }
$pdo->exec("INSERT INTO saved_searches(name, criteria) VALUES('Les MAZAUD', '{\"last_name\":\"MAZAUD\"}')"); $ids['search'] = (int) $pdo->lastInsertId();
echo json_encode($ids, JSON_UNESCAPED_UNICODE);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };

    /* ═════════ 1. serveur ═════════ */
    let DEF = 0;
    await t('serveur : réglages rangés seulement s’ils servent ; valeurs nettoyées ; ⇅ classement ; trajet en étapes ; saisi par / relu par', async () => {
        const out = JSON.parse(php(String.raw`
$fields = json_decode(<<<'J'
${JSON.stringify([...FIELDS, {key: 'nu', type: 'number', label: 'Nombre nu', outOf: '-3', unit: ''}, {key: 'pl2', type: 'place', label: 'Lieu nu', oldmap: 'carte-pirate'}, {key: 'd2', type: 'date', label: 'Date nue'}])}
J, true);
$d = save_custom_block_def($pdo, ['name' => 'Carnet MAZAUD', 'icon' => '🧩', 'display' => 'always', 'repeatable' => 1, 'fields' => $fields]);
$def = array_values(array_filter(custom_blocks_defs($pdo), fn($x) => (int) $x['id'] === (int) $d['id']))[0];
$raw = json_decode(<<<'J'
${JSON.stringify({rang: ['la montagne', 'la mer', 'la montagne', ''], route: {a: {text: 'Tulle', lat: 45.2671, lon: 1.7703}, b: {text: 'Paris', lat: 48.8566, lon: 2.3522}, vias: [{text: 'Limoges', lat: 45.8336, lon: 1.2611}, {text: ''}], year: 1850},
        adr: {street: 'rue Bonaparte', place: 'Paris', year: '1852'}, qui: {by: 'Jeanne DURAND', rev: 'Paul VALOMBRE', revAt: '2026-12-01', evil: 1}, ou: 'Nouvelle-Aquitaine > Corrèze > Tulle', note: '14', pan: {k: 'basket', id: ID.basket}, rech: {k: 'search', id: ID.search}})}
J, true);
$id = save_custom_block_entry($pdo, ['block_id' => $d['id'], 'person_id' => ${ID.pierre}, 'data' => $raw])['id'];
$s = $pdo->prepare('SELECT data_json FROM custom_block_entries WHERE id=?'); $s->execute([$id]); $v = json_decode($s->fetchColumn(), true);
$text = []; $loaded = [];
foreach ($def['fields'] as $f) { $loaded[$f['key']] = champs_plus_load($pdo, $f, $v[$f['key']] ?? null); $text[$f['key']] = champs_plus_text($f, $loaded[$f['key']]); }
echo json_encode(['id' => $d['id'], 'fields' => $def['fields'], 'v' => $v, 'l' => $loaded, 'text' => $text, 'types' => custom_field_types()], JSON_UNESCAPED_UNICODE);`));
        DEF = out.id;
        const by = Object.fromEntries(out.fields.map(f => [f.key, f]));
        assert.ok(out.types.includes('ranking'), 'ranking est une sorte connue du serveur');
        ['weekday', 'season', 'unit', 'cascade', 'priority', 'siblings', 'namevars', 'signature', 'insee', 'oldstreet'].forEach(k => assert.ok(!out.types.includes(k), `${k} : un réglage, pas une sorte`));
        assert.deepStrictEqual([by.quand.wday, by.quand.season], [true, true]); assert.ok(!('wday' in by.d2), 'date nue : rien de rangé');
        assert.deepStrictEqual([by.age.vsreal, by.age.lifeexp], [true, true]);
        assert.strictEqual(by.poids.unit, 'kg'); assert.strictEqual(by.note.outOf, 20); assert.ok(!('outOf' in by.nu) && !('unit' in by.nu), 'nombre nu : ni unité ni note');
        assert.strictEqual(by.cert.explain, true); assert.strictEqual(by.ou.cascade, true); assert.strictEqual(by.prio.prio, true);
        assert.deepStrictEqual([by.lieu.insee, by.lieu.bdist, by.lieu.oldmap, by.lieu.alt], [true, true, 'cassini', undefined]); assert.ok(!('oldmap' in by.pl2), 'fond inconnu refusé');
        assert.strictEqual(by.adr.oldstreet, true); assert.strictEqual(by.route.multi, true); assert.deepStrictEqual([by.pan.kinds, by.pan.live, by.rech.kinds], ['basket', true, 'search']);
        assert.deepStrictEqual([by.qui.by, by.qui.rev], [true, true]); assert.deepStrictEqual(by.rang.options, ['la mer', 'la montagne', 'la campagne']);
        assert.deepStrictEqual([by.fra.calc, by.par.calc, by.var.calc, by.sig.calc], ['siblings', 'parentsage', 'namevars', 'signs'], 'les calculs en plus de « Calculé par l’app »');
        const v = out.v;
        assert.deepStrictEqual(v.rang, ['la montagne', 'la mer'], 'classement : sans doublon ni vide');
        assert.deepStrictEqual(v.route.vias.map(x => x.text), ['Limoges'], 'une étape vide est retirée'); assert.strictEqual(v.route.year, 1850);
        assert.strictEqual(v.adr.year, 1852); assert.deepStrictEqual(v.qui, {by: 'Jeanne DURAND', rev: 'Paul VALOMBRE', revAt: '2026-12-01'});
        assert.strictEqual(v.ou, 'Nouvelle-Aquitaine > Corrèze > Tulle'); assert.strictEqual(v.note, 14);
        assert.deepStrictEqual(v.pan, {k: 'basket', id: ID.basket}); assert.deepStrictEqual(v.rech, {k: 'search', id: ID.search});
        const l = out.l;
        assert.strictEqual(l.pan.cnt, 2, 'panier : 2 personnes'); assert.deepStrictEqual(l.pan.who.map(x => x.n), ['Pierre MAZAUD', 'Anne MAZAUD']);
        assert.strictEqual(l.rech.t, 'Les MAZAUD'); assert.strictEqual(l.rech.cnt, 4, 'recherche enregistrée : le nombre à jour');
        const x = out.text;
        assert.strictEqual(x.rang, '1. la montagne, 2. la mer'); assert.match(x.route, /^Tulle → Limoges → Paris : \d+ km$/);
        assert.strictEqual(x.qui, 'saisi par Jeanne DURAND, relu par Paul VALOMBRE le 2026-12-01'); assert.match(x.pan, /Mariage MAZAUD 1910 \(2 personnes\)/); assert.match(x.rech, /Les MAZAUD \(4 personnes\)/);
        // une personne de plus dans le panier : le lien est à jour sans rien toucher au bloc
        php(String.raw`$pdo->prepare("INSERT INTO cx_basket_items(basket_id, kind, ref_id, title, position) VALUES(?, 'person', ?, '', 9)")->execute([${ID.basket}, ${ID.louis}]);`);
        const again = JSON.parse(php(String.raw`$f = ['key' => 'pan', 'type' => 'applink', 'kinds' => 'basket', 'live' => true]; echo json_encode(champs_plus_load($pdo, $f, ['k' => 'basket', 'id' => ${ID.basket}]), JSON_UNESCAPED_UNICODE);`));
        assert.strictEqual(again.cnt, 3);
        php(String.raw`$pdo->exec('DELETE FROM custom_block_entries');`);
    });

    await t('serveur 🔒 consultation : un vivant du panier jamais nommé ; GET champs_e_place (Insee, naissance) ; naissance d’un vivant cachée', async () => {
        kioskOn(true);
        let k; try { k = JSON.parse(php(String.raw`$f = ['key' => 'pan', 'type' => 'applink', 'kinds' => 'basket', 'live' => true]; echo json_encode(champs_plus_load($pdo, $f, ['k' => 'basket', 'id' => ${ID.basket}]), JSON_UNESCAPED_UNICODE);`)); } finally { kioskOn(false); }
        assert.ok(!JSON.stringify(k).includes('Anne'), 'Anne (vivante) n’est pas nommée : ' + JSON.stringify(k.who));
        assert.ok(k.who.some(x => x.hid && x.n === 'Personne vivante'));
        const pl = JSON.parse(php(String.raw`echo json_encode(champs_e_place($pdo, ['text' => 'Tulle, Corrèze', 'lat' => 45.27, 'lon' => 1.77, 'insee' => 1, 'bdist' => 1, 'pid' => ${ID.pierre}]), JSON_UNESCAPED_UNICODE);`));
        assert.strictEqual(pl.insee, '19272'); assert.strictEqual(pl.birth.text, 'Tulle'); assert.ok(pl.birth.km < 1, 'à moins d’un km');
        const far = JSON.parse(php(String.raw`echo json_encode(champs_e_place($pdo, ['text' => 'Paris', 'lat' => 48.8566, 'lon' => 2.3522, 'bdist' => 1, 'pid' => ${ID.pierre}]), JSON_UNESCAPED_UNICODE);`));
        assert.ok(far.birth.km > 350 && far.birth.km < 450, 'Tulle → Paris ≈ 400 km : ' + far.birth.km);
        php(String.raw`$pdo->exec("INSERT INTO events(scope, person_id, event_type_id, date_text, year, place_id) SELECT 'person', ${ID.anne}, event_type_id, '1890', 1890, ${ID.tulle} FROM events WHERE person_id=${ID.anne}");`);
        kioskOn(true);
        let hid; try { hid = JSON.parse(php(String.raw`echo json_encode(champs_e_place($pdo, ['text' => 'Paris', 'lat' => 48.85, 'lon' => 2.35, 'bdist' => 1, 'pid' => ${ID.anne}]));`)); } finally { kioskOn(false); }
        assert.strictEqual(hid.birth, null, 'naissance d’une vivante : rien en consultation');
    });

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const ready = q => q.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_FIELDS?.get('ranking') && window.LCNDA_FIELDS?.get('date')?.cpe && window.LCNDA_EXT?.bpp?.cpe && window.LCNDA_EXT?.maintenance?.block_editor && window.LCNDA_EXT?.openDialog, null, {timeout: 30000});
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
        const openFiche = async () => { await closeDialogs(); await p.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.pierre); await shown(); await sleep(500); };

        await t('registre et palette : une seule sorte neuve (⇅ classement, dans « Choix ») ; les réglages dans l’Éditeur ; les calculs de « Calculé par l’app »', async () => {
            const r = await p.evaluate(() => { const F = window.LCNDA_FIELDS; return {all: F.types(), cat: F.get('ranking').cat, calcs: window.LCNDA_EXT.bpp.CALCS.map(c => c[0]),
                wd: ['14 juillet 1789', '4 octobre 1582', '9 décembre 1582', '20 décembre 1582', '1er janvier 1900', 'vers 1850', 'mai 1885'].map(F.weekdayOf)}; });
            assert.strictEqual(r.cat, 'choix');
            ['weekday', 'season', 'unit', 'cascade', 'priority', 'siblings', 'namevars', 'signs', 'oldstreet'].forEach(k => assert.ok(!r.all.includes(k), `${k} : pas une sorte`));
            ['siblings', 'parentsage', 'namevars', 'signs'].forEach(k => assert.ok(r.calcs.includes(k), `calcul ${k}`));
            assert.deepStrictEqual(r.wd, ['mardi', 'jeudi', 'dimanche', 'lundi', 'lundi', '', ''], 'jours de la semaine (julien avant le 20 décembre 1582)');
            await openEditor(DEF);
            assert.ok(await p.$('#workspace [data-fp-cat] [data-be-add="ranking"]'), 'palette : ranking');
            const row = k => `#workspace [data-be-i]:has([data-be="label"][value="${k}"])`;
            for (const [lab, prop] of [['Quand', 'wday'], ['Quand', 'season'], ['Âge déclaré', 'vsreal'], ['Certitude', 'explain'], ['Où', 'cascade'], ['Priorité', 'prio'], ['Lieu', 'insee'], ['Lieu', 'bdist'], ['Adresse', 'oldstreet'], ['Route', 'multi'], ['Panier', 'live'], ['Saisie', 'by'], ['Saisie', 'rev']]) assert.ok(await p.$(`${row(lab)} [data-be="${prop}"]:checked`), `${lab} : ${prop} coché`);
            assert.strictEqual(await p.$eval(`${row('Poids')} [data-be="unit"]`, e => e.value), 'kg');
            assert.strictEqual(await p.$eval(`${row('Lieu')} [data-be="oldmap"]`, e => e.value), 'cassini');
            assert.strictEqual(await p.$eval(`${row('Fratrie')} [data-be="calc"]`, e => e.value), 'siblings');
            await p.click('#workspace [data-be-add="ranking"]'); await sleep(200);
            assert.ok(await p.$('#workspace [data-be-preview] [data-fx-type="ranking"]'), 'aperçu : ranking');
            await p.click('#workspace [data-be-cancel]'); await sleep(300);
        });

        await t('« Remplir » sur la fiche : jour et saison, âge réel, unité et note, certitude, cascade, classement, trajet en étapes, saisi par / relu par', async () => {
            await openFiche();
            await p.$eval(`${card()} [data-h-cb-edit="0"]`, b => b.click()); await p.waitForSelector('dialog[open] form [data-fx="quand"]', {timeout: 10000});
            const D = 'dialog[open] form';
            const out = async (sel, re, what) => { await p.waitForFunction(([s, r]) => new RegExp(r).test(document.querySelector(s)?.textContent || ''), [sel, re.source], {timeout: 10000}).catch(() => {}); assert.match(await p.textContent(sel), re, what); };
            await p.fill(`${D} [name="f_quand"]`, '14 juillet 1789');
            await out(`${D} [data-fx="quand"] [data-fxe-dayout]`, /un mardi.*été.*moisson/, 'jour et saison en direct');
            await p.fill(`${D} [name="f_age_y"]`, '27'); await p.fill(`${D} [name="f_age_at"]`, '12 mai 1910');
            await out(`${D} [data-fx="age"] [data-fxe-realout]`, /Âge réel d’après sa naissance \(12 mai 1885\) : 25 ans.*vieillit d’environ 2 ans/, 'âge déclaré / réel');
            assert.match(await p.textContent(`${D} [data-fx="poids"]`), /kg/); assert.match(await p.textContent(`${D} [data-fx="note"]`), /\/ 20/);
            await p.fill(`${D} [name="f_poids"]`, '62'); await p.fill(`${D} [name="f_note"]`, '14');
            await p.click(`${D} [data-fx="cert"] label:has(input[value="probable"])`);
            await out(`${D} [data-fx="cert"] [data-fxe-certout]`, /plusieurs indices concordent/, 'degré expliqué');
            // 🪜 cascade
            await p.selectOption(`${D} [data-fx="ou"] [data-fxe-lv="0"]`, 'Nouvelle-Aquitaine'); await sleep(100);
            await p.selectOption(`${D} [data-fx="ou"] [data-fxe-lv="1"]`, 'Corrèze'); await sleep(100);
            assert.deepStrictEqual(await p.$$eval(`${D} [data-fx="ou"] [data-fxe-lv="2"] option`, o => o.map(x => x.textContent)), ['—', 'Tulle', 'Brive'], 'seulement les communes de la Corrèze');
            await p.selectOption(`${D} [data-fx="ou"] [data-fxe-lv="2"]`, 'Brive'); await sleep(100);
            assert.strictEqual(await p.$eval(`${D} [name="f_ou"]`, e => e.value), 'Nouvelle-Aquitaine > Corrèze > Brive');
            await p.selectOption(`${D} [name="f_prio"]`, 'haute');
            // ⇅ classement au clavier, comme partout dans l'app : la poignée ⠿ (heritage-dnd.js) puis Alt + ↓ (elle presse le ↓ de la ligne)
            await p.waitForSelector(`${D} [data-fx="rang"] li:first-child .dnd-grip`, {timeout: 5000});
            await p.focus(`${D} [data-fx="rang"] li:first-child .dnd-grip`); await p.keyboard.press('Alt+ArrowDown'); await sleep(300);
            assert.deepStrictEqual(await p.$$eval(`${D} [data-fx="rang"] li`, l => l.map(x => x.dataset.fxeR)), ['la montagne', 'la mer', 'la campagne']);
            assert.deepStrictEqual(await p.$$eval(`${D} [data-fx="rang"] .h-fxe-n`, l => l.map(x => x.textContent)), ['1.', '2.', '3.'], 'les rangs sont renumérotés');
            assert.ok(await p.evaluate(() => document.activeElement?.closest('li')?.dataset.fxeR === 'la mer'), 'le focus suit la ligne déplacée');
            // ↑ (bouton, au doigt) : remonter « la mer » puis la redescendre
            await p.$eval(`${D} [data-fx="rang"] li[data-fxe-r="la mer"] [data-fxe-up]`, b => b.click());
            assert.deepStrictEqual(await p.$$eval(`${D} [data-fx="rang"] li`, l => l.map(x => x.dataset.fxeR)), ['la mer', 'la montagne', 'la campagne']);
            await p.$eval(`${D} [data-fx="rang"] li[data-fxe-r="la mer"] [data-fxe-down]`, b => b.click());
            assert.deepStrictEqual(await p.$$eval(`${D} [data-fx="rang"] li`, l => l.map(x => x.dataset.fxeR)), ['la montagne', 'la mer', 'la campagne']);
            // 🧭 une étape
            await p.evaluate(() => { const set = (n, v) => { const e = document.querySelector(`dialog[open] [name="${n}"]`); e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); };
                set('f_route_a', 'Tulle'); set('f_route_a_lat', '45.2671'); set('f_route_a_lon', '1.7703'); set('f_route_b', 'Paris'); set('f_route_b_lat', '48.8566'); set('f_route_b_lon', '2.3522'); });
            await p.click(`${D} [data-fxe-viaadd]`);
            assert.ok(await p.$eval(`${D} [data-fxe-via="0"]`, e => !e.hidden), 'la 1re étape apparaît');
            await p.evaluate(() => { const set = (n, v) => { const e = document.querySelector(`dialog[open] [name="${n}"]`); e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); };
                set('f_route_v0', 'Limoges'); set('f_route_v0_lat', '45.8336'); set('f_route_v0_lon', '1.2611'); });
            await p.fill(`${D} [name="f_route_year"]`, '1850');
            await out(`${D} [data-fx="route"] [data-fxe-legs]`, /Tulle → Limoges.*Limoges → Paris.*En tout/, 'les étapes et le total');
            // 🕓
            await p.fill(`${D} [name="f_qui_by"]`, 'Jeanne DURAND'); await p.fill(`${D} [name="f_qui_rev"]`, 'Paul VALOMBRE'); await p.fill(`${D} [name="f_qui_revat"]`, '2026-12-01');
            await p.click('dialog[open] .modal-actions button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('dialog[open] form [data-fx]'), null, {timeout: 10000});
            await p.waitForFunction(s => /Jeanne DURAND/.test(document.querySelector(s)?.textContent || ''), card(), {timeout: 15000});
            const saved = JSON.parse(php(String.raw`echo $pdo->query('SELECT data_json FROM custom_block_entries ORDER BY id DESC LIMIT 1')->fetchColumn();`));
            assert.strictEqual(saved.quand, '14 juillet 1789'); assert.deepStrictEqual([saved.age.y, saved.age.at], [27, '12 mai 1910']);
            assert.deepStrictEqual([saved.poids, saved.note], [62, 14]); assert.strictEqual(saved.ou, 'Nouvelle-Aquitaine > Corrèze > Brive'); assert.strictEqual(saved.prio, 'haute');
            assert.deepStrictEqual(saved.rang, ['la montagne', 'la mer', 'la campagne']); assert.deepStrictEqual(saved.route.vias.map(x => x.text), ['Limoges']); assert.strictEqual(saved.route.year, 1850);
            assert.deepStrictEqual(saved.qui, {by: 'Jeanne DURAND', rev: 'Paul VALOMBRE', revAt: '2026-12-01'});
        });

        await t('l’affichage sur la fiche : réglages et calculs (fratrie et rang, âge des parents, variantes, signatures) ; texte simple', async () => {
            await openFiche();
            await p.waitForFunction(s => /19272/.test(document.querySelector(s)?.textContent || ''), card(), {timeout: 15000}).catch(() => {});
            const txt = await p.textContent(card());
            for (const re of [/un mardi/, /été — travaux des champs : moisson/, /vieillit d’environ 2 ans/, /62 kg/, /14 \/ 20/, /plusieurs indices concordent/, /Nouvelle-Aquitaine › Corrèze › Brive/, /🔴 haute/,
                /Tulle → Limoges → Paris/, /saisi par Jeanne DURAND · relu par Paul VALOMBRE/, /2e enfant sur 3/, /Louis MAZAUD/, /Père : Jean MAZAUD — 35 ans, 2 mois et 9 jours/, /Mère : Marie LACOMBE — environ 30 ans/,
                /Pierre MAZEAUD/, /acte de mariage, Tulle/, /Mariage MAZAUD 1910/]) assert.match(txt, re);
            assert.ok(await p.$(`${card()} ol.h-fxe-rankv`), 'classement : une liste numérotée');
            assert.ok(!await p.$(`${card()} input, ${card()} textarea, ${card()} [data-fxe-lv]`), 'aucune case dans l’affichage');
            const r = await p.evaluate(() => { const F = window.LCNDA_FIELDS, A = window.LCNDA_APP, b = A.state.currentPerson.heritage.custom_blocks.find(x => x.name === 'Carnet MAZAUD'), e = b.entries[0];
                return Object.fromEntries(b.fields.map(f => [f.key, F.text(f, e.data[f.key], {entry: e, data: e.data, fields: b.fields, detail: A.state.currentPerson})])); });
            assert.strictEqual(r.quand, '14 juillet 1789 (mardi, été)'); assert.strictEqual(r.poids, '62 kg'); assert.strictEqual(r.note, '14 / 20');
            assert.match(r.cert, /Probable \(plusieurs indices/); assert.strictEqual(r.rang, '1. la montagne, 2. la mer, 3. la campagne'); assert.match(r.route, /Tulle → Limoges : .*; Limoges → Paris : .* — En tout/);
            assert.match(r.qui, /saisi par Jeanne DURAND · relu par Paul VALOMBRE/);
        });

        await t('consultation (kiosque) : la sœur vivante n’est pas nommée dans la fratrie ; lecture seule', async () => {
            kioskOn(true);
            try {
                const c2 = await browser.newContext({viewport: {width: 1280, height: 900}}); const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message));
                await q.goto(base); await ready(q);
                assert.ok(await q.evaluate(() => document.body.classList.contains('is-kiosk')), 'kiosque');
                await q.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.pierre); await shown(q); await sleep(600);
                const txt = await q.textContent(card());
                assert.match(txt, /2e enfant sur 3/); assert.match(txt, /Louis MAZAUD/);
                assert.ok(!/Anne/.test(txt), 'Anne (vivante) jamais nommée'); assert.match(txt, /Personne vivante/);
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
                    bad: [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 1 && !e.closest('.leaflet-container, .h-mini-map, .person-map-stage, datalist'); }).slice(0, 5).map(e => (e.className || e.tagName) + '')}), sel);
                await q.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await q.waitForSelector(`#workspace [data-h-be-edit="${DEF}"]`, {timeout: 20000});
                await q.click(`#workspace [data-h-be-edit="${DEF}"]`); await q.waitForSelector('#workspace [data-fp]'); await sleep(500);
                await q.evaluate(() => document.querySelectorAll('#workspace .h-fx-beh').forEach(d => { d.open = true; }));
                let o = await over('#workspace .h-fp *, #workspace [data-be-fields] *, #workspace [data-be-preview] *');
                assert.ok(o.doc <= 1 && !o.bad.length, `${theme} éditeur : ${JSON.stringify(o)}`);
                await q.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.pierre); await q.waitForSelector(card(), {state: 'attached', timeout: 20000}); await sleep(600);
                await q.evaluate(() => document.querySelectorAll('#workspace .fsec.is-folded [data-fsec-fold]').forEach(b => b.click())); await sleep(500);
                await q.waitForFunction(s => { const e = document.querySelector(s); e?.scrollIntoView({block: 'center'}); return e && !e.classList.contains('is-lazy'); }, card(), {timeout: 15000}); await sleep(400);
                o = await over(`${card()} *`); assert.ok(o.doc <= 1 && !o.bad.length, `${theme} fiche : ${JSON.stringify(o)}`);
                await q.$eval(`${card()} [data-h-cb-edit="0"]`, b => b.click()); await q.waitForSelector('dialog[open] form [data-fx="quand"]'); await sleep(400);
                await q.click('dialog[open] [data-fxe-viaadd]'); await q.fill('dialog[open] [name="f_quand"]', '12 mai 1885'); await sleep(400);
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
