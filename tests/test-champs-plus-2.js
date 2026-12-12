#!/usr/bin/env node
/* 🧩 Champs des blocs, lot 2 : les sortes 17 à 26 (👤 personnes et liens, 📍 lieux) des blocs faits soi-même.
 *  JS : assets/js/heritage-champs-liens.js (17-22), assets/js/heritage-champs-lieux.js (23-26) ; serveur : lib/champs_plus_liens.php,
 *  lib/champs_plus_lieux.php (+ le crochet 'load' de lib/champs_plus.php, relu dans custom_blocks_for_person).
 *   17 people · 18 relation · 19 event · 20 sourceref · 21 archref · 22 applink · 23 address · 24 gps · 25 placedate · 26 trip
 *  1. Serveur : réglages et valeurs nettoyés (numéros seulement, jamais un nom ; lien d'image http(s) seulement ; lieux géocodés sans
 *     réseau) ; relecture des noms et des titres ; 🔒 en consultation une personne vivante ou une fiche confidentielle n'est jamais
 *     nommée (« Personne vivante », « Fiche confidentielle »), un événement ou une enquête qui la concerne est caché ; le menu de choix
 *     commun connaît ✨ trésors et 🧺 paniers (et les filtre en consultation).
 *  2. Navigateur : registre et palette ; éditeur (réglages, aperçu) ; « Remplir » sur la fiche avec le vrai menu de choix et la petite
 *     carte cliquée ; ce qui est enregistré ; l'affichage (des noms, jamais « #12 ») ; le texte simple ; consultation (kiosque) :
 *     rien de privé ni dans l'affichage, ni dans le texte simple, ni dans les données reçues ; 390 px clair et sombre sans débordement ;
 *     aucune erreur JavaScript.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-champs-plus-2.js */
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
const near = (a, b, d = 0.001) => Math.abs(Number(a) - Number(b)) < d;

