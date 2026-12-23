#!/usr/bin/env node
/* 🧩 Champs des blocs, lot C (assets/js/heritage-champs-plus-c.js ; serveur : lib/champs_plus_c.php).
 *  Sortes nouvelles : 25 🌐 traduction côte à côte, 26 📃 transcription ligne à ligne, 28 📖 mot ancien expliqué (glossaire de l'app),
 *  29 ⚖️ hypothèses pour / contre, 30 ▦ code QR (générateur de l'app), 31 ◧ avant / après. Réglages de sortes existantes :
 *  32 🎙 voix + transcription minutée cliquable, 33 📎 fichier PDF ouvert à une page, 35 🖼 média de l'app en diaporama (ordre, légendes).
 *  1. Serveur : réglages et valeurs nettoyés (XSS, médias relus et filtrés, adresses http(s) seulement), texte d'export ;
 *     🔒 consultation : témoin vivant, médias reliés à un vivant, rien ne sort.
 *  2. Navigateur : chaque sorte de bout en bout (éditeur → « Remplir » → serveur → affichage → texte), ↶ Annuler, XSS jamais exécuté,
 *     consultation (kiosque) en lecture seule sans rien de privé, 390 px clair et sombre sans débordement, aucune erreur JavaScript.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-champs-plus-c.js */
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
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

function png(w, h, tint = 0) {
    const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
    const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const chunk = (type, data) => { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
    const raw = Buffer.alloc((w * 3 + 1) * h);
    for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = (200 + x + tint) % 256; raw[o + 1] = (120 + tint) % 256; raw[o + 2] = (y * 2) % 256; } }
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');
const XS = '<img src=x onerror="window.__xss=1"><script>window.__xss=2</script>';

