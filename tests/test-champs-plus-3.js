#!/usr/bin/env node
/* 🧩 Champs des blocs, lot 3 : les sortes 27 à 38 (assets/js/heritage-champs-textes.js, heritage-champs-medias.js ;
 *  serveur : lib/champs_plus_textes.php, lib/champs_plus_medias.php).
 *  1. Serveur : chaque valeur nettoyée (texte mis en forme assaini contre le XSS, tâches, tableau, extrait d'acte, médias relus dans la
 *     base et filtrés par sorte) ; titre de section et aide fixe jamais gardés ; 🔒 la note privée hors de « data » (propriétaire
 *     seulement, jamais en consultation), absente des trésors, des recueils et du texte d'export, gardée si un autre outil ne l'envoie pas.
 *  2. Navigateur : les 12 sortes rangées dans 📝 Textes et 🖼️ Médias ; chacune de bout en bout (éditeur → « Remplir » sur la fiche →
 *     serveur → affichage → texte) : mise en forme + lien (javascript: refusé) + collage piégé, tâches et tableau (↶ Annuler), extrait
 *     d'acte et image annotée (menu de choix commun, cadre glissé), voix au micro (MediaRecorder, faux micro), dessin (PNG par upload.php),
 *     fichier (PDF par upload.php ; un .txt refusé par ses contrôles), un média de l'app ; XSS injecté côté serveur jamais exécuté ;
 *     🔒 note privée : ni à l'impression, ni dans le texte, ni dans la consultation (kiosque) ; 390 px clair et sombre ; aucune erreur.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-champs-plus-3.js */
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

/** une vraie image PNG (w × h, un dégradé et un cadre) pour l'extrait d'acte et l'image annotée */
function png(w, h) {
    const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
    const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const chunk = (type, data) => { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
    const raw = Buffer.alloc((w * 3 + 1) * h);
    for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3, edge = x < 4 || y < 4 || x >= w - 4 || y >= h - 4; raw[o] = edge ? 20 : 200 + (x % 50); raw[o + 1] = edge ? 20 : 180; raw[o + 2] = edge ? 20 : 120 + (y % 100); } }
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');
const SECRET = 'Secret de famille VALOMBRE : ne jamais dire';
const XSS = '<b>Pierre</b> <i>MAZAUD</i><script>window.__xss=1</script><img src=x onerror="window.__xss=2"><a href="javascript:window.__xss=3">piège</a><a href=" JaVaScRiPt:window.__xss=4">piège2</a>'
    + '<a href="https://archives.example.org/valombre" onclick="window.__xss=5">les archives</a><ul><li>un</li><li>deux</li></ul><p style="background:url(javascript:x)" onmouseover="window.__xss=6">fin</p><svg><script>window.__xss=7</script></svg><iframe src="https://example.org"></iframe>';

