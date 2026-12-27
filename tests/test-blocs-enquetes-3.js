#!/usr/bin/env node
/* 🧱 Blocs d'enquête, 3e série (assets/js/heritage-blocs-enquetes-3.js ; serveur : lib/blocs_enquetes3.php) et ce qu'elle ajoute à des blocs
 *  qui existaient déjà (🎯 prochaine étape, ✉️ courriers, 🗺 carte de l'enquête, 🧬 correspondances ADN : heritage-blocs-communs2.js / 3.js).
 *  1. Serveur : les 6 sortes gardées dans l'enquête et dans une fiche ; bornes (liens http(s), nombres) ; 🪪 même nom au même endroit
 *     (réponses connues : Léonard, Antoine, le vivant masqué en consultation) ; ✉️ la personne de la lettre ; 🎯 et ✉️ : un rappel (Rappels).
 *  2. Enquête : la bibliothèque montre les 6 (icône, nom, une ligne d'aide, bonne rubrique), la recherche les trouve ; chacun s'ajoute,
 *     se remplit par ses fenêtres, s'enregistre, se redessine après rechargement ; ↶ Annuler ; cadre, largeur, ⋯ comme les autres ;
 *     le menu de choix standard pour le lieu ; consultation : lecture seule ; 390 px clair et sombre : rien ne dépasse.
 *  3. Fiche : les 6 proposés et dessinés ; 390 px. 4. Éditeur de blocs : 5 d'entre eux sont des morceaux possibles (bloc composé).
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.   node tests/test-blocs-enquetes-3.js */
'use strict';
const BIENTOT = new Date(Date.now() + 20 * 864e5).toISOString().slice(0, 10); // toujours à venir, quel que soit le jour de l'essai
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
const t = async (name, fn) => { if (process.env.BE3_ONLY && !new RegExp(process.env.BE3_ONLY).test(name)) return; try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const NEW = ['ariane', 'cotes', 'samename', 'spend', 'rlog', 'falsify'];
const PARTS = ['ariane', 'cotes', 'spend', 'rlog', 'falsify'];
const SECTION = {ariane: 'organize', cotes: 'search', samename: 'person', spend: 'organize', rlog: 'organize', falsify: 'conclude'};

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-be3-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/enquetes_plus.php'; require_once 'lib/topic_sheets.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env, maxBuffer: 64 << 20}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$per = function ($f, $l, $g, $st = 'deceased', $priv = 0) use ($pdo) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,?)")->execute([$f, $l, $g, $st, $priv]); return (int) $pdo->lastInsertId(); };
$ids = ['pierre' => $per('Pierre', 'MAZAUD', 'male'), 'marie' => $per('Marie', 'LACOMBE', 'female'), 'leon' => $per('Léonard', 'MAZAUD', 'male'), 'antoine' => $per('Antoine', 'MAZAUD', 'male'),
    'louise' => $per('Louise', 'DURAND', 'female'), 'paul' => $per('Paul', 'MAZAUD', 'male', 'living'), 'jacques' => $per('Jacques', 'MAZAUD', 'male'), 'anne' => $per('Anne', 'VALOMBRE', 'female', 'deceased', 1)];
