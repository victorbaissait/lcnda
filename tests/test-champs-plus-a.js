#!/usr/bin/env node
/* 🧩 Champs des blocs, lot A (assets/js/heritage-champs-plus-a.js, lib/champs_plus_a.php) : 🎂 âge à une date (naissance déduite),
 *  ⏳ « Durée seule (sans dates) » (un réglage de la sorte Période, heritage-champs-dates.js), 🧬 cM partagés (le calcul de l'onglet ADN),
 *  🧍 signalement physique (pieds, pouces → cm), 🔢 Sosa / d'Aboville (calculé), ⏰ échéance (les rappels de l'app, ↶ Annuler),
 *  ⚖️ qualité de la preuve, 🛠️ métier (dictionnaire des métiers anciens), 🎖️ titre, qualité, fonction, 🩺 cause de décès,
 *  🗺 pays à une date (CShapes), 📋 choix dans une liste de l'app.
 *  1. Serveur : réglages et valeurs nettoyés, texte simple ; 🔒 consultation (kiosque) : ni ADN ni échéance, un âge récent sans sa date,
 *     jamais « #12 ».
 *  2. Navigateur : palette (et pas de sorte en double) ; « Remplir » de bout en bout pour chaque sorte ; texte ; ⏰ rappel (↶ Annuler) ;
 *     consultation ; 390 px clair et sombre sans débordement ; aucune erreur JavaScript.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-champs-plus-a.js */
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
    {key: 'age', type: 'ageat', label: 'Âge au mariage'},
    {key: 'dur', type: 'period', label: 'Service', durOnly: true},
    {key: 'adn', type: 'dnacm', label: 'ADN'},
    {key: 'sig', type: 'physical', label: 'Signalement'},
    {key: 'sosa', type: 'sosanum', label: 'Numéros', show: 'both'},
    {key: 'ech', type: 'deadline', label: 'À faire'},
    {key: 'preuve', type: 'evidence', label: 'Preuve'},
    {key: 'metier', type: 'oldjob', label: 'Métier'},
    {key: 'titre', type: 'titleq', label: 'Qualité'},
    {key: 'deces', type: 'deathcause', label: 'Cause du décès'},
    {key: 'pays', type: 'countryat', label: 'Pays'},
    {key: 'acte', type: 'applist', label: 'Acte', list: 'event_type'},
    {key: 'etiq', type: 'applist', label: 'Étiquette', list: 'label'},
];
const NEW_TYPES = ['ageat', 'dnacm', 'physical', 'sosanum', 'deadline', 'evidence', 'oldjob', 'titleq', 'deathcause', 'countryat', 'applist'];

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-champsA-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Pierre','MAZAUD','male','deceased')"); $ids = ['pierre' => (int) $pdo->lastInsertId()];
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Jeanne','LACOMBE','female','deceased')"); $ids['jeanne'] = (int) $pdo->lastInsertId();
$et = $pdo->query("SELECT id, label FROM event_types WHERE scope='person' ORDER BY id LIMIT 1")->fetch();
if (!$et) { $pdo->exec("INSERT INTO event_types(scope,slug,label) VALUES('person','bapteme_essai','Baptême')"); $et = ['id' => $pdo->lastInsertId(), 'label' => 'Baptême']; }
$ids['et'] = (int) $et['id']; $ids['etLabel'] = (string) $et['label'];
$pdo->exec("INSERT INTO labels(name) VALUES('Branche VALOMBRE')"); $ids['label'] = (int) $pdo->lastInsertId();
echo json_encode($ids, JSON_UNESCAPED_UNICODE);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };

    /* ═════════ 1. serveur ═════════ */
    let DEF = 0;
    const RAW = {age: {y: '24', m: '3', d: '45', at: '  12 mai 1885 '}, dur: {y: '7', m: '2', w: '-1', d: 'x', approx: 'on', from: '1914'},
        adn: {cm: '230.27', segs: '9', longest: '41.5', who: 'un cousin DURAND', rel: 'Cousin germain 40 %'}, sig: {unit: 'pp', ft: '5', inch: '2', lig: '6', cm: '190', hair: 'châtains', eyes: 'bleus', marks: 'cicatrice au front', evil: 1},
        sosa: 'x', ech: {date: '2027-13-45', what: 'Commander l’acte de mariage', rid: '-3'}, preuve: {q: 'original', i: 'primary', e: 'magic', note: 'l’acte de baptême'},
        metier: {text: 'sabotier', key: 'pirate', when: 'en 1872'}, titre: {kind: 'roi', text: 'écuyer', ex: 'écuyer : le premier titre de noblesse'},
        deces: {text: 'fluxion de poitrine', ex: [['fluxion de poitrine', 'pneumonie ou pleurésie'], ['x'], 'y']}, pays: {place: 'Strasbourg', lat: '48.5734', lon: '7.7521', date: '1892', nat: 'allemande', then: 'Empire allemand', now: 'France'},
        acte: {id: String(ID.et)}, etiq: {id: ID.label}};
    await t('serveur : les sortes du lot A nettoyées ; réglages (liste, Sosa, durée seule) ; texte simple', async () => {
        const out = JSON.parse(php(String.raw`
$fields = json_decode(<<<'J'
${JSON.stringify([...FIELDS, {key: 'bad', type: 'applist', label: 'Mauvaise liste', list: 'users'}, {key: 'per', type: 'period', label: 'Période'}])}
J, true);
$d = save_custom_block_def($pdo, ['name' => 'Carnet LACOMBE', 'icon' => '🧩', 'display' => 'always', 'repeatable' => 1, 'fields' => $fields]);
$def = array_values(array_filter(custom_blocks_defs($pdo), fn($x) => (int) $x['id'] === (int) $d['id']))[0];
$raw = json_decode(<<<'J'
${JSON.stringify({...RAW, per: {from: '3 août 1914', to: '11 novembre 1918'}})}
J, true);
$id = save_custom_block_entry($pdo, ['block_id' => $d['id'], 'person_id' => ${ID.jeanne}, 'data' => $raw])['id'];
$s = $pdo->prepare('SELECT data_json FROM custom_block_entries WHERE id=?'); $s->execute([$id]); $v = json_decode($s->fetchColumn(), true);
$text = []; foreach ($def['fields'] as $f) { $text[$f['key']] = champs_plus_text($f, champs_plus_load($pdo, $f, $v[$f['key']] ?? null)); }
echo json_encode(['id' => $d['id'], 'fields' => $def['fields'], 'v' => $v, 'text' => $text, 'types' => custom_field_types()], JSON_UNESCAPED_UNICODE);`));
        DEF = out.id;
        const by = Object.fromEntries(out.fields.map(f => [f.key, f]));
        NEW_TYPES.forEach(k => assert.ok(out.types.includes(k), `${k} est une sorte connue du serveur`));
        ['duration', 'idformat', 'status'].forEach(k => assert.ok(!out.types.includes(k), `${k} : pas de sorte en double`));
        assert.strictEqual(by.dur.durOnly, true); assert.strictEqual(by.per.durOnly, false);
        assert.strictEqual(by.bad.list, 'event_type', 'liste inconnue : remise sur les types d’acte'); assert.strictEqual(by.etiq.list, 'label'); assert.strictEqual(by.sosa.show, 'both');
        const v = out.v;
        assert.deepStrictEqual(v.age, {y: 24, m: 3, d: 31, at: '12 mai 1885'});
        assert.deepStrictEqual(v.dur, {y: 7, m: 2, w: '', d: '', approx: 1}, 'durée seule : des nombres, sans dates');
        assert.deepStrictEqual(v.per, {from: '3 août 1914', to: '11 novembre 1918'}, 'une Période ordinaire ne change pas');
        assert.deepStrictEqual(v.adn, {cm: 230.3, segs: 9, longest: 41.5, who: 'un cousin DURAND', rel: 'Cousin germain 40 %'});
        assert.deepStrictEqual(v.sig, {unit: 'pp', ft: 5, inch: 2, lig: 6, hair: 'châtains', brows: '', eyes: 'bleus', front: '', nose: '', mouth: '', chin: '', face: '', skin: '', marks: 'cicatrice au front'});
        assert.ok(!('sosa' in v), 'Sosa : rien n’est gardé (calculé)');
        assert.deepStrictEqual(v.ech, {date: '', what: 'Commander l’acte de mariage', rid: ''});
        assert.deepStrictEqual(v.preuve, {q: 'original', i: 'primary', e: '', note: 'l’acte de baptême'});
        assert.deepStrictEqual(v.metier, {text: 'sabotier', key: 'sabotier', when: 'en 1872'}, 'clé inconnue → retrouvée dans le dictionnaire');
        assert.deepStrictEqual(v.titre, {kind: 'qualite', text: 'écuyer', when: '', ex: 'écuyer : le premier titre de noblesse'});
        assert.deepStrictEqual(v.deces, {text: 'fluxion de poitrine', ex: [['fluxion de poitrine', 'pneumonie ou pleurésie']]});
        assert.deepStrictEqual(v.pays, {place: 'Strasbourg', lat: 48.5734, lon: 7.7521, date: '1892', nat: 'allemande', then: 'Empire allemand', now: 'France'});
        assert.deepStrictEqual(v.acte, {k: 'event_type', id: ID.et}); assert.deepStrictEqual(v.etiq, {k: 'label', id: ID.label}); assert.deepStrictEqual(v.bad, {k: '', id: ''}, 'rien de choisi');
        const x = out.text;
        assert.strictEqual(x.age, '24 ans, 3 mois et 31 jours le 12 mai 1885'); assert.strictEqual(x.dur, 'environ 7 ans et 2 mois'); assert.strictEqual(x.per, '3 août 1914, 11 novembre 1918');
        assert.match(x.adn, /^230\.3 cM — avec un cousin DURAND — parenté probable/); assert.match(x.sig, /^taille 1,69 m, châtains, bleus, marques : cicatrice au front$/);
        assert.match(x.preuve, /source originale, information primaire, l’acte de baptême/); assert.match(x.metier, /^sabotier \(en 1872\) : Il creuse et façonne les sabots/);
        assert.match(x.titre, /écuyer — écuyer : le premier titre/); assert.match(x.deces, /« fluxion de poitrine » : pneumonie/);
        assert.match(x.pays, /Strasbourg, 1892 — pays de l’époque : Empire allemand — aujourd’hui : France — nationalité notée : allemande/);
        assert.strictEqual(x.acte, ID.etLabel); assert.strictEqual(x.etiq, 'Branche VALOMBRE');
        php(String.raw`$pdo->exec('DELETE FROM custom_block_entries'); $pdo->exec('INSERT OR IGNORE INTO custom_block_flags(block_id, person_id) VALUES(${DEF}, ${ID.pierre})');`);
    });

    await t('serveur 🔒 consultation : ni ADN ni échéance ; un âge à une date récente sans sa date ; une étiquette supprimée sans « #id »', async () => {
        php(String.raw`$pdo->exec('DELETE FROM custom_block_entries');`);
        php(String.raw`$raw = json_decode(<<<'J'
${JSON.stringify([
        {age: {y: 24, m: 3, at: '12 mai 1885'}, adn: {cm: 230}, ech: {date: '2027-03-01', what: 'Écrire aux archives'}, etiq: {id: ID.label}, metier: {text: 'sabotier'}},
        {age: {y: 30, at: '3 mars 1990'}, etiq: {id: 99999}},
    ])}
J, true);
foreach ($raw as $r) { save_custom_block_entry($pdo, ['block_id' => ${DEF}, 'person_id' => ${ID.jeanne}, 'data' => $r]); }`);
        const loadAll = () => JSON.parse(php(String.raw`$b = array_values(array_filter(custom_blocks_for_person($pdo, ${ID.jeanne}), fn($x) => (int) $x['id'] === ${DEF}))[0]; echo json_encode(array_column($b['entries'], 'data'), JSON_UNESCAPED_UNICODE);`));
        const open = loadAll();
        assert.strictEqual(open[0].adn.cm, 230); assert.strictEqual(open[0].ech.date, '2027-03-01'); assert.strictEqual(open[0].etiq.t, 'Branche VALOMBRE'); assert.match(open[0].metier.def, /sabots/);
        assert.strictEqual(open[1].etiq.n, 'Élément supprimé');
        kioskOn(true);
        let k; try { k = loadAll(); } finally { kioskOn(false); }
        assert.ok(k[0].adn === null || !('adn' in k[0]) || k[0].adn === undefined, 'ADN : rien en consultation : ' + JSON.stringify(k[0].adn));
        assert.ok(!k[0].ech, 'échéance : rien en consultation');
        assert.strictEqual(k[0].age.at, '12 mai 1885', 'une date de plus de 100 ans reste');
        assert.deepStrictEqual([k[1].age.at, k[1].age.hid, k[1].age.y], ['', 1, 30], 'une date de moins de 100 ans : cachée (l’âge reste)');
        assert.ok(!JSON.stringify(k).match(/#\s*\d+/), 'jamais « #id »');
        php(String.raw`$pdo->exec('DELETE FROM custom_block_entries');`);
    });

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const ready = q => q.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_FIELDS?.get('applist') && window.LCNDA_FIELDS?.get('period') && window.LCNDA_EXT?.maintenance?.block_editor && window.LCNDA_EXT?.openDialog, null, {timeout: 30000});
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        p.on('dialog', d => { errs.push('dialogue du navigateur : ' + d.message()); d.dismiss().catch(() => {}); });
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) console.log('  [console] ' + m.text().slice(0, 300)); });
        await p.goto(base); await ready(p);
        // 🔢 les numéros de l'app : Pierre est le Sosa 5, d'Aboville 1.2
        await p.evaluate(i => { localStorage.setItem('genealogie-sosa-map', JSON.stringify({[i]: 5})); localStorage.setItem('genealogie-daboville-map', JSON.stringify({[i]: '1.2'})); }, ID.pierre);
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; d.close(); })).then(() => sleep(200));
        const toastUndo = async re => { await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re); await sleep(800); };
        const openEditor = async id => { await closeDialogs(); if (await p.$('#workspace [data-be-cancel]')) { await p.click('#workspace [data-be-cancel]'); await sleep(400); } await p.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 20000});
            if (id) { await p.click(`#workspace [data-h-be-edit="${id}"]`); await p.waitForSelector('#workspace [data-fp]', {timeout: 10000}); await sleep(300); } };
        const card = () => `#workspace section[data-cb-def="${DEF}"]`;
        const shown = async (q = p) => { await q.waitForSelector(card(), {timeout: 20000}); await q.waitForFunction(s => { const e = document.querySelector(s); e?.scrollIntoView({block: 'center'}); return e && !e.classList.contains('is-lazy'); }, card(), {timeout: 15000}); };
        const openFiche = async () => { await closeDialogs(); await p.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.pierre); await shown(); await sleep(400); };
        const reminders = () => JSON.parse(php(String.raw`echo json_encode($pdo->query('SELECT id, title, reminder_due_at, reminder_done FROM standalone_reminders ORDER BY id')->fetchAll(), JSON_UNESCAPED_UNICODE);`));

        await t('registre et palette : les 11 sortes rangées dans leur catégorie ; pas de sorte en double (durée, identifiant, statut) ; réglages', async () => {
            const r = await p.evaluate(() => { const F = window.LCNDA_FIELDS; return {all: F.types(), cat: Object.fromEntries(F.all().map(d => [d.type, d.cat]))}; });
            NEW_TYPES.forEach(k => assert.ok(r.all.includes(k), k));
            ['duration', 'idformat', 'status'].forEach(k => assert.ok(!r.all.includes(k), `${k} : couvert par une sorte existante`));
            assert.deepStrictEqual(NEW_TYPES.map(k => r.cat[k]), ['dates', 'people', 'people', 'people', 'dates', 'choix', 'people', 'people', 'people', 'places', 'choix']);
            await openEditor(DEF);
            for (const k of NEW_TYPES) assert.ok(await p.$(`#workspace [data-fp-cat] [data-be-add="${k}"]`), `palette : ${k}`);
            await p.fill('#workspace [data-fp-q]', 'centimorgans');
            assert.deepStrictEqual(await p.$$eval('#workspace [data-be-add]', x => x.filter(e => e.offsetParent !== null).map(e => e.dataset.beAdd)), ['dnacm']);
            await p.fill('#workspace [data-fp-q]', '');
            const row = k => `#workspace [data-be-i]:has([data-be="label"][value="${k}"])`;
            assert.ok(await p.$(`${row('Service')} [data-be="durOnly"]:checked`), 'Période : « Durée seule » cochée');
            assert.strictEqual(await p.$eval(`${row('Étiquette')} [data-be="list"]`, e => e.value), 'label');
            assert.strictEqual(await p.$eval(`${row('Numéros')} [data-be="show"]`, e => e.value), 'both');
            for (const k of NEW_TYPES) { await p.click(`#workspace [data-be-add="${k}"]`); await sleep(120); }
            for (const k of NEW_TYPES) assert.ok(await p.$(`#workspace [data-be-preview] [data-fx-type="${k}"]`), `aperçu : ${k}`);
            await p.click('#workspace [data-be-cancel]'); await sleep(300);
        });

        let RID = 0;
        await t('« Remplir » sur la fiche : chaque sorte de bout en bout (saisie → serveur → affichage)', async () => {
            await openFiche();
            await p.$eval(`${card()} [data-h-cb-edit="0"]`, b => b.click()); await p.waitForSelector('dialog[open] form [data-fx="age"]', {timeout: 10000});
            const D = 'dialog[open] form';
            const out = async (sel, re, what) => { await p.waitForFunction(([s, r]) => new RegExp(r).test(document.querySelector(s)?.textContent || ''), [sel, re.source], {timeout: 10000}).catch(() => {}); assert.match(await p.textContent(sel), re, what); };
            // 🎂
            await p.fill(`${D} [name="f_age_y"]`, '24'); await p.fill(`${D} [name="f_age_m"]`, '3'); await p.fill(`${D} [name="f_age_d"]`, '5'); await p.fill(`${D} [name="f_age_at"]`, '12 mai 1885');
            await out(`${D} [data-fx="age"] [data-fxa-born]`, /naissance déduite : le 7 février 1861/, 'naissance déduite');
            // ⏳ durée seule
            assert.ok(!await p.$(`${D} [name="f_dur_from"]`), 'pas de dates');
            await p.fill(`${D} [name="f_dur_y"]`, '7'); await p.fill(`${D} [name="f_dur_m"]`, '2'); await p.check(`${D} [name="f_dur_approx"]`);
            await out(`${D} [data-fx="dur"] [data-fx-dur]`, /environ 7 ans et 2 mois/, 'durée');
            // 🧬
            await p.fill(`${D} [name="f_adn_cm"]`, '850'); await p.fill(`${D} [name="f_adn_segs"]`, '30'); await p.fill(`${D} [name="f_adn_who"]`, 'un cousin DURAND');
            await out(`${D} [data-fx="adn"] [data-fxa-dna]`, /%/, 'parenté probable (le calcul de l’onglet ADN)');
            assert.match(await p.textContent(`${D} [data-fx="adn"]`), /🔒/);
            // 🧍
            await p.selectOption(`${D} [name="f_sig_unit"]`, 'pp'); await p.fill(`${D} [name="f_sig_ft"]`, '5'); await p.fill(`${D} [name="f_sig_inch"]`, '2'); await p.fill(`${D} [name="f_sig_lig"]`, '6');
            await p.fill(`${D} [name="f_sig_hair"]`, 'châtains'); await p.fill(`${D} [name="f_sig_marks"]`, 'cicatrice au front');
            await out(`${D} [data-fx="sig"] [data-fxa-cm]`, /169,2 cm \(1,69 m\)/, 'pieds du roi → cm');
            // 🔢
            assert.match(await p.textContent(`${D} [data-fx="sosa"]`), /Sosa 5, génération 3, côté paternel · d’Aboville 1\.2/);
            // ⏰
            await p.fill(`${D} [name="f_ech_date"]`, '2027-03-01'); await p.fill(`${D} [name="f_ech_what"]`, 'Commander l’acte de mariage');
            await out(`${D} [data-fx="ech"] [data-fxa-due]`, /dans \d+ jours/, 'échéance');
            await p.click(`${D} [data-fx="ech"] [data-fxa-remind]`);
            await p.waitForFunction(() => Number(document.querySelector('dialog[open] [name="f_ech_rid"]')?.value) > 0, null, {timeout: 10000});
            let rs = reminders(); assert.strictEqual(rs.length, 1); assert.match(rs[0].title, /^Commander l’acte de mariage — Pierre MAZAUD/); assert.strictEqual(rs[0].reminder_due_at, '2027-03-01');
            await toastUndo('Rappel'); assert.deepStrictEqual(reminders(), [], '↶ Annuler retire le rappel');
            assert.strictEqual(await p.$eval(`${D} [name="f_ech_rid"]`, e => e.value), '');
            await p.click(`${D} [data-fx="ech"] [data-fxa-remind]`);
            await p.waitForFunction(() => Number(document.querySelector('dialog[open] [name="f_ech_rid"]')?.value) > 0, null, {timeout: 10000});
            RID = Number(await p.$eval(`${D} [name="f_ech_rid"]`, e => e.value));
            // ⚖️
            await p.click(`${D} [data-fx="preuve"] .h-fx-segbtn:has(input[name="f_preuve_q"][value="original"])`);
            await p.click(`${D} [data-fx="preuve"] .h-fx-segbtn:has(input[name="f_preuve_i"][value="primary"])`);
            await p.click(`${D} [data-fx="preuve"] .h-fx-segbtn:has(input[name="f_preuve_e"][value="indirect"])`);
            await out(`${D} [data-fx="preuve"] [data-fxa-ev]`, /Indice solide/, 'verdict');
            // 🛠️
            await p.fill(`${D} [name="f_metier"]`, 'sabotier'); await p.fill(`${D} [name="f_metier_when"]`, 'en 1872');
            await out(`${D} [data-fx="metier"] [data-fxa-job]`, /Sabotier.*sabots/, 'définition du dictionnaire');
            assert.ok(await p.$(`${D} [data-fx="metier"] [data-fxa-job] a[href^="https://"]`), 'licence ↗');
            // 🎖️
            await p.selectOption(`${D} [name="f_titre_kind"]`, 'titre'); await p.fill(`${D} [name="f_titre"]`, 'écuyer');
            await out(`${D} [data-fx="titre"] [data-fxa-tq]`, /« écuyer » : le premier titre de noblesse/, 'titre expliqué');
            // 🩺
            await p.fill(`${D} [name="f_deces"]`, 'fluxion de poitrine');
            await out(`${D} [data-fx="deces"] [data-fxa-dc]`, /pneumonie/, 'vieux mot expliqué');
            assert.match(await p.textContent(`${D} [data-fx="deces"] [data-fxa-dc]`), /pas un diagnostic/);
            // 🗺 (le lieu choisi dans le menu pose ses coordonnées)
            await p.evaluate(() => { const set = (n, v) => { const e = document.querySelector(`dialog[open] [name="${n}"]`); e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); };
                set('f_pays_place', 'Strasbourg'); set('f_pays_place_lat', '48.5734'); set('f_pays_place_lon', '7.7521'); });
            await p.fill(`${D} [name="f_pays_date"]`, '1892'); await p.fill(`${D} [name="f_pays_nat"]`, 'allemande');
            await p.waitForFunction(() => document.querySelector('dialog[open] [name="f_pays_then"]')?.value, null, {timeout: 20000});
            const then = await p.$eval(`${D} [name="f_pays_then"]`, e => e.value);
            assert.match(then, /allem|German|Prusse|Reich/i, 'Strasbourg en 1892 : ' + then);
            assert.ok(await p.$(`${D} [data-fx="pays"] [data-fxa-ca] a[href^="https://"]`), 'licence CShapes ↗');
            // 📋
            await p.selectOption(`${D} [name="f_acte"]`, String(ID.et));
            await p.click('dialog[open] .modal-actions button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('dialog[open] form [data-fx]'), null, {timeout: 10000});
            await p.waitForFunction(s => { const e = document.querySelector(s); e?.scrollIntoView({block: 'center'}); return /sabotier/.test(e?.textContent || ''); }, card(), {timeout: 15000});
            const saved = JSON.parse(php(String.raw`echo $pdo->query('SELECT data_json FROM custom_block_entries ORDER BY id DESC LIMIT 1')->fetchColumn();`));
            assert.deepStrictEqual(saved.age, {y: 24, m: 3, d: 5, at: '12 mai 1885'}); assert.deepStrictEqual(saved.dur, {y: 7, m: 2, w: '', d: '', approx: 1});
            assert.strictEqual(saved.adn.cm, 850); assert.strictEqual(saved.adn.segs, 30); assert.ok(saved.adn.rel, 'la parenté probable est gardée');
            assert.deepStrictEqual([saved.sig.unit, saved.sig.ft, saved.sig.inch, saved.sig.lig, saved.sig.hair], ['pp', 5, 2, 6, 'châtains']);
            assert.ok(!('sosa' in saved)); assert.deepStrictEqual(saved.ech, {date: '2027-03-01', what: 'Commander l’acte de mariage', rid: RID});
            assert.deepStrictEqual(saved.preuve, {q: 'original', i: 'primary', e: 'indirect', note: ''}); assert.deepStrictEqual(saved.metier, {text: 'sabotier', key: 'sabotier', when: 'en 1872'});
            assert.strictEqual(saved.titre.kind, 'titre'); assert.match(saved.titre.ex, /^écuyer : le premier titre/); assert.strictEqual(saved.deces.ex[0][0], 'fluxion de poitrine');
            assert.deepStrictEqual([saved.pays.place, saved.pays.lat, saved.pays.date, saved.pays.nat, saved.pays.then], ['Strasbourg', 48.5734, '1892', 'allemande', then]);
            assert.deepStrictEqual(saved.acte, {k: 'event_type', id: ID.et});
            const txt = await p.textContent(card());
            for (const re of [/24 ans, 3 mois et 5 jours/, /naissance déduite : le 7 février 1861/, /environ 7 ans et 2 mois/, /850 cM/, /un cousin DURAND/, /1,69 m \(5 pieds 2 pouces 6 lignes de pouce\)/, /châtains/, /Sosa 5/, /d’Aboville 1\.2/,
                /1er mars 2027/, /Commander l’acte de mariage/, /Indice solide/, /sabotier/, /sabots/, /écuyer/, /fluxion de poitrine/, /pneumonie/, /Strasbourg/, new RegExp(then), /allemande/, new RegExp(ID.etLabel)]) assert.match(txt, re);
            assert.ok(!/#\s*\d/.test(txt), 'jamais « #id »');
            assert.ok(!await p.$(`${card()} input, ${card()} select, ${card()} textarea`), 'l’affichage ne contient aucune case');
        });

        await t('⏰ un rappel fait (Listes → Rappels) se lit sur la fiche ; « Voir les rappels » ouvre la liste', async () => {
            php(String.raw`$pdo->exec('UPDATE standalone_reminders SET reminder_done=1 WHERE id=${RID}');`);
            await openFiche();
            assert.match(await p.textContent(card()), /✅ fait/);
            await p.$eval(`${card()} [data-fxa-reminders]`, b => b.click()); await sleep(800);
            assert.deepStrictEqual(await p.evaluate(() => [window.LCNDA_APP.state.module, window.LCNDA_APP.state.listType]), ['listes', 'reminders']);
        });

        await t('texte simple (impression, export, recherche) : chaque sorte', async () => {
            await openFiche();
            const r = await p.evaluate(() => {
                const F = window.LCNDA_FIELDS, A = window.LCNDA_APP, b = A.state.currentPerson.heritage.custom_blocks.find(x => x.name === 'Carnet LACOMBE'), e = b.entries[0];
                return {text: Object.fromEntries(b.fields.map(f => [f.key, F.text(f, e.data[f.key], {entry: e, data: e.data, fields: b.fields, detail: {person: A.state.currentPerson.person}})])),
                    births: [F.ageBirth({y: 24, m: 3, d: 5, at: '12 mai 1885'})?.text, F.ageBirth({y: 24, m: 3, at: '12 mai 1885'})?.text, F.ageBirth({y: 24, at: '1885'})?.text], h: Math.round(F.heightCm({unit: 'pp', ft: 5, inch: 2, lig: 6}) * 10) / 10};
            });
            const x = r.text;
            assert.strictEqual(x.age, '24 ans, 3 mois et 5 jours le 12 mai 1885 — naissance déduite : le 7 février 1861');
            assert.strictEqual(x.dur, 'environ 7 ans et 2 mois'); assert.match(x.adn, /^850 cM, 30 segments — avec un cousin DURAND — parenté probable : /);
            assert.match(x.sig, /^taille 1,69 m \(5 pieds 2 pouces 6 lignes de pouce\)/); assert.match(x.sig, /châtains/); assert.strictEqual(x.sosa, 'Sosa 5, génération 3, côté paternel · d’Aboville 1.2');
            assert.match(x.ech, /^1er mars 2027 — Commander l’acte de mariage — fait$/); assert.match(x.preuve, /Indice solide/);
            assert.match(x.metier, /^sabotier \(en 1872\)/); assert.match(x.titre, /^écuyer \(titre\) — « écuyer » : le premier titre/); assert.match(x.deces, /^fluxion de poitrine — « fluxion de poitrine » : pneumonie/);
            assert.match(x.pays, /^Strasbourg, 1892 — pays de l’époque : /); assert.strictEqual(x.acte, r.text.acte); assert.ok(x.acte && !/#/.test(x.acte));
            assert.strictEqual(r.births[0], 'le 7 février 1861'); assert.match(r.births[1], /^entre le .* 1861 et le .* 1861$/); assert.match(r.births[2], /^vers 1861 \(1860 ou 1861\)$/);
            assert.strictEqual(r.h, 169.2);
        });

        await t('consultation (kiosque) : lecture seule ; ni ADN ni échéance ; un âge récent sans sa date ; pas de bouton', async () => {
            php(String.raw`save_custom_block_entry($pdo, ['block_id' => ${DEF}, 'person_id' => ${ID.pierre}, 'data' => ['age' => ['y' => 30, 'at' => '3 mars 1990'], 'metier' => ['text' => 'tisserand']]]);`);
            kioskOn(true);
            try {
                const c2 = await browser.newContext({viewport: {width: 1280, height: 900}}); const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message));
                await q.goto(base); await ready(q);
                assert.ok(await q.evaluate(() => document.body.classList.contains('is-kiosk')), 'kiosque');
                await q.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.pierre); await shown(q); await sleep(500);
                const txt = await q.textContent(card());
                assert.match(txt, /sabotier/); assert.match(txt, /7 février 1861/, 'une date ancienne reste');
                assert.ok(!/850 cM|DURAND|Commander l’acte|mars 2027|3 mars 1990/.test(txt), 'ni ADN, ni échéance, ni date récente');
                assert.match(txt, /30 ans/);
                assert.ok(!await q.$(`${card()} [data-h-cb-edit], ${card()} input, ${card()} select, ${card()} [data-fxa-reminders], ${card()} [data-fxa-remind]`), 'ni ✎, ni case, ni bouton de rappel');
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
                    bad: [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 1 && !e.closest('.leaflet-container, .h-mini-map, datalist'); }).slice(0, 5).map(e => (e.className || e.tagName) + '')}), sel);
                await q.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await q.waitForSelector(`#workspace [data-h-be-edit="${DEF}"]`, {timeout: 20000});
                await q.click(`#workspace [data-h-be-edit="${DEF}"]`); await q.waitForSelector('#workspace [data-fp]'); await sleep(500);
                await q.evaluate(() => document.querySelectorAll('#workspace .h-fx-beh').forEach(d => { d.open = true; }));
                let o = await over('#workspace .h-fp *, #workspace [data-be-fields] *, #workspace [data-be-preview] *');
                assert.ok(o.doc <= 1 && !o.bad.length, `${theme} éditeur : ${JSON.stringify(o)}`);
                await q.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.pierre); await q.waitForSelector(card(), {state: 'attached', timeout: 20000}); await sleep(600);
                await q.evaluate(() => document.querySelectorAll('#workspace .fsec.is-folded [data-fsec-fold]').forEach(b => b.click())); await sleep(500);
                await q.waitForFunction(s => { const e = document.querySelector(s); e?.scrollIntoView({block: 'center'}); return e && !e.classList.contains('is-lazy'); }, card(), {timeout: 15000}); await sleep(300);
                o = await over(`${card()} *`); assert.ok(o.doc <= 1 && !o.bad.length, `${theme} fiche : ${JSON.stringify(o)}`);
                await q.$eval(`${card()} [data-h-cb-edit="0"]`, b => b.click()); await q.waitForSelector('dialog[open] form [data-fx="age"]'); await sleep(400);
                await q.selectOption('dialog[open] [name="f_sig_unit"]', 'pp'); await q.evaluate(() => document.querySelectorAll('dialog[open] details').forEach(d => { d.open = true; }));
                await q.fill('dialog[open] [name="f_metier"]', 'tisserand'); await q.fill('dialog[open] [name="f_deces"]', 'mal caduc'); await sleep(800);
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