const FIELDS = [
    {key: 'titre', type: 'section', label: 'Le récit', style: 'title'},
    {key: 'aide', type: 'helptext', label: 'Aide', text: 'Recopie la date telle qu’elle est écrite dans l’acte.', onFiche: false},
    {key: 'recit', type: 'richtext', label: 'Récit'},
    {key: 'taches', type: 'tasks', label: 'À faire', options: ['Demander l’acte de naissance', 'Lire le registre VALOMBRE']},
    {key: 'tab', type: 'table', label: 'Inventaire', options: ['Objet', 'Valeur'], rows: 2},
    {key: 'acte', type: 'actextract', label: 'Extrait d’acte'},
    {key: 'trait', type: 'section', label: 'Médias', style: 'line'},
    {key: 'son', type: 'mediapick', label: 'Chanson', only: 'audio'},
    {key: 'photo', type: 'annoimg', label: 'Photo de classe'},
    {key: 'voix', type: 'voice', label: 'Souvenir raconté'},
    {key: 'sign', type: 'drawing', label: 'Signature', mode: 'sign'},
    {key: 'fichier', type: 'file', label: 'Contrat', only: 'pdf'},
    {key: 'prive', type: 'privnote', label: 'Note privée'},
];
const TEXT_TYPES = ['richtext', 'tasks', 'table', 'actextract', 'section', 'helptext', 'privnote'];
const MEDIA_TYPES = ['mediapick', 'annoimg', 'voice', 'drawing', 'file'];

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-champs3-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    fs.writeFileSync(path.join(tmp, 'media', 'acte-valombre.png'), png(400, 200));
    fs.writeFileSync(path.join(tmp, 'media', 'chanson-durand.ogg'), Buffer.from('OggS fausse chanson'));
    fs.writeFileSync(path.join(tmp, 'media', 'contrat-lacombe.pdf'), PDF);
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Pierre','MAZAUD','male','deceased')"); $ids = ['pierre' => (int) $pdo->lastInsertId()];
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Jeanne','LACOMBE','female','deceased')"); $ids['jeanne'] = (int) $pdo->lastInsertId();
$m = $pdo->prepare('INSERT INTO media(title, media_type, filename, thumbnail) VALUES(?,?,?,?)');
$m->execute(['Acte de baptême VALOMBRE', 'image', 'acte-valombre.png', 'acte-valombre.png']); $ids['img'] = (int) $pdo->lastInsertId();
$m->execute(['Chanson DURAND', 'audio', 'chanson-durand.ogg', '']); $ids['audio'] = (int) $pdo->lastInsertId();
$m->execute(['Contrat LACOMBE', 'pdf', 'contrat-lacombe.pdf', '']); $ids['pdf'] = (int) $pdo->lastInsertId();
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };

    /* ═════════ 1. serveur ═════════ */
    let DEF = 0;
    await t('serveur : 27 à 38 nettoyés (XSS assaini, médias relus et filtrés) ; section et aide jamais gardées ; 🔒 note privée hors des données partagées', async () => {
        const out = JSON.parse(php(String.raw`
$fields = json_decode(<<<'J'
${JSON.stringify(FIELDS)}
J, true);
$d = save_custom_block_def($pdo, ['name' => 'Carnet LACOMBE', 'icon' => '🧩', 'display' => 'always', 'repeatable' => 1, 'fields' => $fields]);
$def = array_values(array_filter(custom_blocks_defs($pdo), fn($x) => (int) $x['id'] === (int) $d['id']))[0];
$raw = json_decode(<<<'J'
${JSON.stringify({titre: 'x', aide: 'y', recit: XSS, taches: [{t: 'Lire', done: 1}, {t: '', done: 1}, 'Écrire', {t: 'x'.repeat(400)}],
        tab: {cols: ['Objet', 'Valeur', '<b>x</b>'], rows: [['Coffre', '12 livres', 'z'], ['', '', ''], ['Lit']]},
        acte: {id: ID.audio, crop: {x: 10, y: 20, w: 300, h: -5}, r: 99, text: 'L’an mil huit cent douze\nPierre MAZAUD'},
        son: {id: ID.pdf}, photo: {id: ID.img, zones: [{x: 10, y: 10, w: 20, h: 30, n: 'Jeanne LACOMBE'}, {x: 5, y: 5, w: 0, h: 0, n: 'vide'}, {x: 95, y: 95, w: 50, h: 50, n: '<i>DURAND</i>'}]},
        voix: {id: ID.audio, dur: 99999}, sign: {id: ID.pdf}, fichier: {id: ID.pdf, f: 'evil.php', t: 'hack'}, prive: {text: SECRET}})}
J, true);
$id = save_custom_block_entry($pdo, ['block_id' => $d['id'], 'person_id' => ${ID.jeanne}, 'data' => $raw])['id'];
$s = $pdo->prepare('SELECT data_json FROM custom_block_entries WHERE id=?'); $s->execute([$id]); $stored = json_decode($s->fetchColumn(), true);
// un autre outil enregistre la ligne sans la note privée : elle est gardée
$noNote = $raw; unset($noNote['prive']); save_custom_block_entry($pdo, ['id' => $id, 'block_id' => $d['id'], 'person_id' => ${ID.jeanne}, 'data' => $noNote]);
$s->execute([$id]); $kept = json_decode($s->fetchColumn(), true)['prive'] ?? null;
$own = array_values(array_filter(custom_blocks_for_person($pdo, ${ID.jeanne}), fn($x) => (int) $x['id'] === (int) $d['id']))[0]['entries'][0];
require_once 'lib/tresors_mes.php';
$tresor = json_encode(tresor_mes_bloc($pdo, (int) $d['id'], ${ID.jeanne}), JSON_UNESCAPED_UNICODE);
$recueil = json_encode(recueil_media_targets($pdo, 'person', '${ID.jeanne}'), JSON_UNESCAPED_UNICODE);
$texts = []; foreach ($def['fields'] as $f) { $texts[$f['key']] = champs_plus_text($f, $stored[$f['key']] ?? null); }
echo json_encode(['id' => $d['id'], 'fields' => $def['fields'], 'v' => $stored, 'kept' => $kept, 'own' => $own, 'tresor' => $tresor, 'recueil' => $recueil, 'texts' => $texts, 'types' => custom_field_types()], JSON_UNESCAPED_UNICODE);`));
        DEF = out.id;
        [...TEXT_TYPES, ...MEDIA_TYPES].forEach(k => assert.ok(out.types.includes(k), `${k} est une sorte connue du serveur`));
        const by = Object.fromEntries(out.fields.map(f => [f.key, f]));
        assert.strictEqual(by.aide.text, 'Recopie la date telle qu’elle est écrite dans l’acte.'); assert.strictEqual(by.titre.style, 'title'); assert.strictEqual(by.trait.style, 'line');
        assert.strictEqual(by.son.only, 'audio'); assert.strictEqual(by.fichier.only, 'pdf'); assert.strictEqual(by.sign.mode, 'sign'); assert.strictEqual(by.tab.rows, 2);
        const v = out.v;
        assert.ok(!('titre' in v) && !('aide' in v) && !('trait' in v), 'section et aide : rien de gardé');
        // 27 : XSS assaini
        assert.strictEqual(v.recit, '<b>Pierre</b> <i>MAZAUD</i>piègepiège2<a href="https://archives.example.org/valombre" target="_blank" rel="noopener noreferrer">les archives</a><ul><li>un</li><li>deux</li></ul><p>fin</p>');
        assert.ok(!/script|onerror|onclick|onmouseover|javascript|style=|<img|<svg|<iframe/i.test(v.recit), 'aucun script, gestionnaire, javascript:, style');
        assert.deepStrictEqual(v.taches, [{t: 'Lire', done: true}, {t: 'Écrire', done: false}, {t: 'x'.repeat(300), done: false}]);
        assert.deepStrictEqual(v.tab, {cols: ['Objet', 'Valeur', '<b>x</b>'], rows: [['Coffre', '12 livres', 'z'], ['Lit', '', '']]}, 'lignes vides retirées, cellules complétées (le texte, jamais du HTML à l’affichage)');
        assert.deepStrictEqual(v.acte, {id: 0, f: '', t: '', mt: '', crop: {x: 0, y: 0, w: 100, h: 100}, r: 20, text: 'L’an mil huit cent douze\nPierre MAZAUD'}, 'un son n’est pas une image d’acte ; un cadre impossible → toute l’image');
        assert.deepStrictEqual(v.son, [], '« Sons » seulement : un PDF refusé');
        assert.deepStrictEqual(v.photo, {id: ID.img, f: 'acte-valombre.png', t: 'Acte de baptême VALOMBRE', mt: 'image', zones: [{x: 10, y: 10, w: 20, h: 30, n: 'Jeanne LACOMBE'}, {x: 95, y: 95, w: 5, h: 5, n: '<i>DURAND</i>'}]});
        assert.deepStrictEqual(v.voix, {id: ID.audio, f: 'chanson-durand.ogg', t: 'Chanson DURAND', mt: 'audio', dur: 36000});
        assert.deepStrictEqual(v.sign, [], 'un dessin est une image');
        assert.deepStrictEqual(v.fichier, {id: ID.pdf, f: 'contrat-lacombe.pdf', t: 'Contrat LACOMBE', mt: 'pdf'}, 'le fichier relu dans la base (jamais celui envoyé par la page)');
        assert.deepStrictEqual(v.prive, {text: SECRET}, 'la note est gardée dans la base');
        assert.deepStrictEqual(out.kept, {text: SECRET}, 'gardée quand un autre outil enregistre la ligne sans elle');
        // 🔒 la fiche : hors de « data » ; seulement dans private_notes (propriétaire)
        assert.ok(!('prive' in out.own.data), 'pas dans data'); assert.deepStrictEqual(out.own.private_notes, {prive: {text: SECRET}});
        assert.ok(!out.tresor.includes('Secret') && !out.recueil.includes('Secret'), 'ni dans un trésor, ni dans les recueils');
        assert.strictEqual(out.texts.prive, '', 'aucun texte pour l’impression ni l’export');
        assert.match(out.texts.recit, /^Pierre MAZAUDpiègepiège2les archives\n• un\n• deux\nfin$/); assert.strictEqual(out.texts.taches, '☑ Lire ; ☐ Écrire ; ☐ ' + 'x'.repeat(300));
        assert.strictEqual(out.texts.tab, 'Objet | Valeur | <b>x</b> ; Coffre | 12 livres | z ; Lit |  | '); assert.strictEqual(out.texts.fichier, 'Contrat LACOMBE');
        // consultation (kiosque) et invités : la note n'est même pas envoyée
        kioskOn(true);
        try { const k = JSON.parse(php(String.raw`$b = array_values(array_filter(custom_blocks_for_person($pdo, ${ID.jeanne}), fn($x) => (int) $x['id'] === ${DEF}))[0]; echo json_encode($b, JSON_UNESCAPED_UNICODE);`));
            assert.ok(!JSON.stringify(k).includes('Secret'), 'consultation : jamais envoyée'); } finally { kioskOn(false); }
        php(String.raw`$pdo->exec('DELETE FROM custom_block_entries'); $pdo->exec('INSERT OR IGNORE INTO custom_block_flags(block_id, person_id) VALUES(${DEF}, ${ID.pierre})');`);
    });
    await t('le site familial et ses exports ne lisent jamais les blocs faits soi-même', async () => {
        for (const f of fs.readdirSync(path.join(root, 'lib')).filter(x => /^(website|export|visite_mobile)/.test(x))) assert.ok(!/custom_block/.test(fs.readFileSync(path.join(root, 'lib', f), 'utf8')), f);
    });

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch({args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required']});
    const errs = [];
    const ready = q => q.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_FIELDS?.get('richtext') && window.LCNDA_FIELDS?.get('file') && window.LCNDA_FIELDS?.get('auto') && window.LCNDA_EXT?.maintenance?.block_editor && window.LCNDA_EXT?.openDialog && window.LCNDA_PICKER, null, {timeout: 30000});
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
        /** le menu de choix commun : écrire, puis choisir la ligne */
        const pick = async (k, q, title) => { await p.fill(`${fx(k)} .pk-input`, q); const it = p.locator(`.pk-item:has-text("${title}")`).filter({visible: true}).first(); await it.waitFor({timeout: 10000}); await it.click(); await sleep(300); };
        /** glisser sur un élément, de (x1, y1) à (x2, y2) en fractions de sa taille */
        const drag = async (sel, x1, y1, x2, y2) => { await p.$eval(sel, e => e.scrollIntoView({block: 'center'})); await sleep(100); const b = await p.$eval(sel, e => { const r = e.getBoundingClientRect(); return {x: r.left, y: r.top, w: r.width, h: r.height}; });
            await p.mouse.move(b.x + b.w * x1, b.y + b.h * y1); await p.mouse.down(); await p.mouse.move(b.x + b.w * (x1 + x2) / 2, b.y + b.h * (y1 + y2) / 2, {steps: 4}); await p.mouse.move(b.x + b.w * x2, b.y + b.h * y2, {steps: 4}); await p.mouse.up(); await sleep(150); };

        await t('registre : les 12 sortes rangées dans 📝 Textes et 🖼️ Médias ; la palette les montre et les trouve', async () => {
            const r = await p.evaluate(() => Object.fromEntries(window.LCNDA_FIELDS.all().map(d => [d.type, d.cat])));
            TEXT_TYPES.forEach(k => assert.strictEqual(r[k], 'text', k)); MEDIA_TYPES.forEach(k => assert.strictEqual(r[k], 'media', k));
            await openEditor(DEF);
            const MERGED = {richtext: 'longtext', mediapick: 'media', voice: 'media', file: 'media'}; // fusion des doublons : réglages de 📄 Texte long et 🖼️ Médias et fichiers
            for (const k of TEXT_TYPES) assert.ok(await p.$(`#workspace [data-fp-cat="text"] [data-be-add="${MERGED[k] || k}"]`), `palette Textes : ${k}`);
            for (const k of MEDIA_TYPES) assert.ok(await p.$(`#workspace [data-fp-cat="media"] [data-be-add="${MERGED[k] || k}"]`), `palette Médias : ${k}`);
            for (const k of Object.keys(MERGED)) assert.ok(!await p.$(`#workspace [data-fp] [data-be-add="${k}"]`), `palette : plus de bouton ${k}`);
            await p.fill('#workspace [data-fp-q]', 'signature');
            assert.deepStrictEqual(await p.$$eval('#workspace [data-be-add]', x => x.filter(e => e.offsetParent !== null).map(e => e.dataset.beAdd)), ['drawing']);
            await p.fill('#workspace [data-fp-q]', '');
        });

        await t('éditeur : réglages de chaque sorte (choix de départ, colonnes, présentation, texte d’aide, médias acceptés) ; ajout d’une de chaque', async () => {
            await openEditor(DEF);
            const row = k => `#workspace [data-be-i]:has([data-be="label"][value="${k}"])`;
            assert.match(await p.$eval(`${row('À faire')} textarea[data-be="options"]`, e => e.value), /Lire le registre VALOMBRE/);
            assert.strictEqual(await p.$eval(`${row('Inventaire')} [data-be="rows"]`, e => e.value), '2');
            assert.strictEqual(await p.$eval(`${row('Médias')} [data-be="style"]`, e => e.value), 'line');
            assert.match(await p.$eval(`${row('Aide')} textarea[data-be="text"]`, e => e.value), /Recopie la date/);
            assert.strictEqual(await p.$eval(`${row('Chanson')} [data-be="only"]`, e => e.value), 'audio');
            assert.strictEqual(await p.$eval(`${row('Signature')} [data-be="mode"]`, e => e.value), 'sign');
            assert.ok(!await p.$(`${row('Le récit')} [data-be="required"]`) && !await p.$(`${row('Aide')} [data-be="help"]`), 'section et aide : ni obligatoire, ni aide');
            const addType = async k => { const head = await p.evaluate(x => window.LCNDA_FIELDS.headOf(x), k); await p.click(`#workspace [data-fp] [data-be-add="${head}"]`); await sleep(120); if (head !== k) { const el = await p.$('#workspace [data-be-fields] > [data-be-i]:last-child [data-be-variant]'); if (await el.evaluate(e => e.type === 'checkbox')) await el.click(); else await el.selectOption(k); await sleep(150); } }; // fusion des doublons : une sorte fusionnée s'ajoute par sa tête + le réglage de sa famille
            for (const k of [...TEXT_TYPES, ...MEDIA_TYPES]) await addType(k);
            const types = await p.$$eval('#workspace [data-be-i]', x => x.map(e => e.dataset.beType));
            assert.deepStrictEqual(types.slice(-12), [...TEXT_TYPES, ...MEDIA_TYPES]);
            for (const k of [...TEXT_TYPES, ...MEDIA_TYPES].filter(x => x !== 'helptext')) assert.ok(await p.$(`#workspace [data-be-preview] [data-fx-type="${k}"]`), `aperçu : ${k}`);
            await p.click('#workspace [data-be-cancel]'); await sleep(300);
        });

        await t('« Remplir » sur la fiche : les 12 sortes de bout en bout (saisie → serveur → affichage), ↶ Annuler, contrôles d’upload.php', async () => {
            await openFiche();
            await p.$eval(`${card()} [data-h-cb-edit="0"]`, b => b.click()); await p.waitForSelector(`${fx('recit')} [data-fx-richarea]`, {timeout: 10000});
            assert.match(await p.textContent(fx('titre')), /Le récit/, 'titre de section');
            assert.match(await p.textContent(fx('aide')), /Recopie la date/, 'texte d’aide fixe');
            // 27 : gras, lien (javascript: refusé), collage piégé
            await p.click(`${fx('recit')} [data-fx-richarea]`); await p.keyboard.type('Pierre ');
            await p.click(`${fx('recit')} [data-fx-cmd="bold"]`); await p.keyboard.type('MAZAUD'); await p.click(`${fx('recit')} [data-fx-cmd="bold"]`); await p.keyboard.type(' ');
            await p.click(`${fx('recit')} [data-fx-cmd="link"]`); await p.fill(`${fx('recit')} [data-fx-linkurl]`, 'javascript:window.__xss=8'); await p.click(`${fx('recit')} [data-fx-linkok]`); await sleep(200);
            assert.ok(!await p.$(`${fx('recit')} [data-fx-richarea] a`), 'javascript: refusé');
            await p.fill(`${fx('recit')} [data-fx-linkurl]`, 'https://archives.example.org/valombre'); await p.click(`${fx('recit')} [data-fx-linkok]`); await sleep(200);
            await p.evaluate(([sel, html]) => { const a = document.querySelector(sel); a.focus(); const s = getSelection(); s.selectAllChildren(a); s.collapseToEnd(); const dt = new DataTransfer(); dt.setData('text/html', html); dt.setData('text/plain', 'x'); a.dispatchEvent(new ClipboardEvent('paste', {clipboardData: dt, bubbles: true, cancelable: true})); },
                [`${fx('recit')} [data-fx-richarea]`, '<p><i>copié</i></p><img src=x onerror="window.__xss=9"><script>window.__xss=10</script><a href="javascript:window.__xss=11">non</a>']); await sleep(300);
            const area = await p.$eval(`${fx('recit')} [data-fx-richarea]`, e => e.innerHTML);
            assert.ok(!/onerror|<script|<img|javascript/i.test(area), 'le collage est assaini : ' + area);
            // 28 : tâches de départ, une de plus, cochée, retirée puis ↶
            assert.deepStrictEqual(await p.$$eval(`${fx('taches')} [data-fx-ttext]`, x => x.map(e => e.value)), ['Demander l’acte de naissance', 'Lire le registre VALOMBRE']);
            await p.click(`${fx('taches')} [data-fx-tadd]`); await p.keyboard.type('Écrire à la mairie de VALOMBRE');
            await p.check(`${fx('taches')} [data-fx-trow]:first-child [data-fx-tdone]`);
            await p.click(`${fx('taches')} [data-fx-trow]:nth-child(2) [data-fx-tdel]`); await sleep(200);
            assert.strictEqual(await p.$$eval(`${fx('taches')} [data-fx-trow]`, x => x.length), 2, 'retirée tout de suite (jamais de question)');
            await toastUndo('Tâche'); assert.deepStrictEqual(await p.$$eval(`${fx('taches')} [data-fx-ttext]`, x => x.map(e => e.value)), ['Demander l’acte de naissance', 'Lire le registre VALOMBRE', 'Écrire à la mairie de VALOMBRE'], '↶ Annuler la remet à sa place');
            assert.match(await p.textContent(`${fx('taches')} [data-fx-tprog]`), /1 faite\(s\) sur 3/);
            // 29 : tableau : 2 lignes de départ, une colonne de plus puis retirée (↶), une ligne
            assert.strictEqual(await p.$$eval(`${fx('tab')} tbody tr`, x => x.length), 2);
            await p.click(`${fx('tab')} [data-fx-tcoladd]`); await p.click(`${fx('tab')} [data-fx-tcoldel="2"]`); await toastUndo('Colonne');
            assert.strictEqual(await p.$$eval(`${fx('tab')} [data-fx-th]`, x => x.length), 3, '↶ Annuler remet la colonne');
            await p.fill(`${fx('tab')} [data-fx-th] >> nth=2`, 'Pièce');
            const cells = await p.$$(`${fx('tab')} [data-fx-td]`); await cells[0].fill('Coffre'); await cells[1].fill('12 livres'); await cells[2].fill('chambre');
            await p.click(`${fx('tab')} [data-fx-trowadd]`); await sleep(100); assert.strictEqual(await p.$$eval(`${fx('tab')} tbody tr`, x => x.length), 3);
            // 30 : extrait d'acte : l'image par le menu de choix commun, un cadre glissé, la transcription
            await pick('acte', 'bapt', 'Acte de baptême VALOMBRE');
            await p.waitForFunction(s => { const i = document.querySelector(s); return i && i.complete && i.naturalWidth > 0 && !i.closest('[hidden]'); }, `${fx('acte')} [data-fx-img]`);
            await drag(`${fx('acte')} [data-fx-stage]`, 0.1, 0.2, 0.6, 0.7);
            await p.fill(`${fx('acte')} [data-fx-acttext]`, 'L’an mil huit cent douze, Pierre MAZAUD');
            const act = await p.$eval(`${fx('acte')} input[type=hidden]`, e => JSON.parse(e.value));
            assert.ok(Math.abs(act.crop.x - 10) < 2 && Math.abs(act.crop.w - 50) < 2 && Math.abs(act.crop.y - 20) < 2 && Math.abs(act.crop.h - 50) < 2, 'le cadre glissé : ' + JSON.stringify(act.crop)); assert.strictEqual(act.r, 2, 'la forme de l’image');
            // 34 : un média de l'app (sons seulement)
            await pick('son', 'chanson', 'Chanson DURAND');
            assert.ok(await p.$(`${fx('son')} [data-fx-mprev] audio`), 'aperçu du son');
            // 35 : image annotée : deux zones, une nommée, l'autre retirée puis ↶, puis retirée
            await pick('photo', 'bapt', 'Acte de baptême VALOMBRE');
            await p.waitForFunction(s => { const i = document.querySelector(s); return i && i.complete && i.naturalWidth > 0 && !i.closest('[hidden]'); }, `${fx('photo')} [data-fx-img]`);
            await drag(`${fx('photo')} [data-fx-stage]`, 0.1, 0.1, 0.3, 0.4); await p.keyboard.type('Jeanne LACOMBE');
            await drag(`${fx('photo')} [data-fx-stage]`, 0.6, 0.5, 0.9, 0.9);
            assert.strictEqual(await p.$$eval(`${fx('photo')} .h-fx-zone`, x => x.length), 2);
            await p.click(`${fx('photo')} [data-fx-zrow]:nth-child(2) [data-fx-zdel]`); await toastUndo('Zone');
            assert.strictEqual(await p.$$eval(`${fx('photo')} [data-fx-zrow]`, x => x.length), 2, '↶ Annuler remet la zone');
            await p.click(`${fx('photo')} [data-fx-zrow]:nth-child(2) [data-fx-zdel]`); await sleep(200);
            // 36 : la voix (faux micro de Chromium) : enregistrée puis envoyée par upload.php
            await p.click(`${fx('voix')} [data-fx-rec]`); await sleep(1600); await p.click(`${fx('voix')} [data-fx-rec]`);
            await p.waitForFunction(s => /Enregistré/.test(document.querySelector(s)?.textContent || ''), `${fx('voix')} [data-fx-rect]`, {timeout: 15000});
            assert.ok(await p.$eval(`${fx('voix')} input[type=hidden]`, e => JSON.parse(e.value).id > 0), 'le son a un numéro de média');
            // 38 : un .txt refusé par les contrôles d'upload.php ; puis un PDF
            await p.setInputFiles(`${fx('fichier')} [data-fx-ffile]`, {name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('pas un pdf')}); await sleep(800);
            assert.match(await p.evaluate(() => document.body.innerText), /Format non accepté/, 'refusé par upload.php');
            assert.strictEqual(await p.$eval(`${fx('fichier')} input[type=hidden]`, e => e.value), '{}');
            await p.setInputFiles(`${fx('fichier')} [data-fx-ffile]`, {name: 'Contrat de mariage DURAND.pdf', mimeType: 'application/pdf', buffer: PDF});
            await p.waitForFunction(s => /Envoyé/.test(document.querySelector(s)?.textContent || ''), `${fx('fichier')} [data-fx-fstate]`, {timeout: 10000});
            // 37 : une signature ; effacée puis ↶ ; gardée en PNG à l'enregistrement
            await drag(`${fx('sign')} [data-fx-pad]`, 0.1, 0.5, 0.8, 0.4); await drag(`${fx('sign')} [data-fx-pad]`, 0.2, 0.2, 0.3, 0.8);
            await p.click(`${fx('sign')} [data-fx-dclear]`); await toastUndo('Dessin');
            assert.ok(await p.$eval(`${fx('sign')} [data-fx-pad]`, c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i]) return true; return false; }), '↶ Annuler remet le dessin');
            // 33 : la note privée
            assert.match(await p.textContent(fx('prive')), /Seulement pour toi/);
            await p.fill(`${fx('prive')} textarea`, SECRET);
            await p.click('dialog[open] .modal-actions button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('dialog[open] form [data-fx]'), null, {timeout: 20000});
            await p.waitForFunction(s => { const e = document.querySelector(s); e?.scrollIntoView({block: 'center'}); return /mairie de VALOMBRE/.test(e?.textContent || ''); }, card(), {timeout: 15000});
            const saved = JSON.parse(php(String.raw`echo $pdo->query('SELECT data_json FROM custom_block_entries ORDER BY id DESC LIMIT 1')->fetchColumn();`));
            assert.match(saved.recit, /^Pierre <b>MAZAUD<\/b>/); assert.match(saved.recit, /<a href="https:\/\/archives\.example\.org\/valombre" target="_blank" rel="noopener noreferrer">/); assert.match(saved.recit, /<i>copié<\/i>/);
            assert.ok(!/script|onerror|javascript|<img/i.test(saved.recit), 'enregistré assaini : ' + saved.recit);
            assert.deepStrictEqual(saved.taches, [{t: 'Demander l’acte de naissance', done: true}, {t: 'Lire le registre VALOMBRE', done: false}, {t: 'Écrire à la mairie de VALOMBRE', done: false}]);
            assert.deepStrictEqual(saved.tab, {cols: ['Objet', 'Valeur', 'Pièce'], rows: [['Coffre', '12 livres', 'chambre']]});
            assert.strictEqual(saved.acte.id, ID.img); assert.strictEqual(saved.acte.f, 'acte-valombre.png'); assert.strictEqual(saved.acte.text, 'L’an mil huit cent douze, Pierre MAZAUD');
            assert.deepStrictEqual([saved.son.id, saved.son.mt], [ID.audio, 'audio']);
            assert.strictEqual(saved.photo.id, ID.img); assert.deepStrictEqual(saved.photo.zones.map(z => z.n), ['Jeanne LACOMBE']);
            assert.ok(saved.voix.id > 0 && ['audio', 'video'].includes(saved.voix.mt) && /\.(webm|ogg|m4a)$/.test(saved.voix.f), 'la voix : ' + JSON.stringify(saved.voix));
            assert.ok(saved.sign.id > 0 && saved.sign.mt === 'image' && /\.png$/.test(saved.sign.f), 'la signature en PNG : ' + JSON.stringify(saved.sign));
            assert.ok(saved.fichier.id > 0 && saved.fichier.mt === 'pdf' && /\.pdf$/.test(saved.fichier.f), 'le PDF : ' + JSON.stringify(saved.fichier));
            assert.deepStrictEqual(saved.prive, {text: SECRET}); assert.ok(!('titre' in saved) && !('aide' in saved));
            const files = fs.readdirSync(path.join(tmp, 'media')); [saved.voix.f, saved.sign.f, saved.fichier.f].forEach(f => assert.ok(files.includes(f), `${f} dans les médias`));
            // l'affichage sur la fiche
            const c = card();
            assert.ok(await p.$(`${c} .h-fx-rich b`) && await p.$(`${c} .h-fx-rich a[href="https://archives.example.org/valombre"][rel="noopener noreferrer"]`));
            assert.ok(await p.$(`${c} .h-fx-tasklist li.is-done`) && await p.$(`${c} .h-fx-table td`));
            assert.ok(await p.$(`${c} .h-fx-crop img[src="media/acte-valombre.png"]`), 'l’extrait découpé'); assert.match(await p.textContent(`${c} .h-fx-acttx`), /Pierre MAZAUD/);
            assert.ok(await p.$(`${c} .h-fx-anno .h-fx-zone`) && await p.$(`${c} audio[src="media/chanson-durand.ogg"]`) && await p.$(`${c} audio[src="media/${saved.voix.f}"]`));
            assert.ok(await p.$(`${c} .h-fx-drawing img[src="media/${saved.sign.f}"]`) && await p.$(`${c} a.h-fx-mfile[href="media/${saved.fichier.f}"]`));
            assert.ok(await p.$(`${c} .data-row:has(.h-fx-sep.is-title)`), 'le titre de section');
            assert.match(await p.textContent(`${c} [data-fx-private]`), /Secret de famille VALOMBRE/, 'la note privée : à l’écran du propriétaire');
            assert.ok(!await p.$(`${c} input, ${c} textarea, ${c} [contenteditable]`), 'l’affichage ne contient aucune case à remplir');
            // 🔍 l'extrait s'ouvre dans la visionneuse de l'app
            await p.click(`${c} .h-fx-crop`); await sleep(500);
            assert.ok(await p.evaluate(() => !!document.querySelector('.lightbox[open], dialog[open].lightbox, #lightbox[open], dialog[open] img[src*="acte-valombre"]')), 'la visionneuse s’ouvre');
            await closeDialogs();
        });

        await t('XSS injecté côté serveur : jamais exécuté à l’affichage', async () => {
            php(String.raw`$pdo->prepare('INSERT INTO custom_block_entries(block_id, person_id, data_json, position) VALUES(?,?,?,9)')->execute([${DEF}, ${ID.pierre}, json_encode(['recit' => '${XSS.replace(/'/g, "\\'")}', 'tab' => ['cols' => ['<img src=x onerror=window.__xss=20>'], 'rows' => [['<script>window.__xss=21</script>']]], 'acte' => ['id' => 1, 'f' => 'x" onerror="window.__xss=22', 't' => '"><script>window.__xss=23</script>', 'text' => '<b onclick=1>t</b>', 'crop' => ['x' => 0, 'y' => 0, 'w' => 100, 'h' => 100], 'r' => 1]])]);`);
            await openFiche(); await sleep(800);
            const r = await p.evaluate(s => { const e = document.querySelector(s); return {xss: window.__xss, scripts: e.querySelectorAll('script, iframe, svg script').length, on: [...e.querySelectorAll('*')].filter(x => [...x.attributes].some(a => /^on/i.test(a.name))).length, js: [...e.querySelectorAll('a')].filter(a => /javascript/i.test(a.getAttribute('href') || '')).length, text: e.textContent}; }, card());
            assert.deepStrictEqual([r.xss, r.scripts, r.on, r.js], [undefined, 0, 0, 0], 'rien ne s’exécute');
            assert.match(r.text, /<script>window.__xss=21<\/script>/, 'le tableau montre le texte tel quel');
            php(String.raw`$pdo->exec('DELETE FROM custom_block_entries WHERE position=9');`);
        });

        await t('🔒 note privée : ni dans le texte (impression, export, recherche, enquête), ni à l’impression, ni dans les données de la fiche', async () => {
            await openFiche();
            const r = await p.evaluate(() => {
                const F = window.LCNDA_FIELDS, b = window.LCNDA_APP.state.currentPerson.heritage.custom_blocks.find(x => x.name === 'Carnet LACOMBE'), e = b.entries.find(x => x.private_notes);
                const text = Object.fromEntries(b.fields.map(f => [f.key, F.text(f, e.data[f.key], {entry: e, data: e.data, fields: b.fields})]));
                return {text, inData: 'prive' in e.data, all: JSON.stringify(b.entries.map(x => x.data)), priv: e.private_notes};
            });
            assert.strictEqual(r.text.prive, ''); assert.ok(!r.inData && !r.all.includes('Secret'), 'hors de data'); assert.deepStrictEqual(r.priv, {prive: {text: SECRET}});
            assert.match(r.text.recit, /Pierre MAZAUD/); assert.strictEqual(r.text.taches, '☑ Demander l’acte de naissance ; ☐ Lire le registre VALOMBRE ; ☐ Écrire à la mairie de VALOMBRE');
            assert.strictEqual(r.text.tab, 'Objet | Valeur | Pièce ; Coffre | 12 livres | chambre'); assert.strictEqual(r.text.acte, 'L’an mil huit cent douze, Pierre MAZAUD (extrait de « Acte de baptême VALOMBRE »)');
            assert.strictEqual(r.text.son, 'Chanson DURAND'); assert.strictEqual(r.text.photo, 'Acte de baptême VALOMBRE : 1. Jeanne LACOMBE'); assert.match(r.text.voix, /^🎙 /); assert.strictEqual(r.text.sign, '✍️ une signature'); assert.match(r.text.fichier, /Contrat de mariage DURAND/);
            assert.strictEqual(r.text.titre, ''); assert.strictEqual(r.text.aide, '');
            // à l'impression : ni la note ni sa ligne (règles @media print, et la copie d'impression de l'app body.k-print-doc)
            await p.emulateMedia({media: 'print'});
            assert.ok(await p.$eval(`${card()} [data-fx-private]`, e => getComputedStyle(e.closest('.data-row')).display === 'none'), '@media print');
            await p.emulateMedia({media: 'screen'});
            assert.ok(await p.evaluate(s => { document.body.classList.add('k-print-doc'); const ok = getComputedStyle(document.querySelector(s).closest('.data-row')).display === 'none'; document.body.classList.remove('k-print-doc'); return ok; }, `${card()} [data-fx-private]`), 'copie d’impression');
            assert.ok(await p.$eval(`${card()} [data-fx-private]`, e => e.classList.contains('no-print') && e.classList.contains('no-export')));
            // un trésor « Mes blocs » (API) ne la contient pas
            const tr = await p.evaluate(([b, pid]) => window.LCNDA_APP.api('tresors_mes', {bloc: b, person_id: pid}).then(x => JSON.stringify(x)).catch(e => 'ERR ' + e.message), [DEF, ID.pierre]);
            assert.ok(/Carnet LACOMBE/.test(tr) && !/Secret/.test(tr), 'trésor : ' + tr.slice(0, 200));
        });

        await t('consultation (kiosque) : lecture seule, et la note privée n’arrive même pas dans la page', async () => {
            kioskOn(true);
            try {
                const c2 = await browser.newContext({viewport: {width: 1280, height: 900}}); const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message));
                await q.goto(base); await ready(q);
                await openFiche(q);
                const txt = await q.textContent(card()); assert.match(txt, /mairie de VALOMBRE/); assert.match(txt, /Coffre/);
                assert.ok(!/Secret/.test(await q.content()) && !/Secret/.test(JSON.stringify(await q.evaluate(() => window.LCNDA_APP.state.currentPerson))), 'jamais dans la page');
                assert.ok(!await q.$(`${card()} [data-h-cb-edit], ${card()} input, ${card()} textarea, ${card()} [contenteditable]`), 'rien à remplir');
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
                    bad: [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 1 && !e.closest('.leaflet-container, .h-mini-map, datalist, .h-fx-tscroll') && !(e.parentElement?.closest('.h-fx-crop') && e.parentElement.closest('.h-fx-crop').getBoundingClientRect().right <= window.innerWidth + 1); }) /* l'extrait d'acte : l'image découpée dépasse de son cadre (overflow: hidden), le cadre ne déborde pas */.slice(0, 5).map(e => (e.className || e.tagName) + '')}), sel);
                await q.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'block_editor'; A.setModule('maintenance'); }); await q.waitForSelector(`#workspace [data-h-be-edit="${DEF}"]`, {timeout: 20000});
                await q.click(`#workspace [data-h-be-edit="${DEF}"]`); await q.waitForSelector('#workspace [data-fp]'); await sleep(500);
                let o = await over('#workspace .h-fp *, #workspace [data-be-fields] *, #workspace [data-be-preview] *');
                assert.ok(o.doc <= 1 && !o.bad.length, `${theme} éditeur : ${JSON.stringify(o)}`);
                await q.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.pierre); await q.waitForSelector(card(), {state: 'attached', timeout: 20000}); await sleep(600);
                await q.evaluate(() => document.querySelectorAll('#workspace .fsec.is-folded [data-fsec-fold]').forEach(b => b.click())); await sleep(500);
                await q.evaluate(s => document.querySelector(s)?.scrollIntoView(), card()); await sleep(600);
                o = await over(`${card()} *`); assert.ok(o.doc <= 1 && !o.bad.length, `${theme} fiche : ${JSON.stringify(o)}`);
                await q.$eval(`${card()} [data-h-cb-edit="0"]`, b => b.click()); await q.waitForSelector('dialog[open] form [data-fx="recit"]'); await sleep(500);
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