$pdo->exec("INSERT INTO places(name,country,latitude,longitude) VALUES('Tulle','France',45.267,1.771)"); $ids['tulle'] = (int) $pdo->lastInsertId();
$pdo->exec("INSERT INTO places(name,country,latitude,longitude) VALUES('Limoges','France',45.833,1.261)"); $ids['limoges'] = (int) $pdo->lastInsertId();
$ty = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' ORDER BY id LIMIT 1")->fetchColumn();
$ev = function ($pid, $tag, $y, $pl, $txt = null) use ($pdo, $ty) { $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,year,date_text,place_id) VALUES('person',?,?,?,?,?)")->execute([$pid, $ty($tag), $y, $txt ?? (string) $y, $pl]); return (int) $pdo->lastInsertId(); };
$ev($ids['pierre'], 'BIRT', 1806, $ids['tulle'], '7 mai 1806'); $ev($ids['pierre'], 'DEAT', 1870, $ids['limoges']); $ev($ids['leon'], 'BIRT', 1775, $ids['tulle']);
$ev($ids['antoine'], 'BIRT', 1808, $ids['tulle']); $ev($ids['paul'], 'BIRT', 1990, $ids['tulle']); $ev($ids['jacques'], 'BIRT', 1810, $ids['limoges']);
$pdo->prepare("INSERT INTO families(partner1_id) VALUES(?)")->execute([$ids['leon']]); $pdo->prepare("INSERT INTO family_children(family_id,child_id) VALUES(?,?)")->execute([(int) $pdo->lastInsertId(), $ids['pierre']]);
$pdo->prepare("INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)")->execute([$ids['antoine'], $ids['louise']]);
$pdo->prepare("INSERT INTO investigations(person_id,title,status,question) VALUES(?,?,'open',?)")->execute([$ids['pierre'], 'Les parents de Pierre MAZAUD', 'Qui sont ses parents ?']); $ids['inv'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO investigations(person_id,title,status) VALUES(?,?,'open')")->execute([$ids['marie'], 'La naissance de Marie LACOMBE']); $ids['inv2'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO investigation_items(investigation_id,kind,title,notes,status,created_at) VALUES(?,?,?,?,?,?)")->execute([$ids['inv'], 'lead', 'Registre de Tulle 1806', 'Baptême trouvé', 'explored', '2026-11-03 10:00:00']);
$pdo->prepare("INSERT INTO investigation_items(investigation_id,kind,title,status) VALUES(?,?,?,?)")->execute([$ids['inv'], 'lead', 'Contrat de mariage chez Maître DURAND', 'todo']);
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };
    const b64 = x => Buffer.from(JSON.stringify(x)).toString('base64');

    /** un bloc de chaque sorte, rempli */
    const filled = k => ({id: 'c_' + k, kind: k, title: '', icon: '', ...({
        ariane: {rows: [{id: 'r1', d: '2026-10-01', what: 'Tables décennales de Tulle', res: 'none', note: ''}, {id: 'r2', d: '2026-10-12', what: 'Registre paroissial 1806', res: 'found', note: 'Baptême de Pierre'}]},
        cotes: {rows: [{id: 'r1', cote: '4 E 272', what: 'BMS Tulle', y1: 1800, y2: 1810, seen: 'seen', found: 'Baptême 1806', url: 'https://archives.example.org/4E272'}, {id: 'r2', cote: '3 E 12', what: 'Notaire DURAND', y1: 1830, y2: 0, seen: 'todo', found: '', url: 'javascript:alert(1)'}]},
        samename: {nm: '', pl: 0, pn: '', p: {id: 0, n: ''}, marks: []},
        spend: {rows: [{id: 'r1', d: '2026-10-01', cat: 'time', t: 'Dépouillement', h: 2.5, amt: 0}, {id: 'r2', d: '2026-10-02', cat: 'act', t: 'Copie intégrale', h: 0, amt: 4.5}, {id: 'r3', d: '2026-10-03', cat: 'travel', t: 'Train pour Tulle', h: 0, amt: 32}]},
        rlog: {rows: [{id: 'r1', d: '2026-10-12', min: 90, where: 'AD de la Corrèze', did: 'Baptêmes 1806', got: 'Pierre, fils de Léonard', next: 'Chercher le mariage de Léonard'}]},
        falsify: {hyp: 'Pierre est le fils de Léonard MAZAUD', rows: [{id: 'r1', t: 'Un autre baptême de Pierre MAZAUD en 1806', where: 'Paroisses voisines', st: 'todo', note: ''}]},
    })[k] || {}});

    /* ═════════ 1. serveur ═════════ */
    await t('serveur : les 6 sortes gardées dans l’enquête et dans une fiche ; liens http(s) seulement ; nombres bornés ; morceaux d’un bloc composé', async () => {
        const all = NEW.map(filled).concat([{id: 'c_bad', kind: 'spend', title: '', icon: '', rows: [{id: 'x', t: 'Trop', h: -3, amt: '1e12'}, {id: 'y', t: '', h: 0, amt: 0}]}, {id: 'c_cmp', kind: 'compose', title: 'Suivi', icon: '', parts: [{id: 'p1', kind: 'ariane', rows: [{id: 'r', what: 'Étape', res: 'found'}]}, {id: 'p2', kind: 'samename'}]}]);
        const out = JSON.parse(php(String.raw`$l = json_decode(base64_decode('${b64(all)}'), true);
$e = enqp_custom_clean($pdo, $l, 'enquete'); $f = [];
foreach ($l as $c) { $r = ['media' => [], 'place' => []]; $x = enqp_custom_one(null, $c, false, $r, 'fiche'); if ($x) { $f[] = $x['kind']; } }
echo json_encode(['e' => $e, 'f' => $f], JSON_UNESCAPED_UNICODE);`));
        const by = Object.fromEntries(out.e.map(c => [c.id, c]));
        for (const k of NEW) { assert.ok(by['c_' + k], `enquête garde ${k}`); assert.ok(out.f.includes(k), `fiche garde ${k}`); }
        assert.deepStrictEqual(by.c_cotes.rows.map(r => r.url), ['https://archives.example.org/4E272', ''], 'javascript: refusé');
        assert.deepStrictEqual(by.c_bad.rows.map(r => [r.h, r.amt]), [[0, 1000000]], 'nombres bornés, ligne vide retirée');
        assert.deepStrictEqual(by.c_cmp.parts.map(p => p.kind), ['ariane'], '🧩 un fil d’Ariane dans un bloc composé ; 🪪 non');
        assert.strictEqual(by.c_ariane.rows[1].res, 'found'); assert.strictEqual(by.c_rlog.rows[0].min, 90);
    });
    await t('serveur : 🪪 même nom au même endroit (Léonard, Antoine, le vivant ; pas Jacques né à Limoges) ; ✉️ la personne de la lettre ; consultation : le vivant masqué', async () => {
        const r = JSON.parse(php(String.raw`echo json_encode(['s' => enq8_get($pdo, 'k8same', ['pid' => ${ID.pierre}]), 'w' => enq8_get($pdo, 'k8who', ['pid' => ${ID.pierre}])], JSON_UNESCAPED_UNICODE);`));
        assert.strictEqual(r.s.nm, 'MAZAUD'); assert.strictEqual(r.s.pn, 'Tulle');
        const names = r.s.rows.map(x => x.n);
        assert.deepStrictEqual(names, ['Léonard MAZAUD', 'Pierre MAZAUD', 'Antoine MAZAUD', 'Paul MAZAUD'], JSON.stringify(names));
        const pierre = r.s.rows.find(x => x.n === 'Pierre MAZAUD'), ant = r.s.rows.find(x => x.n === 'Antoine MAZAUD');
        assert.ok(pierre.me); assert.deepStrictEqual(pierre.hint, {k: 'son', of: ['Léonard MAZAUD']}); assert.deepStrictEqual(ant.hint, {k: 'husband', of: ['Louise DURAND']});
        assert.strictEqual(r.w.who.n, 'Pierre MAZAUD'); assert.strictEqual(r.w.birth.d, '7 mai 1806'); assert.strictEqual(r.w.birth.pn, 'Tulle');
        kioskOn(true);
        try {
            const k = JSON.parse(php(String.raw`echo json_encode(enq8_get($pdo, 'k8same', ['pid' => ${ID.pierre}]), JSON_UNESCAPED_UNICODE);`));
            assert.doesNotMatch(JSON.stringify(k), /Paul MAZAUD/); assert.ok(k.rows.some(x => x.id === 0), 'le vivant devient « Personne vivante »');
            const c = JSON.parse(php(String.raw`echo json_encode(enqp_custom_kiosk($pdo, enqp_custom_clean($pdo, json_decode(base64_decode('${b64([{...filled('samename'), p: {id: ID.paul, n: 'Paul MAZAUD'}, marks: [{id: ID.paul, m: 'no'}, {id: ID.antoine, m: 'no'}]}])}'), true), 'enquete')), JSON_UNESCAPED_UNICODE);`));
            assert.doesNotMatch(JSON.stringify(c), /Paul MAZAUD/); assert.deepStrictEqual(c[0].marks.map(m => m.id), [ID.antoine]);
        } finally { kioskOn(false); }
    });
    await t('serveur : 🎯 ma prochaine action et ✉️ la relance d’un courrier deviennent des rappels ; 🗺 état des lieux ; 🧬 ce qu’elles suggèrent', async () => {
        const perso = {custom: [{id: 'c_next', kind: 'next', title: '', icon: '', off: [], tasks: [{id: 't1', t: 'Écrire aux archives de Tulle', d: '2027-01-15', done: false}, {id: 't2', t: 'Une 2e (ignorée)'}]},
            {id: 'c_mail', kind: 'mail', title: '', icon: '', mails: [{id: 'w1', dir: 'out', d: '2026-11-01', who: 'Mairie de Tulle', subj: 'Acte de 1806', exp: '2026-12-01', rel: '2027-01-20', gotd: '', got: false}], tpl: {kind: 'mairie', txt: 'Madame, Monsieur…', bad: 'x'}},
            {id: 'c_map', kind: 'map', title: '', icon: '', pts: [{id: 'm1', pl: ID.tulle, n: 'Tulle', st: 'found'}, {id: 'm2', n: 'Brive', lat: 45.15, lon: 1.53, st: 'cand'}, {id: 'm3', n: 'X', lat: 45, lon: 1, st: 'zzz'}]},
            {id: 'c_dnam', kind: 'dnam', title: '', icon: '', ms: [], sug: 'Une branche VALOMBRE du côté maternel'}]};
        const out = JSON.parse(php(String.raw`$p = json_decode(base64_decode('${b64(perso)}'), true); $c = enqp_custom_clean($pdo, $p['custom'], 'enquete'); enqp_reminders_sync($pdo, ${ID.inv2}, $c, []);
echo json_encode(['c' => $c, 'r' => $pdo->query("SELECT title, reminder_due_at FROM standalone_reminders ORDER BY id")->fetchAll(PDO::FETCH_ASSOC)], JSON_UNESCAPED_UNICODE);`));
        const by = Object.fromEntries(out.c.map(c => [c.id, c]));
        assert.strictEqual(by.c_next.tasks.length, 1, 'une seule prochaine action'); assert.ok(by.c_next.tasks[0].rid > 0, 'son rappel');
        assert.deepStrictEqual([by.c_mail.mails[0].rel, by.c_mail.tpl.kind, by.c_mail.tpl.txt, by.c_mail.tpl.bad], ['2027-01-20', 'mairie', 'Madame, Monsieur…', undefined]);
        assert.deepStrictEqual(by.c_map.pts.map(p => p.st), ['found', 'cand', '']); assert.strictEqual(by.c_dnam.sug, 'Une branche VALOMBRE du côté maternel');
        const due = Object.fromEntries(out.r.map(x => [x.title.replace(/^.*: /, ''), String(x.reminder_due_at).slice(0, 10)]));
        assert.strictEqual(due['Écrire aux archives de Tulle'], '2027-01-15', JSON.stringify(out.r)); assert.ok(out.r.some(x => /Mairie de Tulle/.test(x.title) && String(x.reminder_due_at).startsWith('2027-01-20')), '✉️ la relance passe avant la réponse attendue');
    });

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [], consoleErrs = [], online = [];
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}, permissions: ['clipboard-read', 'clipboard-write']});
        await ctx.route(url => !/^http:\/\/127\.0\.0\.1[:/]/.test(String(url)) && !/^(data|blob):/.test(String(url)), r => { online.push(r.request().url()); return r.fulfill({status: 200, contentType: 'image/png', body: Buffer.alloc(0)}); });
        const p = await ctx.newPage();
        let confirms = 0; p.on('dialog', d => { confirms++; d.dismiss().catch(() => {}); });
        p.on('pageerror', e => errs.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) consoleErrs.push(m.text().slice(0, 300)); });
        const ready = () => p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.blocsEnquetes3 && window.LCNDA_EXT?.blocsEnquetes2 && window.LCNDA_EXT?.enqPerso && window.LCNDA_PARTS?.renderInvestigations, null, {timeout: 30000});
        try { await p.goto(base); } catch (_) { await p.goto(base); }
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
        const submit = () => p.evaluate(() => [...document.querySelectorAll('dialog[open] form')].pop().requestSubmit());
        const editMode = async () => { if (!(await p.$('.investigation-detail.enq-editing'))) { await p.click('.investigation-detail .enq-org-btn'); await p.waitForSelector('.investigation-detail.enq-editing'); } };
        const openLib = async () => { await editMode(); await p.click('.enq-orgbar [data-enq-add]'); await p.waitForSelector('dialog.enq-lib[open] [data-blk-lib-q]'); };
        const fit390 = async sel => p.evaluate(s => ({page: document.documentElement.scrollWidth, out: [...document.querySelectorAll(s)].flatMap(b => [...b.querySelectorAll('*')]).filter(e => { const x = e.getBoundingClientRect(); return x.width && x.right > window.innerWidth + 2 && !e.closest('svg, .enq-k7-scroll, .enq-k-scroll, .enq-map, table, details:not([open]) > :not(summary), [hidden]'); }).slice(0, 4).map(e => e.className + ' ' + Math.round(e.getBoundingClientRect().right))}), sel);

        /* ═════════ 2. enquête ═════════ */
        await t('bibliothèque de l’enquête : les 6 cartes (icône en haut, nom, une ligne d’aide) dans leur rubrique ; la recherche les trouve (et le courrier type, la carte)', async () => {
            await openInv(ID.inv2); await openLib();
            const r = await p.evaluate(ks => Object.fromEntries(ks.map(k => { const c = document.querySelector(`dialog.enq-lib[open] [data-enq-lib-xkind="${k}"]`); return [k, c ? {sec: c.closest('[data-enq-lib-sec]')?.dataset.enqLibSec, ico: c.querySelector('.enq-lib-ico')?.textContent, name: c.querySelector('b')?.textContent, hint: c.querySelector('small')?.textContent, icoFirst: c.firstElementChild?.classList.contains('enq-lib-ico')} : null]; })), NEW);
            for (const k of NEW) { assert.ok(r[k], `carte ${k}`); assert.strictEqual(r[k].sec, SECTION[k], `${k} dans « ${SECTION[k]} »`); assert.ok(r[k].ico && r[k].name && r[k].hint && r[k].icoFirst, JSON.stringify(r[k])); }
            assert.strictEqual(r.ariane.name, 'Fil d’Ariane de l’enquête'); assert.strictEqual(r.falsify.name, 'Ce qui ferait changer d’avis');
            const find = async q => { await p.fill('dialog.enq-lib[open] [data-blk-lib-q]', q); await sleep(150); return p.evaluate(() => [...document.querySelectorAll('dialog.enq-lib[open] [data-blk-lib-card]:not([hidden])')].map(c => c.dataset.enqLibXkind || c.dataset.enqLibShow || '')); };
            assert.ok((await find('ariane')).includes('ariane')); assert.ok((await find('cotes vues')).includes('cotes')); assert.ok((await find('homonymes')).includes('samename'));
            assert.ok((await find('budget temps')).includes('spend')); assert.ok((await find('journal de recherche')).includes('rlog')); assert.ok((await find('changer d avis')).includes('falsify'));
            assert.ok((await find('courrier type')).includes('mail'), '✉️ le courrier type est dans « Courriers »'); assert.ok((await find('lieux candidats')).includes('map'), '🗺 la carte de l’enquête');
            await closeDialogs();
        });
        await t('enquête : chaque nouveau bloc s’ajoute depuis la bibliothèque ; ↶ Annuler retire le dernier ; jamais de confirm()', async () => {
            await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv2, perso: {}});
            for (const k of NEW) {
                await openInv(ID.inv2); await openLib(); await p.click(`dialog.enq-lib [data-enq-lib-xkind="${k}"]`);
                await until(async () => ((await perso(ID.inv2)).custom || []).some(c => c.kind === k), `« ${k} » ajouté`);
            }
            assert.deepStrictEqual(((await perso(ID.inv2)).custom || []).map(c => c.kind).sort(), [...NEW].sort());
            await toastUndo('ajouté'); await until(async () => !((await perso(ID.inv2)).custom || []).some(c => c.kind === NEW[NEW.length - 1]), '↶ le dernier retiré');
            assert.strictEqual(confirms, 0);
        });
        await t('enquête : chaque bloc se remplit par ses fenêtres et s’enregistre (fil d’Ariane, cotes, budget, journal, preuve contraire, homonymes)', async () => {
            await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv, perso: {custom: NEW.map(k => ({id: 'c_' + k, kind: k, title: '', icon: '', ...(k === 'samename' ? filled(k) : k === 'falsify' ? {hyp: '', rows: []} : {rows: []})}))}});
            await openInv(ID.inv); await settled();
            // 🧶 une étape à la main, puis la piste explorée reprise
            await p.click(inBlk('c_ariane', '[data-k8-add]')); await p.waitForSelector('dialog[open] [name=what]');
            await p.fill('dialog[open] [name=d]', '2026-10-01'); await p.fill('dialog[open] [name=what]', 'Tables décennales de Tulle'); await p.selectOption('dialog[open] [name=res]', 'none'); await submit();
            await until(async () => (await cust(ID.inv, 'c_ariane')).rows.length === 1, 'étape');
            await p.click(inBlk('c_ariane', '[data-k8-ar-take]'));
            await until(async () => (await cust(ID.inv, 'c_ariane')).rows.some(r => r.what === 'Registre de Tulle 1806' && r.res === 'found' && r.d === '2026-11-03'), 'piste reprise');
            // 🗂 une cote, puis « vue » d'un clic
            await p.click(inBlk('c_cotes', '[data-k8-add]')); await p.waitForSelector('dialog[open] [name=cote]');
            await p.fill('dialog[open] [name=cote]', '4 E 272'); await p.fill('dialog[open] [name=what]', 'BMS Tulle'); await p.fill('dialog[open] [name=y1]', '1800'); await p.fill('dialog[open] [name=y2]', '1810'); await p.fill('dialog[open] [name=found]', 'Baptême 1806'); await submit();
            await until(async () => (await cust(ID.inv, 'c_cotes')).rows.some(r => r.cote === '4 E 272' && r.y2 === 1810 && r.seen === 'todo'), 'cote');
            await p.click(inBlk('c_cotes', '[data-k8-seen]')); await until(async () => (await cust(ID.inv, 'c_cotes')).rows[0].seen === 'seen', 'vue');
            // 🪙 du temps et des frais : les totaux
            for (const [cat, tx, h, amt] of [['time', 'Dépouillement', '2,5', ''], ['act', 'Copie intégrale', '', '4,50'], ['travel', 'Train pour Tulle', '', '32']]) {
                await p.click(inBlk('c_spend', '[data-k8-add]')); await p.waitForSelector('dialog[open] [name=t]');
                await p.selectOption('dialog[open] [name=cat]', cat); await p.fill('dialog[open] [name=t]', tx); await p.fill('dialog[open] [name=h]', h); await p.fill('dialog[open] [name=amt]', amt); await submit(); await sleep(400);
            }
            await until(async () => (await cust(ID.inv, 'c_spend')).rows.length === 3, 'dépenses');
            await p.waitForFunction(() => /36,5/.test(document.querySelector('[data-enq-cbody="c_spend"] [data-k8-total]')?.textContent || ''));
            assert.match(await p.textContent(inBlk('c_spend', '[data-k8-hours]')), /2,5/);
            // 📓 la séance d'aujourd'hui, 1 h 30
            await p.click(inBlk('c_rlog', '[data-k8-log-today]')); await p.waitForSelector('dialog[open] [name=did]');
            assert.strictEqual(await p.inputValue('dialog[open] [name=d]'), new Date().toISOString().slice(0, 10));
            await p.fill('dialog[open] [name=min]', '1 h 30'); await p.fill('dialog[open] [name=where]', 'AD de la Corrèze'); await p.fill('dialog[open] [name=did]', 'Baptêmes 1806'); await p.fill('dialog[open] [name=got]', 'Pierre, fils de Léonard'); await submit();
            await until(async () => (await cust(ID.inv, 'c_rlog')).rows.some(r => r.min === 90 && r.got === 'Pierre, fils de Léonard'), 'séance');
            // 🔄 une preuve contraire ; trouvée → l'hypothèse tombe
            await p.click(inBlk('c_falsify', '[data-k8-add]')); await p.waitForSelector('dialog[open] [name=t]');
            await p.fill('dialog[open] [name=t]', 'Un autre baptême de Pierre MAZAUD en 1806'); await p.fill('dialog[open] [name=where]', 'Paroisses voisines'); await submit();
            await until(async () => (await cust(ID.inv, 'c_falsify')).rows.length === 1, 'preuve contraire');
            await p.click(inBlk('c_falsify', '[data-k8-fst]')); await p.click(inBlk('c_falsify', '[data-k8-fst]'));
            await until(async () => (await cust(ID.inv, 'c_falsify')).rows[0].st === 'found', 'trouvée'); await p.waitForSelector(inBlk('c_falsify', '.enq-k8-verdict.is-ko'));
            // 🪪 d'après la personne de l'enquête ; Antoine : « Pas lui »
            await settled(); await p.waitForSelector(inBlk('c_samename', `[data-k8-mark="${ID.antoine}"][data-k8-m="no"]`));
            const same = await p.textContent('#workspace [data-enq-cbody="c_samename"]');
            assert.match(same, /MAZAUD/); assert.match(same, /Tulle/); assert.match(same, /Léonard MAZAUD/); assert.match(same, /époux de Louise DURAND/); assert.match(same, /fils de Léonard MAZAUD/); assert.doesNotMatch(same, /Jacques/);
            await p.click(inBlk('c_samename', `[data-k8-mark="${ID.antoine}"][data-k8-m="no"]`));
            await until(async () => (await cust(ID.inv, 'c_samename')).marks.some(m => m.id === ID.antoine && m.m === 'no'), 'marqué');
            // 📍 le lieu par le menu de choix standard : Limoges → Jacques
            await p.click(inBlk('c_samename', '[data-k8-same-pl]')); await p.waitForSelector('dialog.pk-dialog[open] .pk-input');
            await p.fill('dialog.pk-dialog[open] .pk-input', 'Limoges'); await p.waitForSelector('dialog.pk-dialog[open] .pk-item'); await p.locator('dialog.pk-dialog[open] .pk-item', {hasText: 'Limoges'}).first().click();
            await until(async () => (await cust(ID.inv, 'c_samename')).pl === ID.limoges, 'lieu choisi'); await settled();
            await p.waitForFunction(() => /Jacques MAZAUD/.test(document.querySelector('[data-enq-cbody="c_samename"]')?.textContent || ''), null, {timeout: 15000});
            assert.strictEqual(confirms, 0);
        });
        await t('enquête : après rechargement, tout est là ; × retire une ligne et « ↶ Annuler » la remet', async () => {
            await p.reload(); await ready(); await openInv(ID.inv); await settled();
            const txt = Object.fromEntries(await p.evaluate(ks => ks.map(k => [k, document.querySelector(`#workspace [data-enq-cbody="c_${k}"]`)?.textContent || '']), NEW));
            assert.match(txt.ariane, /Tables décennales de Tulle/); assert.match(txt.ariane, /Registre de Tulle 1806/); assert.match(txt.ariane, /Trouvé/);
            assert.match(txt.cotes, /4 E 272/); assert.match(txt.cotes, /1800–1810/); assert.match(txt.spend, /36,5/); assert.match(txt.rlog, /1 h 30/); assert.match(txt.rlog, /AD de la Corrèze/);
            assert.match(txt.falsify, /hypothèse ne tient plus/); assert.match(txt.samename, /Jacques MAZAUD/);
            assert.doesNotMatch(Object.values(txt).join(' '), /Personne #|#\d{2,}|fiche n°/i, 'jamais un numéro à la place d’un nom');
            const n0 = (await cust(ID.inv, 'c_ariane')).rows.length;
            await p.click(inBlk('c_ariane', '[data-k8-del]')); await until(async () => (await cust(ID.inv, 'c_ariane')).rows.length === n0 - 1, 'ligne retirée');
            await toastUndo('retirée'); await until(async () => (await cust(ID.inv, 'c_ariane')).rows.length === n0, '↶ ligne remise');
        });
        await t('enquête : les blocs se règlent comme les autres (titre, couleur, cadre, largeur, ⋯ pour cacher ou déplacer)', async () => {
            const ps = await perso(ID.inv); ps.custom = ps.custom.map(c => (c.id === 'c_rlog' ? {...c, title: 'Mon journal MAZAUD', color: '#0055aa'} : c));
            await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv, perso: ps});
            await openInv(ID.inv); await settled(); await editMode();
            const r = await p.evaluate(ks => ks.map(k => { const b = document.querySelector(`[data-enq-blk="c_${k}"]`); return {k, frame: !!(b?.matches('.enq-frame') || b?.querySelector('.enq-frame')), w: !!b?.querySelector('[data-enq-wmenu]'), m: !!b?.querySelector('[data-enq-bmenu]'), grip: !!b?.querySelector('.enq-grip')}; }), NEW);
            for (const x of r) assert.deepStrictEqual(x, {k: x.k, frame: true, w: true, m: true, grip: true}, JSON.stringify(x));
            assert.match(await p.textContent('[data-enq-blk="c_rlog"]'), /Mon journal MAZAUD/);
        });
        await t('enquête : 🎯 ma prochaine action (une seule, en évidence, rappel) ; ✉️ relance et réponse reçue le ; courrier type d’après la personne, mairie, copier', async () => {
            const ps = await perso(ID.inv); ps.custom = [...(ps.custom || []).filter(c => !['next', 'mail', 'map', 'dnam'].includes(c.kind)),
                {id: 'c_next', kind: 'next', title: '', icon: '', off: []}, {id: 'c_mail', kind: 'mail', title: '', icon: '', mails: [], tpl: {}},
                {id: 'c_map', kind: 'map', title: '', icon: '', pts: [{id: 'm1', pl: ID.tulle, n: 'Tulle', lat: 45.267, lon: 1.771}, {id: 'm2', n: 'Brive', lat: 45.15, lon: 1.53}]}, {id: 'c_dnam', kind: 'dnam', title: '', icon: '', ms: [{id: 'd1', mid: 0, n: 'Cousin VALOMBRE', cm: 120, rel: '', anc: {id: 0, n: ''}, note: ''}]}];
            await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv, perso: ps});
            await openInv(ID.inv); await settled();
            await p.click(inBlk('c_next', '[data-k8-nx-set]')); await p.waitForSelector('dialog[open] [name=t]');
            await p.fill('dialog[open] [name=t]', 'Écrire à la mairie de Tulle'); await p.fill('dialog[open] [name=d]', BIENTOT); await submit();
            await until(async () => (await cust(ID.inv, 'c_next')).tasks?.[0]?.rid > 0, 'action + rappel');
            await p.waitForFunction(s => /Écrire/.test(document.querySelector(s)?.textContent || ''), inBlk('c_next', '.enq-k8-mine'), {timeout: 15000}); // la carte d'avant (« Choisir… ») porte la même classe
            assert.match(await p.textContent(inBlk('c_next', '.enq-k8-mine')), /Écrire à la mairie de Tulle/);
            await p.click(inBlk('c_next', '[data-k8-nx-done]')); await until(async () => (await cust(ID.inv, 'c_next')).tasks[0].done === true, 'faite');
            // ✉️ un courrier : relance, puis réponse reçue le
            await p.click(inBlk('c_mail', '[data-enq-k-mail-add]')); await p.waitForSelector('dialog[open] [name=rel]');
            await p.fill('dialog[open] [name=who]', 'Mairie de Tulle'); await p.fill('dialog[open] [name=subj]', 'Naissance 1806'); await p.fill('dialog[open] [name=rel]', BIENTOT); await submit();
            await until(async () => (await cust(ID.inv, 'c_mail')).mails.some(m => m.rel === BIENTOT && m.rid > 0), 'relance + rappel');
            await p.waitForFunction(() => /relance prévue le/.test(document.querySelector('#workspace [data-enq-cbody="c_mail"]')?.textContent || ''), null, {timeout: 10000});
            await p.click(inBlk('c_mail', '[data-enq-k-mail-edit]')); await p.waitForSelector('dialog[open] [name=gotd]'); await p.fill('dialog[open] [name=gotd]', '2026-12-08'); await submit();
            await until(async () => (await cust(ID.inv, 'c_mail')).mails.some(m => m.gotd === '2026-12-08' && m.got === true), 'reçue le');
            await p.waitForFunction(() => /réponse reçue le/.test(document.querySelector('#workspace [data-enq-cbody="c_mail"]')?.textContent || ''), null, {timeout: 10000});
            // 📝 le courrier type : la personne, la date et le lieu de l'enquête ; mairie
            await p.click(inBlk('c_mail', '[data-enq-k-mail-tpl]')); await p.waitForSelector('dialog.enq-k-letter-dlg[open] [name=txt]');
            await p.waitForFunction(() => document.querySelector('dialog.enq-k-letter-dlg[open] [name=who]')?.value === 'Pierre MAZAUD', null, {timeout: 10000});
            assert.strictEqual(await p.inputValue('dialog[open] [name=date]'), '7 mai 1806'); assert.strictEqual(await p.inputValue('dialog[open] [name=place]'), 'Tulle');
            await p.selectOption('dialog[open] [name=kind]', 'mairie');
            const txt = await p.inputValue('dialog[open] [name=txt]'); assert.match(txt, /Mairie de Tulle — service de l’état civil/); assert.match(txt, /Pierre MAZAUD, 7 mai 1806 à Tulle/); assert.match(txt, /copie intégrale/);
            await p.fill('dialog[open] [name=txt]', txt + '\nP.-S. Merci d’avance.'); await p.click('dialog[open] [data-k-copy]');
            assert.match(await p.evaluate(() => navigator.clipboard.readText()), /P\.-S\. Merci d’avance/);
            await submit(); await until(async () => /P\.-S\./.test((await cust(ID.inv, 'c_mail')).tpl?.txt || ''), 'lettre retouchée gardée');
            await p.click(inBlk('c_mail', '[data-enq-k-mail-tpl]')); await p.waitForSelector('dialog.enq-k-letter-dlg[open] [name=txt]');
            assert.match(await p.inputValue('dialog[open] [name=txt]'), /P\.-S\. Merci d’avance/, 'rouverte telle qu’elle a été retouchée'); await closeDialogs();
            // 🗺 Tulle trouvé, Brive candidat : en couleur sur la carte de l'app
            await p.click(inBlk('c_map', '[data-enq-k-pt-st="m2"]')); await until(async () => (await cust(ID.inv, 'c_map')).pts.find(x => x.id === 'm2').st === 'cand', 'candidat');
            for (let i = 0; i < 3; i++) { await p.click(inBlk('c_map', '[data-enq-k-pt-st="m1"]')); await sleep(500); }
            await until(async () => (await cust(ID.inv, 'c_map')).pts.find(x => x.id === 'm1').st === 'found', 'trouvé');
            await p.waitForSelector(inBlk('c_map', '.enq-map-pin.is-st-found')); await p.waitForSelector(inBlk('c_map', '.enq-map-pin.is-st-cand'));
            const bg = await p.$eval(inBlk('c_map', '.enq-map-pin.is-st-found'), el => getComputedStyle(el).backgroundColor); assert.strictEqual(bg, 'rgb(26, 143, 58)');
            // 🧬 ce qu'elles suggèrent
            await p.click(inBlk('c_dnam', '[data-enq-k-dna-sug]')); await p.waitForSelector('dialog[open] textarea, dialog[open] input[type=text], dialog[open] input:not([type])');
            await p.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].pop(); const f = d.querySelector('textarea, input[type=text], input:not([type])'); f.value = 'Une branche VALOMBRE du côté maternel'; f.dispatchEvent(new Event('input', {bubbles: true})); (d.querySelector('form')?.requestSubmit ? d.querySelector('form').requestSubmit() : d.querySelector('[type=submit]').click()); });
            await until(async () => (await cust(ID.inv, 'c_dnam')).sug === 'Une branche VALOMBRE du côté maternel', 'suggestion');
            assert.ok(!online.length, 'rien demandé à Internet : ' + online.slice(0, 3));
        });
        await t('enquête, consultation : lecture seule', async () => {
            kioskOn(true);
            try {
                await p.evaluate(() => document.body.classList.add('is-kiosk'));
                await openInv(ID.inv); await settled();
                const r = await p.evaluate(() => { const k = [...document.querySelectorAll('.investigation-detail [data-enq-cbody]')];
                    return {enabled: k.flatMap(b => [...b.querySelectorAll('input:not([disabled]), select:not([disabled]), textarea, form')]).length, acts: k.flatMap(b => [...b.querySelectorAll('[data-k8-add], [data-k8-edit], [data-k8-del], [data-k8-seen], [data-k8-fst], [data-k8-mark], [data-k8-same-pl], [data-k8-nx-set], [data-enq-k-pt-st], [data-enq-k-dna-sug], [data-k8-ar-take], [data-k8-log-today]')]).length}; });
                assert.deepStrictEqual(r, {enabled: 0, acts: 0});
                const txt = await p.textContent('#workspace [data-enq-cbody="c_samename"]'); assert.doesNotMatch(txt, /Paul MAZAUD/);
            } finally { kioskOn(false); await p.evaluate(() => document.body.classList.remove('is-kiosk')); }
        });
        await t('enquête, 390 px clair puis sombre : rien ne dépasse ; traits nets, coins carrés', async () => {
            await p.setViewportSize({width: 390, height: 860});
            for (const theme of ['light', 'dark']) {
                await p.evaluate(th => { document.documentElement.dataset.theme = th; }, theme);
                await openInv(ID.inv); await settled();
                const r = await fit390('#workspace [data-enq-cbody]');
                assert.ok(r.page <= 392, `${theme} : la page ${r.page}px`); assert.deepStrictEqual(r.out, [], theme);
            }
            const st = await p.$eval(inBlk('c_next', '.enq-k8-mine'), el => { const s = getComputedStyle(el); return [s.borderTopLeftRadius, s.boxShadow, s.paddingTop]; });
            assert.strictEqual(st[0], '0px', 'coins carrés'); assert.match(st[1], /rgb\(5, 93, 255\)/, 'ombre bleue décalée'); assert.strictEqual(st[2], '12px');
            const gap = await p.evaluate(() => { const d = document.createElement('div'); d.innerHTML = '<form class="form-grid enq-k-form enq-k8-form"><label>A<input></label></form>'; document.body.append(d); const l = d.querySelector('label'); const g = getComputedStyle(l).rowGap; d.remove(); return g; });
            assert.strictEqual(gap, '4px', '4 px entre un libellé et son champ');
            await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await p.setViewportSize({width: 1440, height: 900});
        });

        /* ═════════ 3. Fiche ═════════ */
        const sheet = await post('save_topic_sheet', {title: 'Les MAZAUD de Tulle', subtitle: '', icon: '🏘', color: '', blocks: [{id: 'b_t', type: 'text', title: 'En bref', width: '12', text: 'Le moulin.'}]});
        const SID = Number(sheet.id);
        const kits = async id => ((await api('topic_sheet', {id})).blocks || []).filter(b => b.type === 'kit');
        const openSheet = async (id, editing = false) => { await closeDialogs(); await p.evaluate(i => { const A = window.LCNDA_APP; A.state.ficheId = i; A.setModule('fiches'); }, id); await p.waitForSelector('#workspace .h-fi-grid', {timeout: 20000});
            if (editing !== await p.evaluate(() => !!document.querySelector('#workspace .h-fi.is-editing'))) { await p.click('[data-fi-mode]'); await p.waitForSelector(editing ? '.h-fi.is-editing' : '.h-fi:not(.is-editing)'); } await sleep(300); };
        await t('Fiche : les 6 sont proposés dans « ＋ Ajouter un bloc » et s’ajoutent', async () => {
            for (const k of NEW) {
                await openSheet(SID, true); await p.click('[data-fi-add]'); await p.waitForSelector('dialog[open] [data-blk-lib-q]');
                await p.evaluate(x => { const i = document.querySelector(`dialog[open] [data-fi-kind="kit:${x}"]`); i.closest('details').open = true; i.click(); }, k);
                await until(async () => (await kits(SID)).some(b => b.kit.kind === k), `« ${k} » ajouté`);
            }
        });
        await t('Fiche : les blocs remplis se dessinent sans l’enquête, tiennent après rechargement ; 390 px sombre', async () => {
            const fk = NEW.map(k => (k === 'samename' ? {...filled(k), nm: 'MAZAUD', pl: ID.tulle, pn: 'Tulle'} : filled(k)));
            await post('save_topic_sheet', {id: SID, title: 'Les MAZAUD de Tulle', subtitle: '', icon: '🏘', color: '', blocks: fk.map((c, i) => ({id: 'b_' + i, type: 'kit', title: '', width: '12', kit: c}))});
            await p.reload(); await ready(); await openSheet(SID); await settled();
            const txt = Object.fromEntries(await p.evaluate(ks => ks.map(k => [k, document.querySelector(`#workspace [data-enq-cbody="c_${k}"]`)?.textContent || '']), NEW));
            assert.match(txt.ariane, /Registre paroissial 1806/); assert.match(txt.cotes, /4 E 272/); assert.match(txt.spend, /36,5/); assert.match(txt.rlog, /1 h 30/); assert.match(txt.falsify, /Pierre est le fils de Léonard/); assert.match(txt.samename, /Antoine MAZAUD/);
            await p.setViewportSize({width: 390, height: 860}); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            await openSheet(SID); await settled();
            const r = await fit390('#workspace .h-fi-kit'); assert.ok(r.page <= 392, `la page ${r.page}px`); assert.deepStrictEqual(r.out, []);
            await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await p.setViewportSize({width: 1440, height: 900});
        });

        /* ═════════ 4. Éditeur de blocs ═════════ */
        await t('Éditeur de blocs : cinq d’entre eux sont des morceaux possibles (pas 🪪) ; un bloc composé avec un fil d’Ariane se dessine', async () => {
            const k = await p.evaluate(() => window.LCNDA_EXT.blocsCommuns.PART_KINDS);
            for (const x of PARTS) assert.ok(k.includes(x), `morceau ${x}`); assert.ok(!k.includes('samename'));
            const ps = await perso(ID.inv2); ps.custom = [...(ps.custom || []), {id: 'c_cmp', kind: 'compose', title: 'Suivi', icon: '🧱', parts: [{id: 'p1', kind: 'ariane', title: 'Fil', icon: '🧶', rows: [{id: 'r1', d: '2026-10-01', what: 'Mairie de Tulle', res: 'part', note: ''}]}]}];
            await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv2, perso: ps});
            await openInv(ID.inv2); await settled();
            assert.match(await p.textContent('[data-enq-blk="c_cmp"]'), /Mairie de Tulle/);
        });
        await t('aucune erreur JavaScript ni dans la console, aucune fenêtre de confirmation', async () => { assert.deepStrictEqual(errs, []); assert.deepStrictEqual(consoleErrs, []); assert.strictEqual(confirms, 0); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
    console.log(fails ? `${fails} échec(s)` : 'tout est bon'); process.exit(fails ? 1 : 0);
})();
