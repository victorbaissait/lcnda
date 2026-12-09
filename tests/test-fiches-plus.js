#!/usr/bin/env node
/* 📒 Fiches, 10 blocs de plus (assets/js/heritage-fiches-plus.js ; serveur : lib/fiches_plus.php), 🖨 mise en page à l'impression,
 *  📕 page de garde, 8 modèles, Réglages « 📒 Fiches : impression » (heritage-fiches-plus2.js).
 *  1. Serveur : les 10 sortes gardées dans une fiche, 8 dans une enquête (🍲 💡 refusés) ; liens http(s) seulement ; réponses connues
 *     (🔢 64 ans, 1 enfant ; 🌳 le père Léonard, le fils Louis ; 🗺 les lieux) ; en consultation, vivants et confidentiels masqués ;
 *     mise en page et page de garde nettoyées, gardées quand un enregistrement n'en parle pas.
 *  2. Fiche : chaque sorte s'ajoute depuis la bibliothèque (↶) ; chaque sorte se remplit d'un geste et « ↶ Annuler » le défait ;
 *     ¹ un renvoi [^1] mène à la note ; consultation : lecture seule, noms masqués ; impression : le contenu de chaque bloc.
 *  3. 🖨 Mise en page (A5, marges, en-tête, pied, numéros ; « aussi par défaut » ; ↶) ; 📕 page de garde (style, couleur ; ↶) ;
 *     à l'impression : la page de garde d'abord, les @page de la fiche. Réglages : la mise en page par défaut (↶).
 *  4. Les 8 modèles (Livret imprimé : A5, numéros, page de garde). Enquête : les 8 sortes proposées, 🍲 💡 non.
 *  5. 390 px sombre ; aucune erreur ; jamais confirm().
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.   node tests/test-fiches-plus.js */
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
let fails = 0, passes = 0;
const t = async (name, fn) => { if (process.env.FP_ONLY && !new RegExp(process.env.FP_ONLY).test(name)) return; try { await fn(); passes++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ALL = ['recipe', 'heirloom', 'letter', 'keyfig', 'ftree', 'worldtl', 'fmap', 'fnote', 'didyk', 'avmedia'];
const FICHE_ONLY = ['recipe', 'didyk'], ENQ = ALL.filter(k => !FICHE_ONLY.includes(k));
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-fp-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    fs.writeFileSync(path.join(tmp, 'media', 'lettre1916.png'), PNG);
    fs.writeFileSync(path.join(tmp, 'media', 'tarte.png'), PNG);
    fs.writeFileSync(path.join(tmp, 'media', 'chanson.mp3'), Buffer.alloc(0));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/enquetes_plus.php'; require_once 'lib/topic_sheets.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env, maxBuffer: 64 << 20}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db(); require_once 'lib/evenements_partages.php'; evp_ensure($pdo);
$per = function ($f, $l, $g, $st = 'deceased', $priv = 0) use ($pdo) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,?)")->execute([$f, $l, $g, $st, $priv]); return (int) $pdo->lastInsertId(); };
$ids = ['pierre' => $per('Pierre', 'MAZAUD', 'male'), 'marie' => $per('Marie', 'LACOMBE', 'female'), 'jean' => $per('Jean', 'DURAND', 'male', 'living'), 'anne' => $per('Anne', 'VALOMBRE', 'female', 'deceased', 1), 'leon' => $per('Léonard', 'MAZAUD', 'male'), 'louis' => $per('Louis', 'MAZAUD', 'male')];
$pdo->exec("INSERT INTO places(name,country,latitude,longitude) VALUES('Tulle','France',45.267,1.771)"); $ids['tulle'] = (int) $pdo->lastInsertId();
$pdo->exec("INSERT INTO places(name,country,latitude,longitude) VALUES('Limoges','France',45.833,1.261)"); $ids['limoges'] = (int) $pdo->lastInsertId();
$ty = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' ORDER BY id LIMIT 1")->fetchColumn();
$ev = function ($pid, $tag, $y, $pl) use ($pdo, $ty) { $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,year,date_text,place_id) VALUES('person',?,?,?,?,?)")->execute([$pid, $ty($tag), $y, (string) $y, $pl]); return (int) $pdo->lastInsertId(); };
$ev($ids['pierre'], 'BIRT', 1806, $ids['tulle']); $ev($ids['pierre'], 'DEAT', 1870, $ids['limoges']); $ev($ids['leon'], 'BIRT', 1775, $ids['tulle']); $ev($ids['louis'], 'BIRT', 1832, $ids['tulle']);
$ev($ids['jean'], 'BIRT', 1950, $ids['limoges']); $ev($ids['anne'], 'BIRT', 1801, $ids['limoges']);
$pdo->prepare("INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)")->execute([$ids['pierre'], $ids['marie']]); $fam = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,year,date_text,place_id) VALUES('family',?,?,1830,'1830',?)")->execute([$fam, $ty('MARR'), $ids['tulle']]);
$pdo->prepare("INSERT INTO family_children(family_id,child_id) VALUES(?,?)")->execute([$fam, $ids['louis']]);
$pdo->prepare("INSERT INTO families(partner1_id) VALUES(?)")->execute([$ids['leon']]); $pdo->prepare("INSERT INTO family_children(family_id,child_id) VALUES(?,?)")->execute([(int) $pdo->lastInsertId(), $ids['pierre']]);
$pdo->prepare("INSERT INTO media(title,filename,media_type) VALUES('Lettre de 1916','lettre1916.png','image')")->execute(); $ids['m1'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO media(title,filename,media_type) VALUES('La tarte','tarte.png','image')")->execute(); $ids['m2'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO media(title,filename,media_type) VALUES('Chanson de Marie','chanson.mp3','audio')")->execute(); $ids['m3'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO investigations(person_id,title,status,question) VALUES(?,?,'open',?)")->execute([$ids['pierre'], 'Les parents de Pierre MAZAUD', 'Qui sont ses parents ?']); $ids['inv'] = (int) $pdo->lastInsertId();
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };
    const P = (id, n) => ({id, n}), b64 = x => Buffer.from(JSON.stringify(x)).toString('base64');
    const pierre = P(ID.pierre, 'Pierre MAZAUD');

    /** un bloc de chaque sorte, rempli */
    const filled = k => ({id: 'c_' + k, kind: k, title: '', icon: '', ...({
        recipe: {from: 'Le cahier de Marie, Tulle', who: P(ID.marie, 'Marie LACOMBE'), whot: '', serves: '6', time: '1 h', story: 'Le dimanche.', url: 'https://recettes.example.org/clafoutis', ings: [{id: 'i1', t: '500 g de cerises'}, {id: 'i2', t: '3 œufs'}], steps: [{id: 's1', t: 'Beurrer le plat.'}], mid: ID.m2, f: 'tarte.png'},
        heirloom: {desc: 'Une montre à gousset en argent.', now: 'Chez Louis MAZAUD', story: 'Offerte au mariage de 1830.', owners: [{id: 'o1', n: 'Léonard MAZAUD', pid: ID.leon, from: '1800', to: '1830', note: ''}, {id: 'o2', n: 'Pierre MAZAUD', pid: ID.pierre, from: '1830', to: '1870', note: ''}], imgs: []},
        letter: {mid: ID.m1, f: 'lettre1916.png', tx: 'Ma chère Marie,\nTout va bien au moulin.', from: {n: 'Pierre MAZAUD', pid: ID.pierre}, to: {n: 'Marie LACOMBE', pid: ID.marie}, d: '12 mars 1916', pn: 'Tulle', pl: ID.tulle, doc: {k: 'media', id: ID.m1, n: 'Lettre de 1916'}, note: ''},
        keyfig: {mode: 'person', p: pierre, pl: 0, pn: '', hide: [], own: [{id: 'k1', n: 'lettres gardées', v: '12', url: 'javascript:alert(1)', note: 'le carton du grenier'}]},
        ftree: {p: pierre, up: 2, down: 1},
        worldtl: {p: pierre, local: false, life: true},
        fmap: {p: pierre, all: false, line: false},
        fnote: {notes: [{id: 'n1', t: 'AD Corrèze, 4 E 1, acte de 1806.', url: 'https://archives.example.org/4E1'}]},
        didyk: {t: 'Le moulin MAZAUD a tourné jusqu’en 1950.', src: 'Récit de Louis MAZAUD', url: 'https://moulins.example.org/tulle', ico: '💡'},
        avmedia: {mid: ID.m3, f: 'chanson.mp3', mt: 'audio', url: 'https://videos.example.org/watch/1', tx: 'Au clair de la lune…', cap: 'Marie chante'},
    })[k]});

    /* ═════════ 1. serveur ═════════ */
    await t('serveur : 10 sortes gardées dans une fiche, 8 dans une enquête (🍲 💡 refusés) ; liens http(s) seulement', async () => {
        const l = ALL.map(filled);
        const out = JSON.parse(php(String.raw`$l = json_decode(base64_decode('${b64(l)}'), true);
$e = array_map(fn($c) => $c['kind'], enqp_custom_clean($pdo, $l, 'enquete')); $f = []; $kf = null;
foreach ($l as $c) { $r = ['media' => [], 'place' => []]; $x = enqp_custom_one(null, $c, false, $r, 'fiche'); if ($x) { $f[] = $x['kind']; if ($x['kind'] === 'keyfig') { $kf = $x; } } }
echo json_encode(['e' => $e, 'f' => $f, 'kf' => $kf], JSON_UNESCAPED_UNICODE);`));
        for (const k of ALL) assert.ok(out.f.includes(k), `fiche garde ${k}`);
        for (const k of ENQ) assert.ok(out.e.includes(k), `enquête garde ${k}`);
        for (const k of FICHE_ONLY) assert.ok(!out.e.includes(k), `enquête refuse ${k}`);
        assert.strictEqual(out.kf.own[0].url, '', 'javascript: refusé'); assert.strictEqual(out.kf.own[0].v, '12');
    });
    await t('serveur : 🔢 64 ans et 1 enfant (chacun avec sa source) ; 🌳 Léonard au-dessus, Louis en dessous ; 🌍 sa vie ; 🗺 ses lieux', async () => {
        const r = JSON.parse(php(String.raw`echo json_encode(['n' => fp_get($pdo, 'kfnums', ['pid' => ${ID.pierre}]), 'pl' => fp_get($pdo, 'kfnums', ['pl' => ${ID.tulle}]), 't' => fp_get($pdo, 'kftree', ['pid' => ${ID.pierre}, 'up' => 2, 'down' => 1]), 'w' => fp_get($pdo, 'kfworld', ['pid' => ${ID.pierre}, 'local' => 0]), 'm' => fp_get($pdo, 'kfmap', ['pids' => '${ID.pierre},${ID.jean}'])], JSON_UNESCAPED_UNICODE);`));
        const fig = Object.fromEntries(r.n.figs.map(f => [f.k, f]));
        assert.strictEqual(Number(fig.age.v), 64, JSON.stringify(r.n.figs)); assert.strictEqual(Number(fig.children.v), 1);
        assert.ok(r.n.figs.every(f => f.src && Number(f.src.id) > 0 && f.how), 'chaque chiffre a sa source');
        assert.ok(Number(Object.fromEntries(r.pl.figs.map(f => [f.k, f.v])).births) >= 3, JSON.stringify(r.pl.figs));
        assert.strictEqual(r.t.anc['2'].n, 'Léonard MAZAUD'); assert.deepStrictEqual(r.t.desc.map(x => x.n), ['Louis MAZAUD']);
        assert.ok(!r.w.hidden && JSON.stringify(r.w).includes('1806'), JSON.stringify(r.w).slice(0, 300));
        assert.deepStrictEqual([...new Set(r.m.pts.map(x => x.pn))].sort(), ['Limoges', 'Tulle']);
        assert.doesNotMatch(JSON.stringify(r).replace(/Jean DURAND/g, (m) => m), /Anne VALOMBRE/);
    });
    await t('serveur : en consultation, vivants et confidentiels masqués (chiffres, arbre, carte, blocs)', async () => {
        kioskOn(true);
        try {
            const l = [{...filled('keyfig'), p: P(ID.jean, 'Jean DURAND')}, {...filled('ftree'), id: 'c_t2', p: P(ID.anne, 'Anne VALOMBRE')}, {...filled('recipe'), who: P(ID.jean, 'Jean DURAND')}, {...filled('heirloom'), owners: [{id: 'o1', n: 'Jean DURAND', pid: ID.jean, from: '1990', to: '', note: ''}]}, {...filled('letter'), to: {n: 'Anne VALOMBRE', pid: ID.anne}}];
            const r = JSON.parse(php(String.raw`$l = json_decode(base64_decode('${b64(l)}'), true); $c = [];
foreach ($l as $x) { $rf = ['media' => [], 'place' => []]; $y = enqp_custom_one(null, $x, false, $rf, 'fiche'); if ($y) { $c[] = $y; } }
echo json_encode(['c' => enqp_custom_kiosk($pdo, $c), 'n' => fp_get($pdo, 'kfnums', ['pid' => ${ID.jean}]), 't' => fp_get($pdo, 'kftree', ['pid' => ${ID.anne}, 'up' => 1, 'down' => 1]), 'm' => fp_get($pdo, 'kfmap', ['pids' => '${ID.pierre},${ID.jean},${ID.anne}'])], JSON_UNESCAPED_UNICODE);`));
            assert.doesNotMatch(JSON.stringify(r), /Jean DURAND|Anne VALOMBRE/, JSON.stringify(r).slice(0, 400));
            assert.ok(r.n.hidden && r.t.hidden, 'chiffres et arbre cachés'); assert.strictEqual(r.m.hidden, 2); assert.ok(r.m.pts.length >= 2);
        } finally { kioskOn(false); }
    });
    await t('serveur : 🖨 mise en page et 📕 page de garde nettoyées, gardées quand on n’en parle pas', async () => {
        const r = JSON.parse(php(String.raw`$s = save_topic_sheet($pdo, ['title' => 'Essai MAZAUD', 'blocks' => [], 'print' => ['paper' => 'Lettre', 'orientation' => 'x', 'margin' => 99, 'head' => 'Famille MAZAUD', 'nums' => false], 'garde' => ['on' => true, 'title' => 'Les MAZAUD', 'style' => 'baroque', 'color' => 'red', 'mid' => ${ID.m2}]]);
$id = (int) ($s['id'] ?? 0); save_topic_sheet($pdo, ['id' => $id, 'title' => 'Essai MAZAUD', 'blocks' => []]); echo json_encode(topic_sheet_detail($pdo, $id), JSON_UNESCAPED_UNICODE);`));
        assert.deepStrictEqual(r.print, {paper: 'Lettre', orientation: 'portrait', margin: 40, head: 'Famille MAZAUD', foot: '', nums: false});
        assert.strictEqual(r.garde.on, true); assert.strictEqual(r.garde.style, 'classique'); assert.strictEqual(r.garde.f, 'tarte.png'); assert.ok(!('color' in r.garde), 'couleur invalide refusée');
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
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|MEDIA_ERR|NotSupportedError/.test(m.text())) consoleErrs.push(m.text().slice(0, 300)); });
        const ready = () => p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.fichesPlus && window.LCNDA_EXT?.fichesPlus2 && window.LCNDA_EXT?.fichesInternals && window.LCNDA_EXT?.blocsCommuns?.KINDS?.recipe && window.LCNDA_PARTS?.renderInvestigations, null, {timeout: 30000});
        try { await p.goto(base); } catch (_) { await p.goto(base); }
        await ready();
        await p.evaluate(() => { try { localStorage.removeItem('genealogie-fiches-impression'); } catch (_) {} });
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const post = (a, b) => p.evaluate(async ([x, y]) => { try { const r = await window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}); return r.result ?? r; } catch (e) { return {error: e.message}; } }, [a, b]);
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; d.close(); })).then(() => sleep(200));
        const settled = () => p.waitForFunction(() => !document.querySelector('#workspace [data-enq-k-load], #workspace [data-kf-load]'), null, {timeout: 20000});
        const toastUndo = async re => { await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re); await sleep(900); };
        const until = async (fn, msg) => { for (let i = 0; i < 75; i++) { if (await fn()) return; await sleep(200); } throw new Error('attendu : ' + msg); };
        const inBlk = (ref, sel) => `#workspace [data-enq-cbody="${ref}"] ${sel}`;
        const fit390 = async sel => p.evaluate(s => ({page: document.documentElement.scrollWidth, out: [...document.querySelectorAll(s)].flatMap(b => [b, ...b.querySelectorAll('*')]).filter(e => { const x = e.getBoundingClientRect(); return x.width && x.right > window.innerWidth + 2 && !e.closest('svg, .kf-tree-scroll, .enq-k-scroll, .enq-map, table, details:not([open]) > :not(summary), [hidden]'); }).slice(0, 4).map(e => e.className + ' ' + Math.round(e.getBoundingClientRect().right))}), sel);
        const sheet = await post('save_topic_sheet', {title: 'Les MAZAUD de Tulle', subtitle: 'Un moulin en Corrèze', icon: '🏘', color: '', blocks: [{id: 'b_t', type: 'text', title: 'En bref', width: '12', text: 'Le moulin[^1] de Tulle.'}, {id: 'b_p', type: 'people', title: 'La famille', width: '12', ids: [ID.pierre]}]});
        const SID = Number(sheet.id);
        const detail = id => api('topic_sheet', {id});
        const kits = async id => ((await detail(id)).blocks || []).filter(b => b.type === 'kit');
        const kitOf = async k => (await kits(SID)).find(b => b.kit.kind === k)?.kit;
        const openSheet = async (id, editing = false) => { await closeDialogs(); await p.evaluate(i => { const A = window.LCNDA_APP; A.state.ficheId = i; A.setModule('fiches'); }, id); await p.waitForSelector('#workspace .h-fi-grid', {timeout: 20000});
            if (editing !== await p.evaluate(() => !!document.querySelector('#workspace .h-fi.is-editing'))) { await p.click('[data-fi-mode]'); await p.waitForSelector(editing ? '.h-fi.is-editing' : '.h-fi:not(.is-editing)'); } await sleep(300); };
        const openAdd = async () => { await openSheet(SID, true); await p.click('[data-fi-add]'); await p.waitForSelector('dialog[open] [data-blk-lib-q]'); };
        const more = async sel => { await p.evaluate(s => { const b = document.querySelector('#workspace ' + s); if (!b) throw new Error('pas de bouton ' + s); b.closest('details')?.setAttribute('open', ''); b.click(); }, sel); };

        /* ═════════ 2. Fiche : les blocs ═════════ */
        await t('Fiche : les 10 sortes sont proposées et s’ajoutent depuis la bibliothèque ; ↶ retire la dernière', async () => {
            await openAdd();
            const all = await p.evaluate(() => [...document.querySelectorAll('dialog[open] input[name=kind]')].map(x => x.value));
            for (const k of ALL) assert.ok(all.includes('kit:' + k), `« ${k} » proposé dans une fiche`);
            await closeDialogs();
            for (const k of ALL) {
                await openAdd(); await p.evaluate(x => { const i = document.querySelector(`dialog[open] input[name=kind][value="kit:${x}"]`); i.closest('details').open = true; i.checked = true; }, k);
                await p.click('dialog[open] .modal-actions [type=submit]'); await p.waitForFunction(() => !document.querySelector('dialog[open] [data-blk-lib-q]'));
                await until(async () => (await kits(SID)).some(b => b.kit.kind === k), `« ${k} » ajouté`);
            }
            assert.deepStrictEqual((await kits(SID)).map(b => b.kit.kind).sort(), [...ALL].sort());
            await toastUndo('ajouté|Bloc'); await until(async () => !(await kits(SID)).some(b => b.kit.kind === ALL[ALL.length - 1]), '↶');
            await openSheet(SID); await settled();
            const txt = await p.textContent('#workspace .h-fi-grid');
            assert.doesNotMatch(txt, /Personne #|fiche n°/i, 'jamais un numéro à la place d’un nom');
            assert.match(txt, /Pierre MAZAUD/, 'la personne de la fiche par défaut, nommée');
        });
        const fiKits = ALL.map(filled);
        const putAll = () => post('save_topic_sheet', {id: SID, title: 'Les MAZAUD de Tulle', subtitle: 'Un moulin en Corrèze', icon: '🏘', color: '', blocks: [{id: 'b_t', type: 'text', title: 'En bref', width: '12', text: 'Le moulin[^1] de Tulle.'}, {id: 'b_p', type: 'people', title: 'La famille', width: '12', ids: [ID.pierre, ID.jean]}, ...fiKits.map((c, i) => ({id: 'b_' + i, type: 'kit', title: '', width: '12', kit: c}))]});
        await putAll();
        await t('Fiche : les blocs remplis se dessinent (recette, objet, lettre, chiffres ↗, arbre, chronologie, carte, notes, anecdote, son)', async () => {
            await openSheet(SID); await settled();
            const r = await p.evaluate(ids => Object.fromEntries(ids.map(id => [id.slice(2), document.querySelector(`#workspace [data-enq-cbody="${id}"]`)?.textContent || null])), fiKits.map(c => c.id));
            for (const k of ALL) { assert.ok(r[k] !== null, `${k} dessiné`); assert.doesNotMatch(r[k], /Chargement…/, k); }
            assert.match(r.recipe, /500 g de cerises/); assert.match(r.recipe, /Marie LACOMBE/); assert.match(r.heirloom, /Léonard MAZAUD/); assert.match(r.heirloom, /Chez Louis MAZAUD/);
            assert.match(r.letter, /Tout va bien au moulin/); assert.match(r.letter, /12 mars 1916/); assert.match(r.keyfig, /64/); assert.match(r.keyfig, /lettres gardées/);
            assert.match(r.ftree, /Léonard MAZAUD/); assert.match(r.ftree, /Louis MAZAUD/); assert.match(r.worldtl, /1806/); assert.match(r.fmap, /Tulle/); assert.match(r.fmap, /Limoges/);
            assert.match(r.fnote, /AD Corrèze/); assert.match(r.didyk, /jusqu’en 1950/); assert.match(r.avmedia, /Au clair de la lune/);
            const n = await p.evaluate(() => ({src: document.querySelectorAll('#workspace [data-enq-cbody="c_keyfig"] .kf-fig button[title^="D’où vient"]').length, figs: document.querySelectorAll('#workspace [data-enq-cbody="c_keyfig"] .kf-fig[data-kf-fig]').length,
                ext: [...document.querySelectorAll('#workspace [data-enq-cbody="c_avmedia"] a[href^="https://"], #workspace [data-enq-cbody="c_didyk"] a[href^="https://"]')].map(a => a.textContent), audio: !!document.querySelector('#workspace [data-enq-cbody="c_avmedia"] audio'), map: !!document.querySelector('#workspace [data-enq-cbody="c_fmap"] .enq-map .enq-map-pin')}));
            assert.ok(n.figs >= 2 && n.src === n.figs, '↗ sur chaque chiffre'); assert.ok(n.ext.length >= 2 && n.ext.every(x => /↗/.test(x)), 'les liens d’Internet : ↗ ' + n.ext); assert.ok(n.audio, 'le son'); assert.ok(n.map, 'la carte');
            assert.strictEqual(online.filter(u => /videos\.example|moulins\.example/.test(u)).length, 0, 'rien de chargé depuis Internet');
        });
        await t('Fiche : ¹ un renvoi [^1] dans un texte mène à la note 1', async () => {
            await openSheet(SID); await settled();
            await p.click('#workspace sup.kf-ref a[data-kf-ref="1"]');
            await p.waitForSelector('#workspace li[data-kf-fn="1"].is-flash', {timeout: 3000});
        });
        /** un geste, puis « ↶ Annuler » le défait */
        const gesture = async (name, act, done, undone, toastRe) => {
            await openSheet(SID); await settled();
            await act(); await until(done, name + ' : enregistré');
            await toastUndo(toastRe); await until(undone, name + ' : ↶');
        };
        const submitKf = async (fill) => { await p.waitForSelector('dialog.kf-dlg[open]'); await p.evaluate(fill); await p.click('dialog.kf-dlg[open] [type=submit]'); };
        await t('Fiche : chaque sorte se remplit d’un geste, et « ↶ Annuler » le défait', async () => {
            await gesture('🍲 ingrédient', async () => { await p.fill(inBlk('c_recipe', 'form[data-kf-addline="ings"] [name=t]'), '1 verre de lait'); await p.press(inBlk('c_recipe', 'form[data-kf-addline="ings"] [name=t]'), 'Enter'); },
                async () => (await kitOf('recipe')).ings.length === 3, async () => (await kitOf('recipe')).ings.length === 2, 'Ligne ajoutée');
            await gesture('🏺 où il est', async () => { await p.click(inBlk('c_heirloom', '[data-kf-heir-set]')); await submitKf(() => { document.querySelector('dialog.kf-dlg[open] [name=now]').value = 'Chez Marie LACOMBE'; }); },
                async () => (await kitOf('heirloom')).now === 'Chez Marie LACOMBE', async () => (await kitOf('heirloom')).now === 'Chez Louis MAZAUD', 'Objet enregistré');
            await gesture('✉️ transcription', async () => { await p.click(inBlk('c_letter', '[data-kf-letter-tx]')); await submitKf(() => { document.querySelector('dialog.kf-dlg[open] [name=t]').value = 'Ma chère Marie, je rentre.'; }); },
                async () => (await kitOf('letter')).tx === 'Ma chère Marie, je rentre.', async () => /Tout va bien/.test((await kitOf('letter')).tx), 'Transcription');
            await gesture('🔢 un chiffre à moi', async () => { await p.click(inBlk('c_keyfig', '[data-kf-fig-own]')); await submitKf(() => { const d = document.querySelector('dialog.kf-dlg[open]'); d.querySelector('[name=v]').value = '3'; d.querySelector('[name=n]').value = 'moulins'; }); },
                async () => (await kitOf('keyfig')).own.length === 2, async () => (await kitOf('keyfig')).own.length === 1, 'Chiffre ajouté');
            await gesture('🌳 générations', async () => { await p.selectOption(inBlk('c_ftree', 'select[data-kf-gen="up"]'), '1'); },
                async () => (await kitOf('ftree')).up === 1, async () => (await kitOf('ftree')).up === 2, 'génération');
            await gesture('🌍 son lieu', async () => { await p.check(inBlk('c_worldtl', '[data-kf-wt="local"]')); },
                async () => (await kitOf('worldtl')).local === true, async () => (await kitOf('worldtl')).local === false, 'Chronologie réglée');
            await gesture('🗺 relier', async () => { await p.check(inBlk('c_fmap', '[data-kf-map-line]')); },
                async () => (await kitOf('fmap')).line === true, async () => (await kitOf('fmap')).line === false, 'Lieux');
            await gesture('¹ une note', async () => { await p.click(inBlk('c_fnote', '[data-kf-note-add]')); await submitKf(() => { document.querySelector('dialog.kf-dlg[open] [name=t]').value = 'Registre de Limoges, 1870.'; }); },
                async () => (await kitOf('fnote')).notes.length === 2, async () => (await kitOf('fnote')).notes.length === 1, 'Note');
            await gesture('💡 anecdote', async () => { await p.click(inBlk('c_didyk', '[data-kf-didyk]')); await submitKf(() => { document.querySelector('dialog.kf-dlg[open] [name=t]').value = 'Le moulin MAZAUD avait deux roues.'; }); },
                async () => /deux roues/.test((await kitOf('didyk')).t), async () => /1950/.test((await kitOf('didyk')).t), 'Anecdote enregistrée');
            await gesture('🎧 légende', async () => { await p.click(inBlk('c_avmedia', '[data-kf-av-cap]')); await submitKf(() => { document.querySelector('dialog.kf-dlg[open] [name=v]').value = 'Marie LACOMBE chante en 1930'; }); },
                async () => /1930/.test((await kitOf('avmedia')).cap), async () => (await kitOf('avmedia')).cap === 'Marie chante', 'Légende');
            assert.strictEqual(confirms, 0, 'jamais de confirm()');
        });
        await t('Fiche, consultation : lecture seule, vivants masqués, pas de « Mise en page » ni « Page de garde »', async () => {
            await post('save_topic_sheet', {id: SID, title: 'Les MAZAUD de Tulle', subtitle: 'Un moulin en Corrèze', icon: '🏘', color: '', blocks: [{id: 'b_t', type: 'text', title: 'En bref', width: '12', text: 'Le moulin[^1] de Tulle.'}, {id: 'b_p', type: 'people', title: 'La famille', width: '12', ids: [ID.pierre]},
                ...fiKits.map((c, i) => ({id: 'b_' + i, type: 'kit', title: '', width: '12', kit: c.kind === 'keyfig' ? {...c, p: P(ID.jean, 'Jean DURAND')} : c.kind === 'letter' ? {...c, to: {n: 'Anne VALOMBRE', pid: ID.anne}} : c}))]});
            kioskOn(true);
            try {
                await p.evaluate(() => document.body.classList.add('is-kiosk'));
                await openSheet(SID); await settled();
                const r = await p.evaluate(() => ({n: [...document.querySelectorAll('#workspace .h-fi-kit')].flatMap(b => [...b.querySelectorAll('input:not([disabled]), select:not([disabled]), textarea, form, .enq-k-tools, [data-kf-pick], [data-kf-del], [data-kf-edit]')]).length,
                    txt: document.querySelector('#workspace .h-fi-grid').textContent, set: !!document.querySelector('#workspace [data-fi-printset], #workspace [data-fi-garde]')}));
                assert.strictEqual(r.n, 0, 'rien à modifier'); assert.doesNotMatch(r.txt, /Jean DURAND|Anne VALOMBRE/); assert.ok(!r.set, 'pas de réglage en consultation');
                assert.match(r.txt, /Pierre MAZAUD/);
            } finally { kioskOn(false); await p.evaluate(() => document.body.classList.remove('is-kiosk')); }
            await putAll();
        });

        /* ═════════ 3. 🖨 mise en page, 📕 page de garde ═════════ */
        await t('🖨 Mise en page de la fiche : A5, marges, en-tête, pied, numéros, aussi par défaut ; ↶ remet tout (et le défaut)', async () => {
            await openSheet(SID); await more('[data-fi-printset]');
            await p.waitForSelector('dialog[open] [data-kf-pdlg]');
            await p.evaluate(() => { const d = document.querySelector('dialog[open]'), set = (n, v) => { const i = d.querySelector(`[name=${n}][value="${v}"]`); i.checked = true; i.dispatchEvent(new Event('change', {bubbles: true})); };
                set('which', 'own'); set('paper', 'A5'); set('orientation', 'portrait'); d.querySelector('[name=margin]').value = '15'; d.querySelector('[name=head]').value = 'Famille MAZAUD'; d.querySelector('[name=foot]').value = 'Tulle, 2026'; d.querySelector('[name=nums]').checked = true; d.querySelector('[name=asdef]').checked = true; });
            assert.strictEqual(await p.$('dialog[open] input[type=color]'), null);
            await p.click('dialog[open] .modal-actions [type=submit]');
            await until(async () => (await detail(SID)).print?.paper === 'A5', 'mise en page enregistrée');
            assert.deepStrictEqual((await detail(SID)).print, {paper: 'A5', orientation: 'portrait', margin: 15, head: 'Famille MAZAUD', foot: 'Tulle, 2026', nums: true});
            assert.strictEqual((await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-fiches-impression') || '{}'))).paper, 'A5', 'aussi par défaut');
            await toastUndo('Mise en page');
            await until(async () => !Object.keys((await detail(SID)).print || {}).length, '↶ la fiche reprend les Réglages');
            assert.strictEqual(await p.evaluate(() => localStorage.getItem('genealogie-fiches-impression')), null, '↶ le défaut remis');
        });
        await t('📕 Page de garde : titre, style, couleur (UI.colorField) ; à l’écran en haut de la fiche ; ↶ la retire', async () => {
            await openSheet(SID); await more('[data-fi-garde]');
            await p.waitForSelector('dialog[open] .kf-gdlg');
            const hasColor = await p.evaluate(() => !!document.querySelector('dialog[open] [data-kf-gcolor] .ui-color') && !document.querySelector('dialog[open] input[type=color]'));
            assert.ok(hasColor, 'la couleur par le sélecteur de l’app');
            await p.evaluate(() => { const d = document.querySelector('dialog[open]'); d.querySelector('[name=on]').checked = true; d.querySelector('[name=title]').value = 'La famille MAZAUD'; d.querySelector('[name=sub]').value = 'Meuniers à Tulle'; d.querySelector('[name=author]').value = 'Louis MAZAUD';
                const s = d.querySelector('[name=style][value=ancien]'); s.checked = true; const c = d.querySelector('[name=color]'); c.value = '#7a5a2a'; });
            await p.click('dialog[open] .modal-actions [type=submit]');
            await until(async () => (await detail(SID)).garde?.on === true, 'page de garde enregistrée');
            const g = (await detail(SID)).garde; assert.strictEqual(g.style, 'ancien'); assert.strictEqual(g.color, '#7a5a2a'); assert.strictEqual(g.title, 'La famille MAZAUD');
            await p.waitForSelector('#workspace .kf-garde.kf-g-ancien'); assert.match(await p.textContent('#workspace .kf-garde'), /Meuniers à Tulle/);
            await toastUndo('Page de garde');
            await until(async () => !(await detail(SID)).garde?.on, '↶ retirée');
            await p.waitForFunction(() => !document.querySelector('#workspace .kf-garde'));
        });
        await t('🖨 Imprimer : la page de garde d’abord, le format de la fiche, en-tête, pied et numéros ; chaque bloc imprimé', async () => {
            await post('save_topic_sheet', {id: SID, title: 'Les MAZAUD de Tulle', subtitle: 'Un moulin en Corrèze', icon: '🏘', color: '', blocks: (await detail(SID)).blocks, print: {paper: 'A5', orientation: 'portrait', margin: 14, head: 'Famille MAZAUD', foot: 'Tulle', nums: true}, garde: {on: true, title: 'La famille MAZAUD', sub: 'Meuniers', author: 'Louis MAZAUD', date: '2026', style: 'moderne', mid: ID.m2}});
            await openSheet(SID); await settled();
            await p.evaluate(() => { const UI = window.LCNDA_UI; window.__pdOrig = UI.openPrintDialog; UI.openPrintDialog = o => { window.__pd = {paper: o.paper, orientation: o.orientation, margin: o.margin, papers: o.papers, html: o.html({texts: true, people: true, screens: false, quotes: true, data: true, photos: true, paper: o.paper, pageMm: [148, 210]})}; return Promise.resolve(null); }; });
            try {
                await p.click('#workspace [data-fi-print]');
                await p.waitForFunction(() => window.__pd, null, {timeout: 15000});
                const pd = await p.evaluate(() => window.__pd);
                assert.strictEqual(pd.paper, 'A5'); assert.strictEqual(pd.margin, 14); assert.ok(pd.papers.includes('Lettre'));
                assert.match(pd.html, /@top-center\{content:"Famille MAZAUD"/); assert.match(pd.html, /@bottom-left\{content:"Tulle"/); assert.match(pd.html, /counter\(page\)/); assert.match(pd.html, /@page:first/);
                const cover = pd.html.indexOf('kf-gp kf-g-moderne'), h1 = pd.html.indexOf('<h1>');
                assert.ok(cover > 0 && cover < h1, 'la page de garde en premier'); assert.match(pd.html, /tarte\.png/); assert.match(pd.html, /height:\d+mm/);
                for (const re of [/500 g de cerises/, /Léonard MAZAUD/, /Tout va bien au moulin/, /lettres gardées/, /Louis MAZAUD/, /AD Corrèze/, /jusqu’en 1950/, /Au clair de la lune/, /Limoges/]) assert.match(pd.html, re);
                assert.match(pd.html, /class="kf-ref"/, 'le renvoi ¹ imprimé');
                assert.doesNotMatch(pd.html, /data-kf-del|data-kf-pick|<form/, 'aucun bouton de modification imprimé');
            } finally { await p.evaluate(() => { window.LCNDA_UI.openPrintDialog = window.__pdOrig; delete window.__pd; }); }
            // la vraie fenêtre, en Lettre : elle s'ouvre sans erreur
            await post('save_topic_sheet', {id: SID, title: 'Les MAZAUD de Tulle', subtitle: 'Un moulin en Corrèze', icon: '🏘', color: '', blocks: (await detail(SID)).blocks, print: {paper: 'Lettre', orientation: 'landscape', margin: 10, head: '', foot: '', nums: false}});
            await openSheet(SID); await settled(); await p.click('#workspace [data-fi-print]');
            await p.waitForSelector('dialog.k-print[open]', {timeout: 15000});
            assert.ok(await p.$('dialog.k-print[open] [data-k-paper="Lettre"]'), 'le format Lettre proposé');
            await sleep(1200); await closeDialogs();
        });
        await t('Réglages → « 📒 Fiches : impression » : la mise en page par défaut se règle, ↶ la remet ; gardée sous « genealogie-* »', async () => {
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'fiches_prefs'; A.setModule('maintenance'); });
            await p.waitForSelector('#workspace [data-kf-prefs] [data-kf-pf]', {timeout: 15000});
            const before = await p.evaluate(() => localStorage.getItem('genealogie-fiches-impression')); // ce qu'il y avait (peut-être relu de la base)
            await p.fill('#workspace [data-kf-pf] [name=margin]', '20'); await p.dispatchEvent('#workspace [data-kf-pf] [name=margin]', 'change');
            await until(async () => (await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-fiches-impression') || '{}'))).margin === 20, 'défaut enregistré');
            assert.ok(await p.$('#workspace [data-kf-prefs] .ui-presets'), '💾 Réglages enregistrés');
            await toastUndo('Mise en page des fiches');
            await until(async () => (await p.evaluate(() => localStorage.getItem('genealogie-fiches-impression'))) === before, '↶ remis comme avant : ' + before + ' → ' + await p.evaluate(() => localStorage.getItem('genealogie-fiches-impression') + ' | ' + [...document.querySelectorAll('.ui-toast')].map(x => x.textContent).join(' / ')));
            assert.ok(await p.evaluate(() => (window.LCNDA_APP.defaultMaintenanceTabs || []).some(x => x[0] === 'fiches_prefs')), 'l’onglet est dans les Réglages');
        });

        /* ═════════ 4. modèles, enquête ═════════ */
        const TPL = {'Recettes de famille': ['recipe', 'didyk'], 'Objet transmis': ['heirloom', 'fnote'], 'Correspondance': ['letter', 'fnote'], 'Portrait en chiffres': ['keyfig', 'ftree'], 'Une vie dans l’Histoire': ['worldtl', 'fmap', 'fnote'], 'Lieu de famille': ['keyfig', 'fmap', 'didyk'], 'Album sonore': ['avmedia', 'fnote'], 'Livret imprimé': ['ftree', 'pbreak', 'keyfig', 'worldtl', 'fnote']};
        await t('Les 8 modèles sont proposés et créent leurs blocs ; « Livret imprimé » : A5, numéros, page de garde', async () => {
            for (const [name, kinds] of Object.entries(TPL)) {
                await closeDialogs(); await p.evaluate(() => { const A = window.LCNDA_APP; A.state.ficheId = 0; A.setModule('fiches'); });
                await p.waitForSelector('#workspace [data-fi-new]', {timeout: 15000}); await p.click('#workspace [data-fi-new]');
                await p.waitForSelector('dialog[open] .h-fi-tpls');
                const ok = await p.evaluate(n => { const l = [...document.querySelectorAll('dialog[open] .h-fi-tpl')].find(x => x.querySelector('strong')?.textContent.trim() === n); if (!l) return false; l.querySelector('input').checked = true; return true; }, name);
                assert.ok(ok, `modèle « ${name} » proposé`);
                await p.fill('dialog[open] [name=title]', `${name} — MAZAUD`); await p.click('dialog[open] .modal-actions [type=submit]');
                await p.waitForFunction(n => window.LCNDA_APP.state.ficheId && document.querySelector('#workspace .h-fi-grid') && document.querySelector('#workspace')?.textContent.includes(n), `${name} — MAZAUD`, {timeout: 15000});
                const d = await detail(await p.evaluate(() => window.LCNDA_APP.state.ficheId));
                const ks = d.blocks.filter(b => b.type === 'kit').map(b => b.kit.kind);
                for (const k of kinds) assert.ok(ks.includes(k), `« ${name} » a un bloc ${k} : ${ks}`);
                if (name === 'Livret imprimé') { assert.strictEqual(d.print.paper, 'A5'); assert.strictEqual(d.print.nums, true); assert.strictEqual(d.garde.on, true); await p.waitForSelector('#workspace .kf-garde'); }
                if (name === 'Lieu de famille') assert.strictEqual(d.blocks.find(b => b.kit?.kind === 'keyfig').kit.mode, 'place');
            }
            assert.strictEqual(errs.length, 0, errs.join('\n'));
        });
        await t('Enquête : les 8 sortes partagées sont proposées (🍲 💡 non) et s’ajoutent', async () => {
            await closeDialogs();
            await p.evaluate(i => { const A = window.LCNDA_APP; A.state.enquetesTab = 'enquetes'; A.state.currentInvestigationId = i; A.state.investigationFolderId = 0; A.setModule('enquetes'); }, ID.inv);
            await p.waitForSelector('.investigation-detail [data-enq-grid]', {timeout: 30000}); await sleep(500);
            if (!(await p.$('.investigation-detail.enq-editing'))) { await p.click('.enq-meta-bar [data-enq-org]'); await p.waitForSelector('.investigation-detail.enq-editing'); }
            await p.click('.enq-orgbar [data-enq-add]'); await p.waitForSelector('dialog.enq-lib[open] [data-blk-lib-q]');
            const x = await p.evaluate(() => [...document.querySelectorAll('dialog.enq-lib[open] [data-enq-lib-xkind]')].map(b => b.dataset.enqLibXkind));
            for (const k of ENQ) assert.ok(x.includes(k), `« ${k} » proposé dans l’enquête`);
            for (const k of FICHE_ONLY) assert.ok(!x.includes(k), `« ${k} » pas dans l’enquête`);
            await p.click('dialog.enq-lib [data-enq-lib-xkind="keyfig"]');
            const cust = async () => ((await api('enquetes_plus', {op: 'detail', id: ID.inv})).extras.perso || {}).custom || [];
            await until(async () => (await cust()).some(c => c.kind === 'keyfig'), '🔢 ajouté');
            await p.waitForFunction(() => /64/.test(document.querySelector('.investigation-detail .kf-figs')?.textContent || ''), null, {timeout: 15000});
            assert.match(await p.textContent('.investigation-detail .kf-who'), /Pierre MAZAUD/, 'la personne de l’enquête');
        });

        /* ═════════ 5. 390 px sombre, console ═════════ */
        await t('390 px sombre : rien ne dépasse (blocs, page de garde, Réglages)', async () => {
            await p.setViewportSize({width: 390, height: 860}); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            await post('save_topic_sheet', {id: SID, title: 'Les MAZAUD de Tulle', subtitle: 'Un moulin en Corrèze', icon: '🏘', color: '', blocks: (await detail(SID)).blocks, garde: {on: true, title: 'La famille MAZAUD de Tulle et de Limoges', sub: 'Meuniers', author: 'Louis MAZAUD', style: 'moderne', mid: ID.m2}});
            await openSheet(SID); await settled();
            let r = await fit390('#workspace .h-fi-kit, #workspace .kf-garde');
            assert.ok(r.page <= 392, `la page ${r.page}px`); assert.deepStrictEqual(r.out, []);
            const dark = await p.evaluate(() => getComputedStyle(document.querySelector('#workspace .kf-fig')).backgroundColor);
            assert.notStrictEqual(dark, 'rgb(255, 255, 255)', 'les chiffres en sombre');
            await openSheet(SID, true); await settled();
            r = await fit390('#workspace .h-fi-kit'); assert.ok(r.page <= 392, `en organisation ${r.page}px`); assert.deepStrictEqual(r.out, []);
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'fiches_prefs'; A.setModule('maintenance'); });
            await p.waitForSelector('#workspace [data-kf-prefs]'); r = await fit390('#workspace [data-kf-prefs]');
            assert.ok(r.page <= 392, `Réglages ${r.page}px`); assert.deepStrictEqual(r.out, []);
            await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await p.setViewportSize({width: 1440, height: 900});
        });
        await t('aucune erreur JavaScript ni dans la console, aucune fenêtre de confirmation', async () => { assert.deepStrictEqual(errs, []); assert.deepStrictEqual(consoleErrs, []); assert.strictEqual(confirms, 0); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
    console.log(fails ? `${fails} échec(s), ${passes} réussi(s)` : `tout est bon (${passes})`); process.exit(fails ? 1 : 0);
})();