/** le bloc d'essai : un champ de chaque nouvelle sorte */
const FIELDS = [
    {key: 'temoins', type: 'people', label: 'Témoins', options: ['témoin', 'marraine', 'voisin']},
    {key: 'lien', type: 'relation', label: 'Relation'},
    {key: 'evt', type: 'event', label: 'Événement'},
    {key: 'src', type: 'sourceref', label: 'Source'},
    {key: 'cote', type: 'archref', label: 'Cote'},
    {key: 'app', type: 'applink', label: 'Voir aussi', kinds: 'evil'},
    {key: 'panier', type: 'applink', label: 'Panier', kinds: 'basket'},
    {key: 'adr', type: 'address', label: 'Adresse'},
    {key: 'pt', type: 'gps', label: 'Point'},
    {key: 'ou', type: 'placedate', label: 'Où et quand'},
    {key: 'route', type: 'trip', label: 'Trajet', mode: 'avion'},
];
const NEW_TYPES = ['people', 'relation', 'event', 'sourceref', 'archref', 'applink', 'address', 'gps', 'placedate', 'trip'];
const TULLE = [45.2671, 1.7703], PARIS = [48.8566, 2.3522];
const kmTP = (() => { const r = Math.PI / 180, h = Math.sin((PARIS[0] - TULLE[0]) * r / 2) ** 2 + Math.cos(TULLE[0] * r) * Math.cos(PARIS[0] * r) * Math.sin((PARIS[1] - TULLE[1]) * r / 2) ** 2; return Math.round(2 * 6371.0088 * Math.asin(Math.sqrt(h))); })();

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-champs2-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$per = function ($f, $l, $g, $st, $priv = 0) use ($pdo) { $pdo->prepare('INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,?)')->execute([$f, $l, $g, $st, $priv]); return (int) $pdo->lastInsertId(); };
$ids = ['pierre' => $per('Pierre', 'MAZAUD', 'male', 'deceased'), 'jeanne' => $per('Jeanne', 'LACOMBE', 'female', 'deceased'), 'paul' => $per('Paul', 'DURAND', 'male', 'living'), 'louise' => $per('Louise', 'VALOMBRE', 'female', 'deceased', 1)];
$pdo->exec("INSERT INTO places(name,county,country,latitude,longitude) VALUES('Tulle','Corrèze','France',45.2671,1.7703)"); $ids['tulle'] = (int) $pdo->lastInsertId();
$pdo->exec("INSERT INTO places(name,county,country,latitude,longitude) VALUES('Paris','Paris','France',48.8566,2.3522)");
$et = $pdo->query("SELECT id, label FROM event_types WHERE scope='person' AND slug='birth'")->fetch();
if (!$et) { $pdo->exec("INSERT INTO event_types(scope,slug,label) VALUES('person','birth','Naissance')"); $et = ['id' => $pdo->lastInsertId(), 'label' => 'Naissance']; }
$ids['birth_label'] = $et['label'];
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES('person',?,?,?,?,?)");
$ev->execute([$ids['pierre'], $et['id'], '12 mai 1885', 1885, $ids['tulle']]); $ids['ev_pierre'] = (int) $pdo->lastInsertId();
$ev->execute([$ids['paul'], $et['id'], '3 mars 1990', 1990, $ids['tulle']]); $ids['ev_paul'] = (int) $pdo->lastInsertId();
$pdo->exec("INSERT INTO sources(title,author) VALUES('Registres paroissiaux de Tulle','Archives de la Corrèze')"); $ids['src'] = (int) $pdo->lastInsertId();
if (function_exists('archive_services_schema')) { archive_services_schema($pdo); }
$pdo->exec("INSERT INTO archive_services(name,short_name,kind,city) VALUES('Archives départementales de la Corrèze','AD 19','dept','Tulle')"); $ids['svc'] = (int) $pdo->lastInsertId();
$pdo->prepare('INSERT INTO investigations(person_id,title) VALUES(?,?)')->execute([$ids['pierre'], 'Recherche sur les MAZAUD']); $ids['inv'] = (int) $pdo->lastInsertId();
$pdo->prepare('INSERT INTO investigations(person_id,title) VALUES(?,?)')->execute([$ids['paul'], 'Recherche du soldat']); $ids['inv_paul'] = (int) $pdo->lastInsertId();
if (!function_exists('tresor_hidden_people')) { require_once 'lib/tresors.php'; }
$pdo->prepare("INSERT INTO tresor_items(kind,person_id,title) VALUES('recipe',?,?)")->execute([$ids['pierre'], 'La soupe aux châtaignes']); $ids['tresor'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO tresor_items(kind,person_id,title) VALUES('recipe',?,?)")->execute([$ids['paul'], 'Le gâteau du dimanche']); $ids['tresor_paul'] = (int) $pdo->lastInsertId();
require_once 'lib/connexions.php'; cx_schema($pdo);
$pdo->exec("INSERT INTO cx_baskets(name) VALUES('Panier des MAZAUD')"); $ids['basket'] = (int) $pdo->lastInsertId();
echo json_encode($ids, JSON_UNESCAPED_UNICODE);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };

    /* ═════════ 1. serveur ═════════ */
    let DEF = 0;
    await t('serveur : réglages et valeurs des 10 sortes nettoyés (numéros seulement, lien http(s), lieux géocodés sans réseau)', async () => {
        const out = JSON.parse(php(String.raw`
$fields = json_decode(<<<'J'
${JSON.stringify(FIELDS)}
J, true);
$d = save_custom_block_def($pdo, ['name' => 'Carnet des liens', 'icon' => '🧩', 'display' => 'always', 'repeatable' => 1, 'fields' => $fields]);
$def = array_values(array_filter(custom_blocks_defs($pdo), fn($x) => (int) $x['id'] === (int) $d['id']))[0];
$raw = json_decode(<<<'J'
${JSON.stringify({
    temoins: [{id: ID.jeanne, role: 'x'.repeat(60), evil: 1}, {id: ID.jeanne, role: 'doublon'}, 'txt:Marcel LACOMBE', {txt: ''}, 'abc', {id: -3}, {id: ID.paul, primary: true}],
    lien: {a: ID.jeanne, b: 'txt:Marcel LACOMBE', rel: 'témoin de', n: 'Jeanne LACOMBE'},
    evt: 999999, src: {id: ID.src, page: 'f° 12', t: 'un titre recopié'},
    cote: {svc: 'txt:AD Corrèze', series: '3 E', num: '3 E 245', url: 'javascript:alert(1)'},
    app: {k: 'evil', id: 3}, panier: {k: 'investigation', id: ID.inv},
    adr: {street: '12 rue du Moulin', place: 'Tulle', lat: '', lon: ''},
    pt: {lat: '91', lon: '2', label: 'hors du monde'},
    ou: {place: 'Paris', date: '12 mai 1885'},
    route: {a: {text: 'Tulle'}, b: {text: 'Paris', lat: '48.8566', lon: '2.3522'}, mode: 'avion', year: '1850'},
})}
J, true);
$id = save_custom_block_entry($pdo, ['block_id' => $d['id'], 'person_id' => ${ID.pierre}, 'data' => $raw])['id'];
$s = $pdo->prepare('SELECT data_json FROM custom_block_entries WHERE id=?'); $s->execute([$id]); $v = json_decode($s->fetchColumn(), true);
$by = array_column($def['fields'], null, 'key');
$text = []; foreach ($def['fields'] as $f) { $text[$f['key']] = champs_plus_text($f, champs_plus_load($pdo, $f, $v[$f['key']] ?? null)); }
$pdo->exec('DELETE FROM custom_block_entries');
echo json_encode(['id' => $d['id'], 'fields' => $by, 'v' => $v, 'text' => $text, 'types' => custom_field_types()], JSON_UNESCAPED_UNICODE);`));
        DEF = out.id;
        NEW_TYPES.forEach(k => assert.ok(out.types.includes(k), `${k} est une sorte connue du serveur`));
        assert.strictEqual(out.fields.app.kinds, 'all', 'applink : une sorte inconnue → toutes'); assert.strictEqual(out.fields.panier.kinds, 'basket');
        assert.strictEqual(out.fields.route.mode, '', 'trip : un moyen inconnu → le plus probable');
        const v = out.v;
        assert.deepStrictEqual(v.temoins, [{id: ID.jeanne, role: 'x'.repeat(40), p: false}, {txt: 'Marcel LACOMBE', role: '', p: false}, {id: ID.paul, role: '', p: true}], 'sans doublon ni nom recopié');
        assert.deepStrictEqual(v.lien, {a: {id: ID.jeanne}, b: {txt: 'Marcel LACOMBE'}, rel: 'témoin de'});
        assert.deepStrictEqual(v.evt, {id: ''}, 'un événement qui n’existe pas : rien');
        assert.deepStrictEqual(v.src, {id: ID.src, page: 'f° 12'}, 'le titre n’est jamais gardé');
        assert.deepStrictEqual(v.cote, {svc: {txt: 'AD Corrèze'}, series: '3 E', num: '3 E 245', url: ''}, 'javascript: refusé');
        assert.deepStrictEqual(v.app, {k: '', id: ''}); assert.deepStrictEqual(v.panier, {k: '', id: ''}, 'une enquête dans un champ « paniers seulement » : refusée');
        assert.strictEqual(v.adr.street, '12 rue du Moulin'); assert.strictEqual(v.adr.place, 'Tulle'); assert.ok(near(v.adr.lat, TULLE[0]) && near(v.adr.lon, TULLE[1]), 'adresse géocodée (la base) : ' + JSON.stringify(v.adr)); assert.strictEqual(v.adr.precise, 0);
        assert.deepStrictEqual(v.pt, {lat: null, lon: null, label: ''}, 'latitude 91 refusée');
        assert.ok(near(v.ou.lat, PARIS[0]) && v.ou.date === '12 mai 1885', 'lieu + date géocodé');
        assert.ok(near(v.route.a.lat, TULLE[0]) && near(v.route.b.lon, PARIS[1]), 'trajet : départ géocodé'); assert.strictEqual(v.route.mode, ''); assert.strictEqual(v.route.year, 1850);
        // le texte simple côté serveur (export, recherche) : des noms relus, jamais un numéro
        assert.match(out.text.temoins, /^Jeanne LACOMBE.*, x{40} ; Marcel LACOMBE ; Paul DURAND/);
        assert.strictEqual(out.text.lien, 'Jeanne LACOMBE — témoin de — Marcel LACOMBE');
        assert.strictEqual(out.text.src, 'Registres paroissiaux de Tulle, f° 12');
        assert.strictEqual(out.text.cote, 'AD Corrèze, 3 E, 3 E 245');
        assert.strictEqual(out.text.adr, '12 rue du Moulin, Tulle');
        assert.strictEqual(out.text.ou, 'Paris, 12 mai 1885');
        assert.match(out.text.route, new RegExp(`^Tulle → Paris : ${kmTP} km$`));
        Object.values(out.text).forEach(x => assert.ok(!/#\d/.test(x), 'jamais « #12 » : ' + x));
    });

    const sample = {temoins: [{id: ID.jeanne, role: 'marraine', p: true}, {id: ID.paul, role: 'témoin'}, {id: ID.louise, role: 'voisin'}], lien: {a: {id: ID.louise}, b: {id: ID.pierre}, rel: 'ami de'},
        evt: {id: ID.ev_paul}, app: {k: 'investigation', id: ID.inv_paul}, src: {id: ID.src}, cote: {svc: {id: ID.svc}, num: '3 E 245'}, panier: {k: 'basket', id: ID.basket}};
    const loadAll = () => JSON.parse(php(String.raw`
$def = array_values(array_filter(custom_blocks_defs($pdo), fn($x) => (int) $x['id'] === ${DEF}))[0]; $v = json_decode(<<<'J'
${JSON.stringify(sample)}
J, true);
$o = []; foreach ($def['fields'] as $f) { if (array_key_exists($f['key'], $v)) { $l = champs_plus_load($pdo, $f, champs_plus_value($pdo, $f, $v[$f['key']])); $o[$f['key']] = ['v' => $l, 't' => champs_plus_text($f, $l)]; } }
$o['_tr'] = array_column(picker_search($pdo, ['kind' => 'tresor', 'q' => ''])['groups'][0]['items'] ?? [], 'title');
$o['_bk'] = array_column(picker_search($pdo, ['kind' => 'basket', 'q' => 'panier'])['groups'][0]['items'] ?? [], 'title');
$o['_trapp'] = champs_plus_load($pdo, ['key' => 'x', 'type' => 'applink', 'kinds' => 'all'], ['k' => 'tresor', 'id' => ${ID.tresor_paul}]);
echo json_encode($o, JSON_UNESCAPED_UNICODE);`));
    await t('serveur : relecture des noms et des titres ; 🔒 en consultation ni personne vivante, ni fiche confidentielle, ni ce qui les concerne ; ✨ trésors et 🧺 paniers dans le menu de choix', async () => {
        const n = loadAll();
        assert.deepStrictEqual(n.temoins.v.map(x => x.n), ['Jeanne LACOMBE', 'Paul DURAND', 'Louise VALOMBRE']);
        assert.strictEqual(n.lien.t, 'Louise VALOMBRE — ami de — Pierre MAZAUD (1885–?)');
        assert.match(n.evt.t, new RegExp(`^${ID.birth_label}, 3 mars 1990, Tulle`)); assert.strictEqual(n.app.v.t, 'Recherche du soldat');
        assert.match(n.cote.t, /^Archives départementales de la Corrèze, 3 E 245$/); assert.strictEqual(n.panier.t, 'Panier des MAZAUD');
        assert.deepStrictEqual(n._tr.sort(), ['La soupe aux châtaignes', 'Le gâteau du dimanche']); assert.deepStrictEqual(n._bk, ['Panier des MAZAUD']);
        kioskOn(true);
        let k; try { k = loadAll(); } finally { kioskOn(false); }
        const all = JSON.stringify(k);
        for (const bad of ['DURAND', 'VALOMBRE', 'Paul', 'Louise', 'soldat', '1990', 'gâteau', String(ID.paul) + ',']) assert.ok(!all.includes(bad), `consultation : « ${bad} » ne paraît pas — ${all.slice(0, 400)}`);
        assert.deepStrictEqual(k.temoins.v.map(x => [x.id, x.n, x.hid]), [[ID.jeanne, 'Jeanne LACOMBE', undefined], [0, 'Personne vivante', 1], [0, 'Fiche confidentielle', 1]]);
        assert.strictEqual(k.temoins.t, 'Jeanne LACOMBE, marraine ; Personne vivante, témoin ; Fiche confidentielle, voisin');
        assert.strictEqual(k.lien.t, 'Fiche confidentielle — ami de — Pierre MAZAUD (1885–?)');
        assert.deepStrictEqual([k.evt.v.n, k.evt.v.id, k.app.v.n, k.app.v.id], ['Événement caché', 0, 'Élément caché', 0]);
        assert.ok(!k._tr.includes('Le gâteau du dimanche'), 'le trésor d’une personne vivante : pas dans le menu (règles de lib/tresors.php)'); assert.strictEqual(k._trapp.n, 'Élément caché');
        assert.strictEqual(k.panier.t, 'Panier des MAZAUD');
    });

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const ready = q => q.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_FIELDS?.get('trip') && window.LCNDA_FIELDS?.get('applink') && window.LCNDA_PICKER?.pickerSet && window.LCNDA_EXT?.miniMap && window.LCNDA_EXT?.placeField && window.LCNDA_EXT?.maintenance?.block_editor && window.LCNDA_EXT?.openDialog, null, {timeout: 30000});
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        p.on('dialog', d => { errs.push('dialogue du navigateur : ' + d.message()); d.dismiss().catch(() => {}); });
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) console.log('  [console] ' + m.text().slice(0, 300)); });
        await p.goto(base); await ready(p);
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; d.close(); })).then(() => sleep(200));
        const openEditor = async id => { await closeDialogs(); if (await p.$('#workspace [data-be-cancel]')) { await p.click('#workspace [data-be-cancel]'); await sleep(400); } await p.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 20000});
            if (id) { await p.click(`#workspace [data-h-be-edit="${id}"]`); await p.waitForSelector('#workspace [data-fp]', {timeout: 10000}); await sleep(300); } };
        const card = () => `#workspace section[data-cb-def="${DEF}"]`;
        const shown = async (q = p) => { await q.waitForSelector(card(), {timeout: 20000}); await q.waitForFunction(s => { const e = document.querySelector(s); e?.scrollIntoView({block: 'center'}); return e && !e.classList.contains('is-lazy'); }, card(), {timeout: 15000}); };
        const openFiche = async () => { await closeDialogs(); await p.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.pierre); await shown(); await sleep(400); };
        const D = 'dialog[open] form';
        /** le vrai menu de choix : taper, puis cliquer la ligne trouvée */
        const pick = async (scope, q, re) => {
            await p.click(`${scope} .pk-search:not([hidden]) .pk-input`); await p.fill(`${scope} .pk-search:not([hidden]) .pk-input`, q);
            const row = p.locator(`${scope} .pk-item.pk-row`, {hasText: re}).first(); await row.waitFor({timeout: 10000}); await row.click(); await sleep(300);
        };
        const pset = (sel, value) => p.evaluate(([s, v]) => window.LCNDA_PICKER.pickerSet(document.querySelector(s), v), [sel, value]).then(() => sleep(400));
        /** la petite carte prête (heritage-mini-carte.js), puis un clic à (dx, dy) du centre */
        const clickMap = async (scope, dx = 0, dy = 0) => {
            await p.waitForFunction(s => { const el = document.querySelector(s); el?.scrollIntoView({block: 'center'}); const c = el && window.LCNDA_EXT.miniMapOf?.(el); return !!(c?.view && c.w); }, `${scope} [data-fx-map] .h-map`, {timeout: 15000});
            const b = await p.$eval(`${scope} [data-fx-map] .h-map`, e => { const r = e.getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; });
            await p.mouse.click(b.x + dx, b.y + dy); await sleep(400);
        };

        await t('registre et palette : les 10 sortes, 👤 dans « Personnes et liens », 📍 dans « Lieux »', async () => {
            const r = await p.evaluate(t2 => Object.fromEntries(t2.map(k => { const d = window.LCNDA_FIELDS.get(k); return [k, d && [d.cat, !!d.icon, !!d.label, !!d.help]]; })), NEW_TYPES);
            NEW_TYPES.forEach((k, i) => assert.deepStrictEqual(r[k], [i < 6 ? 'people' : 'places', true, true, true], k));
            await openEditor(DEF);
            const MERGED = {people: 'person', placedate: 'place'}; // fusion des doublons : réglages de 👤 Personne(s) et 📍 Lieu, plus de bouton à part
            for (const k of NEW_TYPES) assert.ok(await p.$(`#workspace [data-fp-cat="${k === 'address' || k === 'gps' || k === 'placedate' || k === 'trip' ? 'places' : 'people'}"] [data-be-add="${MERGED[k] || k}"]`), `palette : ${k}`);
            for (const k of Object.keys(MERGED)) assert.ok(!await p.$(`#workspace [data-fp] [data-be-add="${k}"]`), `palette : plus de bouton ${k}`);
        });

        await t('éditeur : réglages (rôles proposés, sortes d’éléments, moyen du trajet) ; une sorte de chaque, montrée dans l’aperçu', async () => {
            await openEditor(DEF);
            const row = k => `#workspace [data-be-i]:has([data-be="label"][value="${k}"])`;
            assert.strictEqual(await p.$eval(`${row('Témoins')} textarea[data-be="options"]`, e => e.value), 'témoin\nmarraine\nvoisin');
            assert.strictEqual(await p.$eval(`${row('Voir aussi')} select[data-be="kinds"]`, e => e.value), 'all');
            assert.strictEqual(await p.$eval(`${row('Panier')} select[data-be="kinds"]`, e => e.value), 'basket');
            assert.deepStrictEqual(await p.$$eval(`${row('Trajet')} select[data-be="mode"] option`, x => x.map(o => o.value)), ['', 'pied', 'cheval', 'diligence', 'riviere', 'mer', 'train']);
            const addType = async k => { const head = await p.evaluate(x => window.LCNDA_FIELDS.headOf(x), k); await p.click(`#workspace [data-fp] [data-be-add="${head}"]`); await sleep(120); if (head !== k) { const el = await p.$('#workspace [data-be-fields] > [data-be-i]:last-child [data-be-variant]'); if (await el.evaluate(e => e.type === 'checkbox')) await el.click(); else await el.selectOption(k); await sleep(150); } }; // fusion des doublons : une sorte fusionnée s'ajoute par sa tête + le réglage de sa famille
            for (const k of NEW_TYPES) await addType(k);
            const types = await p.$$eval('#workspace [data-be-i]', x => x.map(e => e.dataset.beType));
            assert.deepStrictEqual(types.slice(-10), NEW_TYPES);
            for (const k of NEW_TYPES) assert.ok(await p.$(`#workspace [data-be-preview] [data-fx-type="${k}"]`), `aperçu : ${k}`);
            assert.ok(await p.$('#workspace [data-be-preview] [data-fx-type="people"] .pk-roles'), 'aperçu : le menu de choix avec rôles');
            await p.click('#workspace [data-be-cancel]'); await sleep(300);
        });

        let saved = null;
        await t('« Remplir » sur la fiche : chaque sorte de bout en bout (vrai menu de choix, petite carte cliquée) ; ce qui est enregistré', async () => {
            await openFiche();
            await p.$eval(`${card()} [data-h-cb-edit="0"]`, b => b.click()); await p.waitForSelector(`${D} [data-fx="temoins"]`, {timeout: 10000});
            // 17 👥 : deux personnes par le menu, puis les rôles
            await pick(`${D} [data-fx="temoins"] [data-zone="primary"]`, 'Jeanne', /Jeanne LACOMBE/);
            await pick(`${D} [data-fx="temoins"] [data-zone="secondary"]`, 'DURAND', /Paul DURAND/);
            const hv = JSON.parse(await p.$eval(`${D} [name="f_temoins"]`, e => e.value));
            assert.deepStrictEqual(hv.people.map(x => [x.id, x.primary]), [[ID.jeanne, true], [ID.paul, false]], 'le menu a pris les deux personnes');
            await pset(`${D} [data-fx="temoins"] .pk`, {people: [{id: ID.jeanne, role: 'marraine', primary: true}, {id: ID.paul, role: 'témoin'}, {txt: 'Marcel LACOMBE', role: 'voisin'}]});
            // 18 🔗
            await pick(`${D} [data-fx="lien"] .h-fx-rel > .pk:first-of-type`, 'Jeanne', /Jeanne LACOMBE/);
            await p.selectOption(`${D} [name="f_lien_rel"]`, '_'); assert.ok(await p.$eval(`${D} [name="f_lien_relx"]`, e => !e.hidden), 'Autre… : la case s’ouvre');
            await p.selectOption(`${D} [name="f_lien_rel"]`, 'parrain ou marraine de'); assert.ok(await p.$eval(`${D} [name="f_lien_relx"]`, e => e.hidden));
            await pset(`${D} [data-fx="lien"] .h-fx-rel > .pk:last-of-type`, ID.pierre);
            // 19 📅 : le menu ne propose que les événements de la fiche
            assert.strictEqual(await p.$eval(`${D} [data-fx="evt"] .pk`, e => JSON.parse(e.dataset.pkOpts).filter.person_id), ID.pierre);
            await pset(`${D} [data-fx="evt"] .pk`, ID.ev_pierre);
            // 20 📚
            await pick(`${D} [data-fx="src"]`, 'Registres', /Registres paroissiaux de Tulle/);
            await p.fill(`${D} [name="f_src_page"]`, 'f° 12 v°');
            // 21 🏛
            await pset(`${D} [data-fx="cote"] .pk`, ID.svc);
            await p.fill(`${D} [name="f_cote_series"]`, '3 E'); await p.fill(`${D} [name="f_cote_num"]`, '3 E 245'); await p.fill(`${D} [name="f_cote_url"]`, 'https://archives.example/img/245');
            // 22 🧭 : toutes les sortes (le menu mêlé ; lot E : + 📍 fiche d’un lieu, 🏷 étiquette, 📋 ma liste — la 🔎 recherche enregistrée a son propre menu), puis un panier seulement
            assert.strictEqual(await p.$eval(`${D} [data-fx="app"] .pk`, e => e.dataset.picker), 'investigation,sheet,tresor,basket,custommap,oldmap,photomap,place,label,mylist');
            await pick(`${D} [data-fx="app"]`, 'Recherche sur', /Recherche sur les MAZAUD/);
            assert.strictEqual(await p.$eval(`${D} [name="f_app_k"]`, e => e.value), 'investigation', 'la sorte de l’élément choisi est retenue');
            assert.strictEqual(await p.$eval(`${D} [data-fx="panier"] .pk`, e => e.dataset.picker), 'basket');
            await pick(`${D} [data-fx="panier"]`, 'Panier', /Panier des MAZAUD/);
            // 23 🏠 : la commune (son point), puis un point posé à la main ; ↺ revient au point de la commune
            await p.fill(`${D} [name="f_adr_street"]`, '12 rue du Moulin');
            await p.evaluate(([n, a, b]) => { const f = document.querySelector('dialog[open] form'); f.querySelector(`[name="${n}"]`).value = 'Tulle'; f.querySelector(`[name="${n}_lat"]`).value = a; f.querySelector(`[name="${n}_lon"]`).value = b; f.querySelector(`[name="${n}"]`).dispatchEvent(new Event('input', {bubbles: true})); }, ['f_adr_place', ...TULLE]);
            await sleep(500);
            await clickMap(`${D} [data-fx="adr"]`, 30, -20);
            const plat = await p.$eval(`${D} [name="f_adr_plat"]`, e => e.value);
            assert.ok(near(plat, TULLE[0], 0.05) && Number(plat) !== TULLE[0], 'un point posé près de Tulle : ' + plat);
            assert.ok(await p.$eval(`${D} [data-fx-unpin]`, e => !e.hidden));
            // 24 🎯 : clic sur la carte vide (la France entière), puis « lat, lon » collé
            await clickMap(`${D} [data-fx="pt"]`);
            const g = await p.$eval(`${D} [name="f_pt_lat"]`, e => [e.value, document.querySelector('dialog[open] [name="f_pt_lon"]').value]);
            assert.ok(near(g[0], 46.6, 1.5) && near(g[1], 2.5, 2), 'le clic donne un point en France : ' + g);
            await p.fill(`${D} [name="f_pt_lat"]`, '45.26712, 1.77031'); await p.dispatchEvent(`${D} [name="f_pt_lat"]`, 'change'); await sleep(200);
            assert.deepStrictEqual(await p.$eval(`${D} [name="f_pt_lon"]`, e => [document.querySelector('dialog[open] [name="f_pt_lat"]').value, e.value]), ['45.26712', '1.77031'], 'collé d’un coup');
            await p.fill(`${D} [name="f_pt_label"]`, 'la croix du chemin'); await sleep(200);
            assert.match(await p.textContent(`${D} [data-fx-gpsout]`), /45° 16′ 1,6″ N, 1° 46′ 13,1″ E/);
            // 25 📍 : le menu des lieux de l'app
            await pick(`${D} [data-fx="ou"]`, 'Tulle', /Tulle/);
            await p.waitForFunction(() => document.querySelector('dialog[open] [name="f_ou_place_lat"]')?.value, null, {timeout: 10000});
            await p.fill(`${D} [name="f_ou_date"]`, '12 mai 1885'); await sleep(200);
            assert.match(await p.textContent(`${D} [data-fx-pdout]`), /^à Tulle.*, 12 mai 1885$/);
            // 26 🧭
            await p.evaluate(([a, b]) => { const f = document.querySelector('dialog[open] form'), set = (n, x) => { f.querySelector(`[name="${n}"]`).value = x[0]; f.querySelector(`[name="${n}_lat"]`).value = x[1]; f.querySelector(`[name="${n}_lon"]`).value = x[2]; f.querySelector(`[name="${n}"]`).dispatchEvent(new Event('input', {bubbles: true})); };
                set('f_route_a', a); set('f_route_b', b); }, [['Tulle', ...TULLE], ['Paris', ...PARIS]]);
            await p.selectOption(`${D} [name="f_route_mode"]`, 'diligence'); await p.fill(`${D} [name="f_route_year"]`, '1850'); await sleep(300);
            assert.match(await p.textContent(`${D} [data-fx-trip]`), new RegExp(`📏 ${kmTP} km à vol d’oiseau · 🐴 en diligence en 1850 : ≈ \\d+(,5)? jours`));
            await p.click('dialog[open] .modal-actions button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('dialog[open] form [data-fx]'), null, {timeout: 10000});
            await p.waitForFunction(s => { const e = document.querySelector(s); e?.scrollIntoView({block: 'center'}); return /croix du chemin/.test(e?.textContent || ''); }, card(), {timeout: 15000});
            saved = JSON.parse(php(String.raw`echo $pdo->query('SELECT data_json FROM custom_block_entries ORDER BY id DESC LIMIT 1')->fetchColumn();`));
            assert.deepStrictEqual(saved.temoins, [{id: ID.jeanne, role: 'marraine', p: true}, {id: ID.paul, role: 'témoin', p: false}, {txt: 'Marcel LACOMBE', role: 'voisin', p: false}]);
            assert.deepStrictEqual(saved.lien, {a: {id: ID.jeanne}, b: {id: ID.pierre}, rel: 'parrain ou marraine de'});
            assert.deepStrictEqual(saved.evt, {id: ID.ev_pierre}); assert.deepStrictEqual(saved.src, {id: ID.src, page: 'f° 12 v°'});
            assert.deepStrictEqual(saved.cote, {svc: {id: ID.svc}, series: '3 E', num: '3 E 245', url: 'https://archives.example/img/245'});
            assert.deepStrictEqual(saved.app, {k: 'investigation', id: ID.inv}); assert.deepStrictEqual(saved.panier, {k: 'basket', id: ID.basket});
            assert.strictEqual(saved.adr.street, '12 rue du Moulin'); assert.strictEqual(saved.adr.place, 'Tulle'); assert.strictEqual(saved.adr.precise, 1); assert.ok(near(saved.adr.lat, plat, 1e-6));
            assert.deepStrictEqual(saved.pt, {lat: 45.26712, lon: 1.77031, label: 'la croix du chemin'});
            assert.match(saved.ou.place, /^Tulle/); assert.ok(near(saved.ou.lat, TULLE[0]) && saved.ou.date === '12 mai 1885', JSON.stringify(saved.ou));
            assert.deepStrictEqual(saved.route, {a: {text: 'Tulle', lat: TULLE[0], lon: TULLE[1]}, b: {text: 'Paris', lat: PARIS[0], lon: PARIS[1]}, mode: 'diligence', year: 1850});
            assert.ok(!/LACOMBE|MAZAUD|Registres|Archives d/.test(JSON.stringify({...saved, temoins: saved.temoins.filter(x => x.id)})), 'aucun nom ni titre gardé, seulement des numéros');
        });

        await t('affichage sur la fiche : des noms (jamais « #12 »), les cartes ; ↗ ouvre l’enquête ; on rouvre « ✎ » avec les valeurs', async () => {
            await openFiche();
            const txt = await p.textContent(card());
            for (const re of [/★ Jeanne LACOMBE marraine/, /Paul DURAND \(1990–\) témoin/, /Marcel LACOMBE \(sans fiche\) voisin/, /Jeanne LACOMBE → parrain ou marraine de → Pierre MAZAUD/,
                new RegExp(`📅 ${ID.birth_label} — 12 mai 1885 · Tulle`), /📚 Registres paroissiaux de Tulle — Archives de la Corrèze, f° 12 v°/, /🏛 Archives départementales de la Corrèze · série 3 E · 3 E 245 · l’image ↗/,
                /🔍 Recherche sur les MAZAUD/, /🧺 Panier des MAZAUD/, /🏠 12 rue du Moulin, Tulle/, /🎯 la croix du chemin — 45° 16′ 1,6″ N/, /📍 Tulle.* — 📅 12 mai 1885/,
                new RegExp(`🧭 Tulle → Paris : ${kmTP} km à vol d’oiseau`)]) assert.match(txt, re);
            assert.ok(!/#\d/.test(txt), 'jamais « #12 »');
            assert.ok(await p.$(`${card()} [data-h-person="${ID.jeanne}"]`) && await p.$(`${card()} a[href="https://archives.example/img/245"][target=_blank][rel~=noopener]`));
            assert.ok(!await p.$(`${card()} input, ${card()} select, ${card()} textarea`), 'l’affichage ne contient aucune case');
            assert.ok(await p.$$eval(`${card()} .h-fx-map.is-ro .h-map`, x => x.length) >= 3, 'adresse, point, trajet : une petite carte');
            // ✎ : les valeurs reviennent, avec leurs noms
            await p.$eval(`${card()} [data-h-cb-edit]:not([data-h-cb-edit="0"])`, b => b.click()); await p.waitForSelector(`${D} [data-fx="temoins"]`, {timeout: 10000}); await sleep(600);
            const back = await p.evaluate(() => ({pk: [...document.querySelectorAll('dialog[open] form .pk')].map(e => e.textContent).join(' | '), lat: document.querySelector('dialog[open] [name="f_pt_lat"]').value, unpin: !document.querySelector('dialog[open] [data-fx-unpin]').hidden}));
            for (const re of [/Jeanne LACOMBE/, /Pierre MAZAUD/, /Registres paroissiaux/, /Archives départementales/, /Recherche sur les MAZAUD/, /Panier des MAZAUD/]) assert.match(back.pk, re);
            assert.ok(!/#\d/.test(back.pk)); assert.strictEqual(back.lat, '45.26712'); assert.ok(back.unpin, 'le point posé à la main est gardé');
            await closeDialogs();
            // ↗ : l'enquête s'ouvre dans son onglet
            await openFiche();
            await p.$eval(`${card()} [data-fx-app="investigation:${ID.inv}"]`, b => b.click());
            await p.waitForFunction(i => window.LCNDA_APP.state.module === 'enquetes' && Number(window.LCNDA_APP.state.currentInvestigationId) === i, ID.inv, {timeout: 10000});
        });

        await t('texte simple (impression, export, recherche) : chaque sorte, avec des noms', async () => {
            await openFiche();
            const r = await p.evaluate(() => {
                const F = window.LCNDA_FIELDS, b = window.LCNDA_APP.state.currentPerson.heritage.custom_blocks.find(x => x.name === 'Carnet des liens'), e = b.entries[0];
                return Object.fromEntries(b.fields.map(f => [f.key, F.text(f, e.data[f.key], {entry: e, data: e.data, fields: b.fields})]));
            });
            assert.strictEqual(r.temoins, 'Jeanne LACOMBE, marraine ; Paul DURAND (1990–), témoin ; Marcel LACOMBE, voisin');
            assert.strictEqual(r.lien, 'Jeanne LACOMBE — parrain ou marraine de — Pierre MAZAUD (1885–?)');
            assert.strictEqual(r.evt, `${ID.birth_label}, 12 mai 1885, Tulle`);
            assert.strictEqual(r.src, 'Registres paroissiaux de Tulle, f° 12 v°');
            assert.strictEqual(r.cote, 'Archives départementales de la Corrèze, série 3 E, 3 E 245, https://archives.example/img/245');
            assert.strictEqual(r.app, 'Recherche sur les MAZAUD (enquête)'); assert.strictEqual(r.panier, 'Panier des MAZAUD (panier)');
            assert.strictEqual(r.adr, '12 rue du Moulin, Tulle');
            assert.strictEqual(r.pt, 'la croix du chemin : 45.26712, 1.77031');
            assert.match(r.ou, /^à Tulle.*, 12 mai 1885$/);
            assert.match(r.route, new RegExp(`^Tulle → Paris : ${kmTP} km à vol d’oiseau \\(🐴 en diligence en 1850 : ≈ \\d+(,5)? jours\\)$`));
        });

        await t('consultation (kiosque) : ni personne vivante, ni fiche confidentielle, ni ce qui les concerne — ni à l’écran, ni dans le texte simple, ni dans les données reçues', async () => {
            php(String.raw`save_custom_block_entry($pdo, ['block_id' => ${DEF}, 'person_id' => ${ID.pierre}, 'data' => json_decode(<<<'J'
${JSON.stringify({...sample, temoins: [{id: ID.paul, role: 'témoin'}, {id: ID.louise, role: 'voisin'}, {id: ID.jeanne, role: 'marraine'}]})}
J, true)]);`);
            // avant : l'appareil de la maison les nomme
            await openFiche(); assert.match(await p.textContent(card()), /Louise VALOMBRE[\s\S]*Recherche du soldat/);
            kioskOn(true);
            try {
                const c2 = await browser.newContext({viewport: {width: 1280, height: 900}}); const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message));
                await q.goto(base); await ready(q);
                assert.ok(await q.evaluate(() => document.body.classList.contains('is-kiosk')), 'kiosque');
                await q.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.pierre); await shown(q); await sleep(500);
                const txt = await q.textContent(card());
                for (const bad of [/DURAND/, /VALOMBRE/, /Paul/, /Louise/, /soldat/, /1990/]) assert.ok(!bad.test(txt), `écran : ${bad}`);
                for (const re of [/🔒 Personne vivante témoin/, /🔒 Fiche confidentielle voisin/, /Jeanne LACOMBE marraine/, /🔒 Fiche confidentielle → ami de → Pierre MAZAUD/, /🔒 Événement caché/, /🔒 Élément caché/, /Recherche sur les MAZAUD/]) assert.match(txt, re);
                assert.ok(!/#\d/.test(txt));
                const r = await q.evaluate(() => {
                    const F = window.LCNDA_FIELDS, b = window.LCNDA_APP.state.currentPerson.heritage.custom_blocks.find(x => x.name === 'Carnet des liens');
                    return {raw: JSON.stringify(window.LCNDA_APP.state.currentPerson), text: b.entries.map(e => b.fields.map(f => F.text(f, e.data[f.key], {entry: e, data: e.data, fields: b.fields})).join(' | ')).join(' || ')};
                });
                for (const bad of ['DURAND', 'VALOMBRE', 'Recherche du soldat', '3 mars 1990']) { assert.ok(!r.text.includes(bad), `texte simple : ${bad}`); assert.ok(!r.raw.includes(bad), `données reçues : ${bad}`); }
                assert.match(r.text, /Personne vivante, témoin ; Fiche confidentielle, voisin/);
                assert.ok(!/"id":0,"n":"(Paul|Louise)/.test(r.raw), 'aucun nom caché sous un numéro 0');
                assert.ok(!await q.$(`${card()} [data-h-cb-edit], ${card()} input, ${card()} select`), 'lecture seule');
                await c2.close();
            } finally { kioskOn(false); }
        });

        await t('390 px, clair et sombre : l’éditeur, « Remplir » (cartes comprises) et la fiche ne débordent pas', async () => {
            await ctx.close();
            for (const theme of ['light', 'dark']) {
                const c2 = await browser.newContext({viewport: {width: 390, height: 844}});
                const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message)); q.on('dialog', d => { errs.push('dialogue : ' + d.message()); d.dismiss().catch(() => {}); });
                await q.goto(base); await ready(q);
                await q.evaluate(th => { if (th === 'dark') { const d = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); d.preset = 'dark'; localStorage.setItem('genealogie-design', JSON.stringify(d)); window.LCNDA_APP.applyDesign?.(); document.documentElement.dataset.theme = 'dark'; } }, theme);
                const over = (sel) => q.evaluate(s => ({doc: document.documentElement.scrollWidth - window.innerWidth,
                    bad: [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 1 && !e.parentElement?.closest('.h-map, .leaflet-container, .h-mini-map') && !e.closest('datalist'); }).slice(0, 5).map(e => (e.className || e.tagName) + '')}), sel);
                await q.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await q.waitForSelector(`#workspace [data-h-be-edit="${DEF}"]`, {timeout: 20000});
                await q.click(`#workspace [data-h-be-edit="${DEF}"]`); await q.waitForSelector('#workspace [data-fp]'); await sleep(800);
                await q.evaluate(() => document.querySelectorAll('#workspace .h-fx-beh').forEach(d => { d.open = true; }));
                let o = await over('#workspace .h-fp *, #workspace [data-be-fields] *, #workspace [data-be-preview] *');
                assert.ok(o.doc <= 1 && !o.bad.length, `${theme} éditeur : ${JSON.stringify(o)}`);
                await q.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.pierre); await q.waitForSelector(card(), {state: 'attached', timeout: 20000}); await sleep(600);
                await q.evaluate(() => document.querySelectorAll('#workspace .fsec.is-folded [data-fsec-fold]').forEach(b => b.click())); await sleep(500);
                await q.evaluate(s => document.querySelector(s)?.scrollIntoView(), card()); await sleep(800);
                o = await over(`${card()} *`); assert.ok(o.doc <= 1 && !o.bad.length, `${theme} fiche : ${JSON.stringify(o)}`);
                await q.$eval(`${card()} [data-h-cb-edit]:not([data-h-cb-edit="0"])`, b => b.click()); await q.waitForSelector('dialog[open] form [data-fx="temoins"]'); await sleep(800);
                await q.evaluate(() => document.querySelectorAll('dialog[open] [data-fx-map]').forEach(m => m.scrollIntoView())); await sleep(500);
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
