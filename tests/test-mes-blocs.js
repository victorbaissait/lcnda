#!/usr/bin/env node
/* ⭐ « Mes blocs » dans les enquêtes et les fiches (assets/js/heritage-mes-blocs.js ; l'Éditeur de blocs : assets/js/heritage-more.js ;
 *  serveur : lib/heritage_more.php — targets, parts_json, deleted_at ; lib/enquetes_plus.php — la sorte « mine »).
 *  1. Serveur : une définition dit pour quoi elle est (Personnes, Enquêtes, Fiches) ; ses morceaux sont nettoyés et ne gardent que
 *     les sortes qui vont partout où elle va ; un bloc posé (« mine ») est nettoyé strictement ; supprimer garde 30 jours, ↶ la remet ;
 *     une définition « Enquêtes » n'apparaît pas sur les fiches des personnes.
 *  2. Navigateur : « Pour quoi fabriques-tu ce bloc ? » filtre les morceaux proposés ; ouvert depuis une fiche, « Fiches » est déjà coché ;
 *     un bloc pour les enquêtes est dans « ＋ Ajouter un bloc » de l'enquête, pas dans celui des fiches ; les pastilles 👤 🔍 🗂 et le filtre ;
 *     poser le bloc dans une fiche ; changer la définition change le bloc posé (son contenu reste) ; supprimer (↶) ; bloc supprimé :
 *     on le lit encore ; consultation : lecture seule ; modèle : la forme sans le contenu ; l'impression le montre ; aucune erreur.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-mes-blocs.js */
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

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-mesb-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Pierre','MAZAUD','male','deceased')"); $ids = ['pierre' => (int) $pdo->lastInsertId()];
$pdo->prepare("INSERT INTO investigations(person_id,title,status) VALUES(?,?,'open')")->execute([$ids['pierre'], 'Le mariage de Pierre MAZAUD']); $ids['inv'] = (int) $pdo->lastInsertId();
$ids['sheet'] = (int) save_topic_sheet($pdo, ['title' => 'Les LACOMBE meuniers', 'icon' => '📒', 'blocks' => [['type' => 'text', 'title' => 'En bref', 'text' => 'Le moulin VALOMBRE.']]])['id'];
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };

    /* ═════════ 1. serveur ═════════ */
    await t('serveur : pour quoi est le bloc ; morceaux nettoyés (sortes valables partout, ni composé ni « mine ») ; erreurs claires', async () => {
        const out = JSON.parse(php(String.raw`
$err = function ($d) use ($pdo) { try { save_custom_block_def($pdo, $d); return ''; } catch (Throwable $e) { return $e->getMessage(); } };
$e1 = $err(['name' => 'Rien', 'targets' => []]);
$e2 = $err(['name' => 'Sans morceau', 'targets' => ['enquete']]);
$e3 = $err(['name' => 'Sans champ', 'targets' => ['person', 'fiche'], 'parts' => [['id' => 'p1', 'kind' => 'qa']]]);
$parts = [['id' => 'p1', 'kind' => 'table', 'title' => 'Relevé', 'cols' => [['id' => 'a', 'n' => 'Nom', 't' => 'text']], 'rows' => []],
  ['id' => 'p2', 'kind' => 'compose'], ['id' => 'p3', 'kind' => 'mine', 'def' => 1], ['id' => 'p4', 'kind' => 'chrono', 'title' => 'Temps passé'], ['id' => 'p5', 'kind' => 'qa', 'title' => 'Questions'], ['id' => 'p1', 'kind' => 'qa']];
$both = save_custom_block_def($pdo, ['name' => 'Relevé des MAZAUD', 'icon' => '📋', 'targets' => ['enquete', 'fiche', 'bidon'], 'parts' => $parts]);
$enq = save_custom_block_def($pdo, ['name' => 'Pistes DURAND', 'targets' => ['enquete'], 'parts' => $parts]);
$per = save_custom_block_def($pdo, ['name' => 'Maison VALOMBRE', 'fields' => [['type' => 'text', 'label' => 'Adresse']]]);
$defs = array_column(custom_blocks_defs($pdo), null, 'name');
echo json_encode(['e' => [$e1, $e2, $e3], 'ids' => [$both['id'], $enq['id'], $per['id']],
  'both' => [$defs['Relevé des MAZAUD']['targets'], array_column($defs['Relevé des MAZAUD']['parts'], 'kind'), $defs['Relevé des MAZAUD']['fields']],
  'enq' => [$defs['Pistes DURAND']['targets'], array_column($defs['Pistes DURAND']['parts'], 'kind')],
  'per' => $defs['Maison VALOMBRE']['targets'],
  'forPerson' => array_column(custom_blocks_for_person($pdo, ${ID.pierre})['blocks'] ?? custom_blocks_for_person($pdo, ${ID.pierre}), 'name')], JSON_UNESCAPED_UNICODE);`));
        assert.match(out.e[0], /Personnes, Enquêtes ou Fiches/); assert.match(out.e[1], /au moins un morceau/); assert.match(out.e[2], /au moins un champ/);
        assert.deepStrictEqual(out.both[0], ['enquete', 'fiche'], 'cible inconnue retirée');
        assert.deepStrictEqual(out.both[1], ['table', 'qa'], 'ni composé, ni « mine », ni sorte réservée à l’enquête, ni deux fois le même id');
        assert.deepStrictEqual(out.both[2], [], 'pas de champs sans « Personnes »');
        // depuis blocs-enquetes-2 le kanban va aussi dans les Fiches : ⏱ le temps passé (toujours de l’enquête seule) prend sa place dans ces essais
        assert.deepStrictEqual(out.enq, [['enquete'], ['table', 'chrono', 'qa']], 'pour les enquêtes seules, le temps passé est permis');
        assert.deepStrictEqual(out.per, ['person'], 'un bloc d’avant : Personnes');
        assert.ok(!JSON.stringify(out.forPerson).includes('Relevé des MAZAUD') && !JSON.stringify(out.forPerson).includes('Pistes DURAND'), 'pas sur les fiches des personnes : ' + JSON.stringify(out.forPerson));
        php(String.raw`foreach (custom_blocks_defs($pdo) as $d) { custom_block_def_erase($pdo, (int) $d['id']); }`);
    });
    await t('serveur : un bloc posé « mine » nettoyé strictement (enquête et fiche) ; supprimer garde la définition, ↶ la remet', async () => {
        const out = JSON.parse(php(String.raw`
require_once 'lib/enquetes_plus.php';
$m = ['media' => [], 'place' => []];
$raw = ['id' => 'c_ab12', 'kind' => 'mine', 'title' => 'Relevé', 'icon' => '📋', 'def' => '7x', 'dn' => 'Relevé', 'di' => '📋', 'evil' => '<script>', 'parts' => [
  ['id' => 'p1', 'kind' => 'table', 'cols' => [['id' => 'a', 'n' => 'Nom', 't' => 'text']], 'rows' => [['id' => 'r1', 'v' => ['a' => 'Jean LACOMBE']]]], ['id' => 'p2', 'kind' => 'mine', 'def' => 3], ['id' => 'p3', 'kind' => 'compose']]];
$e = enqp_custom_one($pdo, $raw, false, $m, 'enquete');
$asPart = enqp_custom_one($pdo, $raw, true, $m, 'enquete');
$f = topic_clean_block(['type' => 'kit', 'kit' => $raw]);
$d = save_custom_block_def($pdo, ['name' => 'Relevé', 'targets' => ['fiche'], 'parts' => [['id' => 'p1', 'kind' => 'qa']]]);
delete_custom_block_def($pdo, ['id' => $d['id']]); $gone = count(custom_blocks_defs($pdo));
undelete_custom_block_def($pdo, ['id' => $d['id']]); $back = count(custom_blocks_defs($pdo));
custom_block_def_erase($pdo, (int) $d['id']);
echo json_encode(['e' => $e, 'part' => $asPart, 'f' => $f['kit'] ?? null, 'gone' => $gone, 'back' => $back], JSON_UNESCAPED_UNICODE);`));
        assert.deepStrictEqual(Object.keys(out.e).sort(), ['def', 'di', 'dn', 'icon', 'id', 'kind', 'parts', 'title'], 'clés connues seulement');
        assert.strictEqual(out.e.def, 7); assert.deepStrictEqual(out.e.parts.map(p => p.kind), ['table'], 'ni « mine » ni composé dedans');
        assert.strictEqual(out.e.parts[0].rows[0].v.a, 'Jean LACOMBE', 'le contenu reste');
        assert.strictEqual(out.part, null, '« mine » n’est pas un morceau');
        assert.ok(out.f && out.f.kind === 'mine' && out.f.def === 7, 'va dans une fiche');
        assert.strictEqual(out.gone, 0, 'supprimé : plus dans la liste'); assert.strictEqual(out.back, 1, '↶ la remet');
    });

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        p.on('dialog', d => { errs.push('dialogue du navigateur : ' + d.message()); d.dismiss().catch(() => {}); });
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) console.log('  [console] ' + m.text().slice(0, 300)); });
        const ready = () => p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.mesBlocs && window.LCNDA_EXT?.blocsCommuns?.KINDS?.mine && window.LCNDA_EXT?.enqPerso && window.LCNDA_EXT?.fiches?.render && window.LCNDA_EXT?.maintenance?.block_editor, null, {timeout: 30000});
        await p.goto(base); await ready();
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const post = (a, b) => p.evaluate(async ([x, y]) => { try { const r = await window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}); return r.result ?? r; } catch (e) { return {error: e.message}; } }, [a, b]);
        const defs = async () => (await api('custom_blocks_defs')).blocks;
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; d.close(); })).then(() => sleep(200));
        const toastUndo = async re => { await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re); await sleep(1000); };
        const editorList = async () => { await closeDialogs(); await p.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 20000}); await sleep(300); };
        const openSheet = async (editing = false) => { await closeDialogs(); await p.evaluate(i => { const A = window.LCNDA_APP; A.state.ficheId = i; A.setModule('fiches'); }, ID.sheet); await p.waitForSelector('#workspace .h-fi-grid', {timeout: 20000});
            if (editing !== await p.evaluate(() => !!document.querySelector('#workspace .h-fi.is-editing'))) { await p.click('[data-fi-mode]'); await p.waitForSelector(editing ? '.h-fi.is-editing' : '.h-fi:not(.is-editing)'); } await sleep(400); };
        const checked = () => p.$$eval('dialog[open] [name="be-target"]:checked', x => x.map(e => e.value));
        const offered = () => p.$$eval('dialog[open] [data-h-tpl-kind]', x => x.map(e => e.dataset.hTplKind));
        const setTarget = async (k, on) => { const el = await p.$(`dialog[open] [name="be-target"][value="${k}"]`); if (on !== await el.isChecked()) await el.click(); await sleep(250); };
        const sheetKits = async () => (await api('topic_sheet', {id: ID.sheet})).blocks.filter(b => b.type === 'kit' && b.kit.kind === 'mine');

        await t('« Pour quoi fabriques-tu ce bloc ? » : les morceaux proposés suivent les cases (une sorte réservée à l’enquête part quand « Fiches » est coché)', async () => {
            await editorList(); await p.click('#workspace [data-h-be-new]'); await p.waitForSelector('dialog[open] [name="be-target"]');
            assert.match(await p.textContent('dialog[open] .h-be-targets legend'), /Pour quoi fabriques-tu ce bloc/);
            assert.deepStrictEqual(await checked(), ['person'], 'depuis Réglages : Personnes');
            assert.ok(await p.$('dialog[open] [data-h-tpl]'), 'Personnes : les modèles à champs'); assert.deepStrictEqual(await offered(), [], 'pas de morceau pour Personnes seules');
            await setTarget('person', false); await setTarget('enquete', true);
            const expect = hosts => p.evaluate(h => { const L = window.LCNDA_EXT.blocsCommuns; return L.PART_KINDS.filter(k => !['compose', 'mine'].includes(k) && h.every(x => L.fits(k, x))); }, hosts);
            const enq = await offered(); assert.deepStrictEqual(enq.slice().sort(), (await expect(['enquete'])).sort());
            assert.ok(!await p.$('dialog[open] [data-h-tpl]'), 'plus de modèles à champs');
            assert.ok(enq.includes('chrono') && enq.includes('table') && !enq.includes('compose') && !enq.includes('mine'));
            await setTarget('fiche', true);
            const both = await offered(); assert.deepStrictEqual(both.slice().sort(), (await expect(['enquete', 'fiche'])).sort());
            assert.ok(!both.includes('chrono'), 'le temps passé ne va pas dans une fiche : retiré'); assert.ok(both.includes('kanban'), '🗂 le kanban, partagé (blocs-enquetes-2), reste'); assert.ok(both.includes('table'));
            await p.fill('dialog[open] [data-blk-lib-q]', 'questions'); await sleep(300);
            assert.ok(await p.$eval('dialog[open] [data-h-tpl-kind="qa"]', e => e.offsetParent !== null), '🔍 trouve « Questions-réponses »');
            assert.ok(await p.$eval('dialog[open] [data-h-tpl-kind="table"]', e => e.offsetParent === null), '🔍 cache le reste');
            await setTarget('enquete', false); await setTarget('fiche', false);
            assert.match(await p.textContent('dialog[open] [data-be-starts]'), /Coche au moins une case/);
        });

        let DEF_ENQ = 0;
        await t('un bloc pour les enquêtes : fait de morceaux, enregistré ; il est dans l’enquête, pas dans les fiches ; pastilles 🔍 et filtre', async () => {
            await setTarget('enquete', true);
            await p.click('dialog[open] [data-h-tpl-kind="table"]');
            await p.waitForSelector('#workspace [data-bp-list] [data-bp-i]', {timeout: 10000});
            assert.deepStrictEqual(await p.$$eval('#workspace [name="be-tg"]:checked', x => x.map(e => e.value)), ['enquete']);
            assert.ok(!await p.$('#workspace [data-bf-list], #workspace .h-be-fields'), 'pas de champs à remplir sans « Personnes »');
            await p.fill('#workspace [data-bd=name]', 'Pistes des MAZAUD');
            await p.click('#workspace [data-bp-add="qa"]'); await sleep(300);
            assert.strictEqual(await p.$$eval('#workspace [data-bp-i]', x => x.length), 2, 'deux morceaux');
            assert.ok(await p.$('#workspace [data-bp-preview] .enq-k-part, #workspace [data-bp-preview] section'), 'un aperçu');
            await p.click('#workspace [data-be-save]'); await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 10000}); await sleep(300);
            const d = (await defs()).find(x => x.name === 'Pistes des MAZAUD'); assert.ok(d, 'enregistré'); DEF_ENQ = d.id;
            assert.deepStrictEqual(d.targets, ['enquete']); assert.deepStrictEqual(d.parts.map(x => x.kind), ['table', 'qa']); assert.deepStrictEqual(d.fields, []);
            assert.deepStrictEqual(await p.$$eval(`#workspace [data-be-block="${d.id}"] [data-be-tg]`, x => x.map(e => e.dataset.beTg)), ['enquete'], 'pastille 🔍');
            await p.click('#workspace [data-be-filter="fiche"]'); await sleep(500);
            assert.ok(!await p.$(`#workspace [data-be-block="${d.id}"]`), 'filtre Fiches : caché');
            await p.click('#workspace [data-be-filter="enquete"]'); await sleep(500); assert.ok(await p.$(`#workspace [data-be-block="${d.id}"]`));
            await p.click('#workspace [data-be-filter=""]'); await sleep(400);
            // « Tous · Personnes · Enquêtes · Fiches » : sur une seule ligne, en grand comme à 390 px
            for (const w of [1440, 390]) {
                await p.setViewportSize({width: w, height: 900}); await sleep(250);
                const tops = await p.$$eval('#workspace .h-be-filter > button', bs => bs.map(b => Math.round(b.getBoundingClientRect().top)));
                assert.ok(tops.length === 4 && new Set(tops).size === 1, `filtre sur une ligne à ${w} px : ${tops}`);
            }
            await p.setViewportSize({width: 1440, height: 900});
            // dans l'enquête
            await p.evaluate(i => { const A = window.LCNDA_APP; A.state.enquetesTab = 'enquetes'; A.state.currentInvestigationId = i; A.state.investigationFolderId = 0; A.setModule('enquetes'); }, ID.inv);
            await p.waitForSelector('.investigation-detail [data-enq-grid]', {timeout: 20000}); await sleep(400);
            if (!await p.$('.investigation-detail.enq-editing')) { await p.click('.investigation-detail .enq-org-btn'); await p.waitForSelector('.investigation-detail.enq-editing'); }
            await p.click('.enq-orgbar [data-enq-add]'); await p.waitForSelector('dialog.enq-lib[open]');
            await p.waitForSelector(`dialog.enq-lib[open] [data-enq-lib-mine="${d.id}"]`, {timeout: 10000});
            assert.ok(await p.$('dialog.enq-lib[open] [data-enq-lib-mine-new]'), '« ＋ Créer mon bloc… »');
            await p.click(`dialog.enq-lib[open] [data-enq-lib-mine="${d.id}"]`); await sleep(1500);
            const perso = (await api('enquetes_plus', {op: 'detail', id: ID.inv})).extras.perso;
            const c = (perso.custom || []).find(x => x.kind === 'mine'); assert.ok(c, 'posé dans l’enquête : ' + JSON.stringify(perso.custom || []).slice(0, 200));
            assert.strictEqual(c.def, d.id); assert.deepStrictEqual(c.parts.map(x => x.kind), ['table', 'qa']);
            await p.waitForFunction(() => /Pistes des MAZAUD/.test(document.querySelector('.investigation-detail [data-enq-grid]')?.textContent || ''), null, {timeout: 10000});
            // pas dans les fiches
            await openSheet(true); await p.click('[data-fi-add]'); await p.waitForSelector('dialog[open] [data-blk-lib-q]');
            assert.ok(!await p.$(`dialog[open] [data-fi-kind="mine:${d.id}"]`), 'pas proposé dans une fiche');
            assert.ok(await p.$('dialog[open] [data-fi-mbnew]'), '« ＋ Créer mon bloc… » dans les fiches aussi');
        });

        let DEF_F = 0;
        await t('depuis une fiche : « Créer mon bloc… » coche « Fiches », ramène à la fiche ; le bloc se pose (↶) avec la pastille 🗂', async () => {
            await p.click('dialog[open] [data-fi-mbnew]');
            await p.waitForSelector('dialog[open] [name="be-target"]', {timeout: 15000});
            assert.deepStrictEqual(await checked(), ['fiche'], 'déjà coché : Fiches');
            await p.click('dialog[open] [data-h-tpl-kind="table"]'); await p.waitForSelector('#workspace [data-bp-list] [data-bp-i]');
            await p.fill('#workspace [data-bd=name]', 'Relevé des LACOMBE');
            await p.fill('#workspace [data-bp-i="0"] [data-bp=title]', 'Le relevé'); await p.dispatchEvent('#workspace [data-bp-i="0"] [data-bp=title]', 'change'); await sleep(200);
            await p.click('#workspace [data-be-save]');
            await p.waitForFunction(() => window.LCNDA_APP.state.module === 'fiches' && document.querySelector('#workspace .h-fi-grid'), null, {timeout: 15000});
            const d = (await defs()).find(x => x.name === 'Relevé des LACOMBE'); assert.ok(d); DEF_F = d.id;
            assert.deepStrictEqual(d.targets, ['fiche']); assert.strictEqual(d.parts[0].title, 'Le relevé');
            await openSheet(true); await p.click('[data-fi-add]'); await p.waitForSelector(`dialog[open] [data-fi-kind="mine:${d.id}"]`, {timeout: 10000});
            assert.ok(!await p.$(`dialog[open] [data-fi-kind="mine:${DEF_ENQ}"]`), 'le bloc pour les enquêtes n’y est pas');
            await p.click(`dialog[open] [data-fi-kind="mine:${d.id}"]`); // un clic sur la carte pose le bloc (plus de bouton « Ajouter »)
            await p.waitForFunction(() => !document.querySelector('dialog[open] [data-blk-lib-q]'), null, {timeout: 10000}); await sleep(1200);
            const k = await sheetKits(); assert.strictEqual(k.length, 1, 'posé'); assert.strictEqual(k[0].kit.def, d.id); assert.strictEqual(k[0].kit.parts[0].title, 'Le relevé');
            await p.waitForFunction(() => /Le relevé/.test(document.querySelector('#workspace .h-fi-grid')?.textContent || ''), null, {timeout: 10000});
            await toastUndo('ajouté'); assert.strictEqual((await sheetKits()).length, 0, '↶ le retire');
            await p.click('[data-fi-add]'); await p.waitForSelector(`dialog[open] [data-fi-kind="mine:${d.id}"]`);
            await p.click(`dialog[open] [data-fi-kind="mine:${d.id}"]`);
            await p.waitForFunction(() => !document.querySelector('dialog[open] [data-blk-lib-q]'), null, {timeout: 10000}); await sleep(1200);
            assert.strictEqual((await sheetKits()).length, 1);
            await editorList(); assert.deepStrictEqual(await p.$$eval(`#workspace [data-be-block="${d.id}"] [data-be-tg]`, x => x.map(e => e.dataset.beTg)), ['fiche'], 'pastille 🗂');
        });

        await t('changer la définition change le bloc posé (le contenu rempli reste) ; le modèle garde la forme sans le contenu ; l’impression le montre', async () => {
            // un contenu dans le bloc posé
            const sh = await api('topic_sheet', {id: ID.sheet});
            const kb = sh.blocks.find(b => b.type === 'kit' && b.kit.kind === 'mine'); const tbl = kb.kit.parts[0];
            assert.ok(tbl.cols?.length, 'les colonnes viennent de la définition');
            tbl.rows = [{id: 'r1', v: {[tbl.cols[0].id]: 'Jean LACOMBE, meunier'}}];
            const saved = await post('save_topic_sheet', {...sh, blocks: sh.blocks}); assert.ok(!saved.error, saved.error);
            assert.strictEqual((await sheetKits())[0].kit.parts[0].rows?.[0]?.v?.[tbl.cols[0].id], 'Jean LACOMBE, meunier', 'contenu enregistré : ' + JSON.stringify((await sheetKits())[0].kit.parts[0]).slice(0, 300));
            // la définition change : un morceau en plus, un titre changé, le nom
            const d = (await defs()).find(x => x.id === DEF_F);
            const r = await post('save_custom_block_def', {...d, name: 'Relevé des LACOMBE (moulin)', parts: [{...d.parts[0], title: 'Le relevé du moulin'}, {id: 'p_q', kind: 'qa', title: 'Ce qu’on cherche'}]});
            assert.ok(!r.error, r.error);
            await p.evaluate(() => document.dispatchEvent(new Event('lcnda-mes-blocs-changed'))); await sleep(600);
            await openSheet(false);
            await p.waitForFunction(() => { const g = document.querySelector('#workspace .h-fi-grid')?.textContent || ''; return /Le relevé du moulin/.test(g) && /Ce qu’on cherche/.test(g); }, null, {timeout: 15000});
            assert.match(await p.textContent('#workspace .h-fi-grid'), /Jean LACOMBE, meunier/, 'le contenu reste');
            await sleep(1500); // la mise à jour discrète est enregistrée
            const k = (await sheetKits())[0].kit;
            assert.deepStrictEqual(k.parts.map(x => x.title), ['Le relevé du moulin', 'Ce qu’on cherche'], 'enregistré d’après la définition');
            assert.strictEqual(k.title, 'Relevé des LACOMBE (moulin)', 'le nom suit (pas changé à la main)');
            assert.strictEqual(k.parts[0].rows[0].v[k.parts[0].cols[0].id], 'Jean LACOMBE, meunier');
            const sk = await p.evaluate(c => window.LCNDA_EXT.blocsCommuns.skeleton(c), k);
            assert.strictEqual(sk.def, DEF_F); assert.deepStrictEqual(sk.parts.map(x => x.kind), ['table', 'qa']);
            assert.ok(!JSON.stringify(sk).includes('Jean LACOMBE'), 'modèle : la forme sans le contenu');
            const html = await p.evaluate(() => window.LCNDA_EXT.fiches.exportHtml());
            assert.match(html, /Le relevé du moulin/); assert.match(html, /Jean LACOMBE, meunier/, 'l’impression le montre');
        });

        await t('consultation : le bloc se lit, rien ne s’écrit (ni ✎, ni mise à jour)', async () => {
            kioskOn(true);
            try {
                await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && document.body.classList.contains('is-kiosk') && window.LCNDA_EXT?.fiches?.render, null, {timeout: 30000});
                await openSheet(false);
                await p.waitForFunction(() => /Jean LACOMBE, meunier/.test(document.querySelector('#workspace .h-fi-grid')?.textContent || ''), null, {timeout: 15000});
                assert.strictEqual(await p.$$eval('#workspace .h-fi-grid [data-enq-ctext]', x => x.length), 0, 'pas de ✎');
            } finally { kioskOn(false); }
            await p.reload(); await ready();
        });

        await t('supprimer la définition : tout de suite, ↶ la remet ; supprimée, le bloc posé se lit encore et ne change plus', async () => {
            await editorList();
            await p.$eval(`#workspace [data-h-be-del="${DEF_F}"]`, b => b.click()); await sleep(800);
            assert.ok(!(await defs()).some(x => x.id === DEF_F), 'supprimé sans question');
            await toastUndo('supprimé'); assert.ok((await defs()).some(x => x.id === DEF_F), '↶ la remet');
            await p.waitForSelector(`#workspace [data-be-block="${DEF_F}"]`, {timeout: 10000});
            await post('delete_custom_block_def', {id: DEF_F});
            await p.evaluate(() => document.dispatchEvent(new Event('lcnda-mes-blocs-changed'))); await sleep(600);
            await openSheet(true);
            await p.waitForSelector('#workspace .h-fi-grid .mb-gone', {timeout: 15000});
            assert.match(await p.textContent('#workspace .h-fi-grid'), /Jean LACOMBE, meunier/, 'on le lit encore');
            assert.strictEqual(await p.$$eval('#workspace .h-fi-grid .mb-gone ~ * [data-enq-ctext]', x => x.length), 0, 'plus d’écriture');
            await p.click('[data-fi-add]'); await p.waitForSelector('dialog[open] [data-blk-lib-q]');
            assert.ok(!await p.$(`dialog[open] [data-fi-kind="mine:${DEF_F}"]`), 'plus proposé'); await closeDialogs();
        });

        await t('390 px, clair et sombre : l’Éditeur de blocs ne déborde pas', async () => {
            for (const theme of ['light', 'dark']) {
                const c2 = await browser.newContext({viewport: {width: 390, height: 844}});
                const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message));
                await q.goto(base); await q.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.maintenance?.block_editor && window.LCNDA_EXT?.blocsCommuns?.KINDS?.mine, null, {timeout: 30000});
                await q.evaluate(th => { document.documentElement.dataset.theme = th; const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }, theme);
                await q.waitForSelector('#workspace [data-be-block]', {timeout: 20000}); await sleep(300);
                await q.click(`#workspace [data-h-be-edit="${DEF_ENQ}"]`); await q.waitForSelector('#workspace [data-bp-list] [data-bp-i]'); await sleep(500);
                const over = await q.evaluate(() => ({doc: document.documentElement.scrollWidth - window.innerWidth, bad: [...document.querySelectorAll('#workspace .h-be-targets *, #workspace .h-be-parts-panel *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 1; }).slice(0, 5).map(e => e.className || e.tagName)}));
                assert.ok(over.doc <= 1 && !over.bad.length, `${theme} : débordement ${JSON.stringify(over)}`);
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
