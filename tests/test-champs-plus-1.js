#!/usr/bin/env node
/* 🧩 Champs des blocs, lot 1 : le registre des sortes de champs (assets/js/heritage-champs-registre.js), la palette rangée en catégories
 *  (🔍, « ⚙ Ranger » : ordre, masquer, mes catégories, déplacer, ↺, ↶ Annuler ; clé genealogie-champs-rangement dans « 💾 Réglages
 *  enregistrés »), les réglages communs 39-40 (obligatoire, valeur par défaut, aide, largeur, affichage conditionnel) et les sortes 1 à 16
 *  (heritage-champs-dates.js, heritage-champs-choix.js ; serveur : lib/champs_plus*.php).
 *  1. Serveur : réglages et valeurs nettoyés pour chaque sorte, obligatoire sauf si caché par sa condition, formule jamais gardée.
 *  2. Navigateur : les 16 sortes de départ inchangées dans le registre ; palette (catégories, 🔍, Entrée) ; ⚙ Ranger (↑ ↓, masquer,
 *     « Afficher les masquées », créer / renommer / supprimer sa catégorie (↶ Annuler), déplacer une sorte, ↺) ; une sorte ajoutée plus
 *     tard tombe dans sa catégorie ; chaque nouvelle sorte de bout en bout (éditeur → « Remplir » sur la fiche → serveur → affichage →
 *     texte) ; obligatoire, valeur par défaut, aide, largeur, affichage conditionnel (saisie et fiche) ; la formule (calcul sûr) ;
 *     consultation (kiosque) en lecture seule ; 390 px clair et sombre sans débordement ; aucune erreur JavaScript.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-champs-plus-1.js */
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

