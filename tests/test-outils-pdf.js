#!/usr/bin/env node
/* 📄 Éditeur de PDF, ⬛ caviardage avant de partager, 🏷 écrire les informations dans le fichier photo, 🕐 décaler la date en lot
 * (assets/js/heritage-pdf-editor.js, heritage-caviardage.js, heritage-meta-ecrire.js, app-meta-ecrire.js ; serveur lib/pdf_editeur.php).
 *  1. Node : écriture EXIF / XMP / IPTC (JPEG, PNG) relue par LCNDA_PHOTOMETA (date, GPS, légende, personnes, droits), date
 *     incomplète, décalage des dates, WebP refusé, fichier abîmé jamais touché ;
 *  2. navigateur : un petit PDF généré (3 pages + 1 page d'annexe, un champ de formulaire) : ouvrir, fusionner, réordonner (glisser,
 *     Alt + →), tourner, supprimer (↶ Annuler), découper, annoter (cadre, surligner, texte), signer (signature dessinée), remplir le
 *     formulaire, caviarder POUR DE BON (le texte sous la zone n'existe plus dans le fichier exporté), exporter dans les médias,
 *     projet enregistré / rouvert / renommé / supprimé (↶ Annuler) ; caviardage dans la Retouche et dans le Lot (pixels noirs,
 *     métadonnées parties) ; écrire date, GPS, légende, personnes (un vivant jamais écrit) dans la photo (nouvelle version, original
 *     gardé) ; décaler la date en lot (image intacte) ; « Envoyer vers » ; 390 px clair et sombre ; aucune erreur JavaScript.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-outils-pdf.js */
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
const W = require('../assets/js/app-meta-ecrire.js');
const R = require('../assets/js/app-photos-meta.js');
const L = require('../assets/vendor/pdf-lib/pdf-lib.min.js');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-outils-pdf-'));
    const mediaDir = path.join(tmp, 'media'); fs.mkdirSync(mediaDir);
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: mediaDir, GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };

    const gd = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim(); };
    /* ═════════ les fichiers d'essai ═════════ */
    // le PDF : 3 pages de texte, un champ « nom » ; l'annexe : 1 page
    const mk = async (pages, field) => {
        const d = await L.PDFDocument.create(), f = await d.embedFont(L.StandardFonts.Helvetica);
        pages.forEach(txt => { const p = d.addPage([612, 792]); p.drawText(txt, {x: 60, y: 700, size: 28, font: f}); p.drawText('Bas de page', {x: 60, y: 80, size: 14, font: f}); });
        if (field) { const tf = d.getForm().createTextField('nom'); tf.addToPage(d.getPage(0), {x: 60, y: 400, width: 300, height: 30}); }
        return Buffer.from(await d.save());
    };
    fs.writeFileSync(path.join(mediaDir, 'registre.pdf'), await mk(['SECRET-MAZAUD-1', 'Page deux DURAND', 'Page trois LACOMBE'], true));
    fs.writeFileSync(path.join(mediaDir, 'annexe.pdf'), await mk(['Annexe VALOMBRE'], false));
    // les photos : une à caviarder et à remplir (GD), une avec une date de prise d'appareil (pour le décalage)
    gd(String.raw`$i = imagecreatetruecolor(320, 240); imagefill($i, 0, 0, imagecolorallocate($i, 240, 230, 200)); imagefilledrectangle($i, 40, 40, 140, 120, imagecolorallocate($i, 30, 120, 220)); imagejpeg($i, MEDIA_DIR . '/noce.jpg', 92); imagepng($i, MEDIA_DIR . '/acte.png'); imagejpeg($i, MEDIA_DIR . '/appareil.jpg', 90); echo 'ok';`);
    const cam = W.writeMeta(fs.readFileSync(path.join(mediaDir, 'appareil.jpg')), {date: W.parseDate('2001-02-03 04:05:06'), description: 'Appareil mal réglé'});
    fs.writeFileSync(path.join(mediaDir, 'appareil.jpg'), cam.bytes);
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Pierre','MAZAUD','male','deceased')"); $ids = ['pierre' => (int) $pdo->lastInsertId()];
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Jeanne','LACOMBE','female','living')"); $ids['jeanne'] = (int) $pdo->lastInsertId();
$pdo->exec("INSERT INTO places(name,country,latitude,longitude) VALUES('Valombre','France',45.8336,1.2611)"); $pl = (int) $pdo->lastInsertId();
$m = function ($t, $f, $type, $date = '', $desc = '') use ($pdo) { $pdo->prepare('INSERT INTO media(title,media_type,filename,thumbnail,date_text,description) VALUES(?,?,?,?,?,?)')->execute([$t, $type, $f, $type === 'image' ? $f : '', $date, $desc]); return (int) $pdo->lastInsertId(); };
$ids['pdf'] = $m('Registre DURAND', 'registre.pdf', 'pdf'); $ids['annexe'] = $m('Annexe VALOMBRE', 'annexe.pdf', 'pdf');
$ids['noce'] = $m('Noce MAZAUD', 'noce.jpg', 'image', '14 juillet 1954 10:30', 'Mariage de Pierre MAZAUD à Valombre');
$ids['acte'] = $m('Acte LACOMBE', 'acte.png', 'image'); $ids['cam'] = $m('Fête DURAND', 'appareil.jpg', 'image');
$pdo->prepare('UPDATE media SET place_id=? WHERE id=?')->execute([$pl, $ids['noce']]);
foreach (['pierre', 'jeanne'] as $k) { $pdo->prepare("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(?, 'person', ?)")->execute([$ids['noce'], $ids[$k]]); }
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());

    /* ═════════ 1. Node : l'écriture binaire ═════════ */
    await t('Node : JPEG et PNG — date, GPS, légende, titre, personnes, droits écrits puis relus (EXIF, XMP, IPTC) ; l’image ne change pas', () => {
        for (const f of ['noce.jpg', 'acte.png']) {
            const u = fs.readFileSync(path.join(mediaDir, f));
            const r = W.writeMeta(u, {title: 'Noce MAZAUD', description: 'Mariage — « Valombre » été', rights: '© Famille DURAND', creator: 'J. DURAND', people: ['Pierre MAZAUD'], date: W.parseDate('14 juillet 1954 10h30'), gps: {lat: 45.8336, lon: 1.2611}, city: 'Valombre', country: 'France'});
            const e = R.readEmbedded(r.bytes);
            assert.strictEqual(e.exif.taken, '1954-07-14 10:30:00', f); assert.strictEqual(e.xmp.taken, '1954-07-14 10:30:00', f);
            assert.strictEqual(e.exif.lat, 45.8336); assert.ok(Math.abs(e.xmp.lon - 1.2611) < 1e-6);
            assert.strictEqual(e.exif.description, 'Mariage — « Valombre » été'); assert.strictEqual(e.xmp.title, 'Noce MAZAUD');
            assert.deepStrictEqual(e.xmp.people, ['Pierre MAZAUD']); assert.strictEqual(e.xmp.city, 'Valombre');
            assert.strictEqual(W.readMeta(r.bytes).copyright, '© Famille DURAND');
            if (f.endsWith('.jpg')) { assert.strictEqual(e.iptc.title, 'Noce MAZAUD'); assert.strictEqual(e.iptc.taken, '1954-07-14');
                const sos = b => b.subarray(b.indexOf(Buffer.from([0xff, 0xda])));
                assert.ok(Buffer.compare(sos(Buffer.from(r.bytes)), sos(u)) === 0, 'les données de l’image sont intactes'); }
            // une deuxième écriture complète sans perdre le reste
            const r2 = W.writeMeta(r.bytes, {rights: 'CC BY'}), e2 = R.readEmbedded(r2.bytes);
            assert.deepStrictEqual(e2.xmp.people, ['Pierre MAZAUD']); assert.strictEqual(e2.xmp.taken, '1954-07-14 10:30:00'); assert.strictEqual(W.readMeta(r2.bytes).copyright, 'CC BY');
        }
    });
    await t('Node : date incomplète (XMP / IPTC seulement), décalage des dates, WebP refusé, fichier abîmé jamais touché', () => {
        assert.deepStrictEqual([W.parseDate('vers 1900').partial, W.parseDate('mai 1925').partial, W.parseDate('7 mai 1925').exif, W.parseDate('07/05/1925 14h05').exif, W.parseDate('n’importe quoi')], ['1900', '1925-05', '1925:05:07 00:00:00', '1925:05:07 14:05:00', null]);
        const u = fs.readFileSync(path.join(mediaDir, 'noce.jpg')), r = W.writeMeta(u, {date: W.parseDate('mai 1925')});
        assert.ok(r.notes.some(n => /incomplète/.test(n))); assert.strictEqual(R.readEmbedded(r.bytes).exif.taken, '', 'pas d’EXIF pour une date incomplète'); assert.strictEqual(R.readEmbedded(r.bytes).xmp.taken, '1925-05');
        assert.ok(new TextDecoder().decode(r.bytes).includes('<photoshop:DateCreated>1925-05</photoshop:DateCreated>'));
        const s = W.shiftDates(cam.bytes, {sign: 1, days: 1, hours: 2}); assert.strictEqual(s.changed, 3); assert.strictEqual(s.after, '2001:02:04 06:05:06');
        const back = W.shiftDates(s.bytes, {sign: -1, years: 1}); assert.strictEqual(back.after, '2000:02:04 06:05:06');
        assert.throws(() => W.writeMeta(Buffer.from('RIFF\0\0\0\0WEBPVP8 '), {title: 'x'}), /WEBP/);
        const broken = Buffer.concat([u.subarray(0, 30), Buffer.from([0x12, 0x34])]); assert.throws(() => W.writeMeta(broken, {title: 'x'}), /rien n’a été écrit|mal formé|incomplet/);
    });

    /* ═════════ 2. navigateur ═════════ */
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const ready = q => q.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.openPdfEditor && window.LCNDA_EXT?.openRedact && window.LCNDA_EXT?.writeMediaMeta && window.LCNDA_METAW && window.LCNDA_EXT?.openDialog && window.LCNDA_EXT?.openBatch, null, {timeout: 30000});
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-retouch-mode', 'advanced'); } catch (_) {} });
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        p.on('dialog', d => { errs.push('dialogue du navigateur : ' + d.message()); d.dismiss().catch(() => {}); });
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|sourcemap|source map/i.test(m.text())) console.log('  [console] ' + m.text().slice(0, 300)); });
        await p.goto(base); await ready(p);
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; d.close(); })).then(() => sleep(200));
        const toastUndo = async re => { await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re); await sleep(700); };
        const PD = 'dialog.h-pdf[open]';
        const pageOrder = () => p.evaluate(() => document.querySelector('dialog.h-pdf')._pdf.st.pages.map(x => `${x.s}:${x.p}`).join(' '));
        /** fait le PDF et le relit avec pdf.js : [{text, rotate}] par fichier */
        const exportRead = () => p.evaluate(async () => {
            const dlg = document.querySelector('dialog.h-pdf'), {parts} = await dlg._pdf.buildPdf(), {pdfjs} = await window.LCNDA_EXT.loadPdfLibs();
            const out = [];
            for (const part of parts) {
                const doc = await pdfjs.getDocument({data: part.bytes.slice()}).promise, pages = [];
                for (let i = 1; i <= doc.numPages; i++) { const pg = await doc.getPage(i), tc = await pg.getTextContent(); pages.push({text: tc.items.map(x => x.str).join(' '), rotate: pg.rotate}); }
                const raw = new TextDecoder('latin1').decode(part.bytes);
                out.push({pages, producer: /\/Producer/.test(raw), author: /\/Author/.test(raw)});
            }
            return out;
        });
        /** glisser sur la page affichée, en fractions de la page */
        const dragOn = async (x1, y1, x2, y2) => { const b = await p.$eval(`${PD} [data-pdf-page]`, e => { const r = e.getBoundingClientRect(); return {x: r.x, y: r.y, w: r.width, h: r.height}; });
            await p.mouse.move(b.x + b.w * x1, b.y + b.h * y1); await p.mouse.down(); await p.mouse.move(b.x + b.w * (x1 + x2) / 2, b.y + b.h * (y1 + y2) / 2, {steps: 3}); await p.mouse.move(b.x + b.w * x2, b.y + b.h * y2, {steps: 3}); await p.mouse.up(); await sleep(250); };

        await t('📄 l’onglet « Éditeur de PDF » est dans les Outils de modification, avec ⬛ Caviarder et 🏷 Écrire ; les bibliothèques ne sont pas chargées au démarrage', async () => {
            const o = await p.evaluate(() => ({tools: window.LCNDA_EXT.editToolsList().map(x => x.key), lib: !!window.PDFLib, scripts: [...document.scripts].some(s => /pdf-lib|pdfjs/.test(s.src))}));
            assert.ok(o.tools.includes('pdf')); assert.strictEqual(o.lib, false); assert.strictEqual(o.scripts, false);
            await p.evaluate(() => window.LCNDA_EXT.openEditToolTab('pdf')); await p.waitForSelector('#workspace [data-et-x="redact"]', {timeout: 15000});
            assert.ok(await p.$('#workspace [data-et-x="meta"]'));
        });

        await t('📄 ouvrir un PDF de l’app, fusionner un 2e PDF : vignettes ; réordonner en glissant et avec Alt + → ; tourner ; supprimer puis ↶ Annuler ; découper', async () => {
            await p.evaluate(m => window.LCNDA_EXT.openPdfEditor({media: m}), {id: ID.pdf, filename: 'registre.pdf', title: 'Registre DURAND', media_type: 'pdf'});
            await p.waitForSelector(`${PD}[data-ready="1"]`, {timeout: 30000}); await p.waitForSelector(`${PD} [data-pdf-page] canvas`);
            assert.strictEqual(await p.$eval(PD, d => d.dataset.pages), '3');
            assert.strictEqual(await p.evaluate(() => !!window.PDFLib), true, 'pdf-lib chargé à l’ouverture');
            await p.evaluate(m => document.querySelector('dialog.h-pdf')._pdf.add(m), {id: ID.annexe, filename: 'annexe.pdf', title: 'Annexe VALOMBRE', media_type: 'pdf'});
            assert.strictEqual(await pageOrder(), '0:0 0:1 0:2 1:0');
            await p.waitForFunction(() => document.querySelectorAll('dialog.h-pdf [data-thimg] img').length === 4, null, {timeout: 15000});
            await p.dragAndDrop(`${PD} [data-pi="3"]`, `${PD} [data-pi="0"]`); await sleep(300);
            assert.strictEqual(await pageOrder(), '1:0 0:0 0:1 0:2', 'l’annexe glissée en tête');
            await p.focus(`${PD} [data-pi="0"]`); await p.keyboard.press('Alt+ArrowRight'); await sleep(200);
            assert.strictEqual(await pageOrder(), '0:0 1:0 0:1 0:2', 'Alt + → la recule d’un cran');
            await p.click(`${PD} [data-pi="2"] [data-th-rot="90"]`); await sleep(200);
            assert.strictEqual(await p.evaluate(() => document.querySelector('dialog.h-pdf')._pdf.st.pages[2].rot), 90);
            await p.click(`${PD} [data-pi="3"] [data-th-del]`); await sleep(200);
            assert.strictEqual(await pageOrder(), '0:0 1:0 0:1');
            await toastUndo('supprimée'); assert.strictEqual(await pageOrder(), '0:0 1:0 0:1 0:2', '↶ Annuler remet la page');
            await p.click(`${PD} [data-pi="3"] [data-th-del]`); await sleep(200); assert.strictEqual(await pageOrder(), '0:0 1:0 0:1');
            await p.click(`${PD} [data-pi="1"] [data-th-split]`); await sleep(150);
            assert.ok(await p.$(`${PD} [data-pi="1"].is-split`));
        });

        await t('📄 annoter (cadre, surligner, texte), signer (signature dessinée), remplir le formulaire, caviarder la page 1', async () => {
            await p.click(`${PD} [data-pi="0"]`); await sleep(400);
            await p.click(`${PD} [data-pdf-tool="rect"]`); await dragOn(.55, .55, .85, .75);
            await p.click(`${PD} [data-pdf-tool="hl"]`); await p.$eval(`${PD} [data-pdf-color]`, i => { i.value = '#ff0000'; i.dispatchEvent(new Event('input', {bubbles: true})); }); await dragOn(.1, .85, .5, .95);
            await p.click(`${PD} [data-pdf-tool="text"]`); const b = await p.$eval(`${PD} [data-pdf-page]`, e => { const r = e.getBoundingClientRect(); return {x: r.x, y: r.y, w: r.width, h: r.height}; });
            await p.mouse.click(b.x + b.w * .1, b.y + b.h * .3); await p.waitForSelector('dialog[open] [data-pdf-text]'); await p.fill('dialog[open] [data-pdf-text]', 'Note VALOMBRE'); await p.click('dialog[open]:has([data-pdf-text]) button[type=submit]'); await sleep(300);
            // 🖋 signer : la signature dessinée
            await p.click(`${PD} [data-pdf-tool="sign"]`); await p.mouse.click(b.x + b.w * .6, b.y + b.h * .45); await sleep(300);
            await p.evaluate(() => [...document.querySelectorAll('.ui-menu button, [role=menu] button, [role=menuitem]')].find(x => /Dessiner ma signature/.test(x.textContent))?.click()); await p.waitForSelector('dialog[open] [data-sig]');
            const s = await p.$eval('dialog[open] [data-sig]', e => { const r = e.getBoundingClientRect(); return {x: r.x, y: r.y, w: r.width, h: r.height}; });
            await p.mouse.move(s.x + 20, s.y + s.h * .7); await p.mouse.down(); for (let k = 1; k <= 12; k++) await p.mouse.move(s.x + 20 + k * 25, s.y + s.h * (.7 - .4 * Math.sin(k)), {steps: 2}); await p.mouse.up();
            await p.click('dialog[open]:has([data-sig]) button[type=submit]'); await sleep(400);
            const marks = await p.evaluate(() => document.querySelector('dialog.h-pdf')._pdf.st.pages[0].marks.map(m => m.t));
            assert.deepStrictEqual(marks, ['rect', 'hl', 'text', 'img']);
            // 📝 le formulaire
            await p.waitForSelector(`${PD} [data-pdf-form]:not([hidden])`); await p.click(`${PD} [data-pdf-form]`); await p.waitForSelector('dialog[open] [data-ff="0"]');
            await p.fill('dialog[open] [data-ff="0"]', 'FORM-LACOMBE'); await p.click('dialog[open]:has([data-ff]) button[type=submit]'); await sleep(300);
            // ⬛ caviarder le titre de la page 1 (« SECRET-MAZAUD-1 » : x 60 → 300 pt, y 700 → 728 pt sur 612 × 792)
            await p.click(`${PD} [data-pdf-tool="redact"]`); await dragOn(.06, .05, .7, .14);
            assert.strictEqual(await p.evaluate(() => document.querySelector('dialog.h-pdf')._pdf.st.pages[0].redact.length), 1);
            assert.ok(await p.$(`${PD} .h-pdf-red`));
        });

        await t('📄 export : 2 fichiers (découpé), page caviardée sans son texte, le reste intact, formulaire rempli, rotation, pas d’infos cachées', async () => {
            const parts = await exportRead();
            assert.strictEqual(parts.length, 2, 'découpé après la page 2');
            assert.deepStrictEqual(parts.map(x => x.pages.length), [2, 1]);
            const [a, bb] = parts;
            assert.ok(!/SECRET/.test(a.pages[0].text), `le texte caviardé n’existe plus : « ${a.pages[0].text} »`);
            assert.ok(!/FORM-LACOMBE|Bas de page/.test(a.pages[0].text), 'la page caviardée est une image (plus aucun texte)');
            assert.ok(/Annexe VALOMBRE/.test(a.pages[1].text), 'la page fusionnée garde son texte');
            assert.ok(/Page deux DURAND/.test(bb.pages[0].text)); assert.strictEqual(bb.pages[0].rotate, 90, 'la page tournée');
            assert.strictEqual(a.producer || a.author, false, 'pas d’auteur ni de logiciel dans le fichier');
            // le cadre et le surlignage rouge sont bien dans la page (rendue)
            const px = await p.evaluate(async () => {
                const dlg = document.querySelector('dialog.h-pdf'), {parts} = await dlg._pdf.buildPdf(), {pdfjs} = await window.LCNDA_EXT.loadPdfLibs();
                const doc = await pdfjs.getDocument({data: parts[0].bytes.slice()}).promise, pg = await doc.getPage(1), vp = pg.getViewport({scale: 1});
                const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await pg.render({canvasContext: c.getContext('2d'), viewport: vp}).promise;
                const at = (x, y) => [...c.getContext('2d').getImageData(Math.round(x * c.width), Math.round(y * c.height), 1, 1).data];
                return {hl: at(.3, .9), red: at(.3, .09), white: at(.3, .5)};
            });
            assert.ok(px.hl[0] > 200 && px.hl[1] < 200, `surligné en rouge : ${px.hl}`);
            assert.ok(px.red[0] < 30 && px.red[1] < 30 && px.red[2] < 30, `zone noire : ${px.red}`);
            // le formulaire rempli : sur la page 1 d'origine (caviardée) il est dans l'image ; on vérifie sans le caviardage
            const formTxt = await p.evaluate(async () => {
                const dlg = document.querySelector('dialog.h-pdf'), st = dlg._pdf.st, red = st.pages[0].redact; st.pages[0].redact = [];
                const {parts} = await window.LCNDA_EXT.pdfEditorInternals.buildPdf({...st, name: 'x'}); st.pages[0].redact = red;
                const {pdfjs} = await window.LCNDA_EXT.loadPdfLibs(), doc = await pdfjs.getDocument({data: parts[0].bytes.slice()}).promise;
                return (await (await doc.getPage(1)).getTextContent()).items.map(x => x.str).join(' ');
            });
            assert.ok(/FORM-LACOMBE/.test(formTxt) && /SECRET-MAZAUD-1/.test(formTxt), `formulaire aplati : ${formTxt}`);
        });

        let projectId = 0;
        await t('📄 « Exporter… » dans les médias (2 nouveaux PDF, ↶ Annuler), projet enregistré puis rouvert, renommé, supprimé (↶ Annuler)', async () => {
            await p.click(`${PD} [data-pdf-export]`); await p.waitForSelector('dialog[open] [name=pdf-out]');
            await p.check('dialog[open] [name=pdf-out][value=copy]'); await p.click('dialog[open]:has([name=pdf-out]) button[type=submit]');
            await p.waitForFunction(() => document.querySelector('dialog.h-pdf')?.dataset.savedMedia, null, {timeout: 20000});
            const ids = (await p.$eval(PD, d => d.dataset.savedMedia)).split(',').map(Number);
            assert.strictEqual(ids.length, 2);
            assert.strictEqual(php(`echo $pdo->query("SELECT count(*) FROM media WHERE media_type='pdf' AND id IN (${ids.join(',')})")->fetchColumn();`), '2');
            await toastUndo('PDF rangé'); assert.strictEqual(php(`echo $pdo->query("SELECT count(*) FROM media WHERE id IN (${ids.join(',')})")->fetchColumn();`), '0', '↶ Annuler retire les PDF rangés');
            await p.fill(`${PD} [data-pdf-name]`, 'Registre caviardé VALOMBRE'); await p.click(`${PD} [data-pdf-save]`); await sleep(800);
            const list = (await api('pdf_projects')).projects; assert.strictEqual(list.length, 1); projectId = list[0].id;
            assert.strictEqual(list[0].name, 'Registre caviardé VALOMBRE'); assert.strictEqual(list[0].pages, 3); assert.ok(/^data:image\/jpeg/.test(list[0].thumb));
            await closeDialogs();
            await p.evaluate(id => window.LCNDA_EXT.openPdfEditor({id}), projectId); await p.waitForSelector(`${PD}[data-ready="1"]`, {timeout: 30000});
            const st = await p.evaluate(() => { const s = document.querySelector('dialog.h-pdf')._pdf.st; return {order: s.pages.map(x => `${x.s}:${x.p}`).join(' '), marks: s.pages[0].marks.length, red: s.pages[0].redact.length, split: s.pages[1].split, form: s.form, rot: s.pages[2].rot}; });
            assert.deepStrictEqual(st, {order: '0:0 1:0 0:1', marks: 4, red: 1, split: true, form: {0: {nom: 'FORM-LACOMBE'}}, rot: 90});
            await closeDialogs();
            // Listes → Outils de modification → 📄 : renommer, supprimer (↶ Annuler)
            await p.evaluate(() => window.LCNDA_EXT.openEditToolTab('pdf')); await p.waitForSelector(`#workspace [data-et-del="${projectId}"]`, {timeout: 15000});
            await p.evaluate(() => post => post, null);
            await api('pdf_project_write'); // GET refusé : rien ne change
            await p.evaluate(id => window.LCNDA_APP.api('pdf_project_write', {}, {method: 'POST', body: {op: 'rename', id, name: 'Registre MAZAUD'}}), projectId);
            assert.strictEqual((await api('pdf_projects')).projects[0].name, 'Registre MAZAUD');
            await p.click(`#workspace [data-et-del="${projectId}"]`); await sleep(500);
            assert.strictEqual((await api('pdf_projects')).projects.length, 0);
            await toastUndo('supprimé'); assert.strictEqual((await api('pdf_projects')).projects.length, 1, '↶ Annuler remet le projet');
        });

        await t('📤 Envoyer vers… : les destinations 📄 ⬛ 🏷 pour une image ; des images → un nouveau PDF', async () => { await closeDialogs();
            const keys = await p.evaluate(() => window.LCNDA_EXT.sendTargetsFor('image').map(x => x.key));
            ['pdf', 'redact', 'metaw'].forEach(k => assert.ok(keys.includes(k), k));
            assert.ok((await p.evaluate(() => window.LCNDA_EXT.sendTargetsFor('images').map(x => x.key))).includes('pdf'));
            await p.evaluate(m => window.LCNDA_EXT.sendTo('images', {medias: [m]}, {to: 'pdf'}), {id: ID.acte, filename: 'acte.png', title: 'Acte LACOMBE'});
            await p.waitForSelector(`${PD}[data-ready="1"]`, {timeout: 30000});
            assert.strictEqual(await p.$eval(PD, d => d.dataset.pages), '1');
            const parts = await exportRead(); assert.strictEqual(parts[0].pages.length, 1);
            await closeDialogs();
        });

        await t('⬛ Retouche → Image → « Caviarder avant de partager… » : un calque, la zone noire dans l’image', async () => { await closeDialogs();
            await p.evaluate(id => { const S = window.LCNDA_APP.state; S.lightboxMedia = [{id, filename: 'acte.png', title: 'Acte', media_type: 'image'}]; S.lightboxIndex = 0; window.LCNDA_EXT.openRetouch('', null, {advanced: true}); }, ID.acte);
            await p.waitForSelector('dialog.h-retouch [data-rt-canvas]'); await sleep(600);
            await p.evaluate(() => document.querySelector('dialog.h-retouch [data-rt-cmd="plus:redact"]').click()); await p.waitForSelector('dialog.h-retouch .h-rt-redact [data-cv-layer]');
            const b = await p.$eval('dialog.h-retouch .h-rt-redact [data-cv-layer]', e => { const r = e.getBoundingClientRect(); return {x: r.x, y: r.y, w: r.width, h: r.height}; });
            await p.mouse.move(b.x + b.w * .1, b.y + b.h * .1); await p.mouse.down(); await p.mouse.move(b.x + b.w * .5, b.y + b.h * .5, {steps: 4}); await p.mouse.up(); await sleep(200);
            await p.click('dialog.h-retouch .h-rt-redact [data-cv-ok]'); await sleep(600);
            const px = await p.$eval('dialog.h-retouch [data-rt-canvas]', c => [...c.getContext('2d').getImageData(Math.round(c.width * .3), Math.round(c.height * .3), 1, 1).data]);
            assert.ok(px[0] < 20 && px[1] < 20 && px[2] < 20, `noir : ${px}`);
            assert.ok((await p.$$eval('dialog.h-retouch .h-rt-history li span', l => l.map(s => s.textContent))).some(s => /Caviardage/.test(s)));
            await closeDialogs();
        });

        await t('🏷 Écrire dans le fichier (visionneuse) : date, GPS, légende, droits, personnes — le vivant n’est pas écrit ; nouvelle version, original gardé', async () => { await closeDialogs();
            await p.evaluate(id => window.LCNDA_APP.openLightbox([{id, filename: 'noce.jpg', title: 'Noce MAZAUD', media_type: 'image'}], 0), ID.noce);
            await p.waitForSelector('#lightbox #write-media-meta:not([hidden])', {timeout: 10000}); await p.click('#lightbox #write-media-meta');
            await p.waitForSelector('dialog[open] .h-mw');
            const people = await p.$$eval('dialog[open] [data-person]', l => l.map(c => ({h: c.dataset.hidden, on: c.checked, off: c.disabled})));
            assert.deepStrictEqual(people, [{h: '0', on: true, off: false}, {h: '1', on: false, off: true}], 'Jeanne (vivante) grisée');
            await p.check('dialog[open] [data-mw-on="rights"]'); await p.fill('dialog[open] [name=rights]', '© Famille DURAND');
            await p.click('dialog[open]:has(.h-mw) button[type=submit]');
            await p.waitForFunction(id => fetch(`api.php?action=media_meta_info&id=${id}`).then(r => r.json()).then(j => j.filename !== 'noce.jpg'), ID.noce, {timeout: 15000});
            const fn = php(`echo $pdo->query("SELECT filename FROM media WHERE id=${ID.noce}")->fetchColumn();`);
            assert.strictEqual(php(`echo $pdo->query("SELECT count(*) FROM media_versions WHERE media_id=${ID.noce} AND is_original=1 AND filename='noce.jpg'")->fetchColumn();`), '1', 'original gardé');
            const e = R.readEmbedded(fs.readFileSync(path.join(mediaDir, fn)));
            assert.strictEqual(e.exif.taken, '1954-07-14 10:30:00'); assert.strictEqual(e.exif.lat, 45.8336); assert.strictEqual(e.exif.description, 'Mariage de Pierre MAZAUD à Valombre');
            assert.deepStrictEqual(e.xmp.people, ['Pierre MAZAUD']); assert.ok(!JSON.stringify(e).includes('LACOMBE'), 'jamais le nom du vivant');
            assert.strictEqual(W.readMeta(fs.readFileSync(path.join(mediaDir, fn))).copyright, '© Famille DURAND');
            await p.evaluate(() => document.getElementById('lightbox')?.close?.()); await closeDialogs();
        });

        await t('⬛ Traitements par lot : carte « Caviarder » (zones dessinées sur la 1re image), copie noire à l’endroit voulu, sans métadonnées', async () => { await closeDialogs();
            await p.evaluate(id => window.LCNDA_EXT.openBatch({items: [id], recipe: {out: 'copy', cards: [{type: 'redact', p: {mode: 'black', zones: []}}]}}), ID.noce);
            await p.waitForFunction(() => document.querySelector('dialog.h-lot')?._lot?.files?.[0]?.ready, null, {timeout: 15000});
            await p.click('dialog.h-lot [data-cv-lot]'); await p.waitForSelector('dialog[open] [data-cv-layer]');
            const b = await p.$eval('dialog[open] [data-cv-layer]', e => { const r = e.getBoundingClientRect(); return {x: r.x, y: r.y, w: r.width, h: r.height}; });
            await p.mouse.move(b.x + b.w * .1, b.y + b.h * .1); await p.mouse.down(); await p.mouse.move(b.x + b.w * .5, b.y + b.h * .6, {steps: 4}); await p.mouse.up(); await sleep(200);
            // la carte se redessine pendant qu'on dessine (les formats de l'ordinateur viennent d'être reconnus…) : la zone n'est pas perdue
            await p.evaluate(() => { const c = document.querySelector('dialog.h-lot .h-lot-card'); c.replaceWith(c.cloneNode(true)); });
            await p.click('dialog[open]:has([data-cv-layer]) button[type=submit]'); await p.waitForFunction(() => !document.querySelector('dialog[open] [data-cv-layer]'), null, {timeout: 5000}); await sleep(100);
            const z = await p.evaluate(() => document.querySelector('dialog.h-lot')._lot.recipe.cards[0].p.zones);
            assert.strictEqual(z.length, 1); assert.ok(Math.abs(z[0].x - .1) < .02 && Math.abs(z[0].w - .4) < .03, JSON.stringify(z));
            await p.evaluate(() => document.querySelector('dialog.h-lot')._lot.run()); await p.waitForFunction(() => document.querySelector('dialog.h-lot')?.dataset.lotDone, null, {timeout: 20000});
            assert.strictEqual(await p.$eval('dialog.h-lot', d => d.dataset.lotBad), '0');
            const fn = php(`echo $pdo->query("SELECT filename FROM media WHERE title LIKE 'Noce MAZAUD%' AND id<>${ID.noce} ORDER BY id DESC LIMIT 1")->fetchColumn();`);
            const u = fs.readFileSync(path.join(mediaDir, fn)), e = R.readEmbedded(u);
            assert.ok(!e.exif.taken && !e.xmp.taken && !e.exif.lat, 'métadonnées parties : ' + JSON.stringify(e));
            const px = php(`$i = imagecreatefromstring(file_get_contents(MEDIA_DIR.'/${fn}')); $c = imagecolorat($i, 96, 72); $d = imagecolorat($i, 290, 220); echo json_encode([($c >> 16) & 255, ($c >> 8) & 255, $c & 255, ($d >> 16) & 255]);`);
            const [r, g, bl, out] = JSON.parse(px); assert.ok(r < 20 && g < 20 && bl < 20, `noir dans la zone : ${px}`); assert.ok(out > 150, 'hors de la zone : intact');
            await closeDialogs();
        });

        await t('🕐 Traitements par lot : « Décaler la date de prise » + 1 j 2 h → nouvelle version, image intacte', async () => { await closeDialogs();
            await p.evaluate(id => window.LCNDA_EXT.openBatch({items: [id], recipe: {out: 'version', cards: [{type: 'exifdate', p: {sign: 1, days: 0}}]}}), ID.cam);
            await p.waitForFunction(() => document.querySelector('dialog.h-lot')?._lot?.files?.[0]?.ready, null, {timeout: 15000});
            await p.fill('dialog.h-lot .h-lot-card [data-k=days]', '1'); await p.fill('dialog.h-lot .h-lot-card [data-k=hours]', '2'); await sleep(500);
            assert.deepStrictEqual(await p.evaluate(() => document.querySelector('dialog.h-lot')._lot.recipe.cards[0].p), {sign: 1, years: 0, days: 1, hours: 2, minutes: 0});
            await p.evaluate(() => document.querySelector('dialog.h-lot')._lot.run()); await p.waitForFunction(() => document.querySelector('dialog.h-lot')?.dataset.lotDone, null, {timeout: 20000});
            assert.strictEqual(await p.$eval('dialog.h-lot', d => d.dataset.lotBad), '0');
            const fn = php(`echo $pdo->query("SELECT filename FROM media WHERE id=${ID.cam}")->fetchColumn();`);
            assert.notStrictEqual(fn, 'appareil.jpg');
            const u = fs.readFileSync(path.join(mediaDir, fn)); assert.strictEqual(W.readMeta(u).date, '2001:02:04 06:05:06');
            const sos = x => x.subarray(x.indexOf(Buffer.from([0xff, 0xda])));
            assert.strictEqual(Buffer.compare(sos(u), sos(Buffer.from(cam.bytes))), 0, 'pixels intacts');
            assert.ok((await p.$eval('dialog.h-lot', d => d.textContent)).includes('🕐'), 'la note « avant → après »');
            await closeDialogs();
        });

        await t('390 px, clair et sombre : l’éditeur de PDF, « Écrire dans le fichier » et « Caviarder » ne débordent pas', async () => {
            await ctx.close();
            for (const theme of ['light', 'dark']) {
                const c2 = await browser.newContext({viewport: {width: 390, height: 844}});
                const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message)); q.on('dialog', d => { errs.push('dialogue : ' + d.message()); d.dismiss().catch(() => {}); });
                await q.goto(base); await ready(q);
                if (theme === 'dark') await q.evaluate(() => { const d = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); d.preset = 'dark'; localStorage.setItem('genealogie-design', JSON.stringify(d)); window.LCNDA_APP.applyDesign?.(); document.documentElement.dataset.theme = 'dark'; });
                const over = sel => q.evaluate(s => ({doc: document.documentElement.scrollWidth - window.innerWidth,
                    bad: [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 1 && !e.closest('.h-pdf-thumbs, .h-pdf-stage'); }).slice(0, 5).map(e => (e.className?.baseVal ?? e.className) || e.tagName)}), sel);
                await q.evaluate(id => window.LCNDA_EXT.openPdfEditor({id}), projectId); await q.waitForSelector('dialog.h-pdf[data-ready="1"]', {timeout: 30000}); await sleep(500);
                let o = await over('dialog.h-pdf *'); assert.ok(o.doc <= 1 && !o.bad.length, `${theme} éditeur : ${JSON.stringify(o)}`);
                const vis = await q.$eval('dialog.h-pdf [data-pdf-page]', e => { const r = e.getBoundingClientRect(); return r.width > 50 && r.right <= window.innerWidth + 1; }); assert.ok(vis, 'la page tient à l’écran');
                await q.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; d.close(); })); await sleep(200);
                await q.evaluate(id => window.LCNDA_EXT.writeMediaMeta(id), ID.noce); await q.waitForSelector('dialog[open] .h-mw'); await sleep(300);
                o = await over('dialog[open] *'); assert.ok(o.doc <= 1 && !o.bad.length, `${theme} écrire : ${JSON.stringify(o)}`);
                await q.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await sleep(200);
                await q.evaluate(id => window.LCNDA_EXT.openRedact({media: {id, filename: 'acte.png', title: 'Acte'}}), ID.acte); await q.waitForSelector('dialog[open] [data-cv-layer]'); await sleep(300);
                o = await over('dialog[open] *'); assert.ok(o.doc <= 1 && !o.bad.length, `${theme} caviarder : ${JSON.stringify(o)}`);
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
