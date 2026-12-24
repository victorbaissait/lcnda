#!/usr/bin/env node
/* 🧱 La bibliothèque commune des blocs riches dans une Fiche (assets/js/heritage-blocs-communs.js + heritage-blocs-communs2.js,
 *  hôte « fiche » de assets/js/heritage-fiches.js ; serveur : lib/topic_sheets.php (bloc kit) + lib/enquetes_plus.php (enqp_custom_one,
 *  kq / kin / kinv / perso_audio, rappels de l'échéancier et des courriers).
 *  1. Serveur : un bloc riche est nettoyé (sortes de l'hôte « fiche » seulement, pas de composé dans un composé, liens http(s), nombre
 *     « 12,5 » gardé tel quel, note vocale inconnue retirée) ; en consultation, ni vivant ni fiche confidentielle ; kq / kin / kinv ;
 *     note vocale (le contenu dit ce qu'il est, refus en consultation) ; un rappel par tâche datée / réponse attendue, retiré ensuite.
 *  2. Navigateur : « ＋ Ajouter un bloc » : les 14 blocs de toujours d'abord et dans leur ordre (« Les blocs habituels »), puis les
 *     rubriques ⭐ Mes blocs (tests/test-mes-blocs.js), Organiser, Montrer, Sourcer, Débattre, Relier, Mise en page ; la recherche filtre ; les rubriques se plient ;
 *     chaque sorte partagée se crée (↶ Annuler la retire), se remplit (↶), se renomme avec icône et couleur (↶) ; « Débat / hypothèses » ;
 *     la « Frise de dates » a sa petite frise ; consultation : lecture seule, sans vivant ; 🖨 Imprimer et ⤓ Markdown ; un modèle garde
 *     la forme sans le contenu ; 390 px clair et sombre sans débordement ; aucune erreur.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-fiches-blocs-communs.js */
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
const t = async (name, fn) => { if (process.env.FBC_ONLY && !new RegExp(process.env.FBC_ONLY).test(name)) return; try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SHARED = ['table', 'fields', 'qa', 'compose', 'map', 'query', 'excerpt', 'grid', 'ptree', 'htree', 'inv', 'voice', 'sketch',
    // 🧱 lots 3 et 4 (heritage-blocs-communs3.js / 4.js ; essais à part : tests/test-blocs-communs34.js)
    'epoque', 'press', 'datecalc', 'share', 'files', 'thread', 'priv', 'tags', 'route', 'addr', 'cadas', 'oral', 'photod', 'biblio', 'where2', 'mind', 'toc', 'changes',
    // 🧱 lots 5 et 6 (heritage-blocs-communs5.js / 6.js ; essais à part : tests/test-blocs-communs56.js)
    'meteo', 'sky', 'placeold', 'money', 'oldmap', 'house', 'same', 'sosa', 'goods', 'gloss', 'ba', 'tour', 'quiz', 'pin', 'read',
    'trade', 'cost', 'names', 'pop', 'travel', 'sign', 'lang', 'thatday', 'commons', 'missing', 'tabs', 'more', 'space', 'pbreak', 'banner',
    // 🧭 blocs-enquetes-2 (essais à part : tests/test-blocs-enquetes-2.js) : 15 nouveaux + 👤, ☑️ liste à cocher, 💶 budget, et 11 sortes de l’enquête maintenant partagées
    'rplan', 'census', 'decen', 'matri', 'notar', 'askweb', 'cluetl', 'agecalc', 'scripts', 'godw', 'namevar', 'dist', 'proofrep', 'discard', 'pblock', 'clist', 'cbudget',
    'counter', 'sched', 'kanban', 'mail', 'cands', 'proof', 'dnam', 'illeg', 'conf', 'cal', 'vote',
    // 📒 fiches-plus (heritage-fiches-plus.js ; essais à part : tests/test-fiches-plus.js) : 10 blocs de plus
    'recipe', 'heirloom', 'letter', 'keyfig', 'ftree', 'worldtl', 'fmap', 'fnote', 'didyk', 'avmedia',
    // ⚖️ le bloc partagé des dossiers de succession (heritage-blocs-succ.js ; essais à part : tests/test-successoral-plus4.js)
    'succdos',
    // 🧶 blocs-enquetes-3 (heritage-blocs-enquetes-3.js ; essais à part : tests/test-blocs-enquetes-3.js) : 6 nouveaux, partagés avec les Fiches
    'ariane', 'cotes', 'samename', 'spend', 'rlog', 'falsify',
    // 📒 blocs-fiches-3 (heritage-blocs-fiches-3.js ; essais à part : tests/test-blocs-fiches-3.js) : 6 nouveaux
    'oldword', 'dayl', 'song', 'plainsrc', 'further', 'credits',
    // 🧩 modeles-blocs-3 (heritage-blocs-modeles-3.js ; essais à part : tests/test-modeles-blocs-3.js) : 2 pièces nouvelles
    'photonum', 'dcalc',
    // 🗂 lot 7 (heritage-blocs-communs7.js ; essais à part : tests/test-enquete-modeles.js) : les 12 blocs des modèles d’enquête, aussi dans les Fiches
    'demarch', 'srcser', 'involved', 'limits', 'fmatri', 'crew', 'services', 'medals', 'pension', 'sigcmp', 'worklife', 'censuss'];
const ENQ_ONLY = ['timeline', 'gallery', 'links', 'chrono', 'list', 'parishes', 'depouil', 'next', 'oneline', 'handover', 'tofiche', 'fisc', 'archive'];
const HABITUELS = ['text', 'images', 'people', 'dates', 'quote', 'links', 'divider', 'screen', 'diagram', 'widget', 'photomap', 'auto', 'basket', 'data'];

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-fbc-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    fs.writeFileSync(path.join(tmp, 'media', 'acte.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$per = function ($f, $l, $g, $st = 'deceased', $priv = 0) use ($pdo) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,?)")->execute([$f, $l, $g, $st, $priv]); return (int) $pdo->lastInsertId(); };
$ids = ['pierre' => $per('Pierre', 'MAZAUD', 'male'), 'marie' => $per('Marie', 'LACOMBE', 'female'), 'jean' => $per('Jean', 'DURAND', 'male', 'living'), 'anne' => $per('Anne', 'VALOMBRE', 'female', 'deceased', 1)];
$pdo->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$ids['pierre'], $ids['marie']]); $fam = (int) $pdo->lastInsertId();
$pdo->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$fam, $ids['jean']]);
$pdo->exec("INSERT INTO places(name,country,latitude,longitude) VALUES('Tulle','France',45.267,1.771)"); $ids['tulle'] = (int) $pdo->lastInsertId();
$pdo->exec("INSERT INTO sources(title,text) VALUES('Registre paroissial de Tulle','')"); $ids['source'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO media(title,filename,media_type) VALUES('Acte de mariage','acte.png','image')")->execute(); $ids['media'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO investigations(person_id,title,status) VALUES(?,?,'paused')")->execute([$ids['pierre'], 'Le mariage de Pierre MAZAUD']); $ids['inv'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO investigation_items(investigation_id,kind,title,status) VALUES(?,?,?,?)")->execute([$ids['inv'], 'lead', 'Registre de Tulle', 'explored']);
$pdo->prepare("INSERT INTO investigation_items(investigation_id,kind,title,status) VALUES(?,?,?,?)")->execute([$ids['inv'], 'lead', 'Registre de Naves', 'to_explore']);
$pdo->prepare("INSERT INTO investigations(person_id,title,status) VALUES(?,?,'open')")->execute([$ids['jean'], 'La vie de Jean DURAND']); $ids['invLiving'] = (int) $pdo->lastInsertId();
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };

    /* ═════════ 1. serveur (sans navigateur) ═════════ */
    await t('serveur : un bloc riche nettoyé (sortes de la fiche seulement, pas de composé dans un composé, http(s), « 12,5 » gardé)', async () => {
        const out = JSON.parse(php(String.raw`
$kit = fn($k, $x = []) => topic_clean_block(['type' => 'kit', 'title' => 'Essai', 'kit' => ['id' => 'c_essai', 'kind' => $k, 'title' => 'Essai'] + $x]);
$ok = []; foreach (json_decode('${JSON.stringify(SHARED)}', true) as $k) { $b = $kit($k); $ok[$k] = $b ? $b['kit']['kind'] : null; }
$no = []; foreach (json_decode('${JSON.stringify(ENQ_ONLY)}', true) as $k) { $no[$k] = $kit($k) === null; }
$t = $kit('table', ['cols' => [['id' => 'a', 'n' => 'Nombre', 't' => 'number'], ['id' => 'b', 'n' => 'Lien', 't' => 'link']], 'rows' => [['id' => 'r1', 'v' => ['a' => '12,5', 'b' => 'javascript:alert(1)']], ['id' => 'r2', 'v' => ['b' => 'https://example.org/x']]]]);
$c = $kit('compose', ['parts' => [['id' => 'p1', 'kind' => 'compose'], ['id' => 'p2', 'kind' => 'chrono'], ['id' => 'p3', 'kind' => 'qa', 'qs' => [['id' => 'q1', 'q' => 'Où ?', 'a' => '', 'st' => 'open']]]]]);
$v = $kit('voice', ['notes' => [['id' => 'a1', 'f' => '../../etc/passwd'], ['id' => 'a2', 'f' => 'enquetes-audio/fiche1-0123456789abcdef.webm']]]);
$bad = topic_clean_block(['type' => 'kit', 'kit' => 'x']);
echo json_encode(['ok' => $ok, 'no' => $no, 'cells' => array_map(fn($r) => (array) $r['v'], $t['kit']['rows']), 'parts' => array_column($c['kit']['parts'], 'kind'), 'notes' => count($v['kit']['notes']), 'bad' => $bad, 'types' => in_array('kit', TOPIC_BLOCK_TYPES, true)]);`));
        assert.ok(out.types, 'kit fait partie des blocs des fiches');
        for (const k of SHARED) assert.strictEqual(out.ok[k], k, `« ${k} » va dans une fiche`);
        for (const k of ENQ_ONLY) assert.ok(out.no[k], `« ${k} » est réservé à l'enquête`);
        assert.strictEqual(out.cells[0].a, '12,5', 'nombre gardé tel qu’écrit'); assert.ok(!out.cells[0].b, 'javascript: refusé'); assert.strictEqual(out.cells[1].b, 'https://example.org/x');
        assert.deepStrictEqual(out.parts, ['qa'], 'ni composé ni ⏱ temps passé (enquête seule ; le kanban est partagé depuis blocs-enquetes-2) dans un composé de fiche');
        assert.strictEqual(out.notes, 0, 'une note vocale sans fichier, ou un chemin étrange : retirée'); assert.strictEqual(out.bad, null);
    });
    await t('serveur : en consultation, un bloc riche ne montre ni vivant ni fiche confidentielle (petit arbre, tableau, lien vers une enquête)', async () => {
        kioskOn(true);
        try {
            const out = JSON.parse(php(String.raw`
$blocks = [topic_clean_block(['type' => 'kit', 'kit' => ['id' => 'c_a', 'kind' => 'ptree', 'pp' => [['id' => ${ID.pierre}, 'n' => 'Pierre MAZAUD'], ['id' => ${ID.jean}, 'n' => 'Jean DURAND'], ['id' => ${ID.anne}, 'n' => 'Anne VALOMBRE']]]]),
  topic_clean_block(['type' => 'kit', 'kit' => ['id' => 'c_b', 'kind' => 'table', 'cols' => [['id' => 'p', 'n' => 'Qui', 't' => 'person']], 'rows' => [['id' => 'r', 'v' => ['p' => ['id' => ${ID.jean}, 'n' => 'Jean DURAND']]]]]]),
  topic_clean_block(['type' => 'kit', 'kit' => ['id' => 'c_c', 'kind' => 'inv', 'iid' => ${ID.invLiving}, 'n' => 'La vie de Jean DURAND']])];
echo json_encode(topic_kits_kiosk($pdo, $blocks), JSON_UNESCAPED_UNICODE);`));
            const s = JSON.stringify(out);
            assert.doesNotMatch(s, /Jean DURAND|Anne VALOMBRE/, 'ni vivant ni fiche confidentielle : ' + s.slice(0, 400));
            assert.match(s, /Pierre MAZAUD/, 'les morts restent');
        } finally { kioskOn(false); }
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
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) console.log('  [console] ' + m.text().slice(0, 300)); });
        await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.blocsCommuns?.KINDS?.sketch && window.LCNDA_EXT?.enqPerso?.hostKit && window.LCNDA_EXT?.openDialog, null, {timeout: 30000});
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const post = (a, b) => p.evaluate(async ([x, y]) => { try { const r = await window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}); return r.result ?? r; } catch (e) { return {error: e.message}; } }, [a, b]);
        const sheet = id => api('topic_sheet', {id});
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; d.close(); })).then(() => sleep(150));
        const openSheet = async (id, editing = false) => { await closeDialogs(); await p.evaluate(i => { const A = window.LCNDA_APP; A.state.ficheId = i; A.setModule('fiches'); }, id); await p.waitForSelector('#workspace .h-fi-grid', {timeout: 20000}).catch(async e => { console.log('  [openSheet] ' + await p.evaluate(() => `${window.LCNDA_APP.state.module} ${window.LCNDA_APP.state.ficheId} ${[...document.querySelectorAll('.ui-toast')].map(x => x.textContent).join(' | ')} :: ${(document.querySelector('#workspace')?.innerHTML || '').slice(0, 300)}`)); throw e; });
            if (editing !== await p.evaluate(() => !!document.querySelector('#workspace .h-fi.is-editing'))) { await p.click('[data-fi-mode]'); await p.waitForSelector(editing ? '.h-fi.is-editing' : '.h-fi:not(.is-editing)'); } await sleep(300); };
        const toastUndo = async re => { await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re); await sleep(900); };
        const kits = async id => (await sheet(id)).blocks.filter(b => b.type === 'kit');
        const created = await post('save_topic_sheet', {title: 'Le village de Tulle', subtitle: '', icon: '🏘', color: '', blocks: [{id: 'b_texte1', type: 'text', title: 'En bref', width: '12', text: 'Le village.'}]});
        const SID = Number(created.id); assert.ok(SID, 'fiche créée');

        /* ═════════ 2. serveur, par l'app ═════════ */
        await t('serveur : 🔎 recherche enregistrée, 🌳 petit arbre (parents, conjoints), 🔗 lien vers une enquête', async () => {
            const q = await api('enquetes_plus', {op: 'kq', q: 'MAZAUD', max: 5});
            assert.ok(!q.error, q.error); assert.ok(q.people.some(x => x.name.includes('Pierre MAZAUD')), JSON.stringify(q).slice(0, 300));
            const k = await api('enquetes_plus', {op: 'kin', ids: [ID.pierre, ID.marie, ID.jean].join(',')});
            assert.strictEqual(k.nodes.length, 3); assert.strictEqual(k.edges.filter(e => e.k === 'parent').length, 2, JSON.stringify(k.edges)); assert.strictEqual(k.edges.filter(e => e.k === 'spouse').length, 1);
            const v = await api('enquetes_plus', {op: 'kinv', iid: ID.inv});
            assert.deepStrictEqual([v.title, v.status, v.done, v.total, v.hidden], ['Le mariage de Pierre MAZAUD', 'paused', 1, 2, 0]); assert.match(v.person, /Pierre MAZAUD/);
        });
        await t('serveur : 🎙 note vocale (le contenu dit ce qu’il est ; fiche ou enquête qui existe) ; ⏰ un rappel par tâche datée / réponse attendue, retiré ensuite', async () => {
            const webm = Buffer.concat([Buffer.from([0x1A, 0x45, 0xDF, 0xA3]), Buffer.alloc(60, 1)]).toString('base64');
            assert.ok((await post('enquetes_plus', {op: 'perso_audio', sheet_id: SID, mime: 'audio/webm', data: Buffer.from('<?php echo 1;').toString('base64')})).error, 'pas un son : refusé');
            assert.ok((await post('enquetes_plus', {op: 'perso_audio', sheet_id: 999999, mime: 'audio/webm', data: webm})).error, 'fiche inconnue : refusé');
            const a = await post('enquetes_plus', {op: 'perso_audio', sheet_id: SID, mime: 'audio/webm', data: webm});
            assert.match(a.f || '', /^enquetes-audio\/fiche\d+-[a-f0-9]{16}\.webm$/, JSON.stringify(a)); assert.ok(fs.existsSync(path.join(tmp, 'media', a.f)));
            const rem = () => JSON.parse(php(`echo json_encode($pdo->query("SELECT title, reminder_due_at AS d, reminder_category AS c FROM standalone_reminders WHERE reminder_category='Enquêtes' ORDER BY id")->fetchAll(PDO::FETCH_ASSOC), JSON_UNESCAPED_UNICODE);`));
            const perso = tasks => ({custom: [{id: 'c_ech', kind: 'sched', title: 'Échéancier', tasks}, {id: 'c_mail', kind: 'mail', title: 'Courriers', mails: [{id: 'w1', dir: 'out', d: '2026-11-01', who: 'Archives de la Corrèze', subj: 'Acte de mariage', exp: '2027-01-10', got: false, rid: 0}]}]});
            await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv, perso: perso([{id: 't1', t: 'Aller aux archives', d: '2027-02-03', done: false, rid: 0}])});
            let r = rem(); assert.strictEqual(r.length, 2, JSON.stringify(r)); assert.ok(r.some(x => /Aller aux archives/.test(x.title) && x.d === '2027-02-03')); assert.ok(r.some(x => /Archives de la Corrèze/.test(x.title) && x.d === '2027-01-10'));
            await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv, perso: perso([{id: 't1', t: 'Aller aux archives', d: '2027-02-05', done: false, rid: 0}])});
            r = rem(); assert.strictEqual(r.length, 2, 'le même rappel, à la nouvelle date (pas un deuxième)'); assert.ok(r.some(x => x.d === '2027-02-05'));
            await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv, perso: perso([{id: 't1', t: 'Aller aux archives', d: '2027-02-05', done: true, rid: 0}])});
            assert.strictEqual(rem().length, 1, 'tâche faite : son rappel s’en va');
            await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv, perso: {}});
            assert.strictEqual(rem().length, 0, 'blocs retirés : plus de rappel');
        });

        /* ═════════ 3. « ＋ Ajouter un bloc » ═════════ */
        const openAdd = async () => { await openSheet(SID, true); await p.click('[data-fi-add]'); await p.waitForSelector('dialog[open] [data-blk-lib-q]'); };
        await t('« ＋ Ajouter un bloc » : les 14 de toujours d’abord, dans leur ordre ; puis Organiser, Montrer, Sourcer, Débattre, Relier, Le lieu et l’époque, La famille, Raconter et partager, Mise en page', async () => {
            await openAdd();
            const r = await p.evaluate(() => { const d = document.querySelector('dialog[open]');
                return {all: [...d.querySelectorAll('[data-fi-kind]')].map(x => x.dataset.fiKind), radios: d.querySelectorAll('input[type=radio]').length, first: [...d.querySelectorAll('[data-blk-lib-grp]')][0]?.dataset.blkLibGrp, firstTitle: d.querySelector('[data-blk-lib-grp] summary')?.textContent.trim(),
                    habituels: [...d.querySelectorAll('[data-blk-lib-grp="habituels"] [data-fi-kind]')].map(x => x.dataset.fiKind), grps: [...d.querySelectorAll('[data-blk-lib-grp]')].map(x => x.dataset.blkLibGrp), checked: d.querySelector('[data-blk-lib-card][data-fi-kind]')?.dataset.fiKind,
                    open: [...d.querySelectorAll('details[data-blk-lib-grp]')].every(x => x.open)}; });
            assert.deepStrictEqual(r.all.slice(0, 14), HABITUELS, 'les 14 tuiles de toujours, dans l’ordre');
            assert.deepStrictEqual(r.habituels, HABITUELS); assert.strictEqual(r.first, 'habituels'); assert.match(r.firstTitle, /Les blocs habituels/); assert.strictEqual(r.checked, 'text', 'la première carte : Texte'); assert.strictEqual(r.radios, 0, 'des cartes à cliquer, sans bouton radio');
            assert.deepStrictEqual(r.grps, ['habituels', 'mesblocs', 'organiser', 'montrer', 'sourcer', 'debattre', 'relier', 'epoque', 'famille', 'raconter', 'mise'], '⭐ Mes blocs juste après les blocs habituels'); assert.ok(r.open, 'rubriques ouvertes au départ');
            assert.deepStrictEqual(r.all.slice(14).map(x => x.replace(/^kit:/, '')).sort(), [...SHARED].sort(), 'les sortes partagées, une fois chacune');
            for (const k of ENQ_ONLY) assert.ok(!r.all.includes('kit:' + k), `« ${k} » n’est pas proposé dans une fiche`);
            const htree = await p.textContent('dialog[open] [data-fi-kind="kit:htree"]'); assert.match(htree, /Débat \/ hypothèses/, 'dans une fiche : « Débat / hypothèses »');
        });
        await t('la recherche filtre par nom et par aide ; « Aucun bloc ne correspond » ; les rubriques se plient', async () => {
            const vis = () => p.evaluate(() => { const d = document.querySelector('dialog[open]'); return {cards: [...d.querySelectorAll('[data-blk-lib-card]')].filter(x => !x.hidden).map(x => x.dataset.fiKind), grps: [...d.querySelectorAll('[data-blk-lib-grp]')].filter(x => !x.hidden).map(x => x.dataset.blkLibGrp), none: !d.querySelector('[data-blk-lib-none]').hidden}; });
            await p.fill('dialog[open] [data-blk-lib-q]', 'grille');
            let v = await vis(); assert.deepStrictEqual(v.cards, ['kit:grid', 'kit:proof', 'kit:scripts'], '« Grille de la preuve » et « Grille des écritures » sont aussi des Fiches (blocs-enquetes-2)'); assert.deepStrictEqual(v.grps, ['sourcer']); assert.ok(!v.none);
            await p.fill('dialog[open] [data-blk-lib-q]', 'citation'); v = await vis(); assert.deepStrictEqual(v.cards, ['quote'], 'les blocs habituels aussi');
            await p.fill('dialog[open] [data-blk-lib-q]', 'micro'); v = await vis(); assert.deepStrictEqual(v.cards, ['kit:voice'], 'par l’aide (« une note dite au micro »)');
            await p.fill('dialog[open] [data-blk-lib-q]', 'hypotheses'); v = await vis(); assert.ok(v.cards.includes('kit:htree'), 'sans les accents');
            await p.fill('dialog[open] [data-blk-lib-q]', 'zzzz rien'); v = await vis(); assert.deepStrictEqual(v.cards, []); assert.ok(v.none, '« Aucun bloc ne correspond. »');
            await p.fill('dialog[open] [data-blk-lib-q]', ''); v = await vis(); assert.strictEqual(v.cards.length, 14 + SHARED.length + 1, 'avec « ＋ Créer mon bloc… » (⭐ Mes blocs)');
            await p.press('dialog[open] [data-blk-lib-q]', 'Enter'); assert.ok(await p.$('dialog[open] [data-blk-lib-q]'), 'Entrée dans la recherche ne valide pas la fenêtre');
            await p.click('dialog[open] [data-blk-lib-grp="montrer"] > summary');
            assert.strictEqual(await p.evaluate(() => document.querySelector('dialog[open] [data-blk-lib-grp="montrer"]').open), false, 'rubrique pliée');
            await p.click('dialog[open] [data-blk-lib-grp="montrer"] > summary');
            await closeDialogs();
        });
        await t('390 px, clair et sombre : la fenêtre tient dans l’écran, une colonne de tuiles', async () => {
            for (const dark of [false, true]) {
                await p.setViewportSize({width: 390, height: 800});
                await p.evaluate(d => { document.documentElement.dataset.theme = d ? 'dark' : 'light'; }, dark);
                await openAdd();
                const r = await p.evaluate(() => { const d = document.querySelector('dialog[open]'), b = d.getBoundingClientRect(), tiles = [...d.querySelectorAll('[data-blk-lib-grp="organiser"] .h-fi-tpl')].map(x => x.getBoundingClientRect());
                    const body = d.querySelector('.h-dialog-body');
                    return {left: b.left, right: b.right, sw: body.scrollWidth, cw: body.clientWidth, cols: new Set(tiles.map(x => Math.round(x.left))).size, bg: getComputedStyle(d.querySelector('.blk-lib-search')).backgroundColor, page: document.documentElement.scrollWidth}; });
                assert.ok(r.left >= 0 && r.right <= 391, JSON.stringify(r)); assert.ok(r.sw <= r.cw + 1, 'rien ne déborde : ' + JSON.stringify(r)); assert.strictEqual(r.cols, 1); assert.ok(r.page <= 391);
                await closeDialogs();
            }
            await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
            await p.setViewportSize({width: 1440, height: 900});
        });

        /* ═════════ 4. chaque sorte : créer, ↶ ═════════ */
        const addKit = async kind => { await openAdd(); await p.evaluate(k => { const i = document.querySelector(`dialog[open] [data-fi-kind="kit:${k}"]`); i.closest('details').open = true; i.click(); }, kind);
            await p.waitForFunction(() => !document.querySelector('dialog[open] [data-blk-lib-q]')); await p.waitForFunction(k => [...document.querySelectorAll('#workspace .h-fi-kit')].length && window.LCNDA_APP.state.module === 'fiches', kind); await sleep(500); };
        await t('créer un bloc riche : posé tout de suite en bas, enregistré ; « ↶ Annuler » le retire (sans fenêtre de confirmation)', async () => {
            let confirms = 0; p.on('dialog', d => { confirms++; d.dismiss().catch(() => {}); });
            await addKit('table');
            let k = await kits(SID); assert.strictEqual(k.length, 1); assert.strictEqual(k[0].kit.kind, 'table'); assert.match(k[0].kit.id, /^c_/);
            assert.ok(await p.$(`#workspace [data-enq-cbody="${k[0].kit.id}"] .enq-k-table, #workspace [data-enq-cbody="${k[0].kit.id}"] [data-enq-k-row-add]`), 'le tableau est dessiné');
            const geo = await p.evaluate(id => { const tb = document.querySelector(`#workspace [data-enq-cbody="${id}"] .enq-k-table`); if (!tb) return null; const tr = tb.querySelector('thead tr').getBoundingClientRect(), t = tb.getBoundingClientRect(), th = tb.querySelector('thead th.enq-k-acts');
                return {gap: Math.abs(t.right - tr.right), disp: th ? getComputedStyle(th).display : 'table-cell'}; }, k[0].kit.id);
            if (geo) { assert.strictEqual(geo.disp, 'table-cell', 'la case des boutons reste une case du tableau'); assert.ok(geo.gap < 2, 'l’en-tête bleu va jusqu’au bord du tableau : ' + geo.gap); }
            await toastUndo('ajouté');
            assert.strictEqual((await kits(SID)).length, 0, '↶ : retiré'); assert.strictEqual(confirms, 0, 'jamais de confirm()');
        });
        await t('les sortes partagées (13, puis 18 des lots 3 et 4, 30 des lots 5 et 6) se créent dans une fiche, chacune dans le cadre commun (un trait, coins carrés, l’ombre)', async () => {
            for (const k of SHARED) await addKit(k);
            const k = await kits(SID); assert.deepStrictEqual(k.map(b => b.kit.kind), ['pin', ...SHARED.filter(x => x !== 'pin')], '📌 « À retenir » (lot 5) se pose en haut de la fiche, les autres en bas');
            const r = await p.evaluate(() => [...document.querySelectorAll('#workspace .h-fi-block')].filter(b => b.querySelector('.h-fi-kit')).map(b => { const s = getComputedStyle(b); return {bw: s.borderTopWidth, radius: s.borderTopLeftRadius, shadow: s.boxShadow !== 'none', head: !!b.querySelector('.card-head h3, .card-head')}; }));
            assert.strictEqual(r.length, SHARED.length);
            for (const x of r) { assert.ok(parseFloat(x.bw) >= 1, JSON.stringify(x)); assert.strictEqual(x.radius, '0px'); assert.ok(x.shadow, 'l’ombre décalée'); assert.ok(x.head); }
            assert.match(await p.textContent('#workspace'), /Débat \/ hypothèses/, 'l’arbre des hypothèses s’appelle « Débat / hypothèses » dans une fiche');
        });
        const refOf = async kind => (await kits(SID)).find(b => b.kit.kind === kind).kit.id;
        const inBlock = (ref, sel) => `#workspace [data-enq-cbody="${ref}"] ${sel}`;
        const clickIn = sel => p.evaluate(x => { const b = document.querySelector(x); if (!b) throw new Error('introuvable : ' + x); b.click(); }, sel);
        const submitDlg = async () => { await p.evaluate(() => { const f = [...document.querySelectorAll('dialog[open] form')].pop(); f.requestSubmit(); }); await sleep(900); };
        await t('remplir : une ligne du tableau (↶), une question, une hypothèse avec un indice pour', async () => {
            const tb = await refOf('table');
            await clickIn(inBlock(tb, '[data-enq-k-row-add]')); await p.waitForSelector('dialog[open] .enq-k-form');
            await p.fill('dialog[open] .enq-k-form input[type=text], dialog[open] .enq-k-form input:not([type])', 'Pierre MAZAUD').catch(async () => { await p.locator('dialog[open] .enq-k-form input').first().fill('Pierre MAZAUD'); });
            await submitDlg();
            await p.waitForFunction(r => document.querySelector(`[data-enq-cbody="${r}"]`)?.textContent.includes('Pierre MAZAUD'), tb);
            assert.strictEqual((await kits(SID)).find(b => b.kit.id === tb).kit.rows.length, 1);
            await toastUndo('Ligne ajoutée');
            assert.strictEqual((await kits(SID)).find(b => b.kit.id === tb).kit.rows.length, 0, '↶ : la ligne s’en va');
            const qa = await refOf('qa');
            await p.fill(inBlock(qa, '[data-enq-k-qa-add] [name=q]'), 'Où Pierre s’est-il marié ?'); await p.press(inBlock(qa, '[data-enq-k-qa-add] [name=q]'), 'Enter');
            await p.waitForFunction(r => document.querySelector(`[data-enq-cbody="${r}"]`)?.textContent.includes('Où Pierre'), qa);
            const ht = await refOf('htree');
            await clickIn(inBlock(ht, '[data-enq-k-h-add=""]')); await p.waitForSelector('dialog[open] [name=si]');
            await p.fill('dialog[open] [name=si]', 'Pierre est né à Tulle'); await p.fill('dialog[open] [name=alors]', 'son baptême est dans les registres de Tulle'); await submitDlg();
            await p.waitForSelector(inBlock(ht, '.enq-k-hn'));
            await clickIn(inBlock(ht, '[data-enq-k-h-ev$=":+"]')); await p.waitForSelector('dialog[open] [name=t]'); await p.fill('dialog[open] [name=t]', 'Le parrain est de Tulle'); await submitDlg();
            await p.waitForFunction(r => document.querySelector(`[data-enq-cbody="${r}"] .enq-k-hev.is-pro`), ht);
            const k = await kits(SID);
            assert.strictEqual(k.find(b => b.kit.id === qa).kit.qs[0].q, 'Où Pierre s’est-il marié ?');
            assert.strictEqual(k.find(b => b.kit.id === ht).kit.nodes[0].ev[0].t, 'Le parrain est de Tulle');
        });
        await t('les blocs qui lisent la base : carte (le lieu et ses coordonnées), recherche, petit arbre, lien vers une enquête, croquis, note vocale, frise de dates', async () => {
            const s = await sheet(SID), webm = Buffer.concat([Buffer.from([0x1A, 0x45, 0xDF, 0xA3]), Buffer.alloc(60, 1)]).toString('base64');
            const a = await post('enquetes_plus', {op: 'perso_audio', sheet_id: SID, mime: 'audio/webm', data: webm});
            const fill = {map: {pts: [{id: 'm1', pl: ID.tulle, n: '', lat: null, lon: null, note: 'Le mariage'}]}, query: {q: 'MAZAUD', max: 10}, ptree: {pp: [{id: ID.pierre, n: 'Pierre MAZAUD'}, {id: ID.marie, n: 'Marie LACOMBE'}, {id: ID.jean, n: 'Jean DURAND'}]},
                inv: {iid: ID.inv, n: 'Le mariage de Pierre MAZAUD'}, sketch: {strokes: [{c: '#055dff', w: 4, p: [[10, 10], [200, 120], [300, 60]]}], vw: 800, vh: 400}, voice: {notes: [{id: 'a1', f: a.f, dur: 3, at: '2026-12-05', cap: 'Ce que dit le curé'}]}};
            const blocks = s.blocks.map(b => (b.type === 'kit' && fill[b.kit.kind] ? {...b, kit: {...b.kit, ...fill[b.kit.kind]}} : b));
            blocks.push({id: 'b_dates1', type: 'dates', title: 'Les dates clés', width: '12', rows: [{date: '1772', text: 'Naissance de Pierre'}, {date: '3 mai 1791', text: 'Mariage'}]});
            await post('save_topic_sheet', {id: SID, title: s.title, subtitle: s.subtitle, icon: s.icon, color: s.color, blocks});
            const pt = (await kits(SID)).find(b => b.kit.kind === 'map').kit.pts[0];
            assert.deepStrictEqual([pt.n, pt.lat, pt.lon], ['Tulle', 45.267, 1.771], 'le serveur relit le lieu');
            await openSheet(SID);
            await p.waitForFunction(() => !document.querySelector('#workspace [data-enq-k-load]'), null, {timeout: 15000});
            const r = await p.evaluate(() => { const ws = document.querySelector('#workspace'), by = k => [...ws.querySelectorAll('.h-fi-kit')].find(x => x.querySelector(k));
                return {pins: !!ws.querySelector('.h-fi-kit svg, .h-fi-kit .enq-pins, .h-fi-kit img'), qres: ws.querySelector('.enq-k-qres')?.textContent || '', tree: ws.querySelectorAll('.enq-k-tree .enq-k-tn').length, treeLines: ws.querySelectorAll('.enq-k-tree svg path').length,
                    inv: ws.querySelector('.enq-k-inv')?.textContent || '', sketch: ws.querySelectorAll('.enq-k-skbox svg path, .enq-k-skbox svg polyline').length, audio: ws.querySelector('.enq-k-voice audio')?.getAttribute('src') || '', strip: !!ws.querySelector('.h-fi-block .enq-k-tl .enq-k-tl-dot'), by: !!by}; });
            assert.ok(r.pins, 'la carte est dessinée'); assert.match(r.qres, /Pierre MAZAUD/); assert.strictEqual(r.tree, 3); assert.ok(r.treeLines >= 3, 'deux traits parent, un trait conjoint');
            assert.match(r.inv, /Le mariage de Pierre MAZAUD/); assert.match(r.inv, /1 piste faite sur 2/); assert.ok(r.sketch >= 1); assert.match(r.audio, /^media\/enquetes-audio\//); assert.ok(r.strip, 'la Frise de dates a sa petite frise');
        });
        await t('renommer un bloc riche : titre, icône, couleur (✎) ; ↶ Annuler', async () => {
            await openSheet(SID, true);
            const i = (await sheet(SID)).blocks.findIndex(b => b.type === 'kit' && b.kit.kind === 'grid');
            await clickIn(`#workspace [data-fi-edit="${i}"]`); await p.waitForSelector('[name=kicon]');
            await p.fill('form [name=title]', 'Les dates selon les sources'); await p.fill('[name=kicon]', '🧮'); await p.check('form [name=hascolor]'); await p.fill('form [name=color]', '#aa3300').catch(() => p.evaluate(() => { document.querySelector('form [name=color]').value = '#aa3300'; }));
            await p.click('form.h-fi-back [type=submit], dialog[open] .modal-actions [type=submit]');
            await p.waitForFunction(() => /🧮 Les dates selon les sources/.test(document.querySelector('#workspace')?.textContent || ''), null, {timeout: 10000});
            let b = (await sheet(SID)).blocks[i]; assert.deepStrictEqual([b.title, b.kit.title, b.kit.icon, b.color, b.kit.color], ['Les dates selon les sources', 'Les dates selon les sources', '🧮', '#aa3300', '#aa3300']);
            await toastUndo('enregistré');
            b = (await sheet(SID)).blocks[i]; assert.strictEqual(b.title, '', '↶ : l’ancien nom'); assert.strictEqual(b.kit.icon, '');
        });
        await t('consultation : lecture seule (aucun bouton pour changer), sans vivant ni fiche confidentielle', async () => {
            kioskOn(true);
            try {
                await p.evaluate(() => document.body.classList.add('is-kiosk'));
                await openSheet(SID);
                await p.waitForFunction(() => !document.querySelector('#workspace [data-enq-k-load]'), null, {timeout: 15000});
                const r = await p.evaluate(() => { const ws = document.querySelector('#workspace');
                    return {edit: ws.querySelectorAll('[data-fi-edit], [data-fi-add], .h-fi-kit [data-enq-k-row-add], .h-fi-kit [data-enq-k-h-add], .h-fi-kit [data-enq-k-qa-add], .h-fi-kit [data-enq-k-g-fact], .h-fi-kit [data-enq-k-pt-add], .h-fi-kit [data-enq-k-sk-edit], .h-fi-kit [data-enq-k-rec], .h-fi-kit [data-enq-k-map-place]').length,
                        enabled: ws.querySelectorAll('.h-fi-kit input:not([disabled]), .h-fi-kit select:not([disabled]), .h-fi-kit textarea').length, text: ws.textContent}; });
                assert.strictEqual(r.edit, 0, 'aucun bouton pour changer'); assert.strictEqual(r.enabled, 0, 'aucun champ modifiable');
                assert.doesNotMatch(r.text, /Jean DURAND/, 'le vivant n’est pas montré'); assert.match(r.text, /Pierre MAZAUD/);
            } finally { kioskOn(false); await p.evaluate(() => document.body.classList.remove('is-kiosk')); }
        });
        await t('🖨 Imprimer et ⤓ Markdown : les blocs riches, sans bouton', async () => {
            await openSheet(SID);
            await p.waitForFunction(() => !document.querySelector('#workspace [data-enq-k-load]'), null, {timeout: 15000});
            const r = await p.evaluate(async () => { let printed = ''; const UI = window.LCNDA_UI, keep = UI.openPrintDialog; UI.openPrintDialog = o => { printed = o.html({texts: true, people: true, screens: false, quotes: true, data: true}); };
                try { document.querySelector('[data-fi-print]').click(); for (let i = 0; i < 60 && !printed; i++) await new Promise(r => setTimeout(r, 100)); } finally { UI.openPrintDialog = keep; }
                return {printed, md: window.LCNDA_EXT.fiches.exportMarkdown?.() || '', html: window.LCNDA_EXT.fiches.exportHtml?.() || ''}; });
            assert.ok(r.printed, 'la fenêtre Imprimer est appelée');
            for (const h of [r.printed, r.html]) { assert.match(h, /Où Pierre s’est-il marié/); assert.match(h, /Pierre est né à Tulle/); assert.match(h, /Le parrain est de Tulle/); assert.match(h, /Marie LACOMBE/); assert.match(h, /Le mariage de Pierre MAZAUD/); assert.doesNotMatch(h, /<button|<form|<select/, 'pas de bouton ni de formulaire'); }
            assert.match(r.printed, /\.enq-k-table/, 'la mise en forme des blocs riches suit');
            assert.match(r.md, /Où Pierre s’est-il marié/); assert.match(r.md, /Pierre est né à Tulle/);
        });
        await t('modèle : « Créer une fiche avec ce modèle » garde la forme (colonnes, hypothèses vides) sans le contenu', async () => {
            const s = await sheet(SID);
            const shape = await p.evaluate(blocks => { const L = window.LCNDA_EXT.blocsCommuns; return blocks.filter(b => b.type === 'kit').map(b => ({k: b.kit.kind, sk: L.skeleton(b.kit)})); }, s.blocks);
            const tb = shape.find(x => x.k === 'table').sk, qa = shape.find(x => x.k === 'qa').sk, ht = shape.find(x => x.k === 'htree').sk;
            assert.ok(tb.cols.length >= 1 && tb.rows.length === 0); assert.strictEqual(qa.qs.length, 0); assert.ok(!(ht.nodes || []).length);
        });
        await t('390 px, clair et sombre : la fiche et ses blocs riches ne débordent pas', async () => {
            for (const dark of [false, true]) {
                await p.setViewportSize({width: 390, height: 860});
                await p.evaluate(d => { document.documentElement.dataset.theme = d ? 'dark' : 'light'; }, dark);
                await openSheet(SID);
                await p.waitForFunction(() => !document.querySelector('#workspace [data-enq-k-load]'), null, {timeout: 15000});
                const r = await p.evaluate(() => ({page: document.documentElement.scrollWidth, out: [...document.querySelectorAll('#workspace .h-fi-block')].map(b => b.getBoundingClientRect()).filter(x => x.right > 391 || x.left < -1).length,
                    year: getComputedStyle(document.querySelector('#workspace .enq-k-tl-y')).color}));
                assert.ok(r.page <= 391, `la page : ${r.page}px`); assert.strictEqual(r.out, 0, 'chaque bloc dans l’écran');
                if (dark) assert.strictEqual(r.year, 'rgb(165, 171, 182)', 'sombre : les couleurs des blocs riches suivent');
            }
            await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
            await p.setViewportSize({width: 1440, height: 900});
        });
        await t('aucune erreur JavaScript', async () => { assert.deepStrictEqual(errs, []); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
    console.log(fails ? `${fails} échec(s)` : 'tout est bon'); process.exit(fails ? 1 : 0);
})();
