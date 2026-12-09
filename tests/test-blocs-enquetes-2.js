#!/usr/bin/env node
/* 🧱 Blocs d'enquête, 2e série (assets/js/heritage-blocs-enquetes-2.js, heritage-blocs-enquetes-2b.js ; serveur : lib/blocs_enquetes2.php ;
 *  les cartes fusionnées et ⇄ : heritage-enquete-perso.js ; le partage : HOSTS de la bibliothèque commune).
 *  1. Serveur : chaque sorte gardée pour ses hôtes (les partagées aussi dans l'autre) ; 💬 🤲 📒 refusés dans une Fiche ; ☑️ 💶 dans une Fiche ;
 *     réponses connues : 🎂 l'âge (1803–1806, écart 2), 🤝 les témoins (Léonard MAZAUD 2 actes, Jean DURAND 1) ; en consultation, vivants remplacés.
 *  2. Enquête : chaque paire fusionnée ne montre qu'une carte ; les anciens blocs (courriers, petit arbre, comparer…) se dessinent toujours ;
 *     ⇄ « Aussi : … » ; les sortes des Fiches (Sosa, visite, quiz, calcul de dates, avant / après) s'ajoutent ; les 17 nouveaux + 👤 s'ajoutent (↶),
 *     se dessinent, s'enregistrent ; 📅 les années manquantes ; 🏠 recensement → la base (↶) ; 📒 → une fiche (↶) ; 💬 dans la liste ;
 *     consultation : lecture seule ; 390 px sombre.
 *  3. Fiche : les sortes de l'enquête seule (liste, compteur, budget, échéancier, kanban, candidats, preuve, ADN, mots illisibles, confiance,
 *     calendrier, vote, courriers) et les nouvelles s'ajoutent et se dessinent ; 👤 un bloc de personne ; 390 px sombre ; console propre.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.   node tests/test-blocs-enquetes-2.js */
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
const t = async (name, fn) => { if (process.env.BE2_ONLY && !new RegExp(process.env.BE2_ONLY).test(name)) return; try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const NEW = ['rplan', 'census', 'decen', 'matri', 'notar', 'askweb', 'cluetl', 'agecalc', 'scripts', 'godw', 'namevar', 'dist', 'proofrep', 'discard', 'oneline', 'handover', 'tofiche'];
const ENQ_ONLY = ['oneline', 'handover', 'tofiche'];
const TO_ENQ = ['sosa', 'tour', 'quiz', 'datecalc', 'ba'];
const TO_FICHE = ['clist', 'counter', 'cbudget', 'sched', 'kanban', 'cands', 'proof', 'dnam', 'illeg', 'conf', 'cal', 'vote', 'mail'];
const E = [...NEW, 'pblock'], F = [...NEW.filter(k => !ENQ_ONLY.includes(k)), 'pblock', ...TO_FICHE];
const PAIRS = [['letters', 'mail'], ['time', 'chrono'], ['tree', 'ptree'], ['gallery', 'gallery'], ['context', 'epoque'], ['where', 'where2'], ['dna', 'dnam'], ['deadlines', 'sched'], ['dates', 'datecalc'], ['compare', 'ba']];
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-be2-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    fs.writeFileSync(path.join(tmp, 'media', 'bapteme1806.png'), PNG);
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/enquetes_plus.php'; require_once 'lib/topic_sheets.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env, maxBuffer: 64 << 20}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db(); require_once 'lib/evenements_partages.php'; evp_ensure($pdo);
$per = function ($f, $l, $g, $st = 'deceased', $priv = 0) use ($pdo) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,?)")->execute([$f, $l, $g, $st, $priv]); return (int) $pdo->lastInsertId(); };
$ids = ['pierre' => $per('Pierre', 'MAZAUD', 'male'), 'marie' => $per('Marie', 'LACOMBE', 'female'), 'jean' => $per('Jean', 'DURAND', 'male', 'living'), 'anne' => $per('Anne', 'VALOMBRE', 'female', 'deceased', 1), 'leon' => $per('Léonard', 'MAZAUD', 'male')];
$pdo->exec("INSERT INTO places(name,country,latitude,longitude) VALUES('Tulle','France',45.267,1.771)"); $ids['tulle'] = (int) $pdo->lastInsertId();
$pdo->exec("INSERT INTO places(name,country,latitude,longitude) VALUES('Limoges','France',45.833,1.261)"); $ids['limoges'] = (int) $pdo->lastInsertId();
$ty = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' ORDER BY id LIMIT 1")->fetchColumn();
$ev = function ($pid, $tag, $y, $pl) use ($pdo, $ty) { $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,year,date_text,place_id) VALUES('person',?,?,?,?,?)")->execute([$pid, $ty($tag), $y, (string) $y, $pl]); return (int) $pdo->lastInsertId(); };
$e1 = $ev($ids['pierre'], 'BIRT', 1806, $ids['tulle']); $e3 = $ev($ids['pierre'], 'DEAT', 1870, $ids['limoges']); $ev($ids['leon'], 'BIRT', 1775, $ids['tulle']);
$pdo->prepare("INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)")->execute([$ids['pierre'], $ids['marie']]); $fam = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,year,date_text,place_id) VALUES('family',?,?,1830,'1830',?)")->execute([$fam, $ty('MARR'), $ids['tulle']]); $e2 = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO families(partner1_id) VALUES(?)")->execute([$ids['leon']]); $pdo->prepare("INSERT INTO family_children(family_id,child_id) VALUES(?,?)")->execute([(int) $pdo->lastInsertId(), $ids['pierre']]);
// 🤝 Léonard parrain au baptême et témoin au mariage (2 actes) ; Jean DURAND (vivant) témoin au mariage (1 acte)
$pdo->prepare("INSERT INTO event_participants(event_id,person_id,role,role_label) VALUES(?,?,'godfather','parrain')")->execute([$e1, $ids['leon']]);
$pdo->prepare("INSERT INTO event_witnesses(event_id,person_id,note) VALUES(?,?,'témoin')")->execute([$e2, $ids['leon']]);
$pdo->prepare("INSERT INTO event_witnesses(event_id,person_id,note) VALUES(?,?,'témoin')")->execute([$e2, $ids['jean']]);
// 🎂 les âges des recensements : 1836 → 30 ans, 1841 → 35 ans, 1846 → 42 ans
foreach ([[1836, '30'], [1841, '35 ans'], [1846, '42']] as [$y, $a]) { $pdo->prepare("INSERT INTO census_records(year,date_text) VALUES(?,?)")->execute([$y, (string) $y]); $pdo->prepare("INSERT INTO census_members(census_id,person_id,display_name,age_text) VALUES(?,?,?,?)")->execute([(int) $pdo->lastInsertId(), $ids['pierre'], 'Pierre MAZAUD', $a]); }
$pdo->prepare("INSERT INTO media(title,filename,media_type) VALUES('Baptême de 1806','bapteme1806.png','image')")->execute(); $ids['m1'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO investigations(person_id,title,status,question) VALUES(?,?,'open',?)")->execute([$ids['pierre'], 'Les parents de Pierre MAZAUD', 'Qui sont ses parents ?']); $ids['inv'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO investigations(person_id,title,status) VALUES(?,?,'open')")->execute([$ids['marie'], 'La naissance de Marie LACOMBE']); $ids['inv2'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO investigation_items(investigation_id,kind,title,url,status) VALUES(?,?,?,?,?)")->execute([$ids['inv'], 'lead', 'Registre de Tulle 1806', 'https://archives.example.org/tulle/1806', 'explored']);
$pdo->prepare("INSERT INTO investigation_items(investigation_id,kind,title,url,status) VALUES(?,?,?,?,?)")->execute([$ids['inv'], 'lead', 'Contrat de mariage chez Maître DURAND', '', 'todo']);
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };
    const P = (id, n) => ({id, n}), pierre = P(ID.pierre, 'Pierre MAZAUD'), b64 = x => Buffer.from(JSON.stringify(x)).toString('base64');

    /** un bloc de chaque sorte, rempli */
    const filled = k => ({id: 'c_' + k, kind: k, title: '', icon: '', ...({
        rplan: {p: pierre, rows: [{id: 'r1', src: 'Registre paroissial de Tulle', proves: 'La naissance', done: false}]},
        census: {y: 1836, pl: ID.tulle, pn: 'Tulle', addr: 'Rue du Moulin', cote: '6 M 245', rows: [{id: 'r1', house: '1', fam: '1', nom: 'MAZAUD', pre: 'Pierre', age: '30', job: 'meunier', role: 'chef'}, {id: 'r2', house: '1', fam: '1', nom: 'LACOMBE', pre: 'Marie', age: '28', job: '', role: 'épouse'}]},
        decen: {pl: ID.tulle, pn: 'Tulle', from: 1793, to: 1802, ys: [{y: 1793, s: 'seen', cote: '4 E 1'}, {y: 1794, s: 'seen', cote: ''}, {y: 1798, s: 'missing', cote: ''}, {y: 1799, s: 'missing', cote: ''}]},
        matri: {p: pierre, rows: [{id: 'r1', classe: 1826, bureau: 'Tulle', mat: '1234', url: 'https://archives.example.org/mat/1234', note: 'Meunier'}]},
        notar: {rows: [{id: 'r1', who: 'Maître DURAND', per: '1830', cote: '3 E 12', exp: 'Contrat de mariage', st: 'todo'}]},
        askweb: {rows: [{id: 'r1', q: 'Qui connaît les MAZAUD de Tulle ?', where: 'Forum', url: 'https://forum.example.org/t/1', d: '2026-11-02', ans: '', st: 'open'}, {id: 'r2', q: 'Piège', url: 'javascript:alert(1)', st: 'open'}]},
        cluetl: {hyp: 'Pierre est le fils de Léonard', rows: [{id: 'r1', d: '1806', k: 18060000, t: 'Baptême : le père est Léonard', side: 'pro'}, {id: 'r2', d: '1830', k: 18300000, t: 'Mariage : le père n’est pas cité', side: 'contra'}]},
        agecalc: {p: pierre, base: true, rows: []},
        scripts: {items: [{id: 'i1', mid: ID.m1, iw: 1, ih: 1, crop: [0, 0, 1, 1], who: 'Abbé VALOMBRE', role: 'cure', act: 'Baptême, 1806', note: ''}]},
        godw: {p: pierre, min: 1},
        namevar: {rows: [{id: 'r1', n: 'MAZAUD', lvl: 5, note: ''}, {id: 'r2', n: 'MAZEAU', lvl: 2, note: ''}]},
        dist: {pls: [{pl: ID.tulle, pn: 'Tulle'}, {pl: ID.limoges, pn: 'Limoges'}], auto: false},
        proofrep: {text: 'Pierre est né en 1806 [1].', notes: [{id: 'n1', t: 'AD Corrèze, 4 E 1'}]},
        discard: {rows: [{id: 'r1', what: 'Pierre MAZAUD de Brive', why: 'Mort en 1801', d: '2026-11-01'}]},
        oneline: {text: 'Pierre MAZAUD, meunier à Tulle, fils de Léonard.'},
        handover: {text: 'À reprendre : le contrat de mariage.', to: 'Marie', d: '2026-12-01'},
        tofiche: {sid: 0, sn: '', at: ''},
        pblock: {key: 'chiffres', p: {id: 0, n: ''}},
        clist: {items: [{t: 'Écrire aux archives', done: false}]}, cbudget: {items: [{t: 'Copie d’acte', amount: '4.5'}]},
    })[k] || {}});

    /* ═════════ 1. serveur ═════════ */
    await t('serveur : chaque sorte gardée pour ses hôtes ; partagées dans l’autre ; 💬 🤲 📒 pas dans une Fiche ; liens http(s) seulement', async () => {
        const all = [...new Set([...E, ...F, ...TO_ENQ])].map(k => ({id: 'c_' + k, kind: k, title: '', icon: '', ...filled(k)}));
        const out = JSON.parse(php(String.raw`$l = json_decode(base64_decode('${b64(all)}'), true);
$e = array_map(fn($c) => $c['kind'], enqp_custom_clean($pdo, $l, 'enquete')); $f = [];
foreach ($l as $c) { $r = ['media' => [], 'place' => []]; $x = enqp_custom_one(null, $c, false, $r, 'fiche'); if ($x) { $f[] = $x['kind']; } }
$ask = array_values(array_filter(enqp_custom_clean($pdo, $l, 'enquete'), fn($c) => $c['kind'] === 'askweb'))[0];
echo json_encode(['e' => $e, 'f' => $f, 'ask' => $ask], JSON_UNESCAPED_UNICODE);`));
        for (const k of [...E, ...TO_ENQ]) assert.ok(out.e.includes(k), `enquête garde ${k}`);
        for (const k of F) assert.ok(out.f.includes(k), `fiche garde ${k}`);
        for (const k of ENQ_ONLY) assert.ok(!out.f.includes(k), `fiche refuse ${k}`);
        assert.deepStrictEqual(out.ask.rows.map(r => r.url), ['https://forum.example.org/t/1', ''], 'javascript: refusé');
    });
    await t('serveur : réponses connues — 🎂 les âges des recensements, 🤝 qui revient (Léonard 2 actes, Jean 1) ; en consultation le vivant est masqué', async () => {
        const r = JSON.parse(php(String.raw`echo json_encode(['a' => enq7_get($pdo, 'k7ages', ['pid' => ${ID.pierre}]), 'w' => enq7_get($pdo, 'k7wit', ['pid' => ${ID.pierre}]), 'p' => enq7_get($pdo, 'k7plan', ['pid' => ${ID.pierre}]), 'd' => enq7_get($pdo, 'k7dist', ['pls' => '${ID.tulle},${ID.limoges}'])], JSON_UNESCAPED_UNICODE);`));
        assert.deepStrictEqual(r.a.rows.map(x => [x.y, x.age]), [[1836, 30], [1841, 35], [1846, 42]]);
        const w = Object.fromEntries(r.w.rows.map(x => [x.who.n, x.n]));
        assert.strictEqual(w['Léonard MAZAUD'], 2, JSON.stringify(r.w.rows)); assert.strictEqual(w['Jean DURAND'], 1); assert.strictEqual(r.w.acts, 3);
        assert.ok(r.p.have.includes('BIRT') && r.p.have.includes('CENS') && !r.p.have.includes('BURI'), JSON.stringify(r.p.have));
        assert.strictEqual(r.d.places.length, 2); const pr = r.d.pairs[0]; assert.ok(pr.km > 60 && pr.km < 80 && Math.abs(pr.path - pr.km * 1.3) < 0.2 && Math.abs(pr.hours - pr.path / 5) < 0.02, JSON.stringify(pr));
        kioskOn(true);
        try {
            const k = JSON.parse(php(String.raw`echo json_encode(['w' => enq7_get($pdo, 'k7wit', ['pid' => ${ID.pierre}]), 'c' => enqp_custom_kiosk($pdo, enqp_custom_clean($pdo, json_decode(base64_decode('${b64([{...filled('pblock'), p: P(ID.jean, 'Jean DURAND')}, {...filled('godw'), id: 'c_g2', p: P(ID.anne, 'Anne VALOMBRE')}])}'), true)))], JSON_UNESCAPED_UNICODE);`));
            assert.doesNotMatch(JSON.stringify(k), /Jean DURAND|Anne VALOMBRE/, JSON.stringify(k).slice(0, 300)); assert.match(JSON.stringify(k.w), /Léonard MAZAUD/);
        } finally { kioskOn(false); }
    });

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [], consoleErrs = [], online = [];
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        await ctx.route(url => !/^http:\/\/127\.0\.0\.1[:/]/.test(String(url)) && !/^(data|blob):/.test(String(url)), r => { online.push(r.request().url()); return r.fulfill({status: 200, contentType: 'image/png', body: PNG}); });
        const p = await ctx.newPage();
        let confirms = 0; p.on('dialog', d => { confirms++; d.dismiss().catch(() => {}); });
        p.on('pageerror', e => errs.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) consoleErrs.push(m.text().slice(0, 300)); });
        const ready = () => p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.blocsEnquetes2 && window.LCNDA_EXT?.blocsEnquetes2b && window.LCNDA_EXT?.enqPerso && window.LCNDA_EXT?.bpp && window.LCNDA_PARTS?.renderInvestigations, null, {timeout: 30000});
        try { await p.goto(base); } catch (_) { await p.goto(base); } // la première ouverture après le démarrage peut être lente
        await ready();
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const post = (a, b) => p.evaluate(async ([x, y]) => { try { const r = await window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}); return r.result ?? r; } catch (e) { return {error: e.message}; } }, [a, b]);
        const perso = async id => (await api('enquetes_plus', {op: 'detail', id})).extras.perso || {};
        const cust = async (id, ref) => ((await perso(id)).custom || []).find(c => c.id === ref);
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; d.close(); })).then(() => sleep(200));
        const openInv = async id => { await closeDialogs(); await p.evaluate(i => { const A = window.LCNDA_APP; A.state.enquetesTab = 'enquetes'; A.state.currentInvestigationId = i; A.state.investigationFolderId = 0; A.setModule('enquetes'); }, id); await p.waitForSelector('.investigation-detail [data-enq-grid]', {timeout: 20000}).catch(async () => { await p.evaluate(() => window.LCNDA_APP.setModule('enquetes')); await p.waitForSelector('.investigation-detail [data-enq-grid]', {timeout: 30000}); }); await sleep(500); };
        const settled = () => p.waitForFunction(() => !document.querySelector('#workspace [data-enq-k-load]'), null, {timeout: 20000});
        const toastUndo = async re => { await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re); await sleep(900); };
        const until = async (fn, msg) => { for (let i = 0; i < 75; i++) { if (await fn()) return; await sleep(200); } throw new Error('attendu : ' + msg); };
        const inBlk = (ref, sel) => `#workspace [data-enq-cbody="${ref}"] ${sel}`;
        const editMode = async () => { if (!(await p.$('.investigation-detail.enq-editing'))) { await p.click('.enq-meta-bar [data-enq-org]'); await p.waitForSelector('.investigation-detail.enq-editing'); } };
        const openLib = async () => { await editMode(); await p.click('.enq-orgbar [data-enq-add]'); await p.waitForSelector('dialog.enq-lib[open] [data-blk-lib-q]'); };
        const fit390 = async sel => p.evaluate(s => ({page: document.documentElement.scrollWidth, out: [...document.querySelectorAll(s)].flatMap(b => [...b.querySelectorAll('*')]).filter(e => { const x = e.getBoundingClientRect(); return x.width && x.right > window.innerWidth + 2 && !e.closest('svg, .enq-k7-scroll, .enq-k-scroll, table, details:not([open]) > :not(summary), [hidden]'); }).slice(0, 4).map(e => e.className + ' ' + Math.round(e.getBoundingClientRect().right))}), sel);

        /* ═════════ 2. enquête ═════════ */
        await t('enquête : chaque paire fusionnée ne montre qu’une carte ; les sortes des Fiches (Sosa, visite, quiz, calcul de dates, avant / après) et les 17 nouvelles sont proposées', async () => {
            await openInv(ID.inv2); await openLib();
            const r = await p.evaluate(() => { const d = document.querySelector('dialog.enq-lib[open]'); return {show: [...d.querySelectorAll('[data-enq-lib-show], [data-enq-lib-there]')].map(b => b.dataset.enqLibShow || b.dataset.enqLibThere), x: [...d.querySelectorAll('[data-enq-lib-xkind]')].map(b => b.dataset.enqLibXkind), names: [...d.querySelectorAll('[data-blk-lib-card] b')].map(b => b.textContent.trim())}; });
            for (const [old, kept] of PAIRS) {
                assert.ok(!r.show.includes(old), `« ${old} » n’a plus sa carte`); assert.strictEqual(r.x.filter(k => k === kept).length, 1, `une seule carte « ${kept} »`);
            }
            assert.strictEqual(r.names.filter(n => /^(Galerie|Images et documents)$/.test(n)).length, 1, 'une seule Galerie : ' + r.names.filter(n => /Galerie|Images/.test(n)));
            for (const k of [...TO_ENQ, ...E]) assert.ok(r.x.includes(k), `« ${k} » proposé dans l’enquête`);
            await closeDialogs();
        });
        await t('enquête : les anciens blocs fusionnés se dessinent toujours et se modifient ; ⇄ « Aussi : … » montre le bloc d’avant dans la sorte gardée', async () => {
            const L = {order: ['persons', 'question', 'letters', 'deadlines', 'tree', 'dates', 'compare', 'gallery', 'c_mail', 'c_ptree'], hidden: [], widths: {}, folded: [], parent: {}};
            await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv2, perso: {layout: L, bx: {letters: [{id: 'l1', dir: 'out', who: 'Archives de Tulle', subject: 'Acte de 1806', state: 'waiting', date: '2026-11-01'}]},
                custom: [{id: 'c_mail', kind: 'mail', title: 'Courriers', icon: '✉️', mails: [], tpl: {}, fold: true}, {id: 'c_ptree', kind: 'ptree', title: 'Petit arbre', icon: '🌳', pp: []}]}});
            await openInv(ID.inv2); await settled(); await sleep(800);
            const r = await p.evaluate(() => Object.fromEntries(['letters', 'deadlines', 'tree', 'dates', 'compare', 'gallery'].map(k => [k, !!document.querySelector(`[data-enq-blk="${k}"]:not([hidden]) .enq-xb`)])));
            for (const k of Object.keys(r)) assert.ok(r[k], `le bloc d’avant « ${k} » se dessine`);
            assert.match(await p.textContent('section[data-enq-blk="letters"] .enq-xb'), /Archives de Tulle/, 'ses courriers gardés');
            assert.ok(await p.$('[data-enq-blk="c_mail"] [data-enq-xb="letters"][data-enq-xb-fold]'), '⇄ les courriers d’avant dans « Courriers »');
            assert.match(await p.textContent('[data-enq-blk="c_mail"] .enq-foldin'), /Archives de Tulle/);
            await editMode(); await p.click('[data-enq-blk="c_ptree"] [data-enq-fold="c_ptree"]');
            await until(async () => (await cust(ID.inv2, 'c_ptree')).fold === true, '⇄ petit arbre d’avant montré');
            await p.waitForSelector('[data-enq-blk="c_ptree"] [data-enq-xb="tree"][data-enq-xb-fold]');
            await toastUndo('montré'); await until(async () => !(await cust(ID.inv2, 'c_ptree')).fold, '↶');
        });
        await t('enquête : chaque nouvelle sorte (et 👤, et les sortes des Fiches) s’ajoute depuis la bibliothèque ; 💬 se pose en haut ; ↶ Annuler retire la dernière', async () => {
            await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv2, perso: {}});
            const list = [...E, ...TO_ENQ];
            for (const k of list) {
                await openInv(ID.inv2); await openLib(); await p.click(`dialog.enq-lib [data-enq-lib-xkind="${k}"]`);
                await until(async () => ((await perso(ID.inv2)).custom || []).some(c => c.kind === k), `« ${k} » ajouté`);
            }
            const ps = await perso(ID.inv2), byK = Object.fromEntries(ps.custom.map(c => [c.kind, c.id]));
            assert.deepStrictEqual(ps.custom.map(c => c.kind).sort(), [...list].sort());
            assert.strictEqual(ps.layout.order[0], byK.oneline, '💬 en haut de la page');
            await toastUndo('ajouté'); await until(async () => !((await perso(ID.inv2)).custom || []).some(c => c.kind === list[list.length - 1]), '↶ la dernière retirée');
            assert.strictEqual(confirms, 0, 'jamais de confirm()');
        });

        const filledE = E.map(filled);
        await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv, perso: {custom: filledE}});
        const checkE = async () => {
            await openInv(ID.inv); await settled();
            const r = await p.evaluate(ids => ids.map(id => { const b = document.querySelector(`[data-enq-cbody="${id}"]`); return {id, ok: !!b, txt: b?.textContent || ''}; }), filledE.map(c => c.id));
            for (const x of r) { assert.ok(x.ok, `${x.id} : dessiné`); assert.doesNotMatch(x.txt, /Chargement…/, x.id); }
            return Object.fromEntries(r.map(x => [x.id.slice(2), x.txt]));
        };
        await t('enquête : les 17 blocs remplis (et 👤) se dessinent et tiennent après rechargement ; réponses connues (âge, témoins, années manquantes)', async () => {
            let txt = await checkE();
            assert.match(txt.rplan, /Registre paroissial de Tulle/); assert.match(txt.rplan, /Acte de décès|Recensements|Acte de mariage|Contrat/i, '💡 des suggestions d’après ce qui manque');
            assert.match(txt.census, /LACOMBE/); assert.match(txt.matri, /1234/); assert.match(txt.notar, /Maître DURAND/); assert.match(txt.askweb, /MAZAUD de Tulle/);
            assert.match(txt.cluetl, /1 pour/); assert.match(txt.cluetl, /1 contre/); assert.match(txt.scripts, /Abbé VALOMBRE/); assert.match(txt.namevar, /MAZEAU/);
            assert.match(txt.dist, /Limoges/); assert.match(txt.proofrep, /AD Corrèze/); assert.match(txt.discard, /Brive/); assert.match(txt.oneline, /meunier à Tulle/); assert.match(txt.handover, /contrat de mariage/);
            assert.match(txt.pblock, /Naissance/, '👤 « Sa vie en chiffres » de la personne de l’enquête'); assert.match(txt.pblock, /1806/);
            const age = await p.$eval(inBlk('c_agecalc', '[data-k7-age]'), el => [el.dataset.k7Age, el.dataset.k7Spread]);
            assert.deepStrictEqual(age, ['1803-1806', '2'], '🎂 né entre 1803 et 1806, écart 2');
            const wit = await p.$$eval(inBlk('c_godw', '[data-k7-wit]'), l => Object.fromEntries(l.map(x => [x.dataset.k7Wit, Number(x.dataset.k7N)])));
            assert.deepStrictEqual(wit, {'Léonard MAZAUD': 2, 'Jean DURAND': 1}, '🤝 ' + JSON.stringify(wit));
            const miss = await p.$$eval(inBlk('c_decen', '.enq-k7-dy.is-missing'), l => l.map(x => Number(x.dataset.k7Y)));
            assert.deepStrictEqual(miss, [1798, 1799], '📅 les années manquantes'); assert.match(txt.decen, /Manquantes : 1798, 1799/);
            assert.strictEqual(await p.$$eval(inBlk('c_decen', '.enq-k7-dy'), l => l.length), 10, 'une case par année');
            await p.reload(); await ready(); txt = await checkE(); assert.match(txt.oneline, /meunier à Tulle/);
            assert.ok(!online.length, 'rien demandé à Internet : ' + online.slice(0, 3));
        });
        await t('enquête : une ligne s’ajoute par la fenêtre (＋) et s’enregistre ; une année de la table se règle ; 🧭 une suggestion s’ajoute (↶)', async () => {
            await openInv(ID.inv); await settled();
            await p.click(inBlk('c_namevar', '[data-k7-add]')); await p.waitForSelector('dialog[open] [name=n]');
            await p.fill('dialog[open] [name=n]', 'MAZAUX'); await p.selectOption('dialog[open] [name=lvl]', '3'); await p.evaluate(() => [...document.querySelectorAll('dialog[open] form')].pop().requestSubmit());
            await until(async () => (await cust(ID.inv, 'c_namevar')).rows.some(r => r.n === 'MAZAUX' && r.lvl === 3), 'ligne enregistrée');
            await p.click(inBlk('c_decen', '[data-k7-dec-y="1800"]')); await p.waitForSelector('dialog[open] [name=cote]');
            await p.check('dialog[open] input[name=s][value=seen]'); await p.fill('dialog[open] [name=cote]', '2 E 7'); await p.evaluate(() => [...document.querySelectorAll('dialog[open] form')].pop().requestSubmit());
            await until(async () => (await cust(ID.inv, 'c_decen')).ys.some(y => y.y === 1800 && y.s === 'seen' && y.cote === '2 E 7'), 'année réglée');
            await settled(); const n0 = (await cust(ID.inv, 'c_rplan')).rows.length;
            await p.click(inBlk('c_rplan', '[data-k7-plan-add]')); await until(async () => (await cust(ID.inv, 'c_rplan')).rows.length === n0 + 1, 'suggestion ajoutée');
            await toastUndo('ajoutée'); await until(async () => (await cust(ID.inv, 'c_rplan')).rows.length === n0, '↶');
        });
        await t('enquête : 🏠 les lignes du recensement vont dans les recensements de l’app, « ↶ Annuler » les retire', async () => {
            const count = () => php(`echo (int) $pdo->query("SELECT count(*) FROM census_members WHERE display_name LIKE '%LACOMBE%'")->fetchColumn();`);
            const recs = () => php('echo (int) $pdo->query("SELECT count(*) FROM census_records")->fetchColumn();');
            const r0 = Number(recs());
            await openInv(ID.inv); await settled();
            await p.click(inBlk('c_census', '[data-k7-census-send]'));
            await until(async () => (await cust(ID.inv, 'c_census')).rows.every(r => r.sent && r.sent.mid), 'lignes marquées envoyées');
            assert.strictEqual(count(), '1'); assert.strictEqual(Number(recs()), r0 + 1, 'un recensement de plus (un ménage)');
            await toastUndo('recensements'); await until(async () => !(await cust(ID.inv, 'c_census')).rows.some(r => r.sent), '↶ lignes');
            assert.strictEqual(count(), '0'); assert.strictEqual(Number(recs()), r0, '↶ le recensement retiré');
        });
        await t('enquête : 📒 « Envoyer vers une fiche » crée la fiche (conclusion, sources, personnes), « ↶ Annuler » la retire', async () => {
            const n0 = (await api('topic_sheets')).sheets.length;
            await openInv(ID.inv); await settled();
            await p.click(inBlk('c_tofiche', '[data-k7b-tof-go]'));
            await until(async () => Number((await cust(ID.inv, 'c_tofiche')).sid) > 0, 'fiche créée');
            const sid = Number((await cust(ID.inv, 'c_tofiche')).sid), sh = await api('topic_sheet', {id: sid});
            assert.strictEqual(sh.title, 'Les parents de Pierre MAZAUD'); assert.match(JSON.stringify(sh.blocks), /archives\.example\.org\/tulle\/1806/, 'les sources');
            assert.ok(sh.blocks.some(b => b.type === 'people' && b.ids.includes(ID.pierre)), 'les personnes');
            assert.strictEqual((await api('topic_sheets')).sheets.length, n0 + 1);
            await toastUndo('créée'); await until(async () => (await api('topic_sheets')).sheets.length === n0, '↶ fiche retirée');
            await until(async () => !Number((await cust(ID.inv, 'c_tofiche')).sid), '↶ le bloc l’oublie');
        });
        await t('enquête : 💬 le résumé en une phrase est dans la liste des enquêtes', async () => {
            const l = await api('investigations', {status: 'all'}); const x = l.investigations.find(i => Number(i.id) === ID.inv);
            assert.strictEqual(x.oneline, 'Pierre MAZAUD, meunier à Tulle, fils de Léonard.');
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.currentInvestigationId = 0; A.state.enquetesTab = 'enquetes'; A.setModule('enquetes'); });
            await p.waitForFunction(() => /meunier à Tulle/.test(document.querySelector('#workspace')?.textContent || ''), null, {timeout: 15000});
        });
        await t('enquête, consultation : lecture seule, aucun bouton pour modifier', async () => {
            kioskOn(true);
            try {
                await p.evaluate(() => document.body.classList.add('is-kiosk'));
                await openInv(ID.inv); await settled();
                const r = await p.evaluate(() => { const k = [...document.querySelectorAll('.investigation-detail [data-enq-cbody]')];
                    return {enabled: k.flatMap(b => [...b.querySelectorAll('input:not([disabled]), select:not([disabled]), textarea, form')]).length, acts: k.flatMap(b => [...b.querySelectorAll('[data-k7-add], [data-k7-edit], [data-k7-del], [data-k7-pick], [data-k7-census-send], [data-k7b-tof-go], [data-k7b-sc-add], [data-k7-dec-y], [data-k7b-text], [data-enq-fold]')]).length}; });
                assert.deepStrictEqual(r, {enabled: 0, acts: 0});
                const s = await post('enquetes_plus', {op: 'k7census', y: 1836, rows: [{nom: 'X'}]}); assert.match(String(s.error), /consultation|lecture/i, 'écrire est refusé');
            } finally { kioskOn(false); await p.evaluate(() => document.body.classList.remove('is-kiosk')); }
        });
        await t('enquête, 390 px sombre : rien ne dépasse', async () => {
            await p.setViewportSize({width: 390, height: 860}); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            await openInv(ID.inv); await settled();
            const r = await fit390('#workspace [data-enq-cbody]');
            assert.ok(r.page <= 392, `la page ${r.page}px`); assert.deepStrictEqual(r.out, []);
            const bc = await p.$eval(inBlk('c_oneline', '.enq-k7-oneline'), el => [getComputedStyle(el).borderTopColor, getComputedStyle(el).borderTopLeftRadius]);
            assert.strictEqual(bc[1], '0px', 'coins carrés'); assert.notStrictEqual(bc[0], 'rgb(17, 17, 17)', 'trait clair en sombre');
            await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await p.setViewportSize({width: 1440, height: 900});
        });
        await t('bibliothèque : 🎂 le calcul de l’âge en pur (réponses connues)', async () => {
            const r = await p.evaluate(() => { const C = window.LCNDA_EXT.blocsEnquetes2.ageCalc; return [C([{y: 1836, age: 30}, {y: 1841, age: 35}, {y: 1846, age: 42}]), C([{y: 1836, age: 30}, {y: 1841, age: 35}])]; });
            assert.deepStrictEqual([r[0].from, r[0].to, r[0].spread, r[0].agree], [1803, 1806, 2, null]);
            assert.deepStrictEqual([r[1].from, r[1].to, r[1].spread, r[1].agree], [1805, 1806, 0, [1805, 1806]]);
        });

        /* ═════════ 3. Fiche ═════════ */
        const sheet = await post('save_topic_sheet', {title: 'Les MAZAUD de Tulle', subtitle: '', icon: '🏘', color: '', blocks: [{id: 'b_t', type: 'text', title: 'En bref', width: '12', text: 'Le moulin.'}]});
        const SID = Number(sheet.id);
        const kits = async id => ((await api('topic_sheet', {id})).blocks || []).filter(b => b.type === 'kit');
        const openSheet = async (id, editing = false) => { await closeDialogs(); await p.evaluate(i => { const A = window.LCNDA_APP; A.state.ficheId = i; A.setModule('fiches'); }, id); await p.waitForSelector('#workspace .h-fi-grid', {timeout: 20000});
            if (editing !== await p.evaluate(() => !!document.querySelector('#workspace .h-fi.is-editing'))) { await p.click('[data-fi-mode]'); await p.waitForSelector(editing ? '.h-fi.is-editing' : '.h-fi:not(.is-editing)'); } await sleep(300); };
        const openAdd = async () => { await openSheet(SID, true); await p.click('[data-fi-add]'); await p.waitForSelector('dialog[open] [data-blk-lib-q]'); };
        await t('Fiche : les sortes de l’enquête seule et les nouvelles sont proposées et s’ajoutent ; 💬 🤲 📒 absents ; ↶', async () => {
            await openAdd();
            const all = await p.evaluate(() => [...document.querySelectorAll('dialog[open] input[name=kind]')].map(x => x.value));
            for (const k of F) assert.ok(all.includes('kit:' + k), `« ${k} » proposé dans une fiche`);
            for (const k of ENQ_ONLY) assert.ok(!all.includes('kit:' + k), `« ${k} » pas dans une fiche`);
            await closeDialogs();
            for (const k of F) {
                await openAdd(); await p.evaluate(x => { const i = document.querySelector(`dialog[open] input[name=kind][value="kit:${x}"]`); i.closest('details').open = true; i.checked = true; }, k);
                await p.click('dialog[open] .modal-actions [type=submit]'); await p.waitForFunction(() => !document.querySelector('dialog[open] [data-blk-lib-q]'));
                await until(async () => (await kits(SID)).some(b => b.kit.kind === k), `« ${k} » ajouté`);
            }
            assert.deepStrictEqual((await kits(SID)).map(b => b.kit.kind).sort(), [...F].sort());
            await toastUndo('ajouté|Bloc'); await until(async () => !(await kits(SID)).some(b => b.kit.kind === F[F.length - 1]), '↶');
        });
        const fiKits = F.map(k => (k === 'pblock' ? {...filled(k), p: pierre} : filled(k)));
        await post('save_topic_sheet', {id: SID, title: 'Les MAZAUD de Tulle', subtitle: '', icon: '🏘', color: '', blocks: fiKits.map((c, i) => ({id: 'b_' + i, type: 'kit', title: '', width: '12', kit: c}))});
        await t('Fiche : les blocs remplis se dessinent sans l’enquête (👤 la personne choisie, ☑️ on coche, 💶 le total)', async () => {
            await openSheet(SID); await settled();
            const r = await p.evaluate(ids => ids.map(id => ({id, ok: !!document.querySelector(`#workspace [data-enq-cbody="${id}"]`), txt: document.querySelector(`#workspace [data-enq-cbody="${id}"]`)?.textContent || ''})), fiKits.map(c => c.id));
            for (const x of r) { assert.ok(x.ok, `${x.id} : dessiné`); assert.doesNotMatch(x.txt, /Chargement…|pas chargé/, x.id); }
            const txt = Object.fromEntries(r.map(x => [x.id.slice(2), x.txt]));
            assert.match(txt.pblock, /Pierre MAZAUD/); assert.match(txt.pblock, /1806/); assert.match(txt.cbudget, /4,5/); assert.match(txt.agecalc, /1803/);
            await p.check(inBlk('c_clist', '[data-k7-ci-done="0"]'));
            await until(async () => (await kits(SID)).find(b => b.kit.kind === 'clist').kit.items[0].done === true, '☑️ coché');
            await p.fill(inBlk('c_cbudget', '[data-k7-ci-add] [name=t]'), 'Déplacement'); await p.fill(inBlk('c_cbudget', '[data-k7-ci-add] [name=amount]'), '12');
            await p.press(inBlk('c_cbudget', '[data-k7-ci-add] [name=amount]'), 'Enter');
            await until(async () => (await kits(SID)).find(b => b.kit.kind === 'cbudget').kit.items.length === 2, '💶 ligne');
        });
        await t('Fiche, 390 px sombre : rien ne dépasse', async () => {
            await p.setViewportSize({width: 390, height: 860}); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            await openSheet(SID); await settled();
            const r = await fit390('#workspace .h-fi-kit');
            assert.ok(r.page <= 392, `la page ${r.page}px`); assert.deepStrictEqual(r.out, []);
            await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await p.setViewportSize({width: 1440, height: 900});
        });
        await t('Fiche, consultation : lecture seule', async () => {
            kioskOn(true);
            try {
                await p.evaluate(() => document.body.classList.add('is-kiosk'));
                await openSheet(SID); await settled();
                const n = await p.evaluate(() => [...document.querySelectorAll('#workspace .h-fi-kit')].flatMap(b => [...b.querySelectorAll('input:not([disabled]), select:not([disabled]), textarea, form, [data-k7-add], [data-k7-ci-del], [data-k7-pick]')]).length);
                assert.strictEqual(n, 0);
            } finally { kioskOn(false); await p.evaluate(() => document.body.classList.remove('is-kiosk')); }
        });
        await t('aucune erreur JavaScript ni dans la console, aucune fenêtre de confirmation', async () => { assert.deepStrictEqual(errs, []); assert.deepStrictEqual(consoleErrs, []); assert.strictEqual(confirms, 0); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
    console.log(fails ? `${fails} échec(s)` : 'tout est bon'); process.exit(fails ? 1 : 0);
})();
