'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📝 Notes rapides (assets/js/app-notes-rapides.js, assets/css/notes-rapides.css, lib/notes_rapides.php,
 * assets/i18n/src/notes-relecture-lieu.tsv) :   node tests/test-notes-rapides.js
 *  1. code : chargé par index.php (avec son CSS) ; le bouton est dans « Boutons en haut à droite » (clé « notes ») ; le raccourci
 *     ⌥⌘N / Ctrl+Alt+N est dans SHORTCUT_DEFS (donc F1 et Réglages → Raccourcis) et ne prend la touche de personne ; le réglage
 *     « genealogie-notes-rapides » est dans les 💾 Réglages enregistrés ; tables par qnote_ensure (pas de migration numérotée) ;
 *     textes traduits ; pas de confirm() ; node --check, php -l ;
 *  2. navigateur (1440 clair, 1440 sombre, 390 clair et sombre) : le bouton carré 📝 (même taille que ◫), caché puis remontré par
 *     la liste des boutons du haut ; Ctrl+Alt+N ouvre le panneau AU-DESSUS de la fiche (on ne change pas d'écran) ; une note
 *     s'enregistre toute seule et retient l'endroit (Personnes › Jean MAZAUD, ↗ y ramène) ; tri (A → Z, plus anciennes, par
 *     endroit) ; dossiers (créer, ranger par le menu et en glissant, renommer, supprimer avec ↶ Annuler) ; épingler ;
 *     supprimer avec ↶ Annuler ; tout est encore là après rechargement ; mode consultation : pas de bouton, pas de raccourci,
 *     l'API refuse ; 390 px : rien ne déborde, rien de collé ; aucune erreur JS.
 * Noms inventés seulement (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
let pass = 0, fail = 0;
const t = async (name, fn) => { try { await fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n    ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n    ')); } };

(async () => {
    console.log('Le code');
    await t('index.php charge le fichier et son CSS ; la liste des boutons du haut connaît « notes »', () => {
        const idx = read('index.php');
        assert.match(idx, /<script src="assets\/js\/app-notes-rapides\.js\?v=\d+" defer><\/script>/);
        assert.match(idx, /<link rel="stylesheet" href="assets\/css\/notes-rapides\.css\?v=\d+">/);
        assert.ok(idx.indexOf('app-notes-rapides.js') > idx.indexOf('assets/js/app.js'), 'après app.js');
        const ap = read('assets/js/app-apparence.js');
        assert.match(ap, /\['notes', '#notes-rapides-open', '📝', /);
        assert.doesNotMatch(ap.match(/const TB_OWN = \[[^\]]*\]/)[0], /notes/, 'réglage ordinaire : montré au départ, caché par la liste');
    });
    await t('le raccourci ⌥⌘N / Ctrl+Alt+N : dans SHORTCUT_DEFS, libre, sur le bouton ; le réglage est dans les 💾 Réglages enregistrés', () => {
        const app = read('assets/js/app.js');
        const defs = [...app.matchAll(/sc\('([a-z_0-9]+)','[a-z]+','[^']*',('[^']*'|\{[^}]*\})/g)].map(m => [m[1], m[2]]);
        const mine = defs.filter(d => d[0] === 'quick_notes');
        assert.equal(mine.length, 1);
        assert.equal(mine[0][1], "'Mod+Alt+N'");
        assert.deepEqual(defs.filter(d => d[0] !== 'quick_notes' && /'Mod\+Alt\+N'|:'Mod\+Alt\+N'/.test(d[1])), [], 'personne d’autre ne la prend');
        assert.match(app, /\['#notes-rapides-open','quick_notes'\]/);
        assert.match(app, /'genealogie-notes-rapides', \/\/ 📝/);
    });
    await t('serveur : tables par qnote_ensure, routes qnote_ dans api.php ; php -l ; node --check ; pas de confirm()', () => {
        const lib = read('lib/notes_rapides.php');
        assert.match(lib, /function qnote_ensure\(PDO \$pdo\)/);
        assert.match(lib, /CREATE TABLE IF NOT EXISTS quick_notes/);
        assert.match(lib, /CREATE TABLE IF NOT EXISTS quick_note_folders/);
        assert.match(read('api.php'), /str_starts_with\(\$action, 'qnote_'\)\) \{ require_once __DIR__ \. '\/lib\/notes_rapides\.php'; qnote_dispatch/);
        assert.doesNotMatch(read('lib/migrations.php'), /quick_notes/, 'pas de migration numérotée');
        const js = read('assets/js/app-notes-rapides.js');
        assert.doesNotMatch(js, /\bconfirm\(|\balert\(/);
        assert.doesNotMatch(js, /Personne #|fiche n°/);
        assert.equal(spawnSync(process.execPath, ['--check', path.join(appRoot, 'assets/js/app-notes-rapides.js')]).status, 0);
    });
    await t('les textes sont dans notes-relecture-lieu.tsv (8 langues) et traduits', () => {
        const tsv = read('assets/i18n/src/notes-relecture-lieu.tsv').split('\n');
        assert.equal(tsv[0].trim(), 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        tsv.slice(1).filter(l => l.trim() && !l.startsWith('#')).forEach(l => assert.equal(l.split(' ¦ ').length, 8, l));
        const en = JSON.parse(read('assets/i18n/en.json'));
        const used = [...read('assets/js/app-notes-rapides.js').matchAll(/\bT\('([^'\\]*(?:\\.[^'\\]*)*)'/g)].map(m => m[1]);
        assert.ok(used.length > 20);
        for (const k of used) assert.ok(Object.prototype.hasOwnProperty.call(en, k), 'traduit : ' + k);
        for (const k of ['Les plus récentes', 'Les plus anciennes', 'A → Z', 'Par endroit', 'Notes rapides (un bloc-notes au-dessus de l’écran)', '📝 Notes rapides : ouvrir ou fermer, au-dessus de l’écran']) assert.ok(k in en, k);
    });

    let pw = null; try { pw = require('/opt/node22/lib/node_modules/playwright'); } catch (_) { try { pw = require('playwright'); } catch (__) { pw = null; } }
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— navigateur ou PHP absent : partie navigateur sautée'); console.log(`\n${pass} ✓, ${fail} ✗`); process.exit(fail ? 1 : 0); }
    await t('php -l lib/notes_rapides.php', () => assert.equal(spawnSync(phpPath, ['-l', path.join(appRoot, 'lib/notes_rapides.php')]).status, 0));
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-notes-rapides-'));
    fs.mkdirSync(path.join(tmp, 'media'), {recursive: true});
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$ins = $pdo->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(?,?,?,?,?)");
$ins->execute([1, 'Jean', 'MAZAUD', 'male', 'deceased']);
$ins->execute([2, 'Marie', 'LACOMBE', 'female', 'deceased']);
$ins->execute([3, 'Paul', 'DURAND', 'male', 'deceased']);
$pdo->exec('UPDATE persons SET is_start=1 WHERE id=1');
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (seed.status !== 0 || !/ok/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    const kill = () => { try { proc.kill(); } catch (_) {} };
    process.on('exit', kill);
    for (let i = 0; i < 300; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    const {detect} = require('./test-rien-de-colle.js');
    const browser = await pw.chromium.launch();
    const errors = [];
    const open = async ({width = 1440, dark = false, keep = null} = {}) => {
        const ctx = keep || await browser.newContext({viewport: {width, height: 900}, colorScheme: dark ? 'dark' : 'light'});
        if (!keep) {
            await ctx.addInitScript(() => { try { if (!sessionStorage.getItem('qn-init')) { sessionStorage.setItem('qn-init', '1'); localStorage.setItem('genealogie-premier-vu', '1'); localStorage.setItem('genealogie-visite-guidee', JSON.stringify({seen: true})); localStorage.setItem('genealogie-last-route', '#tableau-de-bord'); localStorage.setItem('genealogie-je-veux', JSON.stringify({show: 'never'})); } } catch (_) {} });
            await ctx.route(u => !u.toString().startsWith(base), r => r.abort()); // sans Internet
        }
        const p = await ctx.newPage();
        p.on('pageerror', e => errors.push(`${width}${dark ? ' sombre' : ''} : ${e.message}`));
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|favicon|net::ERR|423/.test(m.text())) errors.push(`${width} : ${m.text()}`); });
        p.on('dialog', d => d.dismiss().catch(() => {}));
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.notesRapides && window.LCNDA_APPARENCE && document.querySelector('#notes-rapides-open'), null, {timeout: 60000});
        if (dark) await p.evaluate(() => { localStorage.setItem('genealogie-design', JSON.stringify({preset: 'dark'})); window.LCNDA_APP.applyDesign ? window.LCNDA_APP.applyDesign() : null; });
        await p.waitForTimeout(400);
        return p;
    };
    const visible = (p, sel) => p.evaluate(sel => { const e = document.querySelector(sel); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none'; }, sel);
    const noHScroll = async (p, what) => assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1), false, `${what} : pas de défilement de côté`);
    const inside = async (p, what) => { const r = await p.$eval('#notes-rapides', e => { const b = e.getBoundingClientRect(); const out = [...e.querySelectorAll('*')].filter(x => { const r = x.getBoundingClientRect(); return r.width > 0 && (r.right > b.right + 1 || r.left < b.left - 1); }).map(x => x.className || x.tagName).slice(0, 5); return {l: b.left, r: innerWidth - b.right, out}; }); assert.ok(r.l >= 0 && r.r >= 0, `${what} : le panneau tient dans l’écran ${JSON.stringify(r)}`); assert.deepEqual(r.out, [], `${what} : rien ne dépasse du panneau`); };
    const glue = async (p, what) => { const bad = await p.evaluate(detect, {root: '#notes-rapides', min: 4}); assert.deepEqual(bad, [], `${what} : rien de collé`); };
    const notes = p => p.evaluate(() => window.LCNDA_APP.api('qnote_list'));
    const typeNote = async (p, text) => { await p.fill('#notes-rapides [data-qn-text]', text); await p.waitForFunction(() => /Enregistré/.test(document.querySelector('#notes-rapides [data-qn-status]')?.textContent || ''), null, {timeout: 15000}); };
    const firstLines = p => p.$$eval('#notes-rapides .qn-item .qn-first', e => e.map(x => x.textContent.replace('📌', '').trim()));

    try {
        console.log('Navigateur 1440');
        let p = await open();
        await t('le bouton 📝 est un bouton carré de la rangée du haut, comme ◫, avec « Notes rapides »', async () => {
            assert.equal(await visible(p, '#notes-rapides-open'), true);
            const b = await p.$eval('#notes-rapides-open', e => ({cls: e.className, label: e.getAttribute('aria-label'), txt: e.textContent.trim(), parent: e.parentElement.className, w: e.offsetWidth, h: e.offsetHeight, sc: e.dataset.shortcut || ''}));
            const ref = await p.$eval('#side-panel-open', e => ({w: e.offsetWidth, h: e.offsetHeight}));
            assert.match(b.cls, /\bscreen-tool\b/); assert.equal(b.label, 'Notes rapides'); assert.equal(b.txt, '📝'); assert.equal(b.parent, 'topbar-meta');
            assert.deepEqual({w: b.w, h: b.h}, ref, 'même taille que ◫');
            assert.match(b.sc, /N$/, 'le raccourci dans la bulle : ' + b.sc);
        });
        await t('caché puis remontré par « Boutons en haut à droite » (comme les autres carrés)', async () => {
            await p.evaluate(() => window.LCNDA_APPARENCE.topbarSetShown('notes', false));
            await p.waitForTimeout(200);
            assert.equal(await visible(p, '#notes-rapides-open'), false);
            assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-topbar-buttons')).hidden.includes('notes')), true);
            await p.evaluate(() => { const st = window.LCNDA_APP.state; st.maintenanceTab = 'nav_menus'; st.regATab = {...(st.regATab || {}), nav_menus: 'Boutons du haut'}; return window.LCNDA_APP.setModule('maintenance'); });
            await p.waitForSelector('#lc-tb-order [data-order-key="notes"] [data-tb-show]', {timeout: 30000});
            assert.equal(await p.$eval('#lc-tb-order [data-order-key="notes"] [data-tb-show]', e => e.checked), false);
            await p.click('#lc-tb-order [data-order-key="notes"] [data-tb-show]'); await p.waitForTimeout(500);
            assert.equal(await visible(p, '#notes-rapides-open'), true);
            const order = await p.$$eval('#lc-tb-order .order-row', e => e.map(x => x.dataset.orderKey));
            assert.ok(order.indexOf('notes') >= 0 && order.indexOf('notes') < order.indexOf('aide'), 'rangé avec les autres, avant « ? »');
        });
        await t('Ctrl+Alt+N sur une fiche : le panneau s’ouvre au-dessus, on reste sur la fiche ; la note retient l’endroit', async () => {
            await p.evaluate(() => window.LCNDA_APP.openPersonById(1));
            await p.waitForFunction(() => window.LCNDA_APP.state.module === 'personnes' && window.LCNDA_APP.state.currentPerson?.person?.id === 1, null, {timeout: 30000});
            await p.waitForTimeout(500);
            const before = await p.evaluate(() => ({hash: location.hash, module: window.LCNDA_APP.state.module, ws: !!document.querySelector('#workspace .person-sheet, #workspace .person-page, #workspace [data-person-id], #workspace .page')}));
            await p.click('#workspace', {position: {x: 5, y: 5}}).catch(() => {});
            await p.keyboard.press('Control+Alt+N');
            await p.waitForSelector('#notes-rapides', {timeout: 10000});
            assert.equal(await p.evaluate(() => document.activeElement?.matches('#notes-rapides [data-qn-text]')), true, 'le curseur est dans la note');
            const after = await p.evaluate(() => ({hash: location.hash, module: window.LCNDA_APP.state.module, fixed: getComputedStyle(document.getElementById('notes-rapides')).position}));
            assert.equal(after.hash, before.hash); assert.equal(after.module, 'personnes'); assert.equal(after.fixed, 'fixed');
            assert.match(await p.$eval('#notes-rapides [data-qn-where]', e => e.textContent), /Personnes › Jean MAZAUD/);
            await typeNote(p, 'Chercher le contrat de mariage MAZAUD\nchez le notaire');
            const d = await notes(p);
            assert.equal(d.notes.length, 1);
            assert.equal(d.notes[0].ctx.person_id, 1); assert.equal(d.notes[0].ctx.person_name, 'Jean MAZAUD'); assert.equal(d.notes[0].ctx.module, 'personnes');
            assert.equal(d.notes[0].folder_id, 0, 'dans « À trier »');
            assert.equal(await p.$eval('#notes-rapides .qn-item .qn-first', e => e.textContent.trim()), 'Chercher le contrat de mariage MAZAUD');
            await p.keyboard.press('Control+Alt+N');
            await p.waitForFunction(() => !document.getElementById('notes-rapides'), null, {timeout: 5000});
        });
        await t('deux autres notes ailleurs ; ↗ ramène à la fiche de Jean MAZAUD', async () => {
            await p.evaluate(() => window.LCNDA_APP.setModule('carte'));
            await p.waitForTimeout(800);
            await p.click('#notes-rapides-open'); await p.waitForSelector('#notes-rapides [data-qn-text]');
            await p.click('#notes-rapides [data-qn-new]');
            await typeNote(p, 'Aller aux archives de Tulle');
            await p.evaluate(() => window.LCNDA_APP.openPersonById(2));
            await p.waitForFunction(() => window.LCNDA_APP.state.currentPerson?.person?.id === 2, null, {timeout: 30000});
            await p.click('#notes-rapides [data-qn-new]');
            await typeNote(p, 'Baptême LACOMBE à vérifier');
            const d = await notes(p);
            assert.equal(d.notes.length, 3);
            const tulle = d.notes.find(n => /Tulle/.test(n.body));
            assert.equal(tulle.ctx.module, 'carte'); assert.equal(tulle.ctx.person_id, 0);
            assert.match(await p.$eval('#notes-rapides [data-qn-list]', e => e.textContent), /Personnes › Marie LACOMBE/);
            await p.locator('#notes-rapides .qn-item', {hasText: 'contrat de mariage'}).locator('[data-qn-go]').click();
            await p.waitForFunction(() => window.LCNDA_APP.state.currentPerson?.person?.id === 1, null, {timeout: 30000});
            assert.equal(await visible(p, '#notes-rapides'), true, 'le panneau reste ouvert');
        });
        await t('trier : plus récentes, plus anciennes, A → Z, par endroit (avec les titres d’endroit)', async () => {
            const sel = '#notes-rapides .ui-listbar-sort select';
            await p.selectOption(sel, 'new'); await p.waitForTimeout(100);
            assert.deepEqual(await firstLines(p), ['Baptême LACOMBE à vérifier', 'Aller aux archives de Tulle', 'Chercher le contrat de mariage MAZAUD']);
            await p.selectOption(sel, 'old'); await p.waitForTimeout(100);
            assert.deepEqual(await firstLines(p), ['Chercher le contrat de mariage MAZAUD', 'Aller aux archives de Tulle', 'Baptême LACOMBE à vérifier']);
            await p.selectOption(sel, 'az'); await p.waitForTimeout(100);
            assert.deepEqual(await firstLines(p), ['Aller aux archives de Tulle', 'Baptême LACOMBE à vérifier', 'Chercher le contrat de mariage MAZAUD']);
            await p.selectOption(sel, 'place'); await p.waitForTimeout(100);
            const groups = await p.$$eval('#notes-rapides .qn-group', e => e.map(x => x.textContent.trim()));
            assert.deepEqual(groups, ['Carte', 'Personnes › Jean MAZAUD', 'Personnes › Marie LACOMBE']);
            assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-notes-rapides')).sort), 'place', 'le tri est retenu');
            await p.fill('#notes-rapides .ui-listbar-search input', 'tulle'); await p.waitForTimeout(500);
            assert.deepEqual(await firstLines(p), ['Aller aux archives de Tulle'], 'la recherche');
            await p.fill('#notes-rapides .ui-listbar-search input', ''); await p.waitForTimeout(500);
            await p.selectOption(sel, 'new'); await p.waitForTimeout(100);
        });
        await t('dossiers : créer, ranger par le menu et en glissant, renommer, supprimer (↶ Annuler) ; « À trier » par défaut', async () => {
            p.removeAllListeners('dialog');
            await p.click('#notes-rapides [data-qn-fadd]');
            await p.waitForSelector('dialog.ask-text-dialog input');
            await p.fill('dialog.ask-text-dialog input', 'Archives'); await p.click('dialog.ask-text-dialog [data-ask-ok]');
            await p.waitForSelector('#notes-rapides [data-qn-folder]:not([data-qn-folder="all"]):not([data-qn-folder="0"])');
            const fid = Number(await p.$eval('#notes-rapides [data-qn-folder]:not([data-qn-folder="all"]):not([data-qn-folder="0"])', e => e.dataset.qnFolder));
            // par le menu ⋯ → 📁 Ranger dans… → Archives
            await p.locator('#notes-rapides .qn-item', {hasText: 'Tulle'}).locator('[data-qn-more]').click();
            await p.locator('.ui-actmenu button', {hasText: 'Ranger dans'}).click();
            await p.locator('.ui-actmenu button', {hasText: 'Archives'}).click();
            await p.waitForFunction(id => window.LCNDA_EXT.notesRapides._state.notes.find(n => /Tulle/.test(n.body))?.folder_id === id, fid, {timeout: 5000});
            // en glissant sur le dossier
            await p.locator('#notes-rapides .qn-item', {hasText: 'contrat'}).dragTo(p.locator(`#notes-rapides [data-qn-folder="${fid}"]`));
            await p.waitForFunction(id => window.LCNDA_EXT.notesRapides._state.notes.find(n => /contrat/.test(n.body))?.folder_id === id, fid, {timeout: 5000});
            let d = await notes(p);
            assert.equal(d.notes.filter(n => n.folder_id === fid).length, 2);
            assert.equal(d.notes.filter(n => n.folder_id === 0).length, 1, 'l’autre reste dans « À trier »');
            await p.click(`#notes-rapides [data-qn-folder="${fid}"]`);
            assert.equal((await firstLines(p)).length, 2, 'le dossier ouvert montre ses notes');
            assert.match(await p.$eval(`#notes-rapides [data-qn-folder="${fid}"]`, e => e.className), /is-active/);
            // renommer
            await p.click('#notes-rapides [data-qn-fmore]');
            await p.locator('.ui-actmenu button', {hasText: 'Renommer'}).click();
            await p.waitForSelector('dialog.ask-text-dialog input');
            await p.fill('dialog.ask-text-dialog input', 'Archives de Tulle'); await p.click('dialog.ask-text-dialog [data-ask-ok]');
            await p.waitForFunction(() => /Archives de Tulle/.test(document.querySelector('#notes-rapides [data-qn-folders]').textContent), null, {timeout: 5000});
            // supprimer le dossier : ses notes reviennent dans « À trier » ; ↶ Annuler les y remet
            await p.click('#notes-rapides [data-qn-fmore]');
            await p.locator('.ui-actmenu button', {hasText: 'Supprimer le dossier'}).click();
            await p.waitForFunction(() => !/Archives de Tulle/.test(document.querySelector('#notes-rapides [data-qn-folders]').textContent), null, {timeout: 5000});
            d = await notes(p);
            assert.equal(d.folders.length, 0); assert.equal(d.notes.filter(n => n.folder_id === 0).length, 3);
            await p.locator('.toast-region button', {hasText: 'Annuler'}).last().click();
            await p.waitForFunction(() => /Archives de Tulle/.test(document.querySelector('#notes-rapides [data-qn-folders]').textContent), null, {timeout: 5000});
            d = await notes(p);
            assert.equal(d.folders.length, 1); assert.equal(d.notes.filter(n => n.folder_id === fid).length, 2, '↶ Annuler : les notes reviennent dans le dossier');
            await p.click('#notes-rapides [data-qn-folder="all"]');
        });
        await t('épingler : la note passe en haut ; supprimer avec ↶ Annuler (jamais de question)', async () => {
            await p.locator('#notes-rapides .qn-item', {hasText: 'contrat'}).locator('[data-qn-more]').click();
            await p.locator('.ui-actmenu button', {hasText: 'Épingler'}).click();
            await p.waitForFunction(() => /contrat/.test(document.querySelector('#notes-rapides .qn-item .qn-first')?.textContent || ''), null, {timeout: 5000});
            assert.match(await p.$eval('#notes-rapides .qn-item', e => e.className), /is-pinned/);
            let dialogs = 0; p.on('dialog', d => { dialogs++; d.dismiss().catch(() => {}); });
            await p.locator('#notes-rapides .qn-item', {hasText: 'LACOMBE'}).locator('[data-qn-more]').click();
            await p.locator('.ui-actmenu button', {hasText: 'Supprimer'}).click();
            await p.waitForFunction(() => !/LACOMBE/.test(document.querySelector('#notes-rapides [data-qn-list]').textContent), null, {timeout: 5000});
            assert.equal((await notes(p)).notes.length, 2);
            assert.equal(dialogs, 0); assert.equal(await p.$$eval('dialog[open]', e => e.length), 0, 'pas de « Es-tu sûr ? »');
            await p.locator('.toast-region button', {hasText: 'Annuler'}).last().click();
            await p.waitForFunction(() => /LACOMBE/.test(document.querySelector('#notes-rapides [data-qn-list]').textContent), null, {timeout: 5000});
            assert.equal((await notes(p)).notes.length, 3, '↶ Annuler la remet');
        });
        await t('1440 : rien ne dépasse, rien de collé ; Échap ferme', async () => {
            await inside(p, '1440'); await noHScroll(p, '1440'); await glue(p, '1440');
            await p.focus('#notes-rapides [data-qn-text]'); await p.keyboard.press('Escape');
            await p.waitForFunction(() => !document.getElementById('notes-rapides'), null, {timeout: 5000});
        });
        await t('après rechargement : tout est encore là (notes, dossier, épingle, endroit, tri)', async () => {
            await p.reload();
            await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.notesRapides, null, {timeout: 60000});
            await p.click('#notes-rapides-open'); await p.waitForSelector('#notes-rapides .qn-item');
            const d = await notes(p);
            assert.equal(d.notes.length, 3); assert.equal(d.folders.length, 1); assert.equal(d.folders[0].name, 'Archives de Tulle');
            assert.equal(d.notes.find(n => /contrat/.test(n.body)).pinned, true);
            assert.equal(d.notes.find(n => /contrat/.test(n.body)).body, 'Chercher le contrat de mariage MAZAUD\nchez le notaire');
            assert.match(await p.$eval('#notes-rapides [data-qn-list]', e => e.textContent), /Personnes › Jean MAZAUD/);
            assert.equal(await p.$eval('#notes-rapides .ui-listbar-sort select', e => e.value), 'new');
        });
        await p.context().close();

        for (const [name, width, dark] of [['1440 sombre', 1440, true], ['390', 390, false], ['390 sombre', 390, true]]) {
            console.log(`Navigateur ${name}`);
            p = await open({width, dark});
            await t(`${name} : le panneau s’ouvre (raccourci), tient dans l’écran, rien ne déborde ni n’est collé`, async () => {
                await p.keyboard.press('Control+Alt+N');
                await p.waitForSelector('#notes-rapides .qn-item', {timeout: 15000});
                if (width === 390) assert.match(await p.$eval('#notes-rapides', e => e.className), /is-narrow/);
                await inside(p, name); await noHScroll(p, name); await glue(p, name);
                if (dark) {
                    const c = await p.$eval('#notes-rapides', e => ({bg: getComputedStyle(e).backgroundColor, theme: document.documentElement.dataset.theme, card: getComputedStyle(e).getPropertyValue('--card-bg'), qn: getComputedStyle(e).getPropertyValue('--qn-bg')}));
                    assert.notEqual(c.bg, 'rgb(255, 255, 255)', 'fond sombre ' + JSON.stringify(c));
                }
                await p.keyboard.press('Escape');
            });
            await p.context().close();
        }

        console.log('Mode consultation');
        fs.writeFileSync(path.join(tmp, 'consultation.json'), JSON.stringify({hash: '$2y$10$abcdefghijklmnopqrstuuJ4VwH0g5pY8n9cG1xZ3jK7mQ2rS6tW.', since: '2026-12-10T10:00:00+01:00'}));
        p = await open();
        await t('consultation : pas de bouton, le raccourci n’ouvre rien, l’API refuse', async () => {
            assert.equal(await p.evaluate(() => document.body.classList.contains('is-kiosk')), true);
            assert.equal(await visible(p, '#notes-rapides-open'), false);
            await p.keyboard.press('Control+Alt+N'); await p.waitForTimeout(400);
            assert.equal(await p.evaluate(() => !!document.getElementById('notes-rapides')), false);
            assert.equal(await p.evaluate(() => window.LCNDA_EXT.notesRapides.allowed()), false);
            const r = await p.evaluate(() => window.LCNDA_APP.api('qnote_list').then(() => 'ok', e => String(e.status)));
            assert.equal(r, '423');
        });
        await p.context().close();
        fs.unlinkSync(path.join(tmp, 'consultation.json'));
        await t('aucune erreur JS', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); kill(); }
    console.log(`\n${pass} ✓, ${fail} ✗`);
    process.exit(fail ? 1 : 0);
})();
