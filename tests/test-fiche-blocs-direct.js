#!/usr/bin/env node
/* 👁 ＋ Les blocs de la fiche : les cacher et les ajouter directement depuis la fiche (assets/js/app-fiche-blocs-direct.js,
 *  assets/css/fiche-blocs-direct.css ; réglages : app.js personBlockSettings / savePersonBlockSettings, app-sections.js).
 *  1. ⋯ d'un bloc → « 👁 Ne plus afficher ce bloc… » juste avant « ⚙ Réorganiser ce menu… » (et après « Cadre… ») ;
 *     « Sur toutes les fiches » (premier, coché) : le bloc part de toutes les fiches, Réglages → Apparence le montre caché ; ↶ Annuler.
 *  2. « Sur la fiche de … seulement » : l'exception de la fiche, le point bleu « Rangement propre à cette fiche », les autres fiches gardent
 *     le bloc ; le choix est retenu ; « ↺ Reprendre celui de toutes les fiches ».
 *  3. « ＋ Ajouter un bloc » : la fenêtre commune (blk-pick, 🔍 collée), « Cachés sur cette fiche » (caché partout / ici seulement),
 *     « Pas encore utilisés », l'interrupteur ; un clic remet le bloc (à sa place, ou en bas), ↶ Annuler.
 *  4. Fiche d'animal : un ⋯ sur chaque bloc, réglage des animaux à part. 5. Consultation : ni ligne ni bouton.
 *  6. 390 px clair et sombre ; anglais ; aucune erreur JavaScript, aucun dialogue du navigateur.
 *  Noms inventés : MAZAUD, LACOMBE.   node tests/test-fiche-blocs-direct.js */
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
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-fbd-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(name,county,country,latitude,longitude) VALUES('Tulle','Corrèze','France',45.27,1.77)");
$ins = function ($f, $l, $g, $st) use ($pdo) { $pdo->prepare('INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,?)')->execute([$f, $l, $g, $st]); return (int) $pdo->lastInsertId(); };
$ids = ['jean' => $ins('Jean', 'MAZAUD', 'male', 'deceased'), 'marie' => $ins('Marie', 'LACOMBE', 'female', 'deceased')];
$pdo->exec("INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES('person',{$ids['jean']},{$t('BIRT')},'12 mars 1850',1850,1),('person',{$ids['marie']},{$t('BIRT')},'5 juin 1852',1852,1)");
$pdo->exec("INSERT INTO notes(entity_type,entity_id,body) VALUES('person',{$ids['jean']},'Une note sur Jean'),('person',{$ids['marie']},'Une note sur Marie')");
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/jean/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const watch = q => { q.on('pageerror', e => errs.push(e.message)); q.on('dialog', d => { errs.push('dialogue du navigateur : ' + d.message()); d.dismiss().catch(() => {}); });
        q.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) console.log('  [console] ' + m.text().slice(0, 300)); }); };
    const ready = q => q.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.ficheBlocs && window.LCNDA_SECTIONS && window.LCNDA_UI?.menus, null, {timeout: 60000});
    const openPerson = async (q, id) => { await q.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { delete d.dataset.dirty; d.close(); }));
        await q.evaluate(i => { document.querySelectorAll('[data-fbd-addrow]').forEach(x => x.remove()); window.LCNDA_APP.state.currentPersonId = 0; window.LCNDA_APP.openPersonById(i); }, id);
        await q.waitForFunction(i => Number(window.LCNDA_APP.state.currentPerson?.person?.id) === i && document.querySelector('#workspace .person-page [data-fbd-addrow]'), id, {timeout: 20000}); await sleep(500); };
    const has = (q, key) => q.evaluate(k => !!document.querySelector(`#workspace .person-page [data-pblock="${k}"]`), key);
    const ls = (q, k) => q.evaluate(x => JSON.parse(localStorage.getItem(x) || 'null'), k);
    const toastUndo = async (q, re) => { await q.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
        await q.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re); await sleep(800); };
    /** ouvre le ⋯ d'un bloc, rend les lignes du menu */
    const menuOf = async (q, key) => {
        await q.evaluate(() => document.querySelectorAll('.ui-actmenu').forEach(m => m.remove()));
        await q.evaluate(k => { const c = document.querySelector(`#workspace [data-pblock="${k}"]`); if (!c) throw new Error(`pas de bloc ${k} (fiche ${window.LCNDA_APP.state.currentPerson?.person?.id}) : ` + [...document.querySelectorAll('#workspace [data-pblock]')].map(x => x.dataset.pblock).join(' ')); c.scrollIntoView({block: 'center'}); c.querySelector(':scope > .card-head [data-pin-block], :scope > .card-head [data-fbd-more]').click(); }, key);
        await q.waitForSelector('.ui-actmenu', {timeout: 5000});
        return q.$$eval('.ui-actmenu button', bs => bs.map(b => b.textContent.replace(/\s+/g, ' ').trim()));
    };
    const clickMenu = (q, re) => q.evaluate(r => [...document.querySelectorAll('.ui-actmenu button')].find(b => new RegExp(r).test(b.textContent)).click(), re);

    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        await ctx.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; try { localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} });
        const p = await ctx.newPage(); watch(p);
        await p.goto(base); await ready(p);

        await t('⋯ d’un bloc : « 👁 Ne plus afficher ce bloc… » juste avant « Réorganiser ce menu… », après « Cadre… »', async () => {
            await openPerson(p, ID.jean);
            assert.ok(await has(p, 'events'), 'le bloc Événements est là');
            const rows = await menuOf(p, 'events');
            const i = rows.findIndex(r => /Ne plus afficher ce bloc…/.test(r)), cfg = rows.findIndex(r => /Réorganiser ce menu/.test(r)), cad = rows.findIndex(r => /Cadre…/.test(r));
            assert.ok(i >= 0, 'la ligne est là : ' + rows.join(' | '));
            assert.strictEqual(cfg, i + 1, 'juste avant « Réorganiser ce menu… » : ' + rows.join(' | '));
            assert.ok(cad < 0 || cad < i, 'après « Cadre… »');
            assert.ok(/Mettre dans le tableau de bord/.test(rows[0]), 'le 📌 reste en premier');
            // elle est rangeable comme les autres lignes (genealogie-menus)
            await clickMenu(p, 'Réorganiser ce menu'); await p.waitForSelector('dialog[open] .menu-cfg', {timeout: 5000});
            assert.match(await p.textContent('dialog[open] .menu-cfg'), /Ne plus afficher ce bloc/);
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await sleep(200);
        });

        await t('« Sur toutes les fiches » (premier, coché) : le bloc part partout, Réglages → Apparence le montre caché ; ↶ Annuler le remet', async () => {
            await menuOf(p, 'events'); await clickMenu(p, 'Ne plus afficher ce bloc');
            await p.waitForSelector('dialog[open].fbd-dlg', {timeout: 5000});
            const opts = await p.$$eval('dialog[open] .fbd-opt', ls2 => ls2.map(l => ({t: l.textContent.replace(/\s+/g, ' ').trim(), on: l.querySelector('input').checked})));
            assert.match(opts[0].t, /^Sur toutes les fiches/); assert.ok(opts[0].on, 'le premier choix est coché');
            assert.match(opts[1].t, /Sur la fiche de Jean MAZAUD seulement/);
            assert.match(await p.textContent('dialog[open] h2'), /Ne plus afficher « Événements »/);
            await p.click('dialog[open] button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('#workspace [data-pblock="events"]'), null, {timeout: 5000});
            assert.ok((await ls(p, 'genealogie-person-blocks')).hidden.includes('events'), 'gardé dans « toutes les fiches »');
            assert.strictEqual(await ls(p, `genealogie-person-blocks-${ID.jean}`), null, 'pas d’exception');
            assert.ok(await p.evaluate(() => /est caché sur toutes les fiches/.test([...document.querySelectorAll('.ui-toast')].map(x => x.textContent).join(' '))), 'le message');
            const inSettings = await p.evaluate(() => { const box = document.createElement('div'); box.innerHTML = window.LCNDA_SECTIONS.editorHtml({kind: 'human', personId: 0}); return box.querySelector('[data-fsed-block="events"]')?.classList.contains('is-hidden'); });
            assert.ok(inSettings, 'Réglages → Apparence : « Événements » caché');
            await toastUndo(p, 'est caché sur toutes les fiches');
            await p.waitForFunction(() => !!document.querySelector('#workspace [data-pblock="events"]'), null, {timeout: 5000});
            assert.ok(!((await ls(p, 'genealogie-person-blocks'))?.hidden || []).includes('events'), 'remis');
            // caché partout : aussi sur la fiche de Marie (puis remis)
            const saved = await p.evaluate(() => localStorage.getItem('genealogie-person-blocks'));
            await p.evaluate(() => window.LCNDA_EXT.ficheBlocs.hide('events', 'all')); await sleep(300);
            await openPerson(p, ID.marie); assert.ok(!await has(p, 'events'), 'parti aussi de la fiche de Marie');
            await p.evaluate(v => localStorage.setItem('genealogie-person-blocks', v), saved);
            await openPerson(p, ID.jean); assert.ok(await has(p, 'events'));
        });

        await t('« Sur la fiche de … seulement » : exception, point bleu, les autres fiches gardent le bloc ; le choix est retenu ; ↺ Reprendre', async () => {
            await menuOf(p, 'notes'); await clickMenu(p, 'Ne plus afficher ce bloc');
            await p.waitForSelector('dialog[open].fbd-dlg');
            await p.check('dialog[open] .fbd-opt input[value="here"]'); await p.click('dialog[open] button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('#workspace [data-pblock="notes"]'), null, {timeout: 5000});
            const exc = await ls(p, `genealogie-person-blocks-${ID.jean}`);
            assert.ok(exc && exc.hidden.includes('notes'), 'l’exception de la fiche');
            assert.ok(!((await ls(p, 'genealogie-person-blocks'))?.hidden || []).includes('notes'), 'toutes les fiches : inchangé');
            assert.match(await p.textContent('#workspace .fsec-own'), /Rangement propre à cette fiche/);
            assert.ok(await p.$('#workspace .fsec-own .fsec-own-dot'), 'le point bleu');
            assert.match(await p.evaluate(() => [...document.querySelectorAll('.ui-toast')].map(x => x.textContent).join(' ')), /caché sur la fiche de Jean MAZAUD/);
            // le choix est retenu
            await menuOf(p, 'events'); await clickMenu(p, 'Ne plus afficher ce bloc'); await p.waitForSelector('dialog[open].fbd-dlg');
            assert.ok(await p.$eval('dialog[open] .fbd-opt input[value="here"]', i => i.checked), 'le dernier choix est retenu');
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await sleep(200);
            await openPerson(p, ID.marie); assert.ok(await has(p, 'notes'), 'Marie garde le bloc'); assert.ok(!await p.$('#workspace .fsec-own'), 'pas de point bleu chez Marie');
            await openPerson(p, ID.jean);
            await p.click('#workspace [data-fsec-unown]'); await sleep(600);
            assert.strictEqual(await ls(p, `genealogie-person-blocks-${ID.jean}`), null, 'exception effacée');
            assert.ok(await has(p, 'notes'), 'le bloc est revenu');
        });

        await t('« ＋ Ajouter un bloc » : fenêtre commune, groupes, étiquettes, 🔍, interrupteur ; ajouter ici seulement puis partout ; ↶ Annuler', async () => {
            await p.evaluate(() => window.LCNDA_EXT.ficheBlocs.hide('sources', 'all')); await sleep(300);
            await p.evaluate(() => window.LCNDA_EXT.ficheBlocs.hide('refs', 'here')); await sleep(300);
            assert.ok(!await has(p, 'sources') && !await has(p, 'refs'));
            const btn = await p.$('#workspace .person-page [data-fbd-addrow] [data-fbd-add-open]');
            assert.ok(btn, 'le bouton en bas de la fiche'); assert.match(await btn.textContent(), /＋ Ajouter un bloc/);
            assert.ok(await p.evaluate(() => { const b = document.querySelector('[data-fbd-addrow]'); return !b.nextElementSibling; }), 'tout en bas');
            await btn.click(); await p.waitForSelector('dialog[open].blk-pick.fbd-add-dlg', {timeout: 5000});
            assert.match(await p.textContent('dialog[open] h2'), /Ajouter un bloc à la fiche/);
            const groups = await p.$$eval('dialog[open] [data-blk-lib-grp] > summary', s => s.map(x => x.textContent.trim()));
            assert.deepStrictEqual(groups.slice(0, 2), ['Cachés sur cette fiche', 'Pas encore utilisés'], groups.join(' | '));
            const tag = k => p.$eval(`dialog[open] [data-fbd-pick="k:${k}"] .fbd-tag`, e => e.textContent).catch(() => '');
            assert.strictEqual(await tag('sources'), 'caché partout'); assert.strictEqual(await tag('refs'), 'caché ici seulement');
            assert.ok(await p.$('dialog[open] [data-blk-lib-grp="unused"] [data-fbd-pick="k:family_objects"]'), '« Objets de famille » pas encore utilisé');
            assert.ok(!await p.$('dialog[open] [data-fbd-pick="k:events"]'), 'un bloc affiché n’est pas proposé');
            const card = await p.$eval('dialog[open] [data-fbd-pick="k:family_objects"]', c => ({ico: !!c.querySelector('.blk-pick-ico'), b: c.querySelector('strong').textContent, s: c.querySelector('small')?.textContent || ''}));
            assert.ok(card.ico && /Objets de famille/.test(card.b) && card.s, 'icône, titre, description');
            const search = await p.$eval('dialog[open] .blk-lib-search', e => { const s = getComputedStyle(e); return {pos: s.position, bg: s.backgroundColor}; });
            assert.strictEqual(search.pos, 'sticky'); assert.ok(!/rgba\(0, 0, 0, 0\)|transparent/.test(search.bg), 'opaque');
            await p.fill('dialog[open] [data-blk-lib-q]', 'objets'); await sleep(150);
            assert.ok(await p.$eval('dialog[open] [data-fbd-pick="k:sources"]', c => c.hidden), 'la recherche filtre');
            await p.fill('dialog[open] [data-blk-lib-q]', ''); await p.dispatchEvent('dialog[open] [data-blk-lib-q]', 'input');
            const seg = await p.$$eval('dialog[open] [data-fbd-scope]', bs => bs.map(b => ({t: b.textContent, on: b.classList.contains('is-active')})));
            assert.deepStrictEqual(seg.map(x => x.t), ['sur toutes les fiches', 'sur cette fiche seulement']); assert.ok(seg[0].on, 'toutes les fiches au départ');
            const winW = await p.$eval('dialog[open]', d => d.getBoundingClientRect().width); assert.ok(winW > 900, 'large : ' + winW);
            // ici seulement
            await p.click('dialog[open] [data-fbd-scope="here"]');
            await p.click('dialog[open] [data-fbd-pick="k:sources"]');
            await p.waitForFunction(() => !!document.querySelector('#workspace [data-pblock="sources"]'), null, {timeout: 5000});
            assert.ok((await ls(p, 'genealogie-person-blocks')).hidden.includes('sources'), 'toutes les fiches : toujours caché');
            assert.ok(!(await ls(p, `genealogie-person-blocks-${ID.jean}`)).hidden.includes('sources'), 'montré ici');
            await toastUndo(p, 'ajouté sur la fiche de Jean MAZAUD');
            assert.ok(!await has(p, 'sources'), '↶ Annuler le recache');
            // partout, un bloc jamais utilisé : en bas de la fiche
            await p.click('#workspace [data-fbd-add-open]'); await p.waitForSelector('dialog[open].fbd-add-dlg');
            assert.ok(await p.$eval('dialog[open] [data-fbd-scope="here"]', b => b.classList.contains('is-active')), 'l’interrupteur est retenu');
            await p.click('dialog[open] [data-fbd-scope="all"]');
            await p.click('dialog[open] [data-fbd-pick="k:family_objects"]'); await sleep(600);
            const g = await ls(p, 'genealogie-person-blocks'), e = await ls(p, `genealogie-person-blocks-${ID.jean}`);
            assert.ok(!g.hidden.includes('family_objects') && !e.hidden.includes('family_objects'), 'montré partout (et dans l’exception de la fiche)');
            assert.strictEqual(g.order[g.order.length - 1], 'family_objects', 'en bas de la fiche');
            assert.match(await p.evaluate(() => [...document.querySelectorAll('.ui-toast')].map(x => x.textContent).join(' ')), /ajouté sur toutes les fiches/);
            // un bloc caché revient à sa place d'avant
            await p.click('#workspace [data-fbd-add-open]'); await p.waitForSelector('dialog[open].fbd-add-dlg');
            const before = (await ls(p, 'genealogie-person-blocks')).order.indexOf('sources');
            await p.click('dialog[open] [data-fbd-pick="k:sources"]'); await sleep(600);
            assert.strictEqual((await ls(p, 'genealogie-person-blocks')).order.indexOf('sources'), before, 'même place');
            assert.ok(await has(p, 'sources'));
        });

        await t('📏 « Taille de ce bloc… » : juste avant « Ne plus afficher », aperçu sur la fiche, Annuler remet, toutes les fiches / seulement ici, ↶ Annuler', async () => {
            await openPerson(p, ID.jean);
            const span = k => p.evaluate(x => (document.querySelector(`#workspace [data-pblock="${x}"]`).className.match(/\bspan-(\d+)\b/) || [])[1], k);
            const rows = await menuOf(p, 'notes');
            const iz = rows.findIndex(r => /Taille de ce bloc…/.test(r)), ih = rows.findIndex(r => /Ne plus afficher ce bloc…/.test(r));
            assert.ok(iz >= 0 && ih === iz + 1, 'juste avant « Ne plus afficher » : ' + rows.join(' | '));
            const was = await span('notes'), before = await p.evaluate(() => localStorage.getItem('genealogie-person-blocks') || '{}');
            await clickMenu(p, 'Taille de ce bloc'); await p.waitForSelector('dialog[open].fbd-dlg [data-fbd-w]', {timeout: 5000});
            assert.match(await p.textContent('dialog[open] h2'), /Taille de « Notes »/);
            assert.strictEqual(await p.$$eval('dialog[open] [data-fbd-w]', b => b.length), 6, '6 largeurs');
            assert.ok(await p.$eval(`dialog[open] [data-fbd-w="${was}"]`, b => b.getAttribute('aria-pressed') === 'true'), 'la largeur actuelle est choisie');
            // aperçu tout de suite, puis Annuler : la fiche reprend sa taille, rien n'est gardé
            await p.click('dialog[open] [data-fbd-w="4"]'); assert.strictEqual(await span('notes'), '4', 'aperçu ⅓');
            await p.click('dialog[open] .modal-actions [data-h-close]'); await sleep(300);
            assert.strictEqual(await span('notes'), was, 'Annuler : taille d’avant');
            assert.ok(!((await ls(p, 'genealogie-person-blocks'))?.widths || {}).notes || ((await ls(p, 'genealogie-person-blocks')).widths.notes === was), 'rien de gardé');
            // toutes les fiches (premier choix) : ½ ; Marie aussi ; ↶ Annuler remet
            await menuOf(p, 'notes'); await clickMenu(p, 'Taille de ce bloc'); await p.waitForSelector('dialog[open].fbd-dlg [data-fbd-w]');
            assert.ok(await p.$eval('dialog[open] .fbd-opt input[value="all"]', i => i.checked), 'toutes les fiches, coché d’abord');
            await p.click('dialog[open] [data-fbd-w="6"]'); await p.click('dialog[open] button[type=submit]'); await sleep(600);
            assert.strictEqual((await ls(p, 'genealogie-person-blocks')).widths.notes, '6', 'gardé pour toutes les fiches');
            assert.strictEqual(await span('notes'), '6');
            assert.match(await p.evaluate(() => [...document.querySelectorAll('.ui-toast')].map(x => x.textContent).join(' ')), /½ largeur sur toutes les fiches/);
            await openPerson(p, ID.marie); assert.strictEqual(await span('notes'), '6', 'Marie aussi');
            await openPerson(p, ID.jean);
            await menuOf(p, 'notes'); await clickMenu(p, 'Taille de ce bloc'); await p.waitForSelector('dialog[open].fbd-dlg [data-fbd-w]');
            await p.check('dialog[open] .fbd-opt input[value="here"]'); await p.click('dialog[open] [data-fbd-w="3"]'); await p.click('dialog[open] button[type=submit]'); await sleep(600);
            assert.strictEqual((await ls(p, `genealogie-person-blocks-${ID.jean}`)).widths.notes, '3', 'exception de Jean');
            assert.strictEqual((await ls(p, 'genealogie-person-blocks')).widths.notes, '6', 'toutes les fiches inchangé');
            assert.ok(await p.$('#workspace .fsec-own .fsec-own-dot'), 'le point bleu');
            await toastUndo(p, 'sur la fiche de Jean MAZAUD'); await sleep(300);
            assert.strictEqual(await span('notes'), '6', '↶ Annuler : ½ revient');
            // le choix « seulement ici » est retenu
            await menuOf(p, 'notes'); await clickMenu(p, 'Taille de ce bloc'); await p.waitForSelector('dialog[open].fbd-dlg [data-fbd-w]');
            assert.ok(await p.$eval('dialog[open] .fbd-opt input[value="here"]', i => i.checked), 'dernier choix retenu');
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await sleep(200);
            await p.evaluate(([i, v]) => { localStorage.setItem('genealogie-person-blocks', v); localStorage.removeItem('genealogie-fiche-blocs-portee'); localStorage.removeItem(`genealogie-person-blocks-${i}`); }, [ID.jean, before]); // les réglages comme avant cette étape
            await openPerson(p, ID.jean);
        });

        await t('fiche d’animal : un ⋯ sur chaque bloc, « Ne plus afficher » et « ＋ Ajouter un bloc » avec les réglages des animaux', async () => {
            const pid = await p.evaluate(async () => { const A = window.LCNDA_APP; const r = await A.api('save_pet', {}, {method: 'POST', body: {id: 0, data: {name: 'Pacha', species: 'chat', sex: 'M', owners: [], titles: [], vaccines: [], tests: [], measures: [], events: []}}});
                const id = Number(r?.id || r?.result?.id); const pet = await A.api('pet', {id}); return Number(pet.person_id || pet.result?.person_id); });
            assert.ok(pid > 0, 'animal créé');
            await openPerson(p, pid);
            assert.strictEqual(await p.evaluate(() => window.LCNDA_APP.state.currentPerson.person.kind), 'animal');
            assert.ok(await p.$('#workspace [data-pblock="identity"] > .card-head [data-fbd-more]'), 'un ⋯ sur le bloc');
            const rows = await menuOf(p, 'identity');
            assert.ok(rows.some(r => /Ne plus afficher ce bloc/.test(r)), rows.join(' | '));
            await clickMenu(p, 'Ne plus afficher ce bloc'); await p.waitForSelector('dialog[open].fbd-dlg');
            assert.match(await p.textContent('dialog[open] .fbd-opts'), /fiches d’animaux/);
            await p.check('dialog[open] .fbd-opt input[value="all"]'); await p.click('dialog[open] button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('#workspace [data-pblock="identity"]'), null, {timeout: 5000});
            assert.ok((await ls(p, 'genealogie-animal-blocks')).hidden.includes('identity'), 'gardé pour les animaux');
            assert.ok(!(await ls(p, 'genealogie-person-blocks')).hidden.includes('identity'), 'pas pour les personnes');
            await p.click('#workspace [data-fbd-add-open]'); await p.waitForSelector('dialog[open].fbd-add-dlg');
            assert.ok(await p.$('dialog[open] [data-blk-lib-grp="hidden"] [data-fbd-pick="k:identity"]'), 'Identité dans « Cachés »');
            assert.ok(await p.$('dialog[open] [data-blk-lib-grp="unused"] [data-fbd-pick="k:pets"]'), 'un bloc caché au départ chez les animaux');
            assert.match(await p.textContent('dialog[open] .eyebrow'), /FICHE D’ANIMAL/);
            await p.click('dialog[open] [data-fbd-pick="k:identity"]');
            await p.waitForFunction(() => !!document.querySelector('#workspace [data-pblock="identity"]'), null, {timeout: 5000});
        });

        await t('consultation (kiosque) : ni « Ne plus afficher », ni « ＋ Ajouter un bloc »', async () => {
            kioskOn(true);
            try {
                await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && document.body.classList.contains('is-kiosk') && window.LCNDA_EXT?.ficheBlocs, null, {timeout: 30000});
                await p.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.jean);
                await p.waitForFunction(i => Number(window.LCNDA_APP.state.currentPerson?.person?.id) === i && document.querySelector('#workspace .person-page'), ID.jean, {timeout: 20000}); await sleep(800);
                assert.ok(!await p.$('#workspace [data-fbd-addrow], #workspace [data-fbd-more], #workspace [data-pin-block]'), 'rien');
                await p.evaluate(() => window.LCNDA_EXT.ficheBlocs.openAdd()); await sleep(300);
                assert.ok(!await p.$('dialog[open].fbd-add-dlg'), 'la fenêtre ne s’ouvre pas');
            } finally { kioskOn(false); } // (la suite part de pages neuves)
        });
        await ctx.close();

        // les blocs qui arrivent en défilant (app-fiche-lazy.js, NON coupé ici) rappellent ext.afterPerson en ne montrant que ces blocs :
        // avant, chaque arrivée ajoutait une ligne « ＋ Ajouter un bloc » de plus (25 en bas de la fiche, vu par une testeuse)
        await t('blocs arrivés en défilant : toujours UNE seule ligne « ＋ Ajouter un bloc »', async () => {
            const cL = await browser.newContext({viewport: {width: 1200, height: 500}});
            await cL.addInitScript(() => { try { localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} });
            const q = await cL.newPage(); watch(q);
            await q.goto(base); await ready(q);
            await q.evaluate(i => window.LCNDA_APP.openPersonById(i), ID.jean);
            await q.waitForFunction(() => document.querySelector('#workspace .person-page [data-fbd-addrow]'), null, {timeout: 20000});
            for (let k = 0; k < 30; k++) { await q.evaluate(() => { document.getElementById('workspace').scrollTop += 300; window.scrollBy(0, 300); }); await sleep(400); }
            await sleep(2000);
            assert.strictEqual(await q.evaluate(() => document.querySelectorAll('#workspace .person-page [data-fbd-addrow]').length), 1);
            await cL.close();
        });

        await t('anglais : la ligne, le choix, la fenêtre', async () => {
            const c2 = await browser.newContext({viewport: {width: 1280, height: 900}});
            await c2.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; try { if (!sessionStorage.getItem('fbd-en')) { localStorage.setItem('lcnda-langue', 'en'); sessionStorage.setItem('fbd-en', '1'); } } catch (_) {} });
            const q = await c2.newPage(); watch(q);
            await q.goto(base); await ready(q);
            await q.waitForFunction(() => window.LCNDA_I18N?.getLang?.() === 'en', null, {timeout: 15000});
            await openPerson(q, ID.marie);
            const rows = await menuOf(q, 'notes');
            assert.ok(rows.some(r => /Stop showing this block…/.test(r)), rows.join(' | '));
            await clickMenu(q, 'Stop showing this block'); await q.waitForSelector('dialog[open].fbd-dlg');
            const txt = await q.textContent('dialog[open]');
            assert.match(txt, /On all records/); assert.match(txt, /On Marie LACOMBE’s record only/);
            await q.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await sleep(200);
            await q.click('#workspace [data-fbd-add-open]'); await q.waitForSelector('dialog[open].fbd-add-dlg');
            const t2 = await q.textContent('dialog[open]');
            assert.match(t2, /Add a block to the record/); assert.match(t2, /Not used yet/); assert.match(t2, /on this record only/);
            assert.match(await q.textContent('#workspace [data-fbd-add-open]'), /Add a block/);
            await c2.close();
        });

        await t('390 px, clair et sombre : le bouton et la fenêtre ne débordent pas', async () => {
            for (const theme of ['light', 'dark']) {
                const c3 = await browser.newContext({viewport: {width: 390, height: 844}});
                await c3.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
                const q = await c3.newPage(); watch(q);
                await q.goto(base); await ready(q);
                await q.evaluate(th => { if (th === 'dark') { const d = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); d.preset = 'dark'; localStorage.setItem('genealogie-design', JSON.stringify(d)); window.LCNDA_APP.applyDesign(); } }, theme);
                await openPerson(q, ID.jean);
                if (theme === 'dark') assert.strictEqual(await q.evaluate(() => document.documentElement.dataset.theme), 'dark');
                const b = await q.$eval('#workspace [data-fbd-add-open]', e => { e.scrollIntoView(); const r = e.getBoundingClientRect(), s = getComputedStyle(e); return {right: r.right, bg: s.backgroundColor, color: s.color}; });
                assert.ok(b.right <= 391, `${theme} : bouton ${b.right}`); assert.notStrictEqual(b.bg, b.color);
                await q.click('#workspace [data-fbd-add-open]'); await q.waitForSelector('dialog[open].fbd-add-dlg');
                await sleep(300);
                const over = await q.evaluate(() => { const d = document.querySelector('dialog[open]'); return {doc: document.documentElement.scrollWidth - innerWidth, dlg: d.getBoundingClientRect().right - innerWidth,
                    bad: [...d.querySelectorAll('.blk-pick-card, .fbd-scope, .fbd-scope button, .modal-actions > *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1; }).map(e => e.className).slice(0, 5)}; });
                assert.ok(over.doc <= 1 && over.dlg <= 1 && !over.bad.length, `${theme} : ${JSON.stringify(over)}`);
                await q.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await sleep(200);
                await menuOf(q, 'notes'); await clickMenu(q, 'Ne plus afficher ce bloc'); await q.waitForSelector('dialog[open].fbd-dlg');
                const o2 = await q.evaluate(() => [...document.querySelectorAll('dialog[open] .fbd-opt')].map(e => e.getBoundingClientRect().right - innerWidth));
                assert.ok(o2.every(x => x <= 1), `${theme} : le petit choix déborde ${o2}`);
                await c3.close();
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
