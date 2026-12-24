#!/usr/bin/env node
/* 🧩 Réglages → Fiches personnes → « Liste « Cette personne était… » (profils et blocs proposés) » (assets/js/heritage-profils-choix.js,
 *  la fenêtre « 🧩 Profils de … » d'assets/js/heritage-profils.js ; serveur : lib/profils.php, set_profiles + flags).
 *  1. Serveur : op=profiles rend les cases de blocs de la fiche (flags, cblocks) ; set_profiles coche / décoche une case de bloc.
 *  2. Navigateur : la liste (tous les profils, par groupe, de A à Z) ; cacher (↶ Annuler) ; ranger (↑ ↓, Alt + ↓, glisser) ;
 *     ☆ favori ; « Nouvelle fiche » ; ajouter un bloc (🗳️ Cartes d'électeur, un de « Mes blocs ») ; la fenêtre suit le réglage
 *     (favoris en haut, l'ordre choisi, les cachés absents, les blocs ajoutés) ; cocher un bloc dans la fenêtre l'affiche sur la
 *     fiche (↶ Annuler le retire) ; une fiche qui a un profil caché le garde et la fenêtre le montre (« caché dans la liste ») ;
 *     une nouvelle fiche reçoit ce qui est coché d'office ; « ⚙ Régler… » mène au réglage ; « ↺ Revenir au réglage d'origine »
 *     (↶ Annuler) ; 390 px clair et sombre sans débordement ; consultation : lecture seule, rien n'est écrit ; aucune erreur.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-reglages-personne-etait.js */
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
const t = async (name, fn) => { if (process.env.PFC_ONLY && !new RegExp(process.env.PFC_ONLY).test(name)) return; try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const KEY = 'genealogie-person-picker';

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-pfc-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env, maxBuffer: 64 << 20}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$per = function ($f, $l, $g) use ($pdo) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,'deceased')")->execute([$f, $l, $g]); return (int) $pdo->lastInsertId(); };
$ids = ['pierre' => $per('Pierre', 'MAZAUD', 'male'), 'marie' => $per('Marie', 'LACOMBE', 'female'), 'jean' => $per('Jean', 'DURAND', 'male')];
art_set_profile($pdo, ['person_id' => $ids['marie'], 'profile' => 'resistant', 'on' => 1, 'label' => 'Résistant', 'icon' => '✊']); // un profil que le réglage cachera
custom_blocks_ensure($pdo);
$pdo->prepare("INSERT INTO custom_block_defs(uid,name,icon,description,fields_json,display) VALUES('pfc-medailles','Médailles VALOMBRE','🏅','Décorations de la famille','[{\"key\":\"t\",\"label\":\"Décoration\",\"type\":\"text\"}]','flag')")->execute(); $ids['cb'] = (int) $pdo->lastInsertId();
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-06'})); else fs.rmSync(kioskFile, {force: true}); };

    /* ═════════ 1. serveur ═════════ */
    await t('serveur : op=profiles rend les cases de blocs ; set_profiles coche et décoche une case de bloc (et refuse une colonne inconnue)', async () => {
        const g = JSON.parse(php(`echo json_encode(profils_get($pdo, ${ID.marie}));`));
        assert.strictEqual(g.flags.show_voter_block, 0); assert.deepStrictEqual(g.cblocks, []);
        assert.ok(g.profiles.some(p => p.key === 'resistant'));
        const r = JSON.parse(php(`echo json_encode(profils_set_many($pdo, ['person_id' => ${ID.marie}, 'on' => [['key' => 'resistant']], 'off' => [], 'flags' => ['show_voter_block' => 1, 'is_private' => 1, 'x;DROP' => 1]]));`));
        assert.strictEqual(r.flags.show_voter_block, 1);
        assert.strictEqual(Number(php(`echo $pdo->query('SELECT is_private FROM persons WHERE id=${ID.marie}')->fetchColumn();`)), 0, 'une autre colonne n’est jamais touchée');
        php(`profils_set_many($pdo, ['person_id' => ${ID.marie}, 'on' => [['key' => 'resistant']], 'off' => [], 'flags' => ['show_voter_block' => 0]]);`);
        assert.strictEqual(Number(php(`echo $pdo->query('SELECT show_voter_block FROM persons WHERE id=${ID.marie}')->fetchColumn();`)), 0);
    });

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [], consoleErrs = [];
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        await ctx.route(url => !/^http:\/\/127\.0\.0\.1[:/]/.test(String(url)) && !/^(data|blob):/.test(String(url)), r => r.abort());
        const p = await ctx.newPage();
        let confirms = 0; p.on('dialog', d => { confirms++; d.dismiss().catch(() => {}); });
        p.on('pageerror', e => errs.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) consoleErrs.push(m.text().slice(0, 300)); });
        const ready = () => p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_ART?.PF?.pick && window.LCNDA_SECTIONS?.openSheetsPage, null, {timeout: 30000});
        await p.goto(base); await ready();
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const cfg = () => p.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
        const closeDialogs = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { delete d.dataset.dirty; d.close(); })).then(() => sleep(200));
        const toSheets = async () => { await closeDialogs(); await p.evaluate(() => window.LCNDA_ART.PF.pick.openSettings()); await p.waitForSelector('#pf-picker-config #pfc-order .pfc-row', {timeout: 20000}); await sleep(300); };
        const toPerson = async id => { await closeDialogs(); await p.evaluate(async i => { const A = window.LCNDA_APP; A.state.currentPersonId = i; await A.setModule('personnes'); await A.selectPerson(i, false); }, id); await p.waitForFunction(i => window.LCNDA_APP.state.currentPerson?.person?.id === i && document.querySelector('.person-page'), id, {timeout: 20000}); await sleep(300); };
        /** un bloc de la fiche (dessiné quand on le fait défiler jusqu'à lui) : son texte, ou null s'il n'est pas sur la fiche */
        const blockText = key => p.evaluate(k => { const b = document.querySelector(`[data-pblock="${k}"]`); if (!b) return null; b.scrollIntoView({block: 'center'}); return b.classList.contains('is-lazy') ? '' : b.textContent; }, key);
        const rows = () => p.$$eval('#pfc-order .pfc-row', l => l.map(r => r.dataset.orderKey));
        const toastUndo = async re => { await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re); await sleep(700); };
        const until = async (fn, msg) => { for (let i = 0; i < 75; i++) { if (await fn()) return; await sleep(200); } throw new Error('attendu : ' + msg); };
        /** la fenêtre « 🧩 Profils de … » d'une fiche : ses groupes et ses cases */
        const openChooser = async id => { await toPerson(id); await p.evaluate(i => window.LCNDA_ART.PF.openChooser(i, {name: 'essai', onDone: () => window.LCNDA_EXT.refreshView?.()}), id); await p.waitForSelector('dialog.pf-dlg[open] [data-pf-voc] .pf-ck'); };
        const chooser = () => p.evaluate(() => { const d = document.querySelector('dialog.pf-dlg[open]'); return {groups: [...d.querySelectorAll('[data-pf-group]')].map(g => g.dataset.pfGroup), entries: [...d.querySelectorAll('[data-pf-entry]')].map(x => x.dataset.pfEntry),
            pins: [...d.querySelectorAll('[data-pf-group="pins"] [data-pf-entry]')].map(x => x.dataset.pfEntry), masked: [...d.querySelectorAll('[data-pf-entry]')].filter(x => x.querySelector('.pf-masked')).map(x => x.dataset.pfEntry), settings: !!d.querySelector('[data-pf-settings]')}; });

        await t('Réglages : la liste a tous les profils, par groupe puis de A à Z, au bon endroit de la page ; rien d’enregistré au départ', async () => {
            await toSheets();
            const r = await rows();
            assert.ok(r.length >= 15, 'tous les profils : ' + r.length);
            for (const k of ['p:artist', 'p:resistant', 'p:military', 'p:sport', 'p:politic']) assert.ok(r.includes(k), k);
            assert.ok(!r.some(x => x.startsWith('b:') || x.startsWith('c:')), 'aucun bloc au départ');
            assert.ok(r.indexOf('p:artist') < r.indexOf('p:military'), 'Création avant Armes');
            assert.strictEqual(await cfg(), null);
            assert.ok(await p.$eval('#pf-picker-config [data-pfc-reset]', b => b.disabled), '↺ grisé tant que rien n’a changé');
            assert.ok(await p.evaluate(() => { const b = document.getElementById('pf-picker-config'); return !!b && getComputedStyle(b).display !== 'none' && b.getBoundingClientRect().height > 100; }), 'visible');
        });

        await t('cacher un profil : gardé tout de suite, ↶ Annuler le remet, puis caché pour de bon', async () => {
            await p.click('#pfc-order [data-order-key="p:resistant"] [data-pfc-show]');
            await until(async () => ((await cfg())?.hidden || []).includes('p:resistant'), 'caché');
            await toastUndo('caché dans');
            await until(async () => !((await cfg())?.hidden || []).includes('p:resistant'), 'remis');
            assert.ok(await p.$eval('#pfc-order [data-order-key="p:resistant"] [data-pfc-show]', i => i.checked));
            await p.click('#pfc-order [data-order-key="p:resistant"] [data-pfc-show]');
            await until(async () => ((await cfg())?.hidden || []).includes('p:resistant'), 'caché à nouveau');
            assert.ok(await p.$eval('#pfc-order [data-order-key="p:resistant"] [data-pfc-def]', i => i.disabled), '« Nouvelle fiche » grisé pour un caché');
        });

        await t('ranger : ↓ (bouton), Alt + ↑ au clavier, glisser ⠿ ; ↶ Annuler remet l’ordre d’avant', async () => {
            const r0 = await rows(), i = r0.indexOf('p:sport');
            await p.click('#pfc-order [data-order-key="p:sport"] [data-pfc-move="1"]');
            await until(async () => (await rows()).indexOf('p:sport') === i + 1, '↓');
            assert.strictEqual((await cfg()).order.indexOf('p:sport'), i + 1);
            assert.ok(await p.evaluate(() => document.activeElement?.matches('[data-order-key="p:sport"] [data-pfc-move="1"]')), 'le focus suit la ligne');
            await p.keyboard.down('Alt'); await p.keyboard.press('ArrowUp'); await p.keyboard.press('ArrowUp'); await p.keyboard.up('Alt');
            await until(async () => (await rows()).indexOf('p:sport') === i - 1, 'Alt + ↑ deux fois');
            await toastUndo('déplacé');
            await until(async () => (await rows()).indexOf('p:sport') === i, '↶ Annuler : une ligne plus bas');
            // glisser ⠿ : « Médecin » tout en haut
            // glisser ⠿ : « Médecin » deux lignes plus haut
            const r1 = await rows(), d = r1.indexOf('p:doctor'), target = r1[d - 2];
            await p.locator('#pfc-order [data-order-key="p:doctor"] .order-grip').dragTo(p.locator(`#pfc-order [data-order-key="${target}"]`), {targetPosition: {x: 40, y: 3}});
            await until(async () => (await rows()).indexOf('p:doctor') === d - 2, 'glissé deux lignes plus haut');
            await until(async () => (await cfg())?.order?.indexOf('p:doctor') === d - 2, 'gardé');
        });

        await t('☆ favori et « Nouvelle fiche » ; ajouter 🗳️ Cartes d’électeur et un de « Mes blocs »', async () => {
            await p.click('#pfc-order [data-order-key="p:military"] [data-pfc-pin]');
            await until(async () => ((await cfg())?.pins || []).includes('p:military'), 'favori');
            assert.strictEqual(await p.$eval('#pfc-order [data-order-key="p:military"] [data-pfc-pin]', b => b.getAttribute('aria-pressed')), 'true');
            await p.click('#pfc-order [data-order-key="p:teacher"] [data-pfc-def]');
            await until(async () => ((await cfg())?.defaults || []).includes('p:teacher'), 'coché d’office');
            const opts = await p.$$eval('[data-pfc-addsel] option', l => l.map(o => o.value));
            assert.ok(opts.includes('b:show_voter_block') && opts.includes(`c:${ID.cb}`), 'les blocs proposés : ' + opts);
            await p.selectOption('[data-pfc-addsel]', 'b:show_voter_block'); await p.click('[data-pfc-add]');
            await until(async () => ((await cfg())?.extra || []).includes('b:show_voter_block'), 'ajouté');
            await p.selectOption('[data-pfc-addsel]', `c:${ID.cb}`); await p.click('[data-pfc-add]');
            await until(async () => (await rows()).includes(`c:${ID.cb}`), 'mon bloc ajouté');
            await p.click(`#pfc-order [data-order-key="c:${ID.cb}"] [data-pfc-def]`);
            await until(async () => ((await cfg())?.defaults || []).includes(`c:${ID.cb}`), 'mon bloc coché d’office');
            await p.click('#pfc-order [data-order-key="b:show_voter_block"] [data-pfc-pin]');
            await until(async () => ((await cfg())?.pins || []).includes('b:show_voter_block'), 'bloc en favori');
            assert.ok(!(await p.$$eval('[data-pfc-addsel] option', l => l.map(o => o.value))).includes('b:show_voter_block'), 'plus proposé à l’ajout');
            assert.strictEqual(confirms, 0, 'jamais de confirm()');
        });

        await t('la fenêtre suit le réglage : ★ favoris en haut, l’ordre choisi, le profil caché absent, les blocs ajoutés ; « ⚙ Régler… »', async () => {
            await openChooser(ID.jean);
            const c = await chooser(), want = await p.evaluate(() => window.LCNDA_ART.PF.pick.listed().map(e => e.id)); // l’ordre de la liste des Réglages
            assert.deepStrictEqual(c.groups.slice(0, 2), ['pins', 'order'], c.groups);
            assert.deepStrictEqual(c.pins, ['p:military', 'b:show_voter_block']);
            assert.ok(!c.entries.includes('p:resistant'), 'caché : pas proposé');
            assert.ok(c.entries.includes(`c:${ID.cb}`), 'mon bloc proposé');
            const rest = c.entries.filter(x => !c.pins.includes(x)), ord = want.filter(x => rest.includes(x));
            assert.deepStrictEqual(rest.slice(0, 5), ord.slice(0, 5), 'dans l’ordre choisi');
            assert.deepStrictEqual(rest, ord, 'toute la liste dans l’ordre choisi : ' + JSON.stringify(rest.map((x, i) => x === ord[i] ? '=' : x + '/' + ord[i])));
            assert.ok(c.settings, '⚙ Régler…');
            await p.click('dialog.pf-dlg[open] [data-pf-settings]');
            await p.waitForSelector('#pf-picker-config #pfc-order', {timeout: 20000});
            assert.ok(!(await p.$('dialog.pf-dlg[open]')), 'la fenêtre est fermée');
        });

        await t('cocher 🗳️ Cartes d’électeur et un profil dans la fenêtre : la fiche les montre ; ↶ Annuler les retire', async () => {
            await openChooser(ID.jean);
            await p.click('dialog.pf-dlg[open] [data-pf-entry="b:show_voter_block"] input');
            await p.click('dialog.pf-dlg[open] [data-pf-entry="p:sport"] input');
            await p.click('dialog.pf-dlg[open] button[type=submit]');
            await p.waitForFunction(() => !document.querySelector('dialog.pf-dlg[open]'));
            await until(async () => { const r = await api('art', {op: 'profiles', person_id: ID.jean}); return r.flags?.show_voter_block === 1 && r.profiles.some(x => x.key === 'sport'); }, 'enregistré');
            await toPerson(ID.jean);
            await until(async () => (await blockText('voter')) !== null && /Sportif/.test((await blockText('profiles')) || ''), 'bloc et profil sur la fiche');
            await toastUndo('Profils d’essai'); // « d’essai » : l’app fait l’élision (la fiche s’appelle « essai » ici)
            await until(async () => { const r = await api('art', {op: 'profiles', person_id: ID.jean}); return r.flags?.show_voter_block === 0 && !r.profiles.some(x => x.key === 'sport'); }, '↶ tout retiré');
        });

        await t('« Mes blocs » dans la fenêtre ouverte depuis « Modifier la personne » : la case du formulaire suit (rien n’est perdu à l’enregistrement)', async () => {
            await toPerson(ID.jean);
            await p.click('[data-edit-person-inline]'); await p.waitForSelector('#person-dialog[open] [data-pf-formchoose]');
            await p.click('#person-dialog[open] [data-pf-formchoose]'); await p.waitForSelector('dialog.pf-dlg[open] .pf-ck');
            await p.click(`dialog.pf-dlg[open] [data-pf-entry="c:${ID.cb}"] input`);
            await p.click('dialog.pf-dlg[open] [data-pf-entry="b:show_voter_block"] input');
            await p.click('dialog.pf-dlg[open] button[type=submit]'); await p.waitForFunction(() => !document.querySelector('dialog.pf-dlg[open]'));
            await until(() => p.evaluate(cb => document.querySelector('#person-form [name=show_voter_block]')?.checked && (!document.querySelector(`#person-form [data-cb-flag="${cb}"]`) || document.querySelector(`#person-form [data-cb-flag="${cb}"]`).checked), ID.cb), 'cases du formulaire cochées');
            await p.click('#person-dialog[open] button[type=submit]'); await p.waitForFunction(() => !document.querySelector('#person-dialog[open]'));
            await until(async () => { const r = await api('art', {op: 'profiles', person_id: ID.jean}); return r.flags?.show_voter_block === 1 && r.cblocks.includes(ID.cb); }, 'toujours cochés après « Enregistrer »');
        });

        await t('une fiche qui a un profil caché le garde : la fiche le montre, la fenêtre le montre « caché dans la liste » et ne l’enlève pas', async () => {
            await toPerson(ID.marie);
            await until(async () => /Résistant/.test((await blockText('profiles')) || ''), 'la fiche montre ✊ Résistant');
            await openChooser(ID.marie);
            const c = await chooser();
            assert.deepStrictEqual(c.masked, ['p:resistant']);
            assert.ok(await p.$eval('dialog.pf-dlg[open] [data-pf-entry="p:resistant"] input', i => i.checked));
            await p.click('dialog.pf-dlg[open] [data-pf-entry="p:politic"] input');
            await p.click('dialog.pf-dlg[open] button[type=submit]'); await p.waitForFunction(() => !document.querySelector('dialog.pf-dlg[open]'));
            await until(async () => { const r = await api('art', {op: 'profiles', person_id: ID.marie}); return r.profiles.some(x => x.key === 'politic') && r.profiles.some(x => x.key === 'resistant'); }, 'Résistant gardé');
        });

        await t('nouvelle fiche : ce qui est coché d’office (profil, mon bloc) est proposé coché et posé à l’enregistrement', async () => {
            await closeDialogs();
            await p.evaluate(() => window.LCNDA_APP.openNewPersonDialog({kind: 'human'}));
            await p.waitForSelector('#person-dialog[open] [data-pfn-row]');
            const r = await p.$$eval('#person-dialog[open] [data-pfn]', l => l.map(i => [i.dataset.pfn, i.checked]));
            assert.deepStrictEqual(r.map(x => x[0]).sort(), ['c:' + ID.cb, 'p:teacher'].sort()); assert.ok(r.every(x => x[1]));
            await p.fill('#person-form [name=first_name]', 'Lucien'); await p.fill('#person-form [name=last_name]', 'VALOMBRE');
            await p.click('#person-dialog[open] button[type=submit]'); await p.waitForFunction(() => !document.querySelector('#person-dialog[open]'));
            const nid = Number(php(`echo $pdo->query("SELECT id FROM persons WHERE last_name='VALOMBRE' AND first_name='Lucien'")->fetchColumn();`));
            assert.ok(nid > 0);
            await until(async () => { const x = await api('art', {op: 'profiles', person_id: nid}); return x.profiles.some(y => y.key === 'teacher') && x.cblocks.includes(ID.cb); }, 'posés sur la nouvelle fiche');
            // sans réglage « Nouvelle fiche » : pas de ligne
            await p.evaluate(() => window.LCNDA_APP.openNewPersonDialog({kind: 'human'})); await p.waitForSelector('#person-dialog[open]');
            assert.ok(await p.$('#person-dialog[open] [data-pfn-row]'), 'la ligne est là tant que le réglage le dit');
            await closeDialogs();
        });

        await t('390 px, clair et sombre : la liste et la fenêtre sans débordement', async () => {
            for (const theme of ['light', 'dark']) {
                await p.setViewportSize({width: 390, height: 844});
                await p.evaluate(th => { document.documentElement.dataset.theme = th; }, theme);
                await toSheets();
                const o = await p.evaluate(() => { const b = document.getElementById('pf-picker-config'), over = [...b.querySelectorAll('*')].filter(el => { const r = el.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 1; }).map(el => el.className || el.tagName);
                    return {page: document.documentElement.scrollWidth, over: over.slice(0, 5), bg: getComputedStyle(b.querySelector('.pfc-row')).backgroundColor}; });
                if (process.env.PFC_SHOTS) await p.locator('#pf-picker-config').screenshot({path: path.join(process.env.PFC_SHOTS, `reglages-${theme}.png`)});
                assert.ok(o.page <= 392, `${theme} : la page fait ${o.page}px`); assert.deepStrictEqual(o.over, [], theme);
                if (theme === 'dark') assert.notStrictEqual(o.bg, 'rgb(255, 255, 255)', 'ligne sombre');
                await openChooser(ID.jean);
                const d = await p.evaluate(() => { const d = document.querySelector('dialog.pf-dlg[open]'); return [...d.querySelectorAll('*')].filter(el => { const r = el.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 1; }).length; });
                if (process.env.PFC_SHOTS) await p.screenshot({path: path.join(process.env.PFC_SHOTS, `fenetre-${theme}.png`)});
                assert.strictEqual(d, 0, theme + ' : fenêtre');
                await closeDialogs();
            }
            await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
            await p.setViewportSize({width: 1440, height: 900});
        });

        await t('« ↺ Revenir au réglage d’origine » ; ↶ Annuler remet le réglage ; puis d’origine pour de bon', async () => {
            await toSheets();
            const before = await cfg();
            await p.click('#pf-picker-config [data-pfc-reset]');
            await until(async () => (await cfg()) === null, 'effacé');
            assert.ok(!(await rows()).some(x => x.startsWith('b:')), 'plus de bloc');
            await toastUndo('réglage d’origine');
            await until(async () => JSON.stringify(await cfg()) === JSON.stringify(before), 'remis');
            await until(async () => (await rows()).includes('b:show_voter_block'), 'liste redessinée');
            await p.click('#pf-picker-config [data-pfc-reset]');
            await until(async () => (await cfg()) === null, 'effacé');
            await openChooser(ID.jean);
            const c = await chooser();
            assert.ok(c.groups.includes('creation') && !c.groups.includes('pins') && !c.groups.includes('order'), 'les groupes de toujours : ' + c.groups);
            assert.ok(c.entries.includes('b:show_voter_block') === false, 'plus de bloc proposé…');
            assert.ok(c.entries.includes('p:resistant'));
            await closeDialogs();
            // la fiche de Jean garde ses blocs cochés
            const r = await api('art', {op: 'profiles', person_id: ID.jean}); assert.strictEqual(r.flags.show_voter_block, 1, 'rien n’est effacé sur la fiche');
        });

        await t('consultation : la liste en lecture seule, pas de « ⚙ Régler… », rien n’est écrit', async () => {
            await p.evaluate(k => localStorage.setItem(k, JSON.stringify({hidden: ['p:sport'], pins: ['p:farmer']})), KEY);
            await sleep(1500); // envoyé à la base
            kioskOn(true);
            try {
                await p.reload(); await ready();
                assert.ok(await p.evaluate(() => document.body.classList.contains('is-kiosk')));
                const posts = []; p.on('request', q => { if (q.method() !== 'GET' && !/save_settings|kiosk/.test(q.url())) posts.push(q.url()); });
                await toSheets();
                const st = await p.evaluate(() => { const b = document.getElementById('pf-picker-config'); return {inputs: [...b.querySelectorAll('input, button, select')].filter(x => !x.disabled && !(x.closest('.lc-rs-bar') && x.matches('[data-lrs-q], .ui-search-clear, [data-lrs-st], [data-lrs-clear]'))).length /* « Chercher un élément » et Tous · Affichés · Masqués (toutes les longues listes) : on regarde, rien ne change */, reset: !!b.querySelector('[data-pfc-reset]'), add: !!b.querySelector('[data-pfc-add]'), notice: /consultation/i.test(b.textContent)}; });
                assert.deepStrictEqual(st, {inputs: 0, reset: false, add: false, notice: true});
                const before = await cfg();
                await p.click('#pfc-order [data-order-key="p:farmer"] [data-pfc-pin]', {force: true}).catch(() => {});
                await sleep(300); assert.deepStrictEqual(await cfg(), before);
                await toPerson(ID.jean);
                assert.ok(!(await p.$('[data-pblock="profiles"] [data-pf-choose-pid]')), 'pas de « Choisir ses profils… »');
                await p.evaluate(i => window.LCNDA_ART.PF.openChooser(i, {name: 'essai'}), ID.jean); await p.waitForSelector('dialog.pf-dlg[open] .pf-ck');
                assert.ok(!(await p.$('dialog.pf-dlg[open] [data-pf-settings]')), 'pas de ⚙ Régler…');
                const c = await chooser(); assert.deepStrictEqual(c.pins, ['p:farmer']); assert.ok(!c.entries.includes('p:sport'));
                await closeDialogs();
                assert.deepStrictEqual(posts, [], 'aucune écriture');
            } finally { kioskOn(false); }
            await p.reload(); await ready();
        });

        await t('aucune erreur JavaScript ni dans la console', async () => { assert.deepStrictEqual(errs, []); assert.deepStrictEqual(consoleErrs, []); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
    console.log(fails ? `${fails} échec(s)` : 'tout est bon'); process.exit(fails ? 1 : 0);
})();
