#!/usr/bin/env node
/* 📚 Un registre entier, et un peu plus (heritage-atelier-registre.js, lib/atelier_registre.php, maquette docs/design/atelier-registre-et-plus.html) :
 *  📈 statistiques d'un registre (par année, mois par mois, mois de l'année ; années sans acte ; pic de sépultures ≥ 2 × l'habitude ;
 *     l'événement connu de l'app au même moment, en France ; « ✎ Noter dans le registre » et « ✕ Pas ça » avec ↶ Annuler),
 *     la même fenêtre depuis un recueil (« 📈 Courbes et pics ») et l'onglet « 📈 Statistiques » du « 📚 Registre entier » de l'Atelier ;
 *  🗺 la carte des lieux d'un acte (◐ noir et blanc, rien en ligne ; distance ; « 📍 Placer… » puis ↶ Annuler) ;
 *  📒 le répertoire des notaires (même nom + même commune regroupés, « ⤵ Fusionner » puis ↶ Annuler, personne vivante masquée,
 *     ligne de répertoire sans minute) ; le filtre « Notaire » des transcriptions ; le gabarit « Ligne de répertoire » ;
 *  📋 le relevé d'un registre (est-il prêt ? ordre par date ou par vue, colonne « Relu ») ; consultation : lecture seule.
 *   node tests/test-atelier-registre.js     (SHOTS=dossier pour les captures) */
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

