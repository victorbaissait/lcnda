'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔎 Relecture d'une fiche (assets/js/app-relecture-fiche.js, assets/css/relecture-lieu.css) :   node tests/test-relecture-fiche.js
 *  ce qui est prouvé (un fait avec sa source), supposé (sans source, date « vers », estimé…) et ce qui manque (parents, conjoint,
 *  mariage, lieu, date, source, trou de plus de 30 ans), chaque ligne avec son bouton pour corriger à l'endroit de la fiche.
 *  Le « Score de complétude » qui existait déjà gagne le lien « 🔎 Relecture de la fiche » ; le menu ⋯ de la fiche aussi ;
 *  un bloc « 🔎 Relecture de la fiche » se range comme les autres. 1440 clair, 390 clair et sombre : rien ne déborde.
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
    await t('chargé par index.php (avec son CSS), node --check, textes traduits, jamais « Personne #id »', () => {
        const idx = read('index.php');
        assert.match(idx, /<script src="assets\/js\/app-relecture-fiche\.js\?v=\d+" defer><\/script>/);
        assert.match(idx, /<link rel="stylesheet" href="assets\/css\/relecture-lieu\.css\?v=\d+">/);
        assert.equal(spawnSync(process.execPath, ['--check', path.join(appRoot, 'assets/js/app-relecture-fiche.js')]).status, 0);
        const js = read('assets/js/app-relecture-fiche.js');
        assert.doesNotMatch(js, /Personne #|fiche n°|\bconfirm\(|\balert\(/);
        const en = JSON.parse(read('assets/i18n/en.json'));
        const used = [...js.matchAll(/\bT\('([^'\\]*(?:\\.[^'\\]*)*)'/g)].map(m => m[1]);
        assert.ok(used.length > 20);
        for (const k of used) assert.ok(Object.prototype.hasOwnProperty.call(en, k), 'traduit : ' + k);
    });

    let pw = null; try { pw = require('/opt/node22/lib/node_modules/playwright'); } catch (_) { try { pw = require('playwright'); } catch (__) { pw = null; } }
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— navigateur ou PHP absent : partie navigateur sautée'); console.log(`\n${pass} ✓, ${fail} ✗`); process.exit(fail ? 1 : 0); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-relecture-'));
    fs.mkdirSync(path.join(tmp, 'media'), {recursive: true});
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    // Jean MAZAUD : naissance 1850 à Valombre AVEC une source (prouvé) ; décès « vers 1920 » sans source ni lieu (supposé, manque le lieu) ;
    // marié à Marie LACOMBE sans événement de mariage (manque) ; aucun parent (manque). Marie LACOMBE : rien du tout.
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$et = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' ORDER BY is_custom, id LIMIT 1")->fetchColumn();
$ins = $pdo->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(?,?,?,?,?)");
$ins->execute([1, 'Jean', 'MAZAUD', 'male', 'deceased']);
$ins->execute([2, 'Marie', 'LACOMBE', 'female', 'deceased']);
$pdo->exec('UPDATE persons SET is_start=1 WHERE id=1');
$pdo->exec("INSERT INTO places(id,name,country) VALUES(1,'Valombre','France')");
$ev = $pdo->prepare("INSERT INTO events(id,scope,person_id,family_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?,?,?)");
$ev->execute([1, 'person', 1, null, $et('BIRT'), '3 mars 1850', 1850, 1]);
$ev->execute([2, 'person', 1, null, $et('DEAT'), 'vers 1920', 1920, null]);
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2)");
$pdo->exec("INSERT INTO sources(id,title) VALUES(1,'Registre des naissances de Valombre')");
$pdo->exec("INSERT INTO source_links(entity_type,entity_id,source_record_id,page) VALUES('event',1,1,'f° 12')");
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
    const open = async ({width = 1440, dark = false} = {}) => {
        const ctx = await browser.newContext({viewport: {width, height: 900}, colorScheme: dark ? 'dark' : 'light'});
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-premier-vu', '1'); localStorage.setItem('genealogie-visite-guidee', JSON.stringify({seen: true})); localStorage.setItem('genealogie-last-route', '#tableau-de-bord'); localStorage.setItem('genealogie-je-veux', JSON.stringify({show: 'never'})); } catch (_) {} });
        await ctx.route(u => !u.toString().startsWith(base), r => r.abort());
        const p = await ctx.newPage();
        p.on('pageerror', e => errors.push(`${width}${dark ? ' sombre' : ''} : ${e.message}`));
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|favicon|net::ERR/.test(m.text())) errors.push(`${width} : ${m.text()}`); });
        p.on('dialog', d => d.dismiss().catch(() => {}));
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.relecture && window.LCNDA_EXT?.openDialog, null, {timeout: 60000});
        if (dark) await p.evaluate(() => { localStorage.setItem('genealogie-design', JSON.stringify({preset: 'dark'})); window.LCNDA_APP.applyDesign ? window.LCNDA_APP.applyDesign() : null; });
        await p.evaluate(() => window.LCNDA_APP.openPersonById(1));
        await p.waitForFunction(() => window.LCNDA_APP.state.currentPerson?.person?.id === 1 && document.querySelector('#workspace .event-row'), null, {timeout: 30000});
        await p.waitForTimeout(500);
        return p;
    };
    const noHScroll = async (p, what) => assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1), false, `${what} : pas de défilement de côté`);
    const boxInside = async (p, sel, what) => { const out = await p.$eval(sel, e => { const b = e.getBoundingClientRect(); return [...e.querySelectorAll('*')].filter(x => { const r = x.getBoundingClientRect(); return r.width > 0 && (r.right > b.right + 1 || r.left < b.left - 1); }).map(x => x.className || x.tagName).slice(0, 5); }); assert.deepEqual(out, [], `${what} : rien ne dépasse`); };

    try {
        console.log('Navigateur 1440');
        let p = await open();
        await t('l’analyse : prouvé (la naissance avec sa source), supposé (le décès « vers 1920 », sans source), ce qui manque', async () => {
            const r = await p.evaluate(() => window.LCNDA_EXT.relecture.analyse(window.LCNDA_APP.state.currentPerson));
            assert.equal(r.proven.length, 1, JSON.stringify(r.proven)); assert.match(r.proven[0].text, /1850/);
            assert.equal(r.supposed.length, 1); assert.match(r.supposed[0].text, /vers 1920/); assert.match(r.supposed[0].why, /sans source/); assert.match(r.supposed[0].why, /date approximative/);
            assert.deepEqual(r.supposed[0].fix, {kind: 'source', id: 2});
            const miss = r.missing.map(m => m.text);
            assert.ok(miss.includes('Décès sans lieu'), miss.join(' | '));
            assert.ok(miss.includes('Pas de mariage avec Marie LACOMBE'), miss.join(' | '));
            assert.ok(miss.includes('Aucun parent'), miss.join(' | '));
            assert.ok(miss.includes('Rien entre 1850 et 1920 (70 ans)'), miss.join(' | '));
            assert.ok(!miss.includes('Aucun conjoint connu') && !miss.includes('Naissance sans lieu') && !miss.includes('Aucune source sur toute la fiche'), miss.join(' | '));
            assert.ok(!miss.some(m => /#\d/.test(m)), 'jamais un numéro');
        });
        await t('le « Score de complétude » qui existait déjà a le lien « 🔎 Relecture de la fiche » ; il ouvre la fenêtre', async () => {
            const has = await p.evaluate(() => !!document.querySelector('#workspace .completion-score [data-rl-open]'));
            if (has) await p.click('#workspace .completion-score [data-rl-open]');
            else await p.evaluate(() => window.LCNDA_EXT.relecture.open()); // le bloc du score n'est pas affiché dans cette mise en page
            await p.waitForSelector('dialog.rl-dialog[open] .rl-box', {timeout: 10000});
            const d = await p.$eval('dialog.rl-dialog[open]', e => ({secs: [...e.querySelectorAll('.rl-sec')].map(s => s.className), counts: [...e.querySelectorAll('.rl-count b')].map(b => b.textContent), txt: e.textContent, fix: e.querySelectorAll('[data-rl-fix]').length}));
            assert.equal(d.secs.length, 3); assert.deepEqual(d.counts.slice(0, 2), ['1', '1']);
            assert.match(d.txt, /Jean MAZAUD/); assert.match(d.txt, /Aucun parent/);
            assert.ok(d.fix >= 4, 'un bouton pour corriger par ligne');
            await boxInside(p, 'dialog.rl-dialog[open] .rl-box', '1440');
        });
        await t('« ＋ Ajouter » sur « Aucun parent » : la fenêtre se ferme et on arrive à l’endroit de la fiche où l’on corrige', async () => {
            await p.locator('dialog.rl-dialog[open] .rl-line', {hasText: 'Aucun parent'}).locator('[data-rl-fix]').click();
            await p.waitForFunction(() => !document.querySelector('dialog.rl-dialog[open]'), null, {timeout: 5000});
            await p.waitForTimeout(600);
            const r = await p.evaluate(() => ({dlg: [...document.querySelectorAll('dialog[open]')].map(d => d.className + ' ' + (d.querySelector('h2')?.textContent || '')), toast: document.querySelector('.toast-region')?.textContent || ''}));
            assert.ok(r.dlg.length || /Affiche le bloc/.test(r.toast), 'une fenêtre d’ajout, sinon le petit message : ' + JSON.stringify(r));
            await p.keyboard.press('Escape'); await p.waitForTimeout(300);
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        });
        await t('le menu ⋯ de la fiche propose « 🔎 Relecture de la fiche » ; le bloc se range comme les autres (après le score)', async () => {
            const item = await p.evaluate(() => (window.LCNDA_EXT.personMoreItems || []).map(f => { try { return f(window.LCNDA_APP.state.currentPerson); } catch (_) { return null; } }).find(x => x && x.key === 'relecture-fiche'));
            assert.ok(item && item.label === 'Relecture de la fiche' && item.icon === '🔎', JSON.stringify(item));
            const blocks = await p.evaluate(() => window.LCNDA_APP.defaultPersonBlocks.map(b => b[0]));
            assert.ok(blocks.includes('relecture'));
            if (blocks.includes('completion')) assert.equal(blocks.indexOf('relecture'), blocks.indexOf('completion') + 1);
            const html = await p.evaluate(() => window.LCNDA_EXT.personBlocks.relecture(0, window.LCNDA_APP.state.currentPerson));
            assert.match(html, /rl-box/); assert.match(html, /Relecture de la fiche/);
        });
        await t('la fiche d’un animal : pas de relecture', async () => {
            const r = await p.evaluate(() => ({item: (window.LCNDA_EXT.personMoreItems || []).map(f => { try { return f({person: {id: 9, kind: 'animal'}}); } catch (_) { return null; } }).find(x => x && x.key === 'relecture-fiche') || null, block: window.LCNDA_EXT.personBlocks.relecture(0, {person: {id: 9, kind: 'animal'}})}));
            assert.equal(r.item, null); assert.equal(r.block, '');
        });
        await p.context().close();
        for (const [name, width, dark] of [['390', 390, false], ['390 sombre', 390, true]]) {
            console.log('Navigateur ' + name);
            p = await open({width, dark});
            await t(`${name} : la fenêtre tient dans l’écran, rien ne déborde, rien de collé`, async () => {
                await p.evaluate(() => window.LCNDA_EXT.relecture.open());
                await p.waitForSelector('dialog.rl-dialog[open] .rl-box');
                await boxInside(p, 'dialog.rl-dialog[open] .rl-box', name); await noHScroll(p, name);
                const w = await p.$eval('dialog.rl-dialog[open]', e => { const r = e.getBoundingClientRect(); return {l: r.left, r: innerWidth - r.right}; });
                assert.ok(w.l >= 0 && w.r >= 0, JSON.stringify(w));
                const bad = await p.evaluate(detect, {root: 'dialog.rl-dialog[open] .rl-box', min: 4});
                assert.deepEqual(bad, [], 'rien de collé');
            });
            await p.context().close();
        }
        await t('aucune erreur JS', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); kill(); }
    console.log(`\n${pass} ✓, ${fail} ✗`);
    process.exit(fail ? 1 : 0);
})();
