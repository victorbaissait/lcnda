#!/usr/bin/env node
/* 🧩 Modèles de l'Éditeur de blocs, 3e série (assets/js/heritage-modeles-blocs.js) et leurs pièces (assets/js/heritage-blocs-modeles-3.js ;
 *  serveur : lib/blocs_modeles3.php, CUSTOM_AUTO_CALCS de lib/heritage_more.php).
 *  1. Serveur : 🔢 photo numérotée et 📏 âges et durées gardées dans une enquête, une fiche, un bloc composé ; bornes ; nom de fichier relu ;
 *     consultation : le vivant masqué (même son nom écrit), l'image privée retirée ; les champs 🤖 « gaps » et « total » acceptés.
 *  2. Éditeur de blocs : les 12 nouveaux modèles dans leur famille (icône, titre, une ligne) ; la recherche trouve les 18 idées
 *     (y compris les 6 qui existaient déjà) ; chaque modèle (nouveau ou amélioré) donne un bloc enregistré sans morceau perdu.
 *  3. Personnes : un bloc rempli pour chaque modèle, sur la fiche, après rechargement ; 📏 âges calculés depuis la naissance ; ➕ total.
 *  4. Fiche et enquête : un bloc posé pour chaque modèle, rempli, rechargé ; 🔢 un clic sur la photo pose un numéro (menu de choix standard),
 *     × puis ↶, 📍 déplacer ; 📏 point de départ repris de la fiche et âge calculé ; consultation en lecture seule ; 390 px clair et sombre.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.   node tests/test-modeles-blocs-3.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const zlib = require('zlib');
const {spawn, spawnSync} = require('child_process');
let chromium; try { ({chromium} = require('playwright')); } catch (_) { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); }
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
let fails = 0;
const t = async (name, fn) => { if (process.env.M3_ONLY && !new RegExp(process.env.M3_ONLY).test(name)) return; try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
/** une vraie image (400 × 300, grise) pour cliquer dessus */
function png(w, h) {
    const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
    const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const chunk = (type, data) => { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
    const hd = Buffer.alloc(13); hd.writeUInt32BE(w, 0); hd.writeUInt32BE(h, 4); hd[8] = 8; hd[9] = 2;
    const raw = Buffer.alloc((w * 3 + 1) * h, 0x99); for (let y = 0; y < h; y++) raw[y * (w * 3 + 1)] = 0;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
/** les 12 nouveaux modèles et leur famille ; les 4 améliorés (idées qui existaient déjà) */
const NEW = {lecture_acte: 'actes', inventaire: 'actes', contrat_mariage: 'actes', recensement_famille: 'famille', maison_proprietaires: 'famille', voisins: 'famille',
    metier_detail: 'vie', maladie: 'vie', objet_famille: 'souvenirs', photo_groupe: 'souvenirs', question: 'outils', calcul: 'outils'};
const IMPROVED = ['succession', 'service_militaire', 'emigration', 'correspondance'];
/** les 18 idées : ce qu'on tape, les cases cochées, la carte qui doit sortir */
const IDEAS = [['fiche de lecture acte', ['person'], '[data-model-id="lecture_acte"]'], ['inventaire', ['person'], '[data-model-id="inventaire"]'], ['contrat de mariage', ['person'], '[data-model-id="contrat_mariage"]'],
    ['succession', ['person'], '[data-model-id="succession"]'], ['recensement famille', ['enquete'], '[data-model-id="recensement_famille"]'], ['parcours militaire', ['person'], '[data-model-id="service_militaire"]'],
    ['emigration', ['person'], '[data-model-id="emigration"]'], ['maison proprietaires', ['fiche'], '[data-model-id="maison_proprietaires"]'], ['metier en detail', ['person'], '[data-model-id="metier_detail"]'],
    ['maladie cause de deces', ['person'], '[data-model-id="maladie"]'], ['parrains marraines', ['person'], '[data-h-tpl-bpp="parrainages"]'], ['voisins', ['person'], '[data-model-id="voisins"]'],
    ['objet de famille', ['person'], '[data-model-id="objet_famille"]'], ['recette', ['person'], '[data-h-tpl-bpp="recettes"]'], ['carte postale', ['person'], '[data-model-id="correspondance"]'],
    ['photo de groupe', ['person'], '[data-model-id="photo_groupe"]'], ['bloc question', ['person'], '[data-model-id="question"]'], ['bloc calcul', ['person'], '[data-model-id="calcul"]']];

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-m3-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    fs.writeFileSync(path.join(tmp, 'media', 'groupe.png'), png(400, 300)); fs.writeFileSync(path.join(tmp, 'media', 'prive.png'), png(40, 30));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/enquetes_plus.php'; require_once 'lib/topic_sheets.php'; require_once 'lib/heritage_more.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env, maxBuffer: 64 << 20}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$per = function ($f, $l, $g, $st = 'deceased', $priv = 0) use ($pdo) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,?)")->execute([$f, $l, $g, $st, $priv]); return (int) $pdo->lastInsertId(); };
$ids = ['pierre' => $per('Pierre', 'MAZAUD', 'male'), 'marie' => $per('Marie', 'LACOMBE', 'female'), 'jean' => $per('Jean', 'DURAND', 'male', 'living'), 'anne' => $per('Anne', 'VALOMBRE', 'female', 'deceased', 1)];
$pdo->exec("INSERT INTO places(name,country,latitude,longitude) VALUES('Tulle','France',45.267,1.771)"); $ids['tulle'] = (int) $pdo->lastInsertId();
$pdo->exec("INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES('person',{$ids['pierre']},{$t('BIRT')},'12 mars 1850',1850,{$ids['tulle']})");
$pdo->prepare("INSERT INTO media(title,filename,media_type) VALUES('Noce MAZAUD – LACOMBE','groupe.png','image')")->execute(); $ids['media'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO media(title,filename,media_type) VALUES('Photo de Jean','prive.png','image')")->execute(); $ids['priv'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(?,?,?)")->execute([$ids['priv'], 'person', $ids['jean']]);
$pdo->prepare("INSERT INTO investigations(person_id,title,status) VALUES(?,?,'open')")->execute([$ids['pierre'], 'La vie de Pierre MAZAUD']); $ids['inv'] = (int) $pdo->lastInsertId();
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };
    const b64 = x => Buffer.from(JSON.stringify(x)).toString('base64');
    const PN = (extra = {}) => ({id: 'c_pn', kind: 'photonum', title: '', icon: '', mid: ID.media, f: 'faux.png', src: 'Noce, Tulle, 1912',
        dots: [{id: 'd1', x: 140, y: -5, p: {id: ID.marie, n: 'Marie LACOMBE'}, who: '', note: 'au 1er rang'}, {id: 'd2', x: 50, y: 50, p: {id: ID.jean, n: 'Jean DURAND'}, who: '', note: ''},
            {id: 'd3', x: 60, y: 40, p: {id: ID.jean, n: 'Jean DURAND'}, who: 'Jean, le cousin', note: ''}, {id: 'd4', x: 'zz', y: 10, p: {id: ID.anne, n: 'Anne VALOMBRE'}}], ...extra});
    const DC = () => ({id: 'c_dc', kind: 'dcalc', title: '', icon: '', ref: {t: 'Naissance', d: '12 mars 1850', p: {id: ID.pierre, n: 'Pierre MAZAUD'}},
        rows: [{id: 'r1', t: 'Mariage', d: '3 mai 1875', p: {id: ID.marie, n: 'Marie LACOMBE'}, note: ''}, {id: 'r2', t: '', d: '', note: ''}, {id: 'r3', t: 'Départ', d: '1880', p: {id: ID.jean, n: 'Jean DURAND'}, note: ''}]});

    /* ═════════ 1. serveur ═════════ */
    await t('serveur : 🔢 et 📏 gardés dans une enquête, une fiche et un bloc composé ; bornes (0–100 %, lignes vides) ; le nom de fichier relu dans la base', async () => {
        const all = [PN(), DC(), {id: 'c_cmp', kind: 'compose', title: 'Suite', icon: '', parts: [{...PN(), id: 'p1'}, {...DC(), id: 'p2'}]}];
        const out = JSON.parse(php(String.raw`$l = json_decode(base64_decode('${b64(all)}'), true);
$e = enqp_custom_clean($pdo, $l, 'enquete'); $f = [];
foreach ($l as $c) { $b = topic_clean_block(['type' => 'kit', 'title' => '', 'kit' => $c]); if ($b) { $f[] = $b['kit']['kind']; } }
echo json_encode(['e' => $e, 'f' => $f], JSON_UNESCAPED_UNICODE);`));
        const by = Object.fromEntries(out.e.map(c => [c.id, c]));
        assert.deepStrictEqual(out.f, ['photonum', 'dcalc', 'compose'], 'la fiche les garde');
        assert.deepStrictEqual(by.c_cmp.parts.map(x => x.kind), ['photonum', 'dcalc'], 'morceaux d’un bloc composé');
        const pn = by.c_pn;
        assert.strictEqual(pn.f, 'groupe.png', 'le nom de fichier vient de la base');
        assert.deepStrictEqual(pn.dots.map(d => [d.x, d.y]), [[100, 0], [50, 50], [60, 40], [50, 10]], 'positions bornées à 0–100 % (illisible : au milieu)');
        assert.deepStrictEqual(pn.dots[0].p, {id: ID.marie, n: 'Marie LACOMBE'});
        assert.deepStrictEqual(by.c_dc.rows.map(r => r.t), ['Mariage', 'Départ'], 'ligne vide retirée');
        assert.strictEqual(by.c_dc.ref.d, '12 mars 1850');
    });
    await t('serveur : consultation — le vivant masqué (même son nom écrit à la main), la fiche confidentielle aussi, l’image privée retirée', async () => {
        kioskOn(true);
        try {
            const l = [PN(), DC(), PN({id: 'c_pv', mid: ID.priv})];
            const out = JSON.parse(php(String.raw`$l = enqp_custom_clean($pdo, json_decode(base64_decode('${b64(l)}'), true), 'enquete'); echo json_encode(enqp_custom_kiosk($pdo, $l), JSON_UNESCAPED_UNICODE);`));
            const s = JSON.stringify(out);
            assert.doesNotMatch(s, /Jean DURAND|Jean, le cousin|Anne VALOMBRE/, s.slice(0, 800));
            assert.match(s, /Marie LACOMBE/, 'les morts restent'); assert.match(s, /Pierre MAZAUD/);
            const pv = out.find(c => c.id === 'c_pv'); assert.deepStrictEqual([pv.mid, pv.f, pv.dots.length], [0, '', 0], 'image privée retirée');
            const fiche = JSON.parse(php(String.raw`$b = array_map(fn($c) => topic_clean_block(['type' => 'kit', 'kit' => $c]), json_decode(base64_decode('${b64(l)}'), true)); $b = topic_kits_fix($pdo, $b); echo json_encode(topic_kits_kiosk($pdo, $b), JSON_UNESCAPED_UNICODE);`));
            assert.doesNotMatch(JSON.stringify(fiche), /Jean DURAND|Anne VALOMBRE/, 'pareil dans une fiche');
        } finally { kioskOn(false); }
    });
    await t('serveur : les champs 🤖 « gaps » (âges et écarts) et « total » (total des nombres) sont acceptés dans un bloc', async () => {
        const out = JSON.parse(php(String.raw`$r = save_custom_block_def($pdo, ['name' => 'Calcul des LACOMBE', 'icon' => '🧮', 'fields' => [['type' => 'date', 'label' => 'Date'], ['type' => 'number', 'label' => 'Valeur'], ['type' => 'auto', 'label' => 'Écarts', 'calc' => 'gaps'], ['type' => 'auto', 'label' => 'Total', 'calc' => 'total'], ['type' => 'auto', 'label' => 'Faux', 'calc' => 'zzz']]]);
$d = array_values(array_filter(custom_blocks_defs($pdo), fn($b) => $b['name'] === 'Calcul des LACOMBE'))[0] ?? null; echo json_encode($d ? array_map(fn($f) => [$f['type'], $f['calc'] ?? ''], $d['fields']) : null);`));
        assert.ok(out, 'enregistré');
        assert.deepStrictEqual(out.filter(f => f[0] === 'auto').map(f => f[1]).slice(0, 2), ['gaps', 'total']);
        assert.notStrictEqual(out.filter(f => f[0] === 'auto')[2]?.[1], 'zzz', 'calcul inconnu refusé');
    });

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [], consoleErrs = [], online = [];
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        await ctx.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
        await ctx.route(url => !/^http:\/\/127\.0\.0\.1[:/]/.test(String(url)) && !/^(data|blob):/.test(String(url)), r => { online.push(r.request().url()); return r.fulfill({status: 200, contentType: 'image/png', body: Buffer.alloc(0)}); });
        const p = await ctx.newPage();
        let confirms = 0; p.on('dialog', d => { confirms++; d.dismiss().catch(() => {}); });
        p.on('pageerror', e => errs.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) consoleErrs.push(m.text().slice(0, 300)); });
        const ready = () => p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.blocModels && window.LCNDA_EXT?.blocsModeles3 && window.LCNDA_EXT?.blocsCommuns?.KINDS?.photonum && window.LCNDA_EXT?.mesBlocs && window.LCNDA_EXT?.bpp?.m3 && window.LCNDA_EXT?.maintenance?.block_editor, null, {timeout: 30000});
        try { await p.goto(base); } catch (_) { await p.goto(base); }
        await ready();
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const post = (a, b) => p.evaluate(async ([x, y]) => { try { const r = await window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}); return r.result ?? r; } catch (e) { return {error: e.message}; } }, [a, b]);
        const defs = async () => (await api('custom_blocks_defs')).blocks;
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; d.close(); })).then(() => sleep(200));
        const toastUndo = async re => { await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re); await sleep(900); };
        const until = async (fn, msg) => { for (let i = 0; i < 75; i++) { if (await fn()) return; await sleep(200); } throw new Error('attendu : ' + msg); };
        const submit = () => p.evaluate(() => [...document.querySelectorAll('dialog[open] form')].pop().requestSubmit());
        const pickInPicker = async (q, name) => { await p.waitForSelector('dialog.pk-dialog[open] .pk-input'); await p.fill('dialog.pk-dialog[open] .pk-input', q); await p.waitForSelector('dialog.pk-dialog[open] .pk-item'); await p.locator('dialog.pk-dialog[open] .pk-item', {hasText: name}).first().click(); await sleep(300); };
        const fit390 = async sel => p.evaluate(s => ({page: document.documentElement.scrollWidth, out: [...document.querySelectorAll(s)].flatMap(b => [b, ...b.querySelectorAll('*')]).filter(e => { const x = e.getBoundingClientRect(); return x.width && x.right > window.innerWidth + 2 && !e.closest('svg, table, details:not([open]) > :not(summary), [hidden]'); }).slice(0, 5).map(e => e.tagName + '.' + e.className)}), sel);
        const editorList = async () => { await closeDialogs(); await p.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 20000}); await sleep(300); };
        const openNew = async () => { await editorList(); await p.click('#workspace [data-h-be-new]'); await p.waitForSelector('dialog[open] [name="be-target"]'); await sleep(200); };
        const setTarget = async (k, on) => { const el = await p.$(`dialog[open] [name="be-target"][value="${k}"]`); if (on !== await el.isChecked()) await el.click(); await sleep(250); };
        const setTargets = async list => { for (const k of ['person', 'enquete', 'fiche']) if (list.includes(k)) await setTarget(k, true); for (const k of ['person', 'enquete', 'fiche']) if (!list.includes(k)) await setTarget(k, false); };
        const M = await p.evaluate(() => Object.fromEntries(window.LCNDA_EXT.blocModels.MODELS.map(m => [m.id, {name: m.name, icon: m.icon, desc: m.desc, family: m.family, targets: m.targets, kinds: (m.parts || []).map(x => x.k), nf: (m.fields || []).length}])));

        /* ═════════ 2. Éditeur de blocs ═════════ */
        await t('« Par quoi commencer ? » : les 12 nouveaux modèles dans leur famille, avec icône, titre et une ligne d’aide', async () => {
            await openNew(); await setTargets(['enquete', 'fiche']);
            const r = await p.evaluate(ids => Object.fromEntries(ids.map(id => { const c = document.querySelector(`dialog[open] [data-model-id="${id}"]`); return [id, c ? {grp: c.closest('[data-blk-lib-grp]')?.dataset.blkLibGrp, title: c.querySelector('strong')?.textContent.trim(), txt: c.textContent.replace(/\s+/g, ' ').trim()} : null]; })), Object.keys(NEW));
            for (const [id, fam] of Object.entries(NEW)) {
                assert.ok(r[id], `carte ${id}`); assert.strictEqual(r[id].grp, 'm_' + fam, `${id} dans la famille ${fam}`);
                assert.strictEqual(r[id].title, M[id].name); assert.ok(r[id].txt.includes(M[id].icon), `${id} : icône`); assert.ok(r[id].txt.includes(M[id].desc), `${id} : une ligne d’aide`);
            }
            for (const id of IMPROVED) assert.strictEqual(M[id].targets.slice().sort().join(), 'enquete,fiche,person', `${id} : pour les trois`);
            assert.match(await p.textContent('dialog[open] .h-be-merged'), /Succession à dépouiller/);
            await closeDialogs();
        });
        await t('🔍 la recherche trouve les 18 idées (les 6 qui existaient déjà mènent au bloc où elles sont)', async () => {
            await openNew();
            const miss = [];
            for (const [q, tg, sel] of IDEAS) {
                await setTargets(tg);
                await p.fill('dialog[open] [data-blk-lib-q]', q); await p.dispatchEvent('dialog[open] [data-blk-lib-q]', 'input'); await sleep(150);
                if (!await p.$eval(`dialog[open] ${sel}`, e => e.offsetParent !== null).catch(() => false)) miss.push(`« ${q} » → ${sel}`);
            }
            assert.deepStrictEqual(miss, []);
            await closeDialogs();
        });
        const fromModel = async (id, tg, name) => {
            await openNew(); await setTargets(tg);
            await p.$eval(`dialog[open] [data-model-id="${id}"]`, b => { b.closest('details')?.setAttribute('open', ''); b.click(); });
            await p.waitForSelector('#workspace [data-be-save]', {timeout: 15000}); await sleep(250);
            assert.strictEqual(await p.$$eval('#workspace .h-be-part.is-bad', x => x.length), 0, `${id} : aucun morceau qui ne va pas`);
            await p.fill('#workspace [data-bd=name]', name); await p.dispatchEvent('#workspace [data-bd=name]', 'input');
            await p.click('#workspace [data-be-save]'); await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 15000}); await sleep(300);
            const d = (await defs()).find(x => x.name === name); assert.ok(d, `${name} enregistré`); return d;
        };
        const D = {};
        await t('chaque modèle (12 nouveaux, 4 améliorés) donne un bloc enregistré, pour toutes ses cibles, sans champ ni morceau perdu', async () => {
            for (const id of [...Object.keys(NEW), ...IMPROVED]) {
                const m = M[id], d = await fromModel(id, m.targets, `${m.name} des MAZAUD`);
                assert.deepStrictEqual(d.targets.slice().sort(), m.targets.slice().sort(), `${id} : cibles`);
                assert.deepStrictEqual((d.parts || []).map(x => x.kind), m.kinds, `${id} : morceaux`);
                if (m.targets.includes('person')) assert.ok(d.fields.length >= m.nf - 1, `${id} : champs ${d.fields.length}/${m.nf}`);
                D[id] = d;
            }
            assert.ok(D.calcul.fields.some(f => f.type === 'auto' && f.calc === 'gaps'), '🤖 âges et écarts');
            assert.ok(D.inventaire.fields.some(f => f.type === 'auto' && f.calc === 'total'), '🤖 total');
            assert.ok(D.inventaire.fields.some(f => f.label === 'Estimation'), 'part du bloc de l’app « Inventaire après décès »');
            assert.ok(D.objet_famille.fields.some(f => f.label === 'Le garde aujourd’hui'), 'part du bloc de l’app « Objet de famille »');
            assert.ok(D.succession.fields.some(f => f.calc === 'total'), 'succession : le total des parts');
            assert.ok(D.photo_groupe.parts.some(x => x.kind === 'photonum') && D.calcul.parts.some(x => x.kind === 'dcalc'), 'les deux pièces nouvelles');
        });

        /* ═════════ 3. Personnes ═════════ */
        const openPerson = async id => { await closeDialogs(); await p.evaluate(i => { window.LCNDA_APP.state.currentPersonId = 0; window.LCNDA_APP.openPersonById(i); }, id);
            await p.waitForFunction(i => Number(window.LCNDA_APP.state.currentPerson?.person?.id) === i && document.querySelector('.person-page'), id, {timeout: 20000}); await sleep(900); };
        const entry = (d, data) => post('save_custom_block_entry', {block_id: d.id, person_id: ID.pierre, data});
        const key = (d, label) => d.fields.find(f => f.label === label)?.key;
        await t('Personnes : chaque bloc se remplit et se montre sur la fiche, après rechargement ; 📏 âge depuis la naissance ; ➕ total', async () => {
            const persons = Object.keys(D).filter(id => D[id].targets.includes('person'));
            for (const id of persons) {
                const d = D[id], f = d.fields.find(x => ['text', 'longtext'].includes(x.type)); assert.ok(f, `${id} : un champ texte`);
                const r = await entry(d, {[f.key]: `Rempli ${id} VALOMBRE`}); assert.ok(!r.error, `${id} : ${r.error}`);
            }
            const c = D.calcul; for (const [ev, dt] of [['Mariage', '3 mai 1875'], ['Départ', '1880']]) assert.ok(!(await entry(c, {[key(c, 'Événement')]: ev, [key(c, 'Date')]: dt})).error);
            const iv = D.inventaire; for (const v of ['120', '80,5']) assert.ok(!(await entry(iv, {[key(iv, 'Objet')]: 'Une armoire', [key(iv, 'Valeur')]: v})).error);
            await p.reload(); await ready(); await openPerson(ID.pierre);
            const txt = await p.evaluate(ids => Object.fromEntries(ids.map(([k, i]) => [k, document.querySelector(`#workspace section[data-cb-def="${i}"]`)?.textContent || ''])), persons.map(id => [id, D[id].id]));
            for (const id of persons) assert.match(txt[id], new RegExp(`Rempli ${id} VALOMBRE`), `${id} sur la fiche`);
            assert.doesNotMatch(Object.values(txt).join(' '), /Personne #|fiche n°/i);
            const cs = `#workspace section[data-cb-def="${c.id}"]`;
            const ages = await p.$$eval(`${cs} [data-m3-age]`, x => x.map(e => e.textContent.trim()));
            assert.ok(ages.includes('âge : 25 ans 1 mois 21 jours'), 'âge au mariage : ' + ages.join(' | '));
            assert.ok(ages.some(a => /30 ans \(à un an près\)/.test(a)), 'une année seule : à un an près — ' + ages.join(' | '));
            assert.match(await p.$eval(`${cs} [data-m3-gap]`, e => e.textContent), /5 ans/);
            assert.match(await p.$eval(`${cs} [data-m3-span]`, e => e.textContent), /5 ans/);
            assert.match(await p.$eval(`#workspace section[data-cb-def="${iv.id}"] [data-m3-total="${key(iv, 'Valeur')}"]`, e => e.textContent), /200,5/, 'total 120 + 80,5');
        });
        await t('calcul des dates : lecture des dates d’acte, écarts, précision', async () => {
            const r = await p.evaluate(() => { const X = window.LCNDA_EXT.blocsModeles3, a = X.readD('12 mars 1850'), b = X.readD('3 mai 1875'), y = X.readD('1880');
                return [X.gapText(X.gap(a, b), true), X.gapText(X.gap(b, a)), X.gap(b, a).neg, X.gapText(X.gap(b, y)), X.readD('pas une date'), X.gapText(X.gap(a, a), true)]; });
            assert.deepStrictEqual(r, ['25 ans 1 mois 21 jours', '25 ans 1 mois 21 jours', true, '5 ans (à un an près)', null, 'le jour même']);
        });

        /* ═════════ 4. Fiche et enquête ═════════ */
        await p.evaluate(() => window.LCNDA_EXT.mesBlocs.load(true));
        const sheetIds = Object.keys(D).filter(id => D[id].targets.includes('fiche'));
        const fillKit = (k, id) => { k.parts.forEach(x => {
            if (x.kind === 'fields') { const f = x.fields.find(y => y.t === 'text'); if (f) f.v = `Rempli ${id} LACOMBE`; }
            if (x.kind === 'table' && !x.filled) { const col = x.cols.find(y => y.t === 'text'); if (col) { x.rows = [{id: 'r1', v: {[col.id]: `Ligne ${id} DURAND`}}]; x.filled = 1; } }
            if (x.kind === 'photonum') Object.assign(x, {mid: ID.media, f: 'groupe.png', src: 'Noce MAZAUD – LACOMBE, Tulle, 1912', dots: []});
        }); k.parts.forEach(x => delete x.filled); return k; };
        let SID = 0;
        const sheet = () => api('topic_sheet', {id: SID});
        const kitOf = async id => ((await sheet()).blocks || []).find(b => b.type === 'kit' && b.kit.def === D[id].id)?.kit;
        const partOf = async (id, kind) => (await kitOf(id))?.parts.find(x => x.kind === kind);
        const openSheet = async (editing = false) => { await closeDialogs(); await p.evaluate(i => { const A = window.LCNDA_APP; A.state.ficheId = i; A.setModule('fiches'); }, SID); await p.waitForSelector('#workspace .h-fi-grid', {timeout: 20000});
            if (editing !== await p.evaluate(() => !!document.querySelector('#workspace .h-fi.is-editing'))) { await p.click('[data-fi-mode]'); await p.waitForSelector(editing ? '.h-fi.is-editing' : '.h-fi:not(.is-editing)'); } await sleep(400); };
        await t('Fiche : un bloc posé pour chaque modèle, rempli, toujours là après rechargement (morceaux gardés, jamais « Personne # »)', async () => {
            const kits = await p.evaluate(ds => ds.map(d => window.LCNDA_EXT.mesBlocs.instance(window.LCNDA_EXT.mesBlocs.byId(d))), sheetIds.map(id => D[id].id));
            const blocks = kits.map((k, i) => ({id: 'b' + i, type: 'kit', title: '', width: '12', kit: fillKit(k, sheetIds[i])}));
            const r = await post('save_topic_sheet', {title: 'La famille MAZAUD', subtitle: '', icon: '🏘', color: '', blocks}); SID = Number(r.id); assert.ok(SID, 'fiche créée ' + JSON.stringify(r).slice(0, 200));
            for (const id of sheetIds) assert.deepStrictEqual((await kitOf(id)).parts.map(x => x.kind), M[id].kinds, `${id} : morceaux gardés`);
            await p.reload(); await ready(); await openSheet();
            const want = sheetIds.flatMap(id => [M[id].kinds.includes('fields') ? `Rempli ${id} LACOMBE` : '', M[id].kinds.includes('table') ? `Ligne ${id} DURAND` : ''].filter(Boolean));
            await p.waitForFunction(w => { const x = document.querySelector('#workspace .h-fi-grid')?.textContent || ''; return w.every(s => x.includes(s)); }, want, {timeout: 20000}).catch(() => {});
            const txt = await p.textContent('#workspace .h-fi-grid');
            for (const id of sheetIds) { if (M[id].kinds.includes('fields')) assert.ok(txt.includes(`Rempli ${id} LACOMBE`), `${id} : champ rempli`); if (M[id].kinds.includes('table')) assert.ok(txt.includes(`Ligne ${id} DURAND`), `${id} : tableau rempli`); }
            assert.doesNotMatch(txt, /Personne #|fiche n°/i);
            assert.ok(await p.$('#workspace .m3-photo img'), '🔢 la photo');
        });
        const tap = sel => p.$eval(sel, b => b.click());
        const partSel = async (id, kind) => { const pid = (await partOf(id, kind)).id; const r = await p.$eval(`#workspace [data-enq-k-part="${pid}"]`, e => e.dataset.enqCbody); return `#workspace [data-enq-cbody="${r}"]`; };
        await t('🔢 Photo numérotée : un clic sur un visage pose un numéro (personne par le menu de choix) ; × puis ↶ ; 📍 déplacer ; ✎ un nom écrit', async () => {
            await openSheet();
            const S = await partSel('photo_groupe', 'photonum');
            await p.$eval(`${S} .m3-photo img`, e => e.scrollIntoView({block: 'center'}));
            await p.waitForFunction(s => { const i = document.querySelector(`${s} .m3-photo img`); return i && i.complete && i.naturalWidth === 400; }, S, {timeout: 10000});
            const box = async () => p.$eval(`${S} .m3-photo img`, e => { const r = e.getBoundingClientRect(); return {x: r.left, y: r.top, w: r.width, h: r.height}; });
            let b = await box(); await p.mouse.click(b.x + b.w * 0.25, b.y + b.h * 0.4);
            await p.waitForSelector('dialog.m3-dlg[open] [data-m3-pick="p"]'); await p.click('dialog.m3-dlg[open] [data-m3-pick="p"]'); await pickInPicker('LACOMBE', 'Marie LACOMBE');
            assert.strictEqual(await p.textContent('dialog.m3-dlg[open] [data-m3-show="p"]'), 'Marie LACOMBE');
            await p.fill('dialog.m3-dlg[open] [name=note]', 'au premier rang'); await submit();
            await until(async () => (await partOf('photo_groupe', 'photonum')).dots?.length === 1, 'n° 1 posé');
            let dot = (await partOf('photo_groupe', 'photonum')).dots[0];
            assert.strictEqual(dot.p.id, ID.marie); assert.ok(Math.abs(dot.x - 25) < 3 && Math.abs(dot.y - 40) < 3, JSON.stringify(dot));
            await p.waitForSelector(`${S} .m3-dot`); assert.match(await p.textContent(`${S} .m3-legend`), /Marie LACOMBE/);
            // un 2e : un nom écrit (pas dans la base)
            await tap(`${S} [data-m3-pn-add]`); await sleep(200); b = await box(); await p.mouse.click(b.x + b.w * 0.7, b.y + b.h * 0.3);
            await p.waitForSelector('dialog.m3-dlg[open] [name=who]'); await p.fill('dialog.m3-dlg[open] [name=who]', 'Le cousin VALOMBRE'); await submit();
            await until(async () => (await partOf('photo_groupe', 'photonum')).dots?.length === 2, 'n° 2');
            assert.deepStrictEqual(await p.$$eval(`${S} .m3-dot`, x => x.map(e => e.textContent)), ['1', '2']);
            // × puis ↶
            await tap(`${S} [data-m3-pn-del="${dot.id}"]`); await until(async () => (await partOf('photo_groupe', 'photonum')).dots.length === 1, 'retiré');
            await toastUndo('retiré'); await until(async () => (await partOf('photo_groupe', 'photonum')).dots.length === 2, '↶ remis');
            // 📍 déplacer
            await tap(`${S} [data-m3-pn-move="${dot.id}"]`); await sleep(200);
            await p.$eval(`${S} .m3-photo img`, img => { const r = img.getBoundingClientRect(); img.dispatchEvent(new MouseEvent('click', {bubbles: true, clientX: r.left + r.width * 0.5, clientY: r.top + r.height * 0.8})); }); // (le message du bas pourrait couvrir la photo)
            await until(async () => { const d = (await partOf('photo_groupe', 'photonum')).dots.find(x => x.id === dot.id); return Math.abs(d.x - 50) < 3 && Math.abs(d.y - 80) < 3; }, 'déplacé');
            assert.strictEqual((await partOf('photo_groupe', 'photonum')).dots.length, 2, 'déplacer n’en ajoute pas');
            // ↓ change l'ordre
            await tap(`${S} [data-m3-pn-down="${dot.id}"]`); await until(async () => (await partOf('photo_groupe', 'photonum')).dots[1].id === dot.id, 'ordre changé');
            await p.reload(); await ready(); await openSheet();
            const S2 = await partSel('photo_groupe', 'photonum');
            assert.deepStrictEqual(await p.$$eval(`${S2} .m3-legend li`, x => x.map(e => e.textContent.replace(/\s+/g, ' ').trim().slice(0, 40))).then(l => l.map(s => /VALOMBRE/.test(s) ? 'cousin' : /Marie LACOMBE/.test(s) ? 'marie' : s)), ['cousin', 'marie']);
            assert.strictEqual(confirms, 0);
        });
        await t('📏 Âges et durées : le point de départ repris de la fiche (naissance), une date ajoutée → l’âge ; date incomprise refusée ; × puis ↶', async () => {
            await openSheet();
            const S = await partSel('calcul', 'dcalc');
            await tap(`${S} [data-m3-dc-ref]`); await p.waitForSelector('dialog.m3-dlg[open] [data-m3-pick="p"]');
            await p.click('dialog.m3-dlg[open] [data-m3-pick="p"]'); await pickInPicker('MAZAUD', 'Pierre MAZAUD');
            await p.waitForFunction(() => /1850/.test(document.querySelector('dialog.m3-dlg[open] [name=d]')?.value || ''), null, {timeout: 10000});
            await submit(); await until(async () => (await partOf('calcul', 'dcalc')).ref?.p?.id === ID.pierre, 'point de départ');
            assert.match((await partOf('calcul', 'dcalc')).ref.d, /12 mars 1850/);
            await tap(`${S} [data-m3-dc-add]`); await p.waitForSelector('dialog.m3-dlg[open] [name=t]');
            await p.fill('dialog.m3-dlg[open] [name=t]', 'Mariage'); await p.fill('dialog.m3-dlg[open] [name=d]', 'pas une date'); await submit(); await sleep(300);
            assert.ok(await p.$('dialog.m3-dlg[open]'), 'date incomprise : la fenêtre reste ouverte');
            await p.fill('dialog.m3-dlg[open] [name=d]', '3 mai 1875'); await submit();
            await until(async () => (await partOf('calcul', 'dcalc')).rows?.length === 1, 'date ajoutée');
            await p.waitForFunction(s => /25 ans 1 mois 21 jours/.test(document.querySelector(`${s} [data-m3-age]`)?.textContent || ''), S, {timeout: 10000});
            const rid = (await partOf('calcul', 'dcalc')).rows[0].id;
            await tap(`${S} [data-m3-dc-del="${rid}"]`); await until(async () => !(await partOf('calcul', 'dcalc')).rows.length, 'retirée');
            await toastUndo('retirée'); await until(async () => (await partOf('calcul', 'dcalc')).rows.length === 1, '↶ remise');
        });
        await t('Enquête : les blocs posés gardent leurs morceaux ; la photo numérotée et les âges s’y montrent', async () => {
            const encIds = Object.keys(D).filter(id => D[id].targets.includes('enquete'));
            const kits = await p.evaluate(ds => ds.map(d => window.LCNDA_EXT.mesBlocs.instance(window.LCNDA_EXT.mesBlocs.byId(d))), encIds.map(id => D[id].id));
            const custom = kits.map((k, i) => fillKit(k, encIds[i]));
            const r = await post('enquetes_plus', {op: 'perso_save', investigation_id: ID.inv, perso: {custom}}); assert.ok(!r.error, r.error);
            const got = (await api('enquetes_plus', {op: 'detail', id: ID.inv})).extras.perso.custom;
            for (const id of encIds) assert.deepStrictEqual(got.find(c => c.def === D[id].id)?.parts.map(x => x.kind), M[id].kinds, `${id} dans l’enquête`);
            await closeDialogs();
            await p.evaluate(i => { const A = window.LCNDA_APP; A.state.enquetesTab = 'enquetes'; A.state.currentInvestigationId = i; A.state.investigationFolderId = 0; A.setModule('enquetes'); }, ID.inv);
            await p.waitForSelector('.investigation-detail [data-enq-grid]', {timeout: 20000});
            await p.waitForSelector('.investigation-detail .m3-photo img', {timeout: 15000});
            assert.match(await p.textContent('.investigation-detail'), /Rempli lecture_acte LACOMBE/);
        });
        await t('consultation (kiosque) : lecture seule ; le vivant n’apparaît pas sur la photo', async () => {
            const s = await sheet(); const b = s.blocks.find(x => x.type === 'kit' && x.kit.def === D.photo_groupe.id);
            b.kit.parts.find(x => x.kind === 'photonum').dots.push({id: 'dj', x: 10, y: 10, p: {id: ID.jean, n: 'Jean DURAND'}, who: '', note: ''});
            await post('save_topic_sheet', {id: SID, title: s.title, subtitle: '', icon: s.icon, color: '', blocks: s.blocks});
            kioskOn(true);
            try {
                await p.evaluate(() => document.body.classList.add('is-kiosk'));
                await openSheet();
                const r = await p.evaluate(() => ({acts: document.querySelectorAll('#workspace [data-m3-pn-place], #workspace [data-m3-pn-add], #workspace [data-m3-pn-del], #workspace [data-m3-dc-add], #workspace [data-m3-dc-ref], #workspace [data-m3-dc-del]').length, txt: document.querySelector('#workspace').textContent}));
                assert.strictEqual(r.acts, 0, 'rien à modifier'); assert.doesNotMatch(r.txt, /Jean DURAND/); assert.match(r.txt, /Marie LACOMBE/);
            } finally { kioskOn(false); await p.evaluate(() => document.body.classList.remove('is-kiosk')); }
        });
        await t('390 px clair puis sombre : la fiche, une fenêtre et « Par quoi commencer ? » ne débordent pas ; coins carrés, ombre bleue, 4 px libellé-champ', async () => {
            await p.setViewportSize({width: 390, height: 860});
            for (const theme of ['light', 'dark']) {
                await p.evaluate(th => { document.documentElement.dataset.theme = th; }, theme);
                await openSheet();
                const r = await fit390('#workspace .h-fi-kit'); assert.ok(r.page <= 392, `${theme} : la page ${r.page}px`); assert.deepStrictEqual(r.out, [], theme);
                await openNew(); await setTargets(['person', 'enquete', 'fiche']); await p.evaluate(() => document.querySelectorAll('dialog[open] details[data-blk-lib-grp^="m_"]').forEach(d => { d.open = true; }));
                const d = await p.evaluate(() => { const dl = document.querySelector('dialog[open]'), b = dl.getBoundingClientRect(); return {left: b.left, right: b.right, sw: document.documentElement.scrollWidth, out: [...dl.querySelectorAll('[data-model-id]')].filter(e => e.getBoundingClientRect().right > window.innerWidth + 2).length}; });
                assert.ok(d.left >= 0 && d.right <= 391 && d.sw <= 392 && !d.out, `${theme} : ${JSON.stringify(d)}`);
                await closeDialogs();
            }
            await openSheet();
            const st = await p.$eval('#workspace .m3-photo', el => { const s = getComputedStyle(el); return [s.borderTopLeftRadius, s.boxShadow]; });
            assert.strictEqual(st[0], '0px'); assert.match(st[1], /5, 93, 255/, 'ombre bleue décalée');
            const S = await partSel('calcul', 'dcalc'); await tap(`${S} [data-m3-dc-add]`); await p.waitForSelector('dialog.m3-dlg[open] label');
            const g = await p.evaluate(() => { const dl = document.querySelector('dialog.m3-dlg[open]'), b = dl.getBoundingClientRect(), l = dl.querySelector('.m3-form label'); return {gap: getComputedStyle(l).rowGap, left: b.left, right: b.right}; });
            assert.strictEqual(g.gap, '4px'); assert.ok(g.left >= 0 && g.right <= 391, JSON.stringify(g));
            await closeDialogs();
            await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await p.setViewportSize({width: 1440, height: 900});
        });
        await t('aucune erreur JavaScript ni dans la console, rien demandé à Internet (hors fonds de carte 🗺 et images de monnaies 💰 des morceaux d’avant, interceptés), aucune fenêtre de confirmation', async () => { assert.deepStrictEqual(errs, []); assert.deepStrictEqual(consoleErrs, []); assert.deepStrictEqual(online.filter(u => !/^https:\/\/([a-z.]*tile\.openstreetmap\.org|commons\.wikimedia\.org)\//.test(u)), []); assert.strictEqual(confirms, 0); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
    console.log(fails ? `${fails} échec(s)` : 'tout est bon'); process.exit(fails ? 1 : 0);
})();
