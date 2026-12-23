'use strict';
/**
 * Test du 📦 Pousse-cartons des archives : le réglage 💡 Conseils « Illimités » (parties 1, 2 et 3).
 *     node tests/test-jeux-cartons-conseils.js          (NO_BROWSER=1 : sans la partie navigateur)
 * 1. Sans navigateur : le réglage garde −1 (« Illimités ») et les anciennes valeurs (0, 3, 5, 10) ; une valeur inconnue → 3.
 * 2. Le navigateur (php -S + Playwright) : le choix « Illimités » dans le réglage ; dans chaque partie, le compteur dit
 *    « 💡 illimités », ne descend jamais et ne bloque jamais (douze conseils de suite, plus que le plus grand nombre proposé) ;
 *    avec « 3 », le compteur descend et s'arrête à 0 (le bouton est grisé) ; 390 px : rien ne dépasse ; aucune erreur.
 */
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

let failures = 0;
const ok = msg => console.log('  ✓ ' + msg);
async function t(name, fn) { try { await fn(); ok(name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n    ')); } }

(async () => {
    console.log('📦 Pousse-cartons · 💡 conseils illimités (sans navigateur)');
    await t('app-jeu-defis.js : « Illimités » (−1) n’est proposé que pour le Pousse-cartons ; les anciennes valeurs restent valables', () => {
        const src = fs.readFileSync(path.join(__dirname, '../assets/js/app-jeu-defis.js'), 'utf8');
        assert.match(src, /const SOKO_HINTS = \[\.\.\.HINTS, \[-1, 'Illimités'\]\];/);
        assert.match(src, /const cleanSokoHints = v => \(\[-1, 0, 3, 5, 10\]\.includes\(Number\(v\)\) \? Number\(v\) : 3\);/);
        assert.match(src, /hints: cleanSokoHints\(c\.hints\), part: cleanPart\(c\.part\)/);
        // l'évaluer à part (la même expression que dans le fichier)
        const cleanSokoHints = v => ([-1, 0, 3, 5, 10].includes(Number(v)) ? Number(v) : 3);
        assert.deepEqual([-1, '-1', 0, 3, '5', 10, 7, undefined, 'x'].map(cleanSokoHints), [-1, -1, 0, 3, 5, 10, 3, 3, 3]);
        // chaque endroit qui compte les conseils laisse passer « illimités »
        for (const f of ['app-jeu-defis.js', 'app-jeu-cartons2.js', 'app-jeu-cartons3.js']) {
            const s = fs.readFileSync(path.join(__dirname, '../assets/js', f), 'utf8');
            const dec = (s.match(/hintsLeft--/g) || []).length, guarded = (s.match(/if \(!\(c\.hints < 0\)\) g\.hintsLeft--/g) || []).length;
            assert.ok(f === 'app-jeu-defis.js' ? guarded >= 1 : guarded === dec && dec >= 1, `${f} : ${guarded} sur ${dec} décomptes protégés`);
            assert.match(s, /c\.hints < 0 \? Infinity/, `${f} : le compteur`);
        }
        const pl = fs.readFileSync(path.join(__dirname, '../assets/js/app-jeu-plateau.js'), 'utf8');
        assert.match(pl, /hints === Infinity \? esc\(i18n\('illimités'\)\)/, 'la barre du jeu écrit « illimités »');
    });

    if (process.env.NO_BROWSER) console.log('Navigateur\n  (NO_BROWSER : partie navigateur sautée)'); else await browserPart();
    console.log(failures ? `\n✗ ${failures} test(s) en échec` : '\n✓ tout est bon');
    process.exitCode = failures ? 1 : 0;
})();

async function browserPart() {
    console.log('📦 Pousse-cartons · 💡 conseils illimités (navigateur)');
    const os = require('node:os'), net = require('node:net');
    const { spawn, spawnSync } = require('node:child_process');
    const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
    let pw; try { pw = require('/opt/node22/lib/node_modules/playwright'); } catch (_) { try { pw = require('playwright'); } catch (__) { console.log('  (Playwright absent : partie navigateur sautée)'); return; } }
    const appRoot = path.resolve(__dirname, '..'), phpPath = findPhp([devBundledPhp()]);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-cartons-conseils-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $p = db();
foreach (['Jean', 'Marie'] as $i => $f) $p->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,0)")->execute([$f, 'MAZAUD', $i % 2 ? 'female' : 'male', 'deceased']);
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (r.status !== 0 || !/ok$/.test(r.stdout.trim())) { failures++; console.log('  ✗ base de test\n' + (r.stderr || r.stdout)); return; }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await pw.chromium.launch();
    try {
        const ctx = await browser.newContext({viewport: {width: 1300, height: 950}});
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => rt.abort());
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} });
        const page = await ctx.newPage(), errors = [], dialogs = [];
        page.on('pageerror', e => errors.push(String(e.message)));
        page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push(m.text()); });
        page.on('dialog', d => { dialogs.push(d.type()); d.dismiss().catch(() => {}); });
        const J = (fn, arg) => page.evaluate(fn, arg);
        const game = () => J(() => window.LCNDA_JEUX_FAMILLE._games()[0]);
        const hintTxt = () => J(() => (document.querySelector('[data-jp-hint]')?.textContent || '').trim());
        const hintOff = () => J(() => !!document.querySelector('[data-jp-hint]')?.disabled);
        await page.goto(base, {timeout: 120000}); // la machine de test est partagée : laisser le temps à la première page
        await page.waitForFunction(() => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_APP?.state?.csrf && window.LCNDA_JEUX_FAMILLE?.KEYS?.includes('cartons') && window.LCNDA_CARTONS3_UI, null, {timeout: 120000});
        await J(async () => { document.documentElement.classList.add('a11y-calm'); localStorage.removeItem('lcnda-jeux-famille-v1'); await window.LCNDA_APP.setModule('jeu'); });
        await page.waitForSelector('select[name="variant"]');
        await page.selectOption('select[name="variant"]', 'cartons'); await page.waitForSelector('.jf-cartons #jf-setup-form');

        await t('le réglage 💡 Conseils propose Aucun, 3, 5, 10 et Illimités (même rangée, mêmes boutons)', async () => {
            const segs = await page.$$eval('#jf-setup-form [data-jf-seg="hints"]', l => l.map(b => [b.dataset.v, b.textContent.trim(), b.tagName, b.className.replace(/\bis-active\b/, '').trim()]));
            assert.deepEqual(segs.map(s => s[0]), ['0', '3', '5', '10', '-1']); assert.equal(segs[4][1], 'Illimités');
            assert.ok(segs.every(s => s[2] === segs[0][2] && s[3] === segs[0][3]), 'le même style que les autres choix');
        });
        // une partie : le réglage, « Commencer », puis douze conseils de suite
        const startWith = async (part, hints, sel) => {
            await J(async () => { const b = document.querySelector('[data-jf-new]'); if (b) b.click(); });
            await page.waitForSelector('#jf-setup-form');
            await page.click(`#jf-setup-form [data-jf-seg="part"][data-v="${part}"]`);
            if (part > 1) await page.waitForSelector(`#jf-setup-form [data-jf-seg="ch${part}"]`, {timeout: 90000});
            await page.click(`#jf-setup-form [data-jf-seg="hints"][data-v="${hints}"]`);
            await page.click('#jf-setup-form [type=submit]'); await page.waitForSelector(sel, {timeout: 90000});
        };
        const twelve = async () => { for (let k = 0; k < 12; k++) { await page.click('[data-jp-hint]'); } };
        for (const [part, sel] of [[1, '.jso-board'], [2, '.c2-board'], [3, '.c3-board']]) {
            await t(`partie ${part} : « Illimités » → « 💡 illimités », douze conseils de suite sans jamais bloquer`, async () => {
                await startWith(part, -1, sel);
                const g0 = await game(); assert.equal(g0.cfg.hints, -1);
                assert.match(await hintTxt(), /💡\s*illimités/); assert.equal(await hintOff(), false);
                await twelve();
                assert.match(await hintTxt(), /💡\s*illimités/); assert.equal(await hintOff(), false, 'jamais grisé');
                const g = await game(); assert.equal(g.hintsLeft, -1, 'le compteur gardé ne bouge pas');
                if (part === 3) assert.match(await J(() => document.querySelector('[data-c3-hint]').textContent), /illimités/);
                await page.keyboard.press('h'); assert.equal(await hintOff(), false, 'la touche H aussi');
            });
        }
        await t('partie 2 avec « 3 » : le compteur descend 3, 2, 1, 0 puis le bouton est grisé (le réglage d’avant marche toujours)', async () => {
            await startWith(2, 3, '.c2-board');
            assert.match(await hintTxt(), /💡\s*3/);
            for (const n of [2, 1, 0]) { await page.click('[data-jp-hint]'); assert.match(await hintTxt(), new RegExp(`💡\\s*${n}`)); }
            assert.equal(await hintOff(), true); assert.equal((await game()).hintsLeft, 0);
        });
        await t('un ancien réglage gardé (conseils 5) se relit tel quel ; une valeur inconnue revient à 3', async () => {
            const v = await J(() => { const S = window.LCNDA_JEUX_FAMILLE; return [5, 42, -1, 10, 0].map(h => S.cleanCfg('cartons', {hints: h}).hints); });
            assert.deepEqual(v, [5, 3, -1, 10, 0]);
        });
        await t('390 px, clair et sombre : la rangée des conseils et la barre du jeu ne dépassent pas', async () => {
            await page.setViewportSize({width: 390, height: 844});
            for (const theme of ['', 'dark']) {
                await J(th => { if (th) document.documentElement.dataset.theme = th; else delete document.documentElement.dataset.theme; }, theme);
                await startWith(3, -1, '.c3-board');
                assert.ok(await J(() => document.documentElement.scrollWidth - window.innerWidth) <= 1, `${theme || 'clair'} : la partie`);
                await J(async () => { const b = document.querySelector('[data-jf-new]'); if (b) b.click(); }); await page.waitForSelector('#jf-setup-form');
                const out = await J(() => [...document.querySelectorAll('#jf-setup-form [data-jf-seg="hints"]')].filter(e => { const r = e.getBoundingClientRect(); return r.left < -1 || r.right > window.innerWidth + 1; }).length);
                assert.equal(out, 0, `${theme || 'clair'} : un choix dépasse`);
                assert.ok(await J(() => document.documentElement.scrollWidth - window.innerWidth) <= 1, `${theme || 'clair'} : le réglage`);
            }
            await J(() => { delete document.documentElement.dataset.theme; }); await page.setViewportSize({width: 1300, height: 950});
        });
        await t('aucune fenêtre confirm / prompt, aucune erreur JavaScript', () => { assert.deepEqual(dialogs, []); assert.deepEqual(errors, []); });
        await ctx.close();
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
}