/** le bloc d'essai : une sorte nouvelle par champ, + les réglages communs */
const FIELDS = [
    {key: 'marie', type: 'yesno', label: 'Marié'},
    {key: 'service', type: 'period', label: 'Service', required: true, condKey: 'marie', condOp: 'equals', condVal: 'Oui', help: 'Dates du service militaire'},
    {key: 'heure', type: 'time', label: 'Heure de naissance'},
    {key: 'epoque', type: 'years', label: 'Époque'},
    {key: 'rep', type: 'caldate', label: 'Date républicaine', cal: 'republican'},
    {key: 'dot', type: 'money', label: 'Dot'},
    {key: 'terre', type: 'measure', label: 'Terre', region: 'paris'},
    {key: 'note', type: 'stars', label: 'Note', dflt: '3'},
    {key: 'avance', type: 'slider', label: 'Avancement', min: 0, max: 100, step: 5, unit: '%'},
    {key: 'enfants', type: 'counter', label: 'Enfants', dflt: '2', min: 0, step: 1},
    {key: 'calc', type: 'formula', label: 'Double', formula: '[Enfants] * 2 + {Note}', unit: 'pts', decimals: '0'},
    {key: 'metiers', type: 'multi', label: 'Métiers', options: ['meunier', 'laboureur', 'tisserand'], width: 'full'},
    {key: 'mots', type: 'tags', label: 'Mots-clés', options: ['moulin', 'VALOMBRE']},
    {key: 'sur', type: 'certainty', label: 'Certitude', dflt: 'probable'},
    {key: 'teinte', type: 'color', label: 'Couleur de la branche'},
    {key: 'langue', type: 'lang', label: 'Langue', dflt: 'Occitan'},
];
const NEW_TYPES = ['period', 'time', 'years', 'caldate', 'money', 'measure', 'stars', 'slider', 'counter', 'formula', 'yesno', 'multi', 'tags', 'certainty', 'color', 'lang'];

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-champs1-'));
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
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };

    /* ═════════ 1. serveur ═════════ */
    let DEF = 0;
    await t('serveur : les 16 sortes et les réglages communs nettoyés ; obligatoire sauf caché ; formule jamais gardée', async () => {
        const out = JSON.parse(php(String.raw`
$fields = json_decode(<<<'J'
${JSON.stringify([...FIELDS, {key: 'bidon', type: 'evil', label: 'Bidon'}, {key: 'x', type: 'slider', label: 'Borné', min: 10, max: 5, step: -1, width: 'énorme', condOp: 'hack'}])}
J, true);
$d = save_custom_block_def($pdo, ['name' => 'Carnet VALOMBRE', 'icon' => '🧩', 'display' => 'always', 'repeatable' => 1, 'fields' => $fields]);
$def = array_values(array_filter(custom_blocks_defs($pdo), fn($x) => (int) $x['id'] === (int) $d['id']))[0];
$err = function ($data) use ($pdo, $d) { try { save_custom_block_entry($pdo, ['block_id' => $d['id'], 'person_id' => ${ID.jeanne}, 'data' => $data]); return ''; } catch (Throwable $e) { return $e->getMessage(); } };
$e1 = $err(['marie' => 'oui']); // « Service » obligatoire et montré : refusé
$e2 = $err(['marie' => 'non', 'service' => ['from' => '', 'to' => '']]); // caché par sa condition : accepté
$raw = ['marie' => 'peut-être', 'service' => ['from' => '3 août 1914', 'to' => '11 novembre 1918', 'evil' => 1], 'heure' => '25:99', 'epoque' => ['from' => '1750', 'to' => 'x', 'cent' => 'XVIIIe'],
  'rep' => ['cal' => 'chinois', 'text' => '12 brumaire an III', 'greg' => '1794-11-02'], 'dot' => ['text' => '12 livres 10 sous', 'year' => '1780'], 'terre' => ['text' => '3 arpents', 'region' => 'PARIS<script>'],
  'note' => '9', 'avance' => '250', 'enfants' => '-4', 'calc' => '999', 'metiers' => ['meunier', 'pirate'], 'mots' => ['moulin', 'Moulin', str_repeat('a', 80)],
  'sur' => 'certain', 'teinte' => 'rouge', 'langue' => 'oc', 'bidon' => 'x'];
$id = save_custom_block_entry($pdo, ['block_id' => $d['id'], 'person_id' => ${ID.jeanne}, 'data' => $raw])['id'];
$s = $pdo->prepare('SELECT data_json FROM custom_block_entries WHERE id=?'); $s->execute([$id]);
echo json_encode(['id' => $d['id'], 'fields' => $def['fields'], 'e' => [$e1, $e2], 'v' => json_decode($s->fetchColumn(), true), 'types' => custom_field_types()], JSON_UNESCAPED_UNICODE);`));
        DEF = out.id;
        const by = Object.fromEntries(out.fields.map(f => [f.key, f]));
        assert.ok(!by.bidon, 'une sorte inconnue est retirée');
        NEW_TYPES.forEach(k => assert.ok(out.types.includes(k), `${k} est une sorte connue du serveur`));
        assert.strictEqual(by.service.condKey, 'marie'); assert.strictEqual(by.service.condOp, 'equals'); assert.strictEqual(by.service.condVal, 'Oui'); assert.strictEqual(by.service.required, true);
        assert.strictEqual(by.note.dflt, '3'); assert.strictEqual(by.metiers.width, 'full'); assert.strictEqual(by.calc.formula, '[Enfants] * 2 + {Note}');
        assert.deepStrictEqual([by.x.min, by.x.max, by.x.step, by.x.width, by.x.condOp], [10, 110, 1, '', 'filled'], 'réglages remis d’aplomb');
        assert.match(out.e[0], /Service.*obligatoire/); assert.strictEqual(out.e[1], '', 'caché par sa condition : pas exigé');
        const v = out.v;
        assert.strictEqual(v.marie, ''); assert.deepStrictEqual(v.service, {from: '3 août 1914', to: '11 novembre 1918'}); assert.strictEqual(v.heure, '');
        assert.deepStrictEqual(v.epoque, {from: 1750, to: '', cent: 'XVIIIe'}); assert.deepStrictEqual(v.rep, {cal: 'republican', text: '12 brumaire an III', greg: '1794-11-02'});
        assert.deepStrictEqual(v.dot, {text: '12 livres 10 sous', year: 1780}); assert.strictEqual(v.terre.region, 'parisscript');
        assert.strictEqual(v.note, ''); assert.strictEqual(v.avance, 100); assert.strictEqual(v.enfants, 0); assert.ok(!('calc' in v), 'la formule n’est jamais gardée');
        assert.deepStrictEqual(v.metiers, ['meunier'], 'seulement les choix écrits'); assert.deepStrictEqual(v.mots, ['moulin', 'a'.repeat(40)], 'sans doublon, bornées');
        assert.strictEqual(v.sur, ''); assert.strictEqual(v.teinte, ''); assert.strictEqual(v.langue, 'oc'); assert.ok(!('bidon' in v));
        php(String.raw`$pdo->exec('DELETE FROM custom_block_entries'); $pdo->exec('INSERT OR IGNORE INTO custom_block_flags(block_id, person_id) VALUES(${DEF}, ${ID.pierre})');`);
    });
    // les clés des réglages enregistrés (app.js et api.php : la même liste)
    await t('« 💾 Réglages enregistrés » : genealogie-champs-rangement dans app.js et api.php', async () => {
        assert.match(fs.readFileSync(path.join(root, 'assets/js/app.js'), 'utf8'), /'genealogie-champs-rangement'/);
        const apiSrc = fs.readFileSync(path.join(root, 'api.php'), 'utf8'), fn = apiSrc.slice(apiSrc.indexOf('function site_defaults_allowed_keys'), apiSrc.indexOf('function site_defaults_allowed_keys') + 20000);
        assert.match(fn.slice(0, fn.indexOf('];')), /'genealogie-champs-rangement'/, 'api.php : site_defaults_allowed_keys');
    });

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const ready = q => q.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_FIELDS?.get('lang') && window.LCNDA_FIELDS?.get('formula') && window.LCNDA_FIELDS?.get('auto') && window.LCNDA_EXT?.maintenance?.block_editor && window.LCNDA_EXT?.openDialog, null, {timeout: 30000});
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        p.on('dialog', d => { errs.push('dialogue du navigateur : ' + d.message()); d.dismiss().catch(() => {}); });
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) console.log('  [console] ' + m.text().slice(0, 300)); });
        await p.goto(base); await ready(p);
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; d.close(); })).then(() => sleep(200));
        const toastUndo = async re => { await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re); await sleep(600); };
        const openEditor = async id => { await closeDialogs(); if (await p.$('#workspace [data-be-cancel]')) { await p.click('#workspace [data-be-cancel]'); await sleep(400); } await p.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 20000});
            if (id) { await p.click(`#workspace [data-h-be-edit="${id}"]`); await p.waitForSelector('#workspace [data-fp]', {timeout: 10000}); await sleep(300); } };
        const card = () => `#workspace section[data-cb-def="${DEF}"]`;
        // la fiche dessine ses blocs en différé (app-fiche-lazy.js) : on amène le bloc à l'écran avant de le lire
        const shown = async (q = p) => { await q.waitForSelector(card(), {timeout: 20000}); await q.waitForFunction(s => { const e = document.querySelector(s); e?.scrollIntoView({block: 'center'}); return e && !e.classList.contains('is-lazy'); }, card(), {timeout: 15000}); };
        const openFiche = async () => { await closeDialogs(); await p.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.pierre); await shown(); await sleep(400); };

        await t('registre : les 16 sortes de départ inchangées (nom, icône, aide), rangées dans leur catégorie ; les 16 nouvelles déclarées', async () => {
            const r = await p.evaluate(() => { const F = window.LCNDA_FIELDS; return {all: F.types(), old: F.all().filter(d => d.builtin).map(d => [d.type, d.icon, d.label, d.cat]), cats: F.CATS.map(c => c[0])}; });
            assert.deepStrictEqual(r.old.map(x => x[0]), ['text', 'longtext', 'date', 'number', 'select', 'checkbox', 'url', 'person', 'place', 'media', 'person_info', 'map', 'journey', 'stat', 'widget', 'auto']);
            assert.deepStrictEqual(r.old.find(x => x[0] === 'text'), ['text', '📝', 'Texte court', 'text']);
            assert.deepStrictEqual(Object.fromEntries(r.old.map(x => [x[0], x[3]])), {text: 'text', longtext: 'text', date: 'dates', number: 'dates', select: 'choix', checkbox: 'choix', url: 'people', person: 'people', place: 'places', media: 'media',
                person_info: 'people', map: 'places', journey: 'places', stat: 'graph', widget: 'graph', auto: 'graph'});
            NEW_TYPES.forEach(k => assert.ok(r.all.includes(k), k));
            assert.deepStrictEqual(r.cats, ['text', 'dates', 'choix', 'people', 'places', 'media', 'graph']); // 📦 Tout faits : catégorie à part, ajoutée par la palette (pas une catégorie de sortes)
            // l'API documentée pour les sortes à venir : une sorte ajoutée plus tard va dans sa catégorie, même avec un rangement enregistré
            const later = await p.evaluate(() => { const F = window.LCNDA_FIELDS; localStorage.setItem(F.KEY, JSON.stringify({cats: ['graph', 'text'], at: {text: 'graph'}}));
                F.register({type: 'essai_zz', icon: '🧪', label: 'Essai', help: '', cat: 'choix'}); const a = F.arrange(); const out = {cat: a.find(c => c.types.some(x => x.def.type === 'essai_zz')).id, first: a[0].id, text: a.find(c => c.types.some(x => x.def.type === 'text')).id};
                localStorage.removeItem(F.KEY); return out; });
            assert.deepStrictEqual(later, {cat: 'choix', first: 'graph', text: 'graph'});
            assert.match(fs.readFileSync(path.join(root, 'assets/js/heritage-champs-registre.js'), 'utf8').slice(0, 4000), /window\.LCNDA_FIELDS\.register\(\{/, 'l’API est expliquée en tête du fichier');
        });

        await t('palette : 7 catégories repliables (+ 📦 Tout faits), 🔍 filtre (nom, aide), Entrée ajoute la première ; anciens boutons data-be-add gardés', async () => {
            await openEditor(DEF);
            const cats = await p.$$eval('#workspace [data-fp-cat]', x => x.map(e => e.dataset.fpCat));
            assert.deepStrictEqual(cats, ['text', 'dates', 'choix', 'people', 'places', 'media', 'graph', 'toutfaits']); // 📦 Tout faits : 8e catégorie
            assert.ok(await p.$('#workspace [data-fp-cat="dates"] [data-be-add="period"]') && await p.$('#workspace [data-fp-cat="choix"] [data-be-add="lang"]') && await p.$('#workspace [data-fp-cat="text"] [data-be-add="longtext"]'));
            await p.fill('#workspace [data-fp-q]', 'étoile');
            const vis = await p.$$eval('#workspace [data-be-add]', x => x.filter(e => e.offsetParent !== null).map(e => e.dataset.beAdd));
            assert.deepStrictEqual(vis, ['stars']);
            await p.fill('#workspace [data-fp-q]', 'brumaire'); // dans l'aide
            assert.deepStrictEqual(await p.$$eval('#workspace [data-be-add]', x => x.filter(e => e.offsetParent !== null).map(e => e.dataset.beAdd)), ['date']); // fusion des doublons : « Date d’un autre calendrier » est un réglage de 📅 Date
            await p.fill('#workspace [data-fp-q]', 'zzzz'); assert.ok(await p.$eval('#workspace [data-fp-none]', e => !e.hidden), '« Aucune sorte » dit');
            const n0 = await p.$$eval('#workspace [data-be-i]', x => x.length);
            await p.fill('#workspace [data-fp-q]', 'heure'); await p.press('#workspace [data-fp-q]', 'Enter'); await sleep(400);
            const types = await p.$$eval('#workspace [data-be-i]', x => x.map(e => e.dataset.beType));
            assert.strictEqual(types.length, n0 + 1); assert.strictEqual(types[types.length - 1], 'time', 'Entrée ajoute « Heure »');
            await p.click('#workspace [data-be-i]:last-child [data-be-del]'); await sleep(300);
            // replier une catégorie : retenu
            await p.click('#workspace [data-fp-cat="media"] > summary'); await sleep(200);
            assert.deepStrictEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-champs-rangement')).closed), ['media']);
            await p.click('#workspace [data-fp-cat="media"] > summary'); await sleep(200);
        });

        await t('⚙ Ranger : ↑ ↓, masquer (et « Afficher les masquées »), ma catégorie (créer, déplacer une sorte, renommer, supprimer ↶), ↺', async () => {
            await p.evaluate(() => localStorage.removeItem('genealogie-champs-rangement'));
            await openEditor(DEF);
            await p.click('#workspace [data-fp-ranger]'); await p.waitForSelector('dialog[open] [data-fr-list]');
            const order = () => p.$$eval('dialog[open] [data-fr-cat]', x => x.map(e => e.dataset.frCat));
            await p.click('dialog[open] [data-fr-cdown="text"]'); await sleep(200);
            assert.deepStrictEqual((await order()).slice(0, 2), ['dates', 'text'], '↓ descend la catégorie');
            await p.click('dialog[open] [data-fr-tdown="period"]'); await sleep(200);
            const datesOrder = await p.$$eval('dialog[open] [data-fr-cat="dates"] [data-fr-type]', x => x.map(e => e.dataset.frType));
            assert.ok(datesOrder.indexOf('period') === datesOrder.indexOf('time') + 1, '↓ descend la sorte : ' + datesOrder.join(','));
            await p.click('dialog[open] [data-fr-thide="color"]'); await sleep(200);
            await p.click('dialog[open] [data-fr-chide="media"]'); await sleep(200);
            // ma catégorie
            await p.fill('dialog[open] [data-fr-newname]', 'Recensement DURAND'); await p.$eval('dialog[open] [data-fr-newicon]', e => { e.value = '🏠'; e.dispatchEvent(new Event('input', {bubbles: true})); }); // (le sélecteur d'icône commun de l'app habille la case)
            assert.ok(await p.$eval('dialog[open] [data-fr-newicon]', e => !!e.dataset.uiIcf), 'l’icône : le sélecteur d’icône commun');
            await p.click('dialog[open] [data-fr-new]'); await sleep(200);
            const own = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-champs-rangement')).own);
            assert.strictEqual(own.length, 1); assert.strictEqual(own[0].name, 'Recensement DURAND');
            await p.selectOption('dialog[open] [data-fr-move="counter"]', own[0].id); await sleep(200);
            assert.ok(await p.$(`dialog[open] [data-fr-cat="${own[0].id}"] [data-fr-type="counter"]`), 'le compteur est dans ma catégorie');
            await p.click(`dialog[open] [data-fr-cren="${own[0].id}"]`); await p.fill('dialog[open] [data-fr-renname]', 'Recensements'); await p.click('dialog[open] [data-fr-renok]'); await sleep(200);
            assert.match(await p.textContent(`dialog[open] [data-fr-cat="${own[0].id}"] .h-fr-cathead`), /Recensements/);
            // ⠿ glisser une sorte dans une autre catégorie
            await p.evaluate(to => { // glisser-déposer HTML5 (les mêmes événements que la souris)
                const dt = new DataTransfer(), src = document.querySelector('dialog[open] [data-fr-type="time"]'), dst = document.querySelector(to);
                const ev = (el, type) => el.dispatchEvent(new DragEvent(type, {bubbles: true, cancelable: true, dataTransfer: dt}));
                ev(src, 'dragstart'); ev(dst, 'dragenter'); ev(dst, 'dragover'); ev(dst, 'drop'); ev(src, 'dragend');
            }, `dialog[open] [data-fr-cat="${own[0].id}"] [data-fr-type="counter"]`); await sleep(300);
            assert.deepStrictEqual(await p.$$eval(`dialog[open] [data-fr-cat="${own[0].id}"] [data-fr-type]`, x => x.map(e => e.dataset.frType)), ['time', 'counter'], 'glissée avant le compteur');
            await closeDialogs(); await sleep(300);
            // la palette suit
            assert.ok(await p.$(`#workspace [data-fp-cat="${own[0].id}"] [data-be-add="counter"]`), 'palette : ma catégorie');
            assert.ok(!await p.$('#workspace [data-be-add="color"]') && !await p.$('#workspace [data-fp-cat="media"]'), 'masquées : couleur et Médias');
            await p.check('#workspace [data-fp-showhidden]'); await sleep(300);
            assert.ok(await p.$('#workspace [data-be-add="color"].is-fp-hidden') && await p.$('#workspace [data-fp-cat="media"].is-fp-hidden'), '« Afficher les masquées » les montre');
            await p.uncheck('#workspace [data-fp-showhidden]'); await sleep(300);
            // supprimer ma catégorie → ↶ Annuler
            await p.click('#workspace [data-fp-ranger]'); await p.waitForSelector('dialog[open] [data-fr-list]');
            await p.click(`dialog[open] [data-fr-cdel="${own[0].id}"]`); await sleep(200);
            assert.ok(!await p.$(`dialog[open] [data-fr-cat="${own[0].id}"]`), 'supprimée tout de suite (jamais de question)');
            assert.ok(await p.$('dialog[open] [data-fr-cat="dates"] [data-fr-type="counter"]'), 'ses sortes retournent dans leur catégorie');
            await toastUndo('Catégorie'); await sleep(200);
            assert.ok(await p.$(`dialog[open] [data-fr-cat="${own[0].id}"] [data-fr-type="counter"]`), '↶ Annuler la remet');
            await p.$eval('dialog[open] [data-fr-reset]', b => b.click()); // (le toast ↶ peut couvrir le bas de la fenêtre)
            await sleep(200);
            assert.deepStrictEqual((await order()).slice(0, 2), ['text', 'dates'], '↺ rangement d’origine');
            const st = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-champs-rangement')));
            assert.deepStrictEqual([st.hide, st.hideCats, st.at], [[], [], {}]);
            await toastUndo('Rangement'); await sleep(200);
            assert.deepStrictEqual((await order()).slice(0, 2), ['dates', 'text'], '↶ Annuler le ↺');
            await p.$eval('dialog[open] [data-fr-reset]', b => b.click()); // (le toast ↶ peut couvrir le bas de la fenêtre)
            await sleep(200);
            await p.evaluate(() => localStorage.removeItem('genealogie-champs-rangement'));
            await closeDialogs();
        });

        await t('éditeur : réglages de chaque sorte et réglages communs (aide, obligatoire, valeur par défaut, largeur, affichage conditionnel) ; ajout d’un champ de chaque sorte', async () => {
            await p.evaluate(() => localStorage.removeItem('genealogie-champs-rangement'));
            await openEditor(DEF);
            const row = k => `#workspace [data-be-i]:has([data-be="label"][value="${k}"])`;
            assert.ok(await p.$(`${row('Service')} [data-be="help"]`) && await p.$(`${row('Service')} [data-be="required"]:checked`));
            assert.strictEqual(await p.$eval(`${row('Service')} [data-be="condKey"]`, e => e.value), 'marie');
            assert.strictEqual(await p.$eval(`${row('Service')} [data-be="condOp"]`, e => e.value), 'equals');
            assert.strictEqual(await p.$eval(`${row('Note')} [data-be="dflt"]`, e => e.value), '3');
            assert.strictEqual(await p.$eval(`${row('Métiers')} [data-be="width"]`, e => e.value), 'full');
            assert.ok(await p.$(`${row('Métiers')} textarea[data-be="options"]`), 'choix multiples : les choix');
            assert.ok(await p.$(`${row('Double')} [data-be="formula"]`) && await p.$(`${row('Double')} [data-fx-ins="{Enfants}"]`), 'formule : le calcul et les champs à insérer');
            assert.ok(await p.$(`${row('Avancement')} [data-be="max"]`) && await p.$(`${row('Terre')} [data-be="region"]`) && await p.$(`${row('Date républicaine')} [data-be="cal"]`));
            assert.ok(!await p.$(`${row('Double')} [data-be="required"]`), 'une formule ne s’exige pas');
            // insérer un champ dans la formule
            await p.click(`${row('Double')} [data-fx-ins="{Enfants}"]`); await sleep(100);
            assert.match(await p.$eval(`${row('Double')} [data-be="formula"]`, e => e.value), /\{Enfants\}/);
            await p.fill(`${row('Double')} [data-be="formula"]`, '[Enfants] * 2 + {Note}');
            // une sorte de chaque, depuis la palette ; l'aperçu les montre
            const addType = async k => { const head = await p.evaluate(x => window.LCNDA_FIELDS.headOf(x), k); await p.click(`#workspace [data-fp] [data-be-add="${head}"]`); await sleep(120); if (head !== k) { const el = await p.$('#workspace [data-be-fields] > [data-be-i]:last-child [data-be-variant]'); if (await el.evaluate(e => e.type === 'checkbox')) await el.click(); else await el.selectOption(k); await sleep(150); } }; // fusion des doublons : une sorte fusionnée s'ajoute par sa tête + le réglage de sa famille
            for (const k of NEW_TYPES) await addType(k);
            const types = await p.$$eval('#workspace [data-be-i]', x => x.map(e => e.dataset.beType));
            assert.deepStrictEqual(types.slice(-16), NEW_TYPES);
            for (const k of NEW_TYPES) assert.ok(await p.$(`#workspace [data-be-preview] [data-fx-type="${k}"]`), `aperçu : ${k}`);
            // ← Retour : on ne garde pas ces ajouts
            await p.click('#workspace [data-be-cancel]'); await sleep(300);
        });

        await t('« Remplir » sur la fiche : chaque nouvelle sorte de bout en bout ; obligatoire, défauts, aide, largeur, affichage conditionnel', async () => {
            await openFiche();
            await p.$eval(`${card()} [data-h-cb-edit="0"]`, b => b.click()); await p.waitForSelector('dialog[open] form [data-fx="marie"]', {timeout: 10000});
            const D = 'dialog[open] form';
            assert.ok(await p.$eval(`${D} [data-fx="service"]`, e => e.hidden), 'Service caché tant que « Marié » ne vaut pas Oui');
            assert.match(await p.textContent(`${D} [data-fx="service"]`), /Dates du service militaire/, 'texte d’aide');
            assert.strictEqual(await p.$eval(`${D} [name="f_note"]`, e => e.value), '3', 'valeur par défaut : étoiles');
            assert.strictEqual(await p.$eval(`${D} [name="f_enfants"]`, e => e.value), '2', 'valeur par défaut : compteur');
            assert.strictEqual(await p.$eval(`${D} [name="f_sur"]:checked`, e => e.value), 'probable', 'valeur par défaut : certitude');
            assert.strictEqual(await p.$eval(`${D} [name="f_langue"]`, e => e.value), 'oc', 'valeur par défaut : langue (« Occitan »)');
            assert.ok(await p.$eval(`${D} [data-fx="metiers"]`, e => e.classList.contains('h-fx-full')), 'largeur pleine');
            assert.ok(!await p.$(`${D} input[type=color]`), 'couleur : jamais la fenêtre du système');
            await p.click(`${D} [data-fx="marie"] .h-fx-segbtn:has(input[value="oui"])`); await sleep(200);
            assert.ok(!await p.$eval(`${D} [data-fx="service"]`, e => e.hidden), 'Service montré quand « Marié » = Oui');
            // obligatoire : refusé, dit sous le champ, la fenêtre reste ouverte
            await p.click('dialog[open] .modal-actions button[type=submit]'); await sleep(500);
            assert.ok(await p.$('dialog[open] form [data-fx="service"]'), 'la fenêtre reste ouverte');
            await p.fill(`${D} [name="f_service_from"]`, '3 août 1914'); await p.fill(`${D} [name="f_service_to"]`, '11 novembre 1918'); await sleep(200);
            assert.match(await p.textContent(`${D} [data-fx="service"] [data-fx-dur]`), /4 ans, 3 mois et 8 jours/);
            await p.$eval(`${D} [name="f_heure"]`, e => { e.value = '14:30'; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); }); // (l'heure : la case commune de l'app, ui-hm)
            await p.fill(`${D} [name="f_epoque_cent"]`, 'XVIIIe'); await sleep(100);
            assert.match(await p.textContent(`${D} [data-fx="epoque"] [data-fx-years]`), /XVIIIe siècle \(1701–1800\)/);
            await p.fill(`${D} [name="f_rep_text"]`, '12 brumaire an III'); await sleep(200);
            assert.match(await p.textContent(`${D} [data-fx="rep"] [data-fx-conv]`), /2 novembre 1794/, 'converti par le calcul de l’app');
            await p.selectOption(`${D} [name="f_rep_cal"]`, 'julian'); await p.fill(`${D} [name="f_rep_text"]`, '4 octobre 1582'); await sleep(200);
            assert.match(await p.textContent(`${D} [data-fx="rep"] [data-fx-conv]`), /14 octobre 1582/, 'julien → grégorien');
            await p.selectOption(`${D} [name="f_rep_cal"]`, 'republican'); await p.fill(`${D} [name="f_rep_text"]`, '12 brumaire an III');
            await p.fill(`${D} [name="f_dot_text"]`, '12 livres 10 sous'); await p.fill(`${D} [name="f_dot_year"]`, '1780'); await sleep(200);
            assert.match(await p.textContent(`${D} [data-fx="dot"] [data-fx-eq]`), /€/); assert.ok(await p.$(`${D} [data-fx="dot"] [data-fx-eq] a[href^="https://"]`), 'la source ↗');
            await p.fill(`${D} [name="f_terre_text"]`, '3 arpents'); await sleep(200);
            assert.match(await p.textContent(`${D} [data-fx="terre"] [data-fx-eq]`), /ha|m²|a\b/);
            await p.click(`${D} [data-fx="note"] [data-fx-star="4"]`);
            await p.$eval(`${D} [name="f_avance"]`, e => { e.value = '70'; e.dispatchEvent(new Event('input', {bubbles: true})); }); await sleep(100);
            assert.match(await p.textContent(`${D} [data-fx="avance"] [data-fx-sv]`), /70 %/);
            for (let i = 0; i < 3; i++) await p.click(`${D} [data-fx="enfants"] [data-fx-inc]`);
            await sleep(200);
            assert.strictEqual(await p.textContent(`${D} [data-fx="calc"] [data-fx-formula]`), '14 pts', 'formule en direct : 5 × 2 + 4');
            await p.check(`${D} [name="f_metiers"][value="meunier"]`); await p.check(`${D} [name="f_metiers"][value="tisserand"]`);
            await p.fill(`${D} [data-fx="mots"] [data-fx-tagin]`, 'farine'); await p.press(`${D} [data-fx="mots"] [data-fx-tagin]`, 'Enter');
            await p.click(`${D} [data-fx="mots"] [data-fx-tagadd="moulin"]`);
            await p.click(`${D} [data-fx="sur"] .h-fx-segbtn:has(input[value="sure"])`);
            assert.ok(await p.$(`${D} [data-fx="teinte"] .ui-color`), 'couleur : UI.colorField');
            await p.$eval(`${D} [name="f_teinte"]`, e => { e.value = '#2a6e3f'; e.dispatchEvent(new Event('input', {bubbles: true})); });
            await p.selectOption(`${D} [name="f_langue"]`, 'br');
            await p.click('dialog[open] .modal-actions button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('dialog[open] form [data-fx]'), null, {timeout: 10000});
            await p.waitForFunction(s => { const e = document.querySelector(s); e?.scrollIntoView({block: 'center'}); return /1914/.test(e?.textContent || ''); }, card(), {timeout: 15000});
            const saved = JSON.parse(php(String.raw`echo $pdo->query('SELECT data_json FROM custom_block_entries ORDER BY id DESC LIMIT 1')->fetchColumn();`));
            assert.deepStrictEqual(saved, {marie: 'oui', service: {from: '3 août 1914', to: '11 novembre 1918'}, heure: '14:30', epoque: {from: '', to: '', cent: 'XVIIIe'},
                rep: {cal: 'republican', text: '12 brumaire an III', greg: '1794-11-02'}, dot: {text: '12 livres 10 sous', year: 1780}, terre: {text: '3 arpents', region: 'paris'},
                note: 4, avance: 70, enfants: 5, metiers: ['meunier', 'tisserand'], mots: ['farine', 'moulin'], sur: 'sure', teinte: '#2a6e3f', langue: 'br', x: ''}); // (x : la réglette « Borné » du test serveur, laissée vide)
            // l'affichage sur la fiche
            const txt = await p.textContent(card());
            for (const re of [/✅ Oui/, /du 3 août 1914 au 11 novembre 1918 \(4 ans, 3 mois et 8 jours\)/, /14 h 30/, /XVIIIe siècle \(1701–1800\)/, /12 brumaire an III \(calendrier républicain\) = 2 novembre 1794/,
                /12 livres 10 sous \(1780\) ≈/, /3 arpents de Paris = 1,0257 ha/, /★★★★☆/, /70 %/, /14 pts/, /meunier/, /🏷️ farine/, /🟢 Certain/, /#2a6e3f/, /Breton/]) assert.match(txt, re);
            assert.ok(await p.$(`${card()} .h-fx-swatch[style*="#2a6e3f"]`), 'la pastille de couleur');
            assert.ok(!await p.$(`${card()} input, ${card()} select, ${card()} textarea`), 'l’affichage ne contient aucune case à remplir');
        });

        await t('texte simple (impression, export, recherche) : chaque sorte ; la formule (âge, écart, jours, refus sûrs)', async () => {
            const r = await p.evaluate(() => {
                const F = window.LCNDA_FIELDS, b = window.LCNDA_APP.state.currentPerson.heritage.custom_blocks.find(x => x.name === 'Carnet VALOMBRE'), e = b.entries[0];
                const text = Object.fromEntries(b.fields.map(f => [f.key, F.text(f, e.data[f.key], {entry: e, data: e.data, fields: b.fields})]));
                const fs = [{key: 'n', type: 'date', label: 'Naissance'}, {key: 'm', type: 'date', label: 'Mariage'}, {key: 'p', type: 'period', label: 'P'}];
                const data = {n: '12 mai 1885', m: '3 février 1910', p: {from: '1914', to: '1918'}};
                const c = s => { const r2 = F.compute({key: 'z', formula: s}, data, fs); return r2.err ? 'ERR' : r2.value; };
                return {text, age: c('age({Naissance}, {Mariage})'), ecart: c('ecart([Naissance], [Mariage])'), jours: c('jours({Naissance}, {Mariage})'), sous: c('{Mariage} - {Naissance}'),
                    somme: c('somme(1; 2, 3) * 2'), arr: c('arrondi(10 / 3, 2)'), duree: c('duree({P})'), bad: [c('alert(1)'), c('constructor'), c('1 +'), c('{Inconnu}'), c('1/0'), c('window.x')]};
            });
            assert.deepStrictEqual(r.text, {marie: 'Oui', service: 'du 3 août 1914 au 11 novembre 1918 (4 ans, 3 mois et 8 jours)', heure: '14 h 30', epoque: 'XVIIIe siècle (1701–1800)',
                rep: '12 brumaire an III (calendrier républicain) = 2 novembre 1794', dot: r.text.dot, terre: r.text.terre, note: '★★★★☆ (4/5)', avance: '70 %', enfants: '5', calc: '14 pts',
                metiers: 'meunier, tisserand', mots: 'farine, moulin', sur: 'Certain', teinte: '#2a6e3f', langue: 'Breton', x: ''});
            assert.match(r.text.dot, /^12 livres 10 sous \(1780\) ≈ [\d  ]+ € d’aujourd’hui$/); assert.match(r.text.terre, /^3 arpents de Paris = 1,0257 ha$/);
            assert.deepStrictEqual([r.age, r.ecart, r.jours, r.sous, r.somme, r.arr, r.duree], [24, 24, 9032, 24, 12, 3.33, 4]);
            assert.deepStrictEqual(r.bad, ['ERR', 'ERR', 'ERR', 'ERR', 'ERR', 'ERR'], 'refus sûrs, jamais eval');
        });

        await t('affichage conditionnel sur la fiche : une ligne « Marié : Non » ne montre pas « Service »', async () => {
            php(String.raw`save_custom_block_entry($pdo, ['block_id' => ${DEF}, 'person_id' => ${ID.pierre}, 'data' => ['marie' => 'non', 'service' => ['from' => '1 janvier 1900', 'to' => '1 janvier 1901'], 'langue' => 'la']]);`);
            await openFiche();
            const rows = await p.$$eval(`${card()} .h-cb-entry`, x => x.map(e => e.textContent));
            const second = rows.find(x => /Latin/.test(x)); assert.ok(second, 'la 2e ligne est là');
            assert.ok(!/1 janvier 1900/.test(second), 'Service caché (Marié = Non)'); assert.match(rows.find(x => /1914/.test(x)) || '', /Service/);
        });

        await t('consultation (kiosque) : lecture seule — les valeurs se lisent, rien à remplir, pas de « ⚙ Ranger »', async () => {
            kioskOn(true);
            try {
                const c2 = await browser.newContext({viewport: {width: 1280, height: 900}}); const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message));
                await q.goto(base); await ready(q);
                assert.ok(await q.evaluate(() => document.body.classList.contains('is-kiosk')), 'kiosque');
                await q.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.pierre); await q.waitForSelector(card(), {timeout: 20000}); await sleep(500);
                await shown(q); const txt = await q.textContent(card()); assert.match(txt, /★★★★☆/); assert.match(txt, /2 novembre 1794/);
                assert.ok(!await q.$(`${card()} [data-h-cb-edit], ${card()} [data-h-cb-custom], ${card()} input, ${card()} select`), 'ni ＋ Remplir, ni ✎, ni case');
                assert.ok(await q.evaluate(() => window.LCNDA_FIELDS.openRanger() === null && !/data-fp-ranger/.test(window.LCNDA_FIELDS.paletteHtml())), 'pas de « ⚙ Ranger »');
                await c2.close();
            } finally { kioskOn(false); }
        });

        await t('un bloc pour 👤 Personnes et 🗂 Fiches garde ses nouveaux champs', async () => {
            const out = JSON.parse(php(String.raw`
$d = save_custom_block_def($pdo, ['name' => 'Relevé LACOMBE', 'targets' => ['person', 'fiche'], 'fields' => [['key' => 'a', 'type' => 'stars', 'label' => 'Note', 'dflt' => '2'], ['key' => 'b', 'type' => 'formula', 'label' => 'F', 'formula' => '{Note}+1']], 'parts' => [['id' => 'p1', 'kind' => 'qa']]]);
echo json_encode(['fields' => array_column(array_values(array_filter(custom_blocks_defs($pdo), fn($y) => (int) $y['id'] === (int) $d['id']))[0]['fields'], 'type')], JSON_UNESCAPED_UNICODE);`));
            assert.deepStrictEqual(out.fields, ['stars', 'formula']);
        });

        await t('390 px, clair et sombre : l’éditeur (palette, ⚙ Ranger), « Remplir » et la fiche ne débordent pas', async () => {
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
                await q.click('#workspace [data-fp-ranger]'); await q.waitForSelector('dialog[open] [data-fr-list]'); await sleep(300);
                o = await over('dialog[open] *'); assert.ok(o.doc <= 1 && !o.bad.length, `${theme} ⚙ Ranger : ${JSON.stringify(o)}`);
                await q.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await sleep(200);
                await q.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.pierre); await q.waitForSelector(card(), {state: 'attached', timeout: 20000}); await sleep(600);
                await q.evaluate(() => document.querySelectorAll('#workspace .fsec.is-folded [data-fsec-fold]').forEach(b => b.click())); await sleep(500);
                o = await over(`${card()} *`); assert.ok(o.doc <= 1 && !o.bad.length, `${theme} fiche : ${JSON.stringify(o)}`);
                await q.$eval(`${card()} [data-h-cb-edit="0"]`, b => b.click()); await q.waitForSelector('dialog[open] form [data-fx="marie"]'); await sleep(400);
                await q.click('dialog[open] [data-fx="marie"] .h-fx-segbtn:has(input[value="oui"])'); await sleep(200);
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