const FIELDS = [
    {key: 'trad', type: 'translation', label: 'Acte en latin', lsrc: 'la', ltr: 'fr'},
    {key: 'transc', type: 'transcript', label: 'Transcription', abbr: true},
    {key: 'mot', type: 'oldword', label: 'Vieux mot'},
    {key: 'hyp', type: 'hypotheses', label: 'Hypothèses'},
    {key: 'qr', type: 'qrcode', label: 'Code QR', base: 'javascript:alert(1)'},
    {key: 'ba', type: 'beforeafter', label: 'La maison VALOMBRE'},
    {key: 'temoin', type: 'voice', label: 'Témoignage', tx: true},
    {key: 'registre', type: 'file', label: 'Registre', only: 'pdf', atpage: true},
    {key: 'album', type: 'mediapick', label: 'Album', only: 'image', slides: true},
];
const NEW_TYPES = ['translation', 'transcript', 'oldword', 'hypotheses', 'qrcode', 'beforeafter'];

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-champsc-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    fs.writeFileSync(path.join(tmp, 'media', 'maison-avant.png'), png(300, 200, 0));
    fs.writeFileSync(path.join(tmp, 'media', 'maison-apres.png'), png(300, 200, 80));
    fs.writeFileSync(path.join(tmp, 'media', 'luc-vivant.png'), png(120, 120, 40));
    fs.writeFileSync(path.join(tmp, 'media', 'chanson-durand.ogg'), Buffer.from('OggS fausse chanson'));
    fs.writeFileSync(path.join(tmp, 'media', 'registre-lacombe.pdf'), PDF);
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Pierre','MAZAUD','male','deceased')"); $ids = ['pierre' => (int) $pdo->lastInsertId()];
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Luc','VALOMBRE','male','living')"); $ids['luc'] = (int) $pdo->lastInsertId();
$m = $pdo->prepare('INSERT INTO media(title, media_type, filename, thumbnail) VALUES(?,?,?,?)');
$m->execute(['Maison VALOMBRE en 1910', 'image', 'maison-avant.png', 'maison-avant.png']); $ids['img1'] = (int) $pdo->lastInsertId();
$m->execute(['Maison VALOMBRE aujourd’hui', 'image', 'maison-apres.png', 'maison-apres.png']); $ids['img2'] = (int) $pdo->lastInsertId();
$m->execute(['Portrait de Luc VALOMBRE', 'image', 'luc-vivant.png', 'luc-vivant.png']); $ids['imgLiving'] = (int) $pdo->lastInsertId();
$m->execute(['Chanson DURAND', 'audio', 'chanson-durand.ogg', '']); $ids['audio'] = (int) $pdo->lastInsertId();
$m->execute(['Registre LACOMBE', 'pdf', 'registre-lacombe.pdf', '']); $ids['pdf'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO media_links(media_id, entity_type, entity_id) VALUES(?, 'person', ?)")->execute([$ids['imgLiving'], $ids['luc']]);
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };
    const blockOf = (pid, def) => `array_values(array_filter(custom_blocks_for_person($pdo, ${pid}), fn($x) => (int) $x['id'] === ${def}))[0]`;

    /* ═════════ 1. serveur ═════════ */
    let DEF = 0;
    await t('serveur : réglages et valeurs nettoyés (XSS, médias relus et filtrés, http(s) seulement) ; texte d’export', async () => {
        const raw = {trad: {src: `Anno domini ${XS}\n\nPetrus MAZAUD`, tr: 'L’an du Seigneur\n\nPierre MAZAUD', from: '<b>', to: 'fr'},
            transc: {lines: ['', 'Pierre Maz[aud] lab[oureu]r', 'Marie Vve DURAND\u0007', '', ''], start: -4},
            mot: {w: 'Vve<script>', m: 'veuve', from: 'evil', ex: 'Marie Vve DURAND'},
            hyp: [{h: 'Pierre est le fils de Jean LACOMBE', cert: 'hack', pro: ['même village', ''], con: ['âge douteux']}, {h: '', pro: [], con: []}, 'x'],
            qr: {mode: 'url', url: 'javascript:alert(1)', cap: 'x'},
            ba: {a: {id: ID.img1, f: 'evil.php'}, b: {id: ID.pdf}, la: 'vers 1910', lb: 'aujourd’hui'},
            temoin: {id: ID.audio, dur: 12, lines: [{s: 5, t: 'Il disait VALOMBRE'}, {s: -3, t: 'avant'}, {s: 2, t: ''}], living: 1},
            registre: {id: ID.pdf, page: 40, of: 12, note: 'Le mariage'},
            album: {items: [{id: ID.img2, cap: 'Après'}, {id: ID.pdf, cap: 'pas une image'}, {id: ID.img1, cap: 'Avant'}, {id: ID.imgLiving, cap: 'Luc'}]}};
        const out = JSON.parse(php(String.raw`
$fields = json_decode(<<<'J'
${JSON.stringify(FIELDS)}
J, true);
$d = save_custom_block_def($pdo, ['name' => 'Carnet VALOMBRE', 'icon' => '🧩', 'display' => 'always', 'repeatable' => 1, 'fields' => $fields]);
$def = array_values(array_filter(custom_blocks_defs($pdo), fn($x) => (int) $x['id'] === (int) $d['id']))[0];
$raw = json_decode(<<<'J'
${JSON.stringify(raw)}
J, true);
$id = save_custom_block_entry($pdo, ['block_id' => $d['id'], 'person_id' => ${ID.pierre}, 'data' => $raw])['id'];
$s = $pdo->prepare('SELECT data_json FROM custom_block_entries WHERE id=?'); $s->execute([$id]); $v = json_decode($s->fetchColumn(), true);
$texts = []; foreach ($def['fields'] as $f) { $texts[$f['key']] = champs_plus_text($f, $v[$f['key']] ?? null); }
$qr2 = champs_plus_value($pdo, ['type' => 'qrcode'], ['mode' => 'url', 'url' => 'https://archives.example.org/valombre', 'cap' => 'Archives']);
echo json_encode(['id' => $d['id'], 'fields' => $def['fields'], 'v' => $v, 'texts' => $texts, 'types' => custom_field_types(), 'qr2' => $qr2], JSON_UNESCAPED_UNICODE);`));
        DEF = out.id;
        NEW_TYPES.forEach(k => assert.ok(out.types.includes(k), `${k} est une sorte connue du serveur`));
        const by = Object.fromEntries(out.fields.map(f => [f.key, f]));
        assert.deepStrictEqual([by.trad.lsrc, by.trad.ltr, by.transc.abbr, by.qr.base, by.temoin.tx, by.registre.atpage, by.registre.only, by.album.slides, by.album.only], ['la', 'fr', true, '', true, true, 'pdf', true, 'image'], 'réglages gardés ; adresse javascript: refusée');
        const v = out.v;
        assert.deepStrictEqual(v.trad, {src: `Anno domini ${XS}\n\nPetrus MAZAUD`, tr: 'L’an du Seigneur\n\nPierre MAZAUD', from: 'la', to: 'fr'}, 'le texte tel quel (échappé à l’affichage) ; langue inconnue → celle du champ');
        assert.deepStrictEqual(v.transc, {lines: ['Pierre Maz[aud] lab[oureu]r', 'Marie Vve DURAND'], start: 1});
        assert.deepStrictEqual(v.mot, {w: 'Vve<script>', m: 'veuve', from: '', ex: 'Marie Vve DURAND'});
        assert.deepStrictEqual(v.hyp, [{h: 'Pierre est le fils de Jean LACOMBE', cert: 'tocheck', pro: ['même village'], con: ['âge douteux']}]);
        assert.deepStrictEqual(v.qr, [], 'une adresse javascript: refusée');
        assert.deepStrictEqual(out.qr2, {mode: 'url', cap: 'Archives', url: 'https://archives.example.org/valombre'});
        assert.deepStrictEqual(v.ba, {a: {id: ID.img1, f: 'maison-avant.png', t: 'Maison VALOMBRE en 1910', mt: 'image'}, b: [], la: 'vers 1910', lb: 'aujourd’hui'}, 'relu dans la base ; un PDF n’est pas une image');
        assert.deepStrictEqual(v.temoin, {id: ID.audio, f: 'chanson-durand.ogg', t: 'Chanson DURAND', mt: 'audio', dur: 12, lines: [{s: 5, t: 'Il disait VALOMBRE'}, {s: 0, t: 'avant'}], living: true});
        assert.deepStrictEqual(v.registre, {id: ID.pdf, f: 'registre-lacombe.pdf', t: 'Registre LACOMBE', mt: 'pdf', page: 12, of: 12, note: 'Le mariage'});
        assert.deepStrictEqual(v.album.items.map(x => [x.id, x.cap]), [[ID.img2, 'Après'], [ID.img1, 'Avant'], [ID.imgLiving, 'Luc']], '« Images » seulement, dans l’ordre');
        assert.strictEqual(out.texts.transc, '1. Pierre Mazaud laboureur\n2. Marie Vve DURAND');
        assert.strictEqual(out.texts.mot, 'Vve<script> : veuve'); assert.match(out.texts.hyp, /^🧪 Pierre est le fils .* \(à vérifier\) — pour : même village — contre : âge douteux$/);
        assert.strictEqual(out.texts.temoin, 'Chanson DURAND : [0:05] Il disait VALOMBRE ; [0:00] avant'); assert.strictEqual(out.texts.registre, 'Registre LACOMBE, page 12 sur 12 : Le mariage');
        assert.strictEqual(out.texts.album, '1. Maison VALOMBRE aujourd’hui — Après ; 2. Maison VALOMBRE en 1910 — Avant ; 3. Portrait de Luc VALOMBRE — Luc');
        assert.strictEqual(out.texts.ba, 'Avant (vers 1910) : Maison VALOMBRE en 1910');
        // 🔒 consultation : témoin vivant, image d'un vivant
        kioskOn(true);
        try { const k = JSON.parse(php(String.raw`echo json_encode(${blockOf(ID.pierre, DEF)}['entries'][0]['data'], JSON_UNESCAPED_UNICODE);`));
            assert.deepStrictEqual(k.temoin, {hid: 1}, 'témoin vivant : rien');
            assert.deepStrictEqual(k.album.items.map(x => x.id), [ID.img2, ID.img1], 'l’image reliée à un vivant retirée du diaporama');
            assert.ok(!JSON.stringify(k).includes('Il disait') && !JSON.stringify(k).includes('luc-vivant'));
        } finally { kioskOn(false); }
        php(String.raw`$pdo->exec('DELETE FROM custom_block_entries');`);
    });

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch({args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required']});
    const errs = [];
    const ready = q => q.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_FIELDS?.get('qrcode') && window.LCNDA_FIELDS?.get('beforeafter') && window.LCNDA_FIELDS?.get('auto') && window.LCNDA_EXT?.maintenance?.block_editor && window.LCNDA_EXT?.openDialog && window.LCNDA_PICKER && window.LCNDA_EXT?.qr, null, {timeout: 30000});
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}, permissions: ['microphone']});
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        p.on('dialog', d => { errs.push('dialogue du navigateur : ' + d.message()); d.dismiss().catch(() => {}); });
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) console.log('  [console] ' + m.text().slice(0, 300)); });
        await p.goto(base); await ready(p);
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; d.close(); })).then(() => sleep(200));
        const toastUndo = async re => { await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re); await sleep(500); };
        const openEditor = async id => { await closeDialogs(); if (await p.$('#workspace [data-be-cancel]')) { await p.click('#workspace [data-be-cancel]'); await sleep(400); } await p.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await p.waitForSelector('#workspace [data-h-be-new]', {timeout: 20000});
            if (id) { await p.click(`#workspace [data-h-be-edit="${id}"]`); await p.waitForSelector('#workspace [data-fp]', {timeout: 10000}); await sleep(300); } };
        const card = () => `#workspace section[data-cb-def="${DEF}"]`;
        const shown = async (q = p) => { await q.waitForSelector(card(), {timeout: 20000}); await q.waitForFunction(s => { const e = document.querySelector(s); e?.scrollIntoView({block: 'center'}); return e && !e.classList.contains('is-lazy'); }, card(), {timeout: 15000}); };
        const openFiche = async (q = p) => { if (q === p) await closeDialogs(); await q.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.pierre); await shown(q); await sleep(400); };
        const D = 'dialog[open] form', fx = k => `${D} [data-fx="${k}"]`;
        const pick = async (sel, q, title) => { await p.fill(`${sel} .pk-input`, q); const it = p.locator(`.pk-item:has-text("${title}")`).filter({visible: true}).first(); await it.waitFor({timeout: 10000}); await it.click(); await sleep(300); };

        await t('registre : les 6 sortes nouvelles dans la palette ; les réglages en plus des sortes Médias dans l’éditeur', async () => {
            const r = await p.evaluate(() => Object.fromEntries(window.LCNDA_FIELDS.all().map(d => [d.type, d.cat])));
            assert.deepStrictEqual(NEW_TYPES.map(k => r[k]), ['text', 'text', 'text', 'text', 'graph', 'media']);
            assert.ok(!r.quote && !r.heirloom && !r.slideshow && !r.oralhistory && !r.multipage, 'pas de sorte en double');
            await openEditor(DEF);
            for (const k of NEW_TYPES) assert.ok(await p.$(`#workspace [data-be-add="${k}"]`), `palette : ${k}`);
            const row = k => `#workspace [data-be-i]:has([data-be="label"][value="${k}"])`;
            assert.strictEqual(await p.$eval(`${row('Acte en latin')} [data-be="lsrc"]`, e => e.value), 'la');
            assert.ok(await p.$eval(`${row('Transcription')} [data-be="abbr"]`, e => e.checked));
            assert.ok(await p.$eval(`${row('Témoignage')} [data-be="tx"]`, e => e.checked) && await p.$eval(`${row('Registre')} [data-be="atpage"]`, e => e.checked) && await p.$eval(`${row('Album')} [data-be="slides"]`, e => e.checked));
            for (const k of NEW_TYPES) { await p.click(`#workspace [data-be-add="${k}"]`); await sleep(100); }
            for (const k of NEW_TYPES) assert.ok(await p.$(`#workspace [data-be-preview] [data-fx-type="${k}"]`), `aperçu : ${k}`);
            await p.click('#workspace [data-be-cancel]'); await sleep(300);
        });

        await t('« Remplir » sur la fiche : chaque sorte de bout en bout (saisie → serveur → affichage → texte), ↶ Annuler', async () => {
            await openFiche();
            await p.$eval(`${card()} [data-h-cb-edit="0"]`, b => b.click()); await p.waitForSelector(`${fx('trad')} textarea`, {timeout: 10000});
            // 25
            await p.fill(`${fx('trad')} [name="f_trad"]`, 'Anno domini 1812\n\nPetrus MAZAUD'); await p.fill(`${fx('trad')} [name="f_trad_tr"]`, 'L’an du Seigneur 1812\n\nPierre MAZAUD');
            // 26 : aperçu numéroté, lettres ajoutées, abréviation connue
            await p.fill(`${fx('transc')} [name="f_transc"]`, 'Pierre Maz[aud] lab[oureu]r\nMarie Vve DURAND'); await p.fill(`${fx('transc')} [name="f_transc_start"]`, '3');
            assert.strictEqual(await p.$eval(`${fx('transc')} [data-fx-txprev] ol`, e => e.start), 3);
            assert.ok(await p.$(`${fx('transc')} [data-fx-txprev] .h-fx-txadd`), 'lettres ajoutées');
            assert.strictEqual(await p.$eval(`${fx('transc')} [data-fx-txprev] abbr`, e => e.title), 'veuve', 'Vve : le dictionnaire de l’app');
            // 28 : le glossaire de l'app propose un sens
            await p.fill(`${fx('mot')} [name="f_mot"]`, 'Vve'); await p.waitForSelector(`${fx('mot')} [data-fx-wpick]`, {timeout: 5000});
            await p.click(`${fx('mot')} [data-fx-wpick] >> nth=0`); assert.match(await p.$eval(`${fx('mot')} [name="f_mot_m"]`, e => e.value), /veuve/i);
            // 29 : une hypothèse, une autre retirée puis ↶, puis retirée
            await p.fill(`${fx('hyp')} [data-fx-hh]`, 'Pierre est le fils de Jean LACOMBE'); await p.selectOption(`${fx('hyp')} [data-fx-hcert]`, 'probable');
            await p.fill(`${fx('hyp')} [data-fx-hpro]`, 'même village\nmême parrain'); await p.fill(`${fx('hyp')} [data-fx-hcon]`, 'âge douteux');
            await p.click(`${fx('hyp')} [data-fx-hadd]`); await p.keyboard.type('Une fausse piste');
            await p.click(`${fx('hyp')} [data-fx-hyp]:nth-child(2) [data-fx-hdel]`); await sleep(200);
            assert.strictEqual(await p.$$eval(`${fx('hyp')} [data-fx-hyp]`, x => x.length), 1, 'retirée tout de suite');
            await toastUndo('Hypothèse'); assert.strictEqual(await p.$$eval(`${fx('hyp')} [data-fx-hyp]`, x => x.length), 2, '↶ Annuler');
            await p.click(`${fx('hyp')} [data-fx-hyp]:nth-child(2) [data-fx-hdel]`); await sleep(200);
            // 30 : vers la fiche ; aperçu dessiné ; puis un texte
            assert.ok(await p.$(`${fx('qr')} [data-fx-qrprev] svg path`), 'aperçu du code');
            await p.check(`${fx('qr')} [name="f_qr_mode"][value="text"]`); await p.fill(`${fx('qr')} [name="f_qr_text"]`, 'é'.repeat(150)); await sleep(100);
            assert.match(await p.textContent(`${fx('qr')} [data-fx-qrinfo]`), /Trop long/);
            await p.check(`${fx('qr')} [name="f_qr_mode"][value="fiche"]`); await p.fill(`${fx('qr')} [name="f_qr"]`, 'Pierre MAZAUD (1850-1912)');
            // 31 : avant / après par le menu de choix commun
            await pick(`${fx('ba')} [data-fx-baside="a"]`, 'VALOMBRE en', 'Maison VALOMBRE en 1910');
            await pick(`${fx('ba')} [data-fx-baside="b"]`, 'jourd', 'Maison VALOMBRE aujourd’hui');
            await p.fill(`${fx('ba')} [name="f_ba_la"]`, 'vers 1910');
            // 32 : la voix (faux micro), puis la transcription minutée
            await p.click(`${fx('temoin')} [data-fx-rec]`); await sleep(1600); await p.click(`${fx('temoin')} [data-fx-rec]`);
            await p.waitForFunction(s => /Enregistré/.test(document.querySelector(s)?.textContent || ''), `${fx('temoin')} [data-fx-rect]`, {timeout: 15000});
            await p.fill(`${fx('temoin')} [name="f_temoin_lines"]`, '0:00 Bonjour\n0:01 Il disait VALOMBRE\nsur deux lignes');
            await p.click(`${fx('temoin')} [name="f_temoin_lines"]`); await p.keyboard.press('End'); await p.click(`${fx('temoin')} [data-fx-ohmark]`);
            assert.match(await p.$eval(`${fx('temoin')} [name="f_temoin_lines"]`, e => e.value), /\n0:0\d $/, '⏱ le moment écouté ajouté');
            await p.check(`${fx('temoin')} [name="f_temoin_living"]`);
            // 33 : un PDF par upload.php, ouvert à la page 3
            await p.setInputFiles(`${fx('registre')} [data-fx-ffile]`, {name: 'Registre paroissial VALOMBRE.pdf', mimeType: 'application/pdf', buffer: PDF});
            await p.waitForFunction(s => /Envoyé/.test(document.querySelector(s)?.textContent || ''), `${fx('registre')} [data-fx-fstate]`, {timeout: 10000});
            await p.fill(`${fx('registre')} [name="f_registre_page"]`, '3'); await p.fill(`${fx('registre')} [name="f_registre_of"]`, '12'); await p.fill(`${fx('registre')} [name="f_registre_note"]`, 'Le mariage de Pierre MAZAUD');
            // 35 : diaporama : deux images, ordre, légendes, une retirée puis ↶
            await pick(`${fx('album')} [data-fx-sadd]`, 'VALOMBRE en', 'Maison VALOMBRE en 1910');
            await pick(`${fx('album')} [data-fx-sadd]`, 'jourd', 'Maison VALOMBRE aujourd’hui');
            assert.strictEqual(await p.$$eval(`${fx('album')} [data-fx-srow]`, x => x.length), 2);
            await p.fill(`${fx('album')} [data-fx-srow]:nth-child(1) [data-fx-scap]`, 'La maison en 1910'); await p.fill(`${fx('album')} [data-fx-srow]:nth-child(2) [data-fx-scap]`, 'La maison aujourd’hui');
            await p.$eval(`${fx('album')} [data-fx-srow]:nth-child(1) [data-fx-sdown]`, b => b.click()); // ↑ ↓ cachés à la souris : la poignée ⠿ (heritage-dnd.js) les presse
            await sleep(100);
            assert.deepStrictEqual(await p.$$eval(`${fx('album')} [data-fx-scap]`, x => x.map(e => e.value)), ['La maison aujourd’hui', 'La maison en 1910']);
            await p.click(`${fx('album')} [data-fx-srow]:nth-child(2) [data-fx-sdel]`); await toastUndo('diaporama');
            assert.strictEqual(await p.$$eval(`${fx('album')} [data-fx-srow]`, x => x.length), 2, '↶ Annuler');
            await p.click('dialog[open] .modal-actions button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('dialog[open] form [data-fx]'), null, {timeout: 20000});
            await p.waitForFunction(s => { const e = document.querySelector(s); e?.scrollIntoView({block: 'center'}); return /Petrus MAZAUD/.test(e?.textContent || ''); }, card(), {timeout: 15000});
            const s = JSON.parse(php(String.raw`echo $pdo->query('SELECT data_json FROM custom_block_entries ORDER BY id DESC LIMIT 1')->fetchColumn();`));
            assert.deepStrictEqual(s.trad, {src: 'Anno domini 1812\n\nPetrus MAZAUD', tr: 'L’an du Seigneur 1812\n\nPierre MAZAUD', from: 'la', to: 'fr'});
            assert.deepStrictEqual(s.transc, {lines: ['Pierre Maz[aud] lab[oureu]r', 'Marie Vve DURAND'], start: 3});
            assert.strictEqual(s.mot.w, 'Vve'); assert.match(s.mot.m, /veuve/i); assert.strictEqual(s.mot.from, 'app');
            assert.deepStrictEqual(s.hyp, [{h: 'Pierre est le fils de Jean LACOMBE', cert: 'probable', pro: ['même village', 'même parrain'], con: ['âge douteux']}]);
            assert.deepStrictEqual(s.qr, {mode: 'fiche', cap: 'Pierre MAZAUD (1850-1912)'});
            assert.deepStrictEqual([s.ba.a.id, s.ba.b.id, s.ba.la], [ID.img1, ID.img2, 'vers 1910']);
            assert.ok(s.temoin.id > 0 && s.temoin.living === true, 'voix + témoin vivant'); assert.deepStrictEqual(s.temoin.lines.slice(0, 2), [{s: 0, t: 'Bonjour'}, {s: 1, t: 'Il disait VALOMBRE sur deux lignes'}]);
            assert.ok(s.registre.id > 0 && s.registre.mt === 'pdf' && s.registre.page === 3 && s.registre.of === 12 && s.registre.note === 'Le mariage de Pierre MAZAUD', JSON.stringify(s.registre));
            assert.deepStrictEqual(s.album.items.map(x => [x.id, x.cap]), [[ID.img2, 'La maison aujourd’hui'], [ID.img1, 'La maison en 1910']]);
            // l'affichage
            const c = card();
            assert.strictEqual(await p.$$eval(`${c} .h-fx-tr > div`, x => x.length), 6, 'deux paragraphes face à face + les en-têtes');
            assert.strictEqual(await p.$eval(`${c} .h-fx-txlines`, e => e.start), 3); assert.ok(await p.$(`${c} abbr.h-fx-txabbr[title="veuve"]`));
            assert.ok(await p.$eval(`${c} .h-fx-txadd`, e => getComputedStyle(e).display !== 'none'));
            await p.click(`${c} [data-fx-txmode="raw"]`); assert.ok(await p.$eval(`${c} .h-fx-txadd`, e => getComputedStyle(e).display === 'none'), 'telle qu’écrite');
            assert.match(await p.textContent(`${c} .h-fx-word`), /Vve — .*veuve/i);
            assert.match(await p.textContent(`${c} .h-fx-hyp`), /Probable/); assert.match(await p.textContent(`${c} .h-fx-hsol`), /assez solide|fragile/);
            assert.ok(await p.$(`${c} .h-fx-qr svg path`)); assert.ok((await p.$eval(`${c} [data-fx-qrprint]`, e => e.dataset.fxQr)).endsWith(`#personnes/${ID.pierre}`), 'le code mène à la fiche');
            await p.click(`${c} [data-fx-qrprint]`); await p.waitForSelector('dialog[open]', {timeout: 10000}); await closeDialogs();
            await p.click(`${c} [data-fx-qrlayout]`); await p.waitForSelector('dialog.ly-editor[open]', {timeout: 15000}); await closeDialogs();
            await p.$eval(`${c} [data-fx-barange]`, e => { e.value = '20'; e.dispatchEvent(new Event('input', {bubbles: true})); });
            assert.strictEqual(await p.$eval(`${c} [data-fx-ba]`, e => e.style.getPropertyValue('--pos')), '20%', 'le curseur');
            assert.strictEqual(await p.$$eval(`${c} [data-fx-ohv] [data-fx-seek]`, x => x.length), 2); assert.match(await p.textContent(`${c} [data-fx-ohv]`), /témoin vivant/);
            await p.click(`${c} [data-fx-ohv] [data-fx-seek="1"]`); await sleep(300);
            await p.click(`${c} [data-fx-mpshow]`); assert.match(await p.$eval(`${c} iframe.h-fx-mpframe`, e => e.getAttribute('src')), /\.pdf#page=3$/);
            await p.click(`${c} [data-fx-mpshow]`);
            assert.strictEqual(await p.$$eval(`${c} .h-fx-slide`, x => x.length), 2); assert.match(await p.textContent(`${c} [data-fx-scount]`), /1 \/ 2/);
            await p.click(`${c} [data-fx-sgo="1"]`); await p.waitForFunction(s => /2 \/ 2/.test(document.querySelector(s)?.textContent || ''), `${c} [data-fx-scount]`, {timeout: 5000});
            // le texte (impression, export, recherche)
            const txt = await p.evaluate(() => { const F = window.LCNDA_FIELDS, b = window.LCNDA_APP.state.currentPerson.heritage.custom_blocks.find(x => x.name === 'Carnet VALOMBRE'), e = b.entries[0]; return Object.fromEntries(b.fields.map(f => [f.key, F.text(f, e.data[f.key], {entry: e, data: e.data, fields: b.fields})])); });
            assert.match(txt.trad, /^Latin : Anno domini/); assert.strictEqual(txt.transc, '3. Pierre Mazaud laboureur\n4. Marie Vve DURAND');
            assert.strictEqual(txt.qr, 'Pierre MAZAUD (1850-1912)'); assert.match(txt.temoin, /\[0:01\] Il disait VALOMBRE sur deux lignes/); assert.match(txt.registre, /page 3 sur 12 : Le mariage/);
            assert.strictEqual(txt.album, '1. Maison VALOMBRE aujourd’hui — La maison aujourd’hui ; 2. Maison VALOMBRE en 1910 — La maison en 1910');
        });

        await t('XSS injecté côté serveur : jamais exécuté à l’affichage', async () => {
            php(String.raw`$pdo->prepare('INSERT INTO custom_block_entries(block_id, person_id, data_json, position) VALUES(?,?,?,9)')->execute([${DEF}, ${ID.pierre}, json_encode(${'json_decode(<<<\'J\'\n' + JSON.stringify({
                trad: {src: XS, tr: XS, from: '"><script>window.__xss=3</script>', to: 'fr'}, transc: {lines: [XS + ' [' + XS + ']', 'Vve' + XS], start: '1"><script>'},
                mot: {w: XS, m: XS, ex: XS, from: 'app'}, hyp: [{h: XS, cert: '"><img src=x onerror=window.__xss=4>', pro: [XS], con: [XS]}],
                qr: {mode: 'text', text: XS, cap: XS}, ba: {a: {id: 1, f: 'x" onerror="window.__xss=5', t: XS, mt: 'image'}, b: {id: 2, f: 'y.png', t: XS}, la: XS, lb: XS},
                temoin: {id: 1, f: 'x" onerror="window.__xss=6', t: XS, mt: 'audio', lines: [{s: '1" onclick="window.__xss=7', t: XS}]},
                registre: {id: 1, f: 'a.pdf" onerror="x', t: XS, mt: 'pdf', page: '2"><script>', note: XS},
                album: {items: [{id: 1, f: 'x" onerror="window.__xss=8', t: XS, cap: XS}]}}) + '\nJ, true)'})]);`);
            await openFiche(); await sleep(800);
            await p.$$eval(`${card()} [data-fx-sgo], ${card()} [data-fx-mpshow]`, x => x.forEach(b => b.click())); await sleep(500);
            const r = await p.evaluate(s => { const e = document.querySelector(s); return {xss: window.__xss, scripts: e.querySelectorAll('script').length, on: [...e.querySelectorAll('*')].filter(x => [...x.attributes].some(a => /^on/i.test(a.name))).length, text: e.textContent}; }, card());
            assert.deepStrictEqual([r.xss, r.scripts, r.on], [undefined, 0, 0], 'rien ne s’exécute');
            assert.match(r.text, /<script>window.__xss=2<\/script>/, 'le texte montré tel quel');
            php(String.raw`$pdo->exec('DELETE FROM custom_block_entries WHERE position=9');`);
        });

        await t('consultation (kiosque) : lecture seule ; témoin vivant, code vers la fiche et médias d’un vivant jamais montrés', async () => {
            php(String.raw`$e = json_decode($pdo->query('SELECT data_json FROM custom_block_entries ORDER BY id DESC LIMIT 1')->fetchColumn(), true); $e['album']['items'][] = ['id' => ${ID.imgLiving}, 'f' => 'luc-vivant.png', 't' => 'Portrait de Luc VALOMBRE', 'mt' => 'image', 'cap' => 'Luc VALOMBRE'];
                $pdo->prepare('UPDATE custom_block_entries SET data_json=? WHERE id=(SELECT max(id) FROM custom_block_entries)')->execute([json_encode($e)]);`);
            kioskOn(true);
            try {
                const c2 = await browser.newContext({viewport: {width: 1280, height: 900}}); const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message));
                await q.goto(base); await ready(q); await openFiche(q);
                const txt = await q.textContent(card()); assert.match(txt, /Petrus MAZAUD/); assert.match(txt, /pas montré en consultation/);
                const all = await q.$eval(card(), e => e.outerHTML) + JSON.stringify(await q.evaluate(() => window.LCNDA_APP.state.currentPerson));
                { const m = /Il disait VALOMBRE|luc-vivant|Luc VALOMBRE/.exec(all); assert.ok(!m, 'témoignage et image d’un vivant : jamais dans la page — ' + (m ? all.slice(Math.max(0, m.index - 300), m.index + 100) : '')); }
                assert.ok(!await q.$(`${card()} .h-fx-qr`), 'code QR vers la fiche : pas en consultation');
                assert.strictEqual(await q.$$eval(`${card()} .h-fx-slide`, x => x.length), 2);
                assert.ok(!await q.$(`${card()} [data-h-cb-edit], ${card()} textarea, ${card()} [contenteditable], ${card()} [data-fx-qrprint]`), 'rien à remplir');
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
                const over = sel => q.evaluate(s => ({doc: document.documentElement.scrollWidth - window.innerWidth,
                    bad: [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 1 && !e.closest('.leaflet-container, .h-mini-map, datalist, .h-fx-tscroll, .h-fx-show-track'); }).slice(0, 5).map(e => (e.className || e.tagName) + '')}), sel);
                await q.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await q.waitForSelector(`#workspace [data-h-be-edit="${DEF}"]`, {timeout: 20000});
                await q.click(`#workspace [data-h-be-edit="${DEF}"]`); await q.waitForSelector('#workspace [data-fp]'); await sleep(500);
                let o = await over('#workspace [data-be-fields] *, #workspace [data-be-preview] *');
                assert.ok(o.doc <= 1 && !o.bad.length, `${theme} éditeur : ${JSON.stringify(o)}`);
                await q.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.pierre); await q.waitForSelector(card(), {state: 'attached', timeout: 20000}); await sleep(600);
                await q.evaluate(() => document.querySelectorAll('#workspace .fsec.is-folded [data-fsec-fold]').forEach(b => b.click())); await sleep(500);
                await q.evaluate(s => document.querySelector(s)?.scrollIntoView(), card()); await sleep(600);
                o = await over(`${card()} *`); assert.ok(o.doc <= 1 && !o.bad.length, `${theme} fiche : ${JSON.stringify(o)}`);
                await q.$eval(`${card()} [data-h-cb-edit="0"]`, b => b.click()); await q.waitForSelector('dialog[open] form [data-fx="trad"]'); await sleep(800);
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