let fails = 0, count = 0, cur = '';
const t = async (name, fn) => { cur = name; try { await Promise.race([fn(), new Promise((_, rej) => setTimeout(() => rej(new Error('plus de 90 s')), 90000).unref())]); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
for (const f of ['assets/js/heritage-atelier-registre.js']) { const r = spawnSync(process.execPath, ['--check', path.join(root, f)], {encoding: 'utf8'}); if (r.status) { console.error(r.stderr); process.exit(1); } }

(async () => {
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-registre-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], {cwd: root, encoding: 'utf8', env});
    // Registre de Sancoins, 8 vues (1705 → 1712) : chaque année 3 baptêmes, 1 mariage, 4 sépultures ; 1709 : 16 sépultures (12 de janvier à avril) ;
    // 1710 : 7 sépultures ; 1711 : aucun acte (une lacune). Des actes notariés : Me Jean DURAND et « Maître DURAND » à Sancoins (le même),
    // Me LACOMBE et Me LACAMBE à Givardon (à fusionner à la main), un répertoire de Me DURAND (une ligne reliée à sa minute, une autre non).
    const seed = php(String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(1,'Jean','MAZAUD','male','deceased'),(2,'Claire','VALOMBRE','female','living')");
$pdo->exec("INSERT INTO places(id,name,country,latitude,longitude) VALUES(1,'Sancoins','France',46.8333,2.9167),(2,'Givardon','France',46.8667,2.8333),(3,'Valombre','France',NULL,NULL)");
foreach (range(1, 8) as $id) { $im = imagecreatetruecolor(80, 100); imagefill($im, 0, 0, imagecolorallocate($im, 230, 215, 180)); imagepng($im, MEDIA_DIR . "/v$id.png"); }
$m = $pdo->prepare("INSERT INTO media(id,title,filename,thumbnail,media_type) VALUES(?,?,?,?,'image')"); foreach (range(1, 8) as $id) { $m->execute([$id, "Vue $id", "v$id.png", "v$id.png"]); }
$pdo->exec("INSERT INTO recueils(id,title) VALUES(1,'Registre de Sancoins 1705-1712')"); $pdo->exec("INSERT INTO recueil_versions(id,recueil_id,name) VALUES(1,1,'Photos')");
foreach (range(1, 8) as $i) { $pdo->exec("INSERT INTO recueil_pages(id,recueil_id,position,label) VALUES($i,1,$i,'f° $i')"); $pdo->exec("INSERT INTO recueil_images(recueil_id,version_id,page_id,media_id,role,position) VALUES(1,1,$i,$i,'page',$i)"); }
act_transcriptions_ensure($pdo);
$a = $pdo->prepare('INSERT INTO act_transcriptions(title,kind,media_id,date_text,place,body,data_json) VALUES(?,?,?,?,?,?,?)');
$mois = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
$first = 0;
foreach (range(1705, 1712) as $y) {
    if ($y === 1711) { continue; }
    $v = $y - 1704; $ok = $y === 1705 ? json_encode(['status' => 'checked']) : '{}';
    foreach ([2, 5, 9] as $mo) { $a->execute(["Baptême MAZAUD $y-$mo", 'bapteme', $v, "3 {$mois[$mo - 1]} $y", 'Sancoins', 'a été baptisé', $ok]); if (!$first) { $first = (int) $pdo->lastInsertId(); } }
    $a->execute(["Mariage LACOMBE $y", 'mariage', $v, "12 juin $y", 'Sancoins', 'mariage', $ok]);
    $s = $y === 1709 ? array_merge(array_fill(0, 4, 1), array_fill(0, 3, 2), array_fill(0, 3, 3), array_fill(0, 2, 4), [7, 8, 10, 11]) : ($y === 1710 ? [1, 2, 3, 5, 7, 9, 11] : [1, 4, 8, 11]);
    foreach ($s as $i => $mo) { $a->execute(["Sépulture DURAND $y-$i", 'sepulture', $v, ($i % 9 + 1) . " {$mois[$mo - 1]} $y", 'Sancoins', 'a été inhumé dans le cimetière de Sancoins, natif de la paroisse de Givardon', $ok]); }
}
$a->execute(['Sépulture sans date', 'sepulture', 8, '', 'Sancoins', 'x', '{}']);
$g = fn($f, $extra = []) => json_encode(['gabarit' => ['kind' => 'notarial', 'fields' => array_map(fn($v) => ['v' => $v], $f)]] + $extra, JSON_UNESCAPED_UNICODE);
$a->execute(['Vente MAZAUD', 'notarial', null, '12 mars 1750', '', 'vente d’un pré', $g(['notaire' => 'Me Jean DURAND, notaire à Sancoins', 'sorte' => 'Vente d’un pré', 'parties' => 'Pierre MAZAUD, Louis LACOMBE', 'prix' => '120 livres'])]); $n1 = (int) $pdo->lastInsertId();
$a->execute(['Contrat VALOMBRE', 'notarial', null, '3 mai 1752', '', 'contrat', $g(['notaire' => 'Maître DURAND', 'lieu' => 'Sancoins', 'sorte' => 'contrat de mariage', 'parties' => 'Claire VALOMBRE'], ['people' => [['name' => 'Claire VALOMBRE', 'person_id' => 2]]])]); $n2 = (int) $pdo->lastInsertId();
$a->execute(['Testament LACOMBE', 'notarial', null, '1760', '', 'testament', $g(['notaire' => 'Me LACOMBE', 'lieu' => 'Givardon', 'sorte' => 'Testament', 'parties' => 'Marie LACOMBE'])]); $n3 = (int) $pdo->lastInsertId();
$a->execute(['Quittance LACAMBE', 'notarial', null, '1761', '', 'quittance', $g(['notaire' => 'Me LACAMBE', 'lieu' => 'Givardon', 'sorte' => 'Quittance', 'parties' => 'Paul DURAND'])]); $n4 = (int) $pdo->lastInsertId();
$a->execute(['Répertoire DURAND 1750', 'repertoire', null, '1750', '', "12 Vente MAZAUD LACOMBE 12 mars 1750\n13 Quittance DURAND 20 mars 1750", json_encode(['gabarit' => ['kind' => 'repertoire', 'fields' => ['notaire' => ['v' => 'Me Jean DURAND'], 'lieu' => ['v' => 'Sancoins']],
    'lines' => [['num' => '12', 'date' => '12 mars 1750', 'nature' => 'Vente', 'parties' => 'MAZAUD, LACOMBE', 't' => 1, 'link' => $n1], ['num' => '13', 'date' => '20 mars 1750', 'nature' => 'Quittance', 'parties' => 'DURAND', 't' => 2]]]], JSON_UNESCAPED_UNICODE)]); $r1 = (int) $pdo->lastInsertId();
echo json_encode(['ok' => 1, 'first' => $first, 'n1' => $n1, 'n2' => $n2, 'n3' => $n3, 'n4' => $n4, 'r1' => $r1, 'kiosk' => kiosk_path()]);`);
    if (seed.status !== 0 || !/"ok"/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const S = JSON.parse(seed.stdout);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [], outside = [];
    const SHOTS = process.env.SHOTS || '';
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}, acceptDownloads: true});
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { errs.push('dialogue : ' + d.message()); d.dismiss(); });
        p.on('request', r => { const u = r.url(); if (!u.startsWith(base) && !/^(data|blob):/.test(u)) outside.push(`${cur}: ${u}`); });
        const shot = async n => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, n)}); } };
        await p.goto(base + '#listes'); await p.waitForFunction(() => window.LCNDA_EXT?.atelierRegistre && window.LCNDA_EXT?.txReleve && window.LCNDA_APP?.state?.csrf, null, {timeout: 30000});
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const post = (x, b) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, {}, {method: 'POST', body: z}).then(r => r?.result ?? r).catch(e => ({error: e.message})), [x, b]);
        const toasts = () => p.evaluate(() => [...document.querySelectorAll('.ui-toast')].map(x => x.textContent).join(' | '));
        const undoToast = re => p.evaluate(src => { const r = new RegExp(src); const x = [...document.querySelectorAll('.ui-toast')].reverse().find(y => r.test(y.textContent)); const b = x && [...x.querySelectorAll('button')].find(z => /Annuler/.test(z.textContent)); if (b) b.click(); return !!b; }, re.source);
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        /** 📐 l'atelier de mise en page s'ouvre pour de bon, avec le dessin dedans (une image PNG non vide, cadre du titre et de la légende) */
        const layoutOpened = async (click, title) => {
            await p.evaluate(() => document.querySelectorAll('dialog.ly-editor').forEach(d => { d.close(); d.remove(); }));
            await click();
            await p.waitForSelector('dialog.ly-editor[open] [data-ly-board] image', {state: 'attached', timeout: 20000}); await sleep(300);
            const r = await p.evaluate(() => { const d = document.querySelector('dialog.ly-editor[open]'); const im = [...d.querySelectorAll('[data-ly-board] image')].map(i => i.getAttribute('href') || '');
                return {name: d.querySelector('[data-ly-name]')?.value || '', board: d.querySelector('[data-ly-board]').textContent.replace(/\s+/g, ' '), img: im.find(s => /^data:image\/png/.test(s)) || '', nimg: im.length}; });
            assert.ok(r.img.length > 2000, `une vraie image dans le cadre (${r.nimg} image(s), ${r.img.length} octets)`);
            const px = await p.evaluate(src => new Promise(ok => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const D = g.getImageData(0, 0, c.width, c.height).data; let dark = 0; for (let i = 0; i < D.length; i += 4) if (D[i] + D[i + 1] + D[i + 2] < 600) dark++; ok({w: c.width, dark}); }; im.onerror = () => ok({w: 0, dark: 0}); im.src = src; }), r.img);
            assert.ok(px.w > 300 && px.dark > 500, `le dessin n’est pas une page blanche (${JSON.stringify(px)})`);
            assert.match(r.name, title); assert.match(r.board, title);
            await p.evaluate(() => document.querySelectorAll('dialog.ly-editor').forEach(d => { d.close(); d.remove(); }));
            return r;
        };
        const dlg = 'dialog[open].atr-dlg';

        /* ═════════ 📈 statistiques ═════════ */
        await t('📈 serveur : totaux, années, lacune 1711, pic 1709 (≥ 2 × l’habitude) avec le Grand Hiver (France), le plus fort de janvier à avril', async () => {
            const d = await api('atelier_registre', {op: 'stats', recueil: 1});
            assert.ok(!d.error, d.error);
            assert.deepEqual([d.totals.b, d.totals.m, d.totals.s], [21, 7, 44], JSON.stringify(d.totals));
            assert.deepEqual(d.years, [1705, 1712]); assert.deepEqual(d.gaps, [[1711, 1711]]); assert.equal(d.nodate, 1);
            assert.equal(d.peaks.length, 1, JSON.stringify(d.peaks.map(x => x.year)));
            const pk = d.peaks[0];
            assert.deepEqual([pk.year, pk.n, pk.usual, pk.next], [1709, 16, 4, 7]);
            assert.ok(pk.events.some(e => /Grand Hiver/i.test(e.title) && e.scope === 'France'), JSON.stringify(pk.events));
            assert.deepEqual([pk.best.from, pk.best.to, pk.best.n], [1, 4, 12], JSON.stringify(pk.best));
            assert.equal(d.by_month['1709-01'].s, 4); assert.ok(d.month_peaks.some(x => x.ym === '1709-01'), JSON.stringify(d.month_peaks)); assert.equal(d.moy[6].m, 7, 'les mariages de juin');
            const acts = await api('atelier_registre', {op: 'acts', recueil: 1, year: 1709, series: 's'}); assert.equal(acts.items.length, 16);
        });
        await t('📈 « ✎ Noter dans le registre » et « ✕ Pas ça » sont gardés avec le registre (et s’enlèvent)', async () => {
            const n = await post('atelier_registre_write', {op: 'mark', recueil: 1, year: 1709, kind: 'note', text: '1709, Grand Hiver'}); assert.ok(n.id, JSON.stringify(n));
            let d = await api('atelier_registre', {op: 'stats', recueil: 1}); assert.equal(d.peaks[0].notes[0].text, '1709, Grand Hiver');
            const ev = d.peaks[0].events.find(e => /Grand Hiver/i.test(e.title));
            const no = await post('atelier_registre_write', {op: 'mark', recueil: 1, year: 1709, kind: 'no', event_id: ev.id});
            d = await api('atelier_registre', {op: 'stats', recueil: 1}); assert.ok(!d.peaks[0].events.some(e => e.id === ev.id), 'écarté');
            await post('atelier_registre_write', {op: 'mark_delete', id: no.id}); await post('atelier_registre_write', {op: 'mark_delete', id: n.id});
            d = await api('atelier_registre', {op: 'stats', recueil: 1}); assert.ok(d.peaks[0].events.some(e => e.id === ev.id)); assert.equal((d.peaks[0].notes || []).length, 0);
        });
        await t('📈 la fenêtre « Courbes et pics » d’un recueil : résumé, courbe par année (lacune hachurée), alerte, Noter puis ↶ Annuler, mois par mois, saisons', async () => {
            await p.evaluate(() => window.LCNDA_EXT.atelierRegistre.openStats({recueil: 1, title: 'Registre de Sancoins 1705-1712'}));
            await p.waitForSelector(`${dlg} .atr-alert`, {timeout: 20000});
            const s = await p.evaluate(d => { const g = document.querySelector(d); return {txt: g.textContent.replace(/\s+/g, ' '), gap: g.querySelectorAll('.atr-gap').length, pts: g.querySelectorAll('.atr-pt').length, peak: g.querySelectorAll('.atr-pt.is-peak').length, layout: !!g.querySelector('[data-atr-layout]') || !window.LCNDA_EXT.layoutKit}; }, dlg);
            assert.match(s.txt, /Baptêmes 21/); assert.match(s.txt, /72 actes transcrits/); assert.match(s.txt, /1 année à regarder/);
            assert.match(s.txt, /1709 : 16 sépultures, 4 fois plus que d’habitude \(4 par an\)\. 1710 : encore 7\./);
            assert.match(s.txt, /Au même moment, d’après l’app :.*Grand Hiver/); assert.match(s.txt, /Le plus fort : janvier à avril 1709 \(12 sépultures en 4 mois\)/);
            assert.match(s.txt, /C’est une piste, pas une preuve/); assert.match(s.txt, /aucun acte \(1711\)/);
            assert.deepEqual([s.gap, s.pts, s.peak, s.layout], [1, 7, 1, true]);
            await shot('registre-stats.png');
            await p.click(`${dlg} [data-atr-note="1709"]`);
            await p.waitForSelector('dialog[open] input[name=t]'); assert.match(await p.inputValue('dialog[open] input[name=t]'), /1709, .*Grand Hiver/);
            await p.locator('dialog[open]:has(input[name=t]) button[type=submit]').click();
            await p.waitForFunction(() => /Noté dans le registre/.test([...document.querySelectorAll('.ui-toast')].map(x => x.textContent).join(' ')), null, {timeout: 10000});
            await p.waitForFunction(d => document.querySelector(d)?.querySelector('.atr-note'), dlg, {timeout: 10000});
            assert.ok(await undoToast(/Noté dans le registre/)); await p.waitForFunction(d => !document.querySelector(d)?.querySelector('.atr-note'), dlg, {timeout: 10000});
            await p.click(`${dlg} [data-atr-mode="month"]`); await p.waitForSelector(`${dlg} .atr-bar`);
            assert.equal(await p.locator(`${dlg} .atr-bar`).count(), 36); assert.ok(await p.locator(`${dlg} .atr-bar.is-peak`).count() >= 1, 'un mois au moins 3 fois l’habitude');
            await p.click(`${dlg} [data-atr-mode="moy"]`); await p.waitForSelector(`${dlg} [data-atr-chart] svg`);
            assert.match(await p.textContent(`${dlg} [data-atr-chart]`), /janv/);
            await p.click(`${dlg} [data-atr-see="1709"]`); await p.waitForFunction(() => document.querySelectorAll('dialog[open] [data-atr-open]').length === 16, null, {timeout: 10000});
            await closeDialogs();
        });
        await t('📈 le Résumé du recueil : l’événement dans la remarque, « 📈 Courbes et pics »', async () => {
            const d = await api('recueil_sens', {id: 1});
            const n = d.notes.find(x => x.type === 'deaths' && x.year === 1709); assert.ok(n && n.events.some(e => /Grand Hiver/i.test(e.title)) && n.ratio >= 2, JSON.stringify(d.notes));
            await p.evaluate(() => window.LCNDA_EXT.openRecueil(1));
            await p.waitForSelector('[data-rsn-host] [data-rsn-curves]', {timeout: 20000});
            assert.match(await p.textContent('[data-rsn-host]'), /4 fois plus que d’habitude.*Au même moment :.*Grand Hiver/s);
            await p.evaluate(() => document.querySelector('[data-rsn-host] [data-rsn-curves=""]').click()); await p.waitForSelector(`${dlg} .atr-alert`, {timeout: 20000}); await closeDialogs();
        });
        await t('📈 Atelier → « 📚 Registre entier » : l’onglet « 📈 Statistiques » ; « 📋 Relevé pour l’entraide… »', async () => {
            await p.evaluate(() => { const E = window.LCNDA_EXT; if (!E.__atrSpy) { E.__atrSpy = true; E.txPlugins.push(pl => { window.__plug = pl; }); } window.__plug = null; });
            await p.evaluate(id => window.LCNDA_EXT.openActTranscriber({id}), S.first);
            await p.waitForFunction(() => window.__plug?._v4b?.reg?.register, null, {timeout: 20000}); await sleep(500);
            await p.evaluate(() => window.LCNDA_EXT.txV4b.openRegister(window.__plug, {tab: 'stats'}));
            await p.waitForSelector('dialog[open] [data-tx4b-pane="stats"] .atr-alert', {timeout: 20000});
            assert.match(await p.textContent('dialog[open] [data-tx4b-pane="stats"]'), /1709 : 16 sépultures/);
            await p.locator('dialog[open] [data-tx4b-tab="views"]').click(); await p.waitForSelector('dialog[open] [data-tx4b-pane="views"]:not([hidden])');
            assert.ok(await p.locator('dialog[open] [data-tx4b-releve]').count());
        });

        await t('📐 la courbe « Courbes et pics » → « Améliorer dans l’atelier de mise en page » : l’atelier s’ouvre avec la courbe dedans', async () => {
            await closeDialogs();
            await p.evaluate(() => window.LCNDA_EXT.atelierRegistre.openStats({recueil: 1, title: 'Registre de Sancoins 1705-1712'}));
            await p.waitForSelector(`${dlg} [data-atr-layout]`, {timeout: 20000});
            assert.match((await p.textContent(dlg)).replace(/\s+/g, ' '), /Hors des courbes : 1 acte sans date lisible\./, 'au singulier pour 1');
            const r = await layoutOpened(() => p.click(`${dlg} [data-atr-layout]`), /Registre de Sancoins 1705-1712 · Par année/);
            assert.match(r.board, /Baptêmes : 21/);
            await closeDialogs();
        });

        /* ═════════ 📋 relevé ═════════ */
        await t('📋 relevé d’un recueil : est-il prêt ? (vue sans acte, actes pas relus, sans date) ; ordre par date ou par vue ; colonne « Relu »', async () => {
            const R = await api('atelier_registre', {op: 'ready', scope: 'recueil', recueil: 1});
            assert.equal(R.acts, 72); assert.deepEqual([R.views_total, R.views_todo], [8, 1]); assert.equal(R.next_view.view, 7); assert.equal(R.n_unreviewed, 72 - 8); assert.ok(R.n_nodate >= 1);
            const byDate = await api('atelier_plus2', {op: 'releve', scope: 'recueil', recueil: 1, order: 'date', relu: 1, private: 1});
            assert.deepEqual(byDate.columns.slice(-1)[0], ['relu', 'Relu']); assert.equal(byDate.rows[0].relu, 'oui'); assert.ok(byDate.rows.some(r => r.relu === 'non'));
            const ds = byDate.rows.map(r => r.date).filter(Boolean); assert.match(ds[0], /1705/); assert.match(ds[ds.length - 1], /1712/);
            const plain = await api('atelier_plus2', {op: 'releve', scope: 'recueil', recueil: 1, private: 1}); assert.ok(!plain.columns.some(c => c[0] === 'relu'));
            const skip = await api('atelier_plus2', {op: 'releve', scope: 'recueil', recueil: 1, skip_unreviewed: 1, private: 1}); assert.equal(skip.rows.length, 8); assert.equal(skip.hidden.unreviewed, 64);
            await closeDialogs();
            await p.evaluate(() => window.LCNDA_EXT.txReleve.open({recueil: {id: 1, title: 'Registre de Sancoins 1705-1712'}}));
            await p.waitForFunction(() => /ce registre est-il prêt/.test(document.querySelector('dialog[open] [data-ap2-ready]')?.textContent || ''), null, {timeout: 20000});
            const txt = (await p.textContent('dialog[open] [data-ap2-ready]')).replace(/\s+/g, ' ');
            assert.match(txt, /1 vues? pas encore transcrites? sur 8/); assert.match(txt, /64 actes pas relus/);
            assert.ok(await p.locator('dialog[open] [data-ap2-order="date"]').count() && await p.locator('dialog[open] [data-ap2-relu]').count());
            await shot('registre-releve.png'); await closeDialogs();
        });

        /* ═════════ 🗺 carte des lieux ═════════ */
        await t('🗺 lieux de l’acte : épingles numérotées, distance depuis le lieu de l’acte, lieu pas trouvé → « 📍 Placer… » (alias) puis ↶ Annuler', async () => {
            const r = await api('atelier_registre', {op: 'places', names: 'Givardon|Valombre-le-Haut', act_place: 'Sancoins'});
            assert.equal(r.places.Givardon.id, 2); assert.equal(r.places['Valombre-le-Haut'], null); assert.equal(r.act.id, 1);
            await p.evaluate(() => { const d = document.createElement('div'); d.id = 'atr-test-map'; d.className = 'h-tf-map'; d.style.width = '600px'; document.body.appendChild(d);
                window.LCNDA_EXT.atelierRegistre.mountPlacesMap(d, {places: [{name: 'Givardon', s: -1, e: -1}, {name: 'Valombre-le-Haut', s: -1, e: -1}], actPlace: 'Sancoins', text: ''}); });
            await p.waitForSelector('#atr-test-map .atr-pins', {timeout: 15000});
            const m = await p.evaluate(() => { const d = document.querySelector('#atr-test-map'); return {pts: d.querySelectorAll('.h-map-point').length, nb: !!d.querySelector('.map-bg-grid'), txt: d.textContent.replace(/\s+/g, ' '), place: d.querySelectorAll('[data-atr-place]').length, tiles: d.querySelectorAll('img').length}; });
            assert.equal(m.pts, 1); assert.ok(m.nb, 'fond ◐ noir et blanc'); assert.equal(m.tiles, 0, 'aucune tuile'); assert.match(m.txt, /Givardon\s*\d+ km/); assert.match(m.txt, /Valombre-le-Haut\s*pas trouvé dans les lieux de la base/); assert.equal(m.place, 1);
            const al = await post('atelier_registre_write', {op: 'place_alias', name: 'Valombre-le-Haut', place_id: 3});
            const r2 = await api('atelier_registre', {op: 'places', names: 'Valombre-le-Haut'}); assert.equal(r2.places['Valombre-le-Haut'].id, 3);
            await post('atelier_registre_write', {op: 'place_alias', name: 'Valombre-le-Haut', place_id: al.prev || 0});
            assert.equal((await api('atelier_registre', {op: 'places', names: 'Valombre-le-Haut'})).places['Valombre-le-Haut'], null);
            await p.evaluate(() => document.querySelector('#atr-test-map')?.remove());
        });
        await t('📐 la carte des lieux → « Améliorer dans l’atelier de mise en page » : l’atelier s’ouvre avec la carte dedans', async () => {
            await p.evaluate(() => { const d = document.createElement('div'); d.id = 'atr-test-map'; d.className = 'h-tf-map'; d.style.width = '600px'; document.body.appendChild(d);
                window.LCNDA_EXT.atelierRegistre.mountPlacesMap(d, {places: [{name: 'Givardon', s: -1, e: -1}, {name: 'Sancoins', s: -1, e: -1}], actPlace: 'Sancoins', text: ''}); });
            await p.waitForSelector('#atr-test-map [data-atr-maplayout]', {timeout: 15000});
            const r = await layoutOpened(() => p.click('#atr-test-map [data-atr-maplayout]'), /Les lieux de l’acte/);
            assert.match(r.board, /Givardon/);
            await p.evaluate(() => document.querySelector('#atr-test-map')?.remove());
        });
        await t('🗺 « 🧭 Ce que l’app a trouvé » → 📍 Lieux : « Liste | Carte », retenu', async () => {
            await closeDialogs();
            await p.evaluate(id => window.LCNDA_EXT.openActTranscriber({id}), S.first + 10);
            await p.waitForFunction(() => document.querySelector('dialog.h-tx-dlg [data-tx-body]'), null, {timeout: 15000}); await sleep(400);
            await p.evaluate(() => { const a = document.querySelector('dialog.h-tx-dlg [data-tx-body]'); a.value = 'Le 3 mars 1706 a été inhumé dans le cimetière de Sancoins Jean MAZAUD, natif de la paroisse de Givardon'; a.dispatchEvent(new Event('input')); });
            await p.evaluate(() => document.querySelector('dialog.h-tx-dlg [data-tx-step="find"]')?.click());
            await p.waitForSelector('dialog.h-tx-dlg [data-tx-cmd="detect"]', {state: 'visible', timeout: 10000}); await p.click('dialog.h-tx-dlg [data-tx-cmd="detect"]');
            await p.waitForSelector('[data-tf-sec="places"] [data-tf-pview="map"]', {timeout: 15000});
            await p.click('[data-tf-sec="places"] [data-tf-pview="map"]');
            await p.waitForSelector('[data-tf-sec="places"] .atr-pins', {timeout: 15000});
            assert.match(await p.textContent('[data-tf-sec="places"]'), /Givardon/);
            assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-atelier-registre') || '{}').placesView), 'map');
            await shot('registre-carte.png');
            await p.click('[data-tf-sec="places"] [data-tf-pview="list"]'); await p.waitForFunction(() => !document.querySelector('[data-tf-sec="places"] .atr-pins'));
            await p.evaluate(() => window.__plug.save()); await p.waitForFunction(() => !window.__plug.isDirty(), null, {timeout: 10000});
            await closeDialogs();
        });

        /* ═════════ 📒 répertoire des notaires ═════════ */
        await t('📒 serveur : Me Jean DURAND et « Maître DURAND » à Sancoins regroupés ; la personne vivante masquée ; la ligne de répertoire sans minute', async () => {
            const D = await api('atelier_registre', {op: 'notaires'});
            const du = D.notaries.find(g => g.key === 'durand|sancoins'); assert.ok(du, JSON.stringify(D.notaries.map(g => g.key)));
            assert.equal(du.name, 'Jean DURAND'); assert.equal(du.count, 3); assert.deepEqual([du.from, du.to], [1750, 1752]);
            const ids = du.acts.map(a => a.id); assert.ok(ids.includes(S.n1) && ids.includes(S.n2) && ids.includes(S.r1));
            const rep = du.acts.find(a => a.rep); assert.equal(rep.state, 'rep'); assert.equal(rep.date, '20 mars 1750'); assert.equal(du.acts.filter(a => a.rep).length, 1, 'la ligne reliée à sa minute n’est pas comptée deux fois');
            const hid = du.acts.find(a => a.id === S.n2); assert.ok(hid.hidden); assert.equal(hid.parties, ''); assert.ok(!JSON.stringify(D).includes('VALOMBRE'));
            assert.equal(du.acts.find(a => a.id === S.n1).nature, 'Vente');
            assert.equal(D.notaries.length, 3);
            const L = await api('act_transcriptions_page', {limit: 50, notary: 'durand|sancoins'});
            assert.deepEqual(L.items.map(x => x.id).sort((a, b) => a - b), [S.n1, S.n2, S.r1].sort((a, b) => a - b));
            const L0 = await api('act_transcriptions_page', {limit: 1}); assert.ok(L0.notaries.some(o => o[0] === 'durand|sancoins' && o[2] === 3), JSON.stringify(L0.notaries));
            const m = await api('atelier_registre', {op: 'rep_match', act_id: S.r1, date: '12 mars 1750', parties: 'MAZAUD, LACOMBE'}); assert.equal(m.items[0].id, S.n1);
        });
        await t('📒 la fenêtre : un notaire par carte, natures, tableau ; « ⤵ Fusionner » Me LACAMBE avec Me LACOMBE puis ↶ Annuler', async () => {
            await p.evaluate(() => window.LCNDA_EXT.atelierRegistre.openNotaires());
            await p.waitForSelector(`${dlg} .atr-not-item`, {timeout: 15000});
            assert.equal(await p.locator(`${dlg} .atr-not-item`).count(), 3);
            const txt = (await p.textContent(`${dlg} .atr-not-main`)).replace(/\s+/g, ' ');
            assert.match(txt, /Me Jean DURAND/); assert.match(txt, /aussi écrit : DURAND/); assert.match(txt, /Personne masquée/); assert.match(txt, /d’après le répertoire, minute pas transcrite/);
            assert.doesNotMatch(txt, /#\d|fiche n°/);
            await p.click(`${dlg} [data-atr-nat="Vente"]`); assert.equal(await p.locator(`${dlg} .atr-not-row`).count(), 1);
            await shot('registre-notaires.png');
            await p.click(`${dlg} [data-atr-nsel="lacambe|givardon"]`); await p.click(`${dlg} [data-atr-merge]`);
            await p.locator('.ui-actmenu [role=menuitem]').filter({hasText: 'LACOMBE'}).first().click(); await sleep(800);
            await p.waitForFunction(d => document.querySelectorAll(`${d} .atr-not-item`).length === 2, dlg, {timeout: 10000});
            const D = await api('atelier_registre', {op: 'notaires'}); assert.equal(D.notaries.find(g => g.key === 'lacombe|givardon').count, 2);
            await sleep(500); assert.ok(await undoToast(/Notaires fusionnés/));
            await p.waitForFunction(d => document.querySelectorAll(`${d} .atr-not-item`).length === 3 && document.querySelector(`${d} .atr-not-item.is-on`)?.dataset.atrNsel === 'lacambe|givardon', dlg, {timeout: 10000});
            await p.click(`${dlg} [data-atr-nsel="durand|sancoins"]`);
            await p.locator(`${dlg} .atr-not-row[data-atr-nopen="${S.n1}"]`).click();
            await p.waitForFunction(id => window.__plug && window.__plug.t.id === id, S.n1, {timeout: 20000});
        });
        await t('📒 gabarit « Ligne de répertoire » : une ligne par ligne de la page, « ⇣ Remplir d’après le texte », « 🔗 Relier », ↶ Annuler', async () => {
            await closeDialogs();
            await p.evaluate(id => window.LCNDA_EXT.openActTranscriber({id}), S.r1);
            await p.waitForFunction(id => window.__plug && window.__plug.t.id === id && document.querySelector('dialog.h-tx-dlg [data-tx-body]'), S.r1, {timeout: 20000}); await sleep(500);
            await p.evaluate(() => window.LCNDA_EXT.txGabarit.render(document.querySelector('dialog.h-tx-dlg [data-gab-box]') || (() => { const b = document.createElement('div'); b.setAttribute('data-gab-box', ''); document.querySelector('dialog.h-tx-dlg').appendChild(b); return b; })(), {kind: 'repertoire', gab: window.__plug.t.data.gabarit, text: window.__plug.area.value}));
            await p.waitForSelector('dialog.h-tx-dlg [data-atr-rep] .atr-rep-line', {timeout: 10000});
            assert.equal(await p.locator('dialog.h-tx-dlg [data-atr-rep] .atr-rep-line').count(), 2);
            assert.match(await p.textContent('dialog.h-tx-dlg [data-atr-rep]'), /Reliée à la minute transcrite/);
            await p.locator('dialog.h-tx-dlg [data-rep-i="1"] [data-rep-del]').click();
            assert.equal(await p.locator('dialog.h-tx-dlg [data-atr-rep] .atr-rep-line').count(), 1);
            await p.locator('dialog.h-tx-dlg [data-rep-fillall]').click();
            await p.waitForFunction(() => document.querySelectorAll('dialog.h-tx-dlg [data-atr-rep] .atr-rep-line').length === 2);
            const l2 = await p.evaluate(() => window.__plug.t.data.gabarit.lines[1]);
            assert.deepEqual([l2.num, l2.nature, l2.t], ['13', 'Quittance', 2], JSON.stringify(l2)); assert.match(l2.date, /20 mars 1750/); assert.match(l2.parties, /DURAND/);
            assert.ok(await undoToast(/lignes remplies/));
            await p.waitForFunction(() => window.__plug.t.data.gabarit.lines.length === 1);
            await p.locator('dialog.h-tx-dlg [data-rep-add]').click();
            await p.waitForFunction(() => window.__plug.t.data.gabarit.lines.length === 2 && window.__plug.t.data.gabarit.lines[1].num === '13');
            assert.ok(await p.evaluate(() => window.__plug.isDirty()));
        });

        /* ═════════ consultation ═════════ */
        await t('consultation : rien ne s’écrit (serveur) ; pas de « Noter », « Pas ça », « Fusionner » ni export de tableur (écran)', async () => {
            await closeDialogs();
            fs.writeFileSync(S.kiosk, JSON.stringify({hash: 'x', since: '2026-01-01'}));
            try {
                const w = await post('atelier_registre_write', {op: 'mark', recueil: 1, year: 1709, kind: 'note', text: 'x'}); assert.ok(w.error, JSON.stringify(w));
                const D = await api('atelier_registre', {op: 'notaires'}); assert.equal(D.readonly, true);
            } finally { fs.rmSync(S.kiosk, {force: true}); }
            await p.evaluate(() => document.body.classList.add('is-kiosk'));
            await p.evaluate(() => window.LCNDA_EXT.atelierRegistre.openStats({recueil: 1}));
            await p.waitForSelector(`${dlg} .atr-alert`, {timeout: 20000});
            assert.equal(await p.locator(`${dlg} [data-atr-note], ${dlg} [data-atr-no], ${dlg} [data-atr-colors]`).count(), 0);
            await closeDialogs();
            await p.evaluate(() => window.LCNDA_EXT.atelierRegistre.openNotaires()); await p.waitForSelector(`${dlg} .atr-not-item`);
            assert.equal(await p.locator(`${dlg} [data-atr-merge], ${dlg} [data-atr-nexport]`).count(), 0);
            await closeDialogs(); await p.evaluate(() => document.body.classList.remove('is-kiosk'));
        });
        await t('390 px clair et sombre : statistiques et répertoire sans débordement', async () => {
            await p.setViewportSize({width: 390, height: 844});
            for (const th of ['light', 'dark']) {
                await p.evaluate(x => document.documentElement.setAttribute('data-theme', x), th);
                for (const open of ['openStats', 'openNotaires']) {
                    await p.evaluate(f => window.LCNDA_EXT.atelierRegistre[f](f === 'openStats' ? {recueil: 1} : undefined), open);
                    await p.waitForSelector(`${dlg} ${open === 'openStats' ? '.atr-alert' : '.atr-not-item'}`, {timeout: 20000}); await sleep(300);
                    const o = await p.$eval(dlg, d => ({r: d.getBoundingClientRect().right, sw: d.scrollWidth, cw: d.clientWidth, doc: document.documentElement.scrollWidth}));
                    assert.ok(o.r <= 391 && o.sw <= o.cw + 1 && o.doc <= 391, `${open} ${th} ${JSON.stringify(o)}`);
                    await shot(`registre-${open}-390-${th}.png`); await closeDialogs();
                }
            }
            await p.setViewportSize({width: 1440, height: 900}); await p.evaluate(() => document.documentElement.removeAttribute('data-theme'));
        });
        await t('rien n’est parti vers Internet', () => assert.deepEqual(outside, []));
        await t('aucune erreur dans la page', () => assert.deepEqual(errs, []));
        void toasts;
    } finally { await browser.close(); proc.kill(); try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) {} }
    console.log(`${fails ? '✗' : '✓'} un registre entier (statistiques, carte des lieux, répertoire des notaires, relevé) : ${count} vérifications${fails ? `, ${fails} en échec` : ''}`);
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
