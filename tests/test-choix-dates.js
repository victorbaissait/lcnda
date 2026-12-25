'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * Année à deux chiffres (« 12/05/87 ») : la question sous le champ, les imports, le Contrôle de la base :   node tests/test-choix-dates.js
 * 1. PHP : la lecture, l'import GEDCOM (date gardée, comptée et listée), « ✅ Contrôle de la base », « 🗄 Santé de la base ».
 * 2. Navigateur (si Playwright) : quitter le champ, enregistrer sans répondre, choisir 1887, « C’est bien l’an 87 », 390 px sombre.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const root = path.resolve(__dirname, '..');
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('  ✓ ' + name); } catch (e) { failed++; console.log('  ✗ ' + name + '\n    ' + String(e.message).slice(0, 600)); } };

(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-dates2-'));
    const php = findPhp([devBundledPhp()]);
    const code = String.raw`
require 'lib/paths.php';
(new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'))->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
require 'lib/bootstrap.php';
require_once APP_ROOT.'/lib/dates_deux_chiffres.php';
require_once APP_ROOT.'/lib/controle.php';
require_once APP_ROOT.'/lib/recherche_outils.php';
$pdo = db();
require 'tests/api_functions.php';
if (!class_exists('GedNode') && preg_match('/^class GedNode .*?^}/ms', file_get_contents('api.php'), $m)) { eval($m[0]); }
$out = ['read' => []];
foreach (['12/05/87','12.5.87','12-05-87','12 mai 87','le 1er juin 05','vers 3/4/29','entre 12/05/87 et 1890','12/05/1887','05/1887','1887-05-12','12 mai 1887','87','an II','12 brumaire an 12','32/05/87','12/13/87','7 mai à 18 h'] as $s) { $out['read'][$s] = dd2_year($s); }
file_put_contents(DATA_DIR.'/x.ged', "0 HEAD\n1 GEDC\n2 VERS 5.5.1\n1 CHAR UTF-8\n0 @I1@ INDI\n1 NAME Jean /Mazaud/\n1 BIRT\n2 DATE 12/05/87\n1 DEAT\n2 DATE 3 MAY 1950\n0 @I2@ INDI\n1 NAME Rose /Durand/\n1 BIRT\n2 DATE 1.2.93\n0 TRLR\n");
$pdo->beginTransaction(); $st = import_gedcom_into_db($pdo, DATA_DIR.'/x.ged'); $pdo->commit();
$out['import'] = $st['two_digit'];
$out['texts'] = $pdo->query("SELECT date_text FROM events WHERE date_text LIKE '%/87' OR date_text LIKE '%.93'")->fetchAll(PDO::FETCH_COLUMN);
$c = controle_compute($pdo, controle_seuils($pdo));
$out['checks'] = json_encode($c, JSON_UNESCAPED_UNICODE);
$out['health'] = ro_db_health($pdo)['two_digit'];
echo json_encode($out, JSON_UNESCAPED_UNICODE);
`;
    const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', code], { cwd: root, encoding: 'utf8', maxBuffer: 1e8, env: { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media') } });
    fs.rmSync(dir, { recursive: true, force: true });
    if (r.status !== 0) { console.error((r.stderr || r.stdout).slice(-2000)); process.exit(1); }
    const out = JSON.parse(r.stdout.trim().split('\n').pop());

    await t('lecture : jour/mois/année à deux chiffres reconnus, le reste non', () => assert.deepEqual(out.read, { '12/05/87': '87', '12.5.87': '87', '12-05-87': '87', '12 mai 87': '87', 'le 1er juin 05': '05', 'vers 3/4/29': '29', 'entre 12/05/87 et 1890': '87',
        '12/05/1887': '', '05/1887': '', '1887-05-12': '', '12 mai 1887': '', 87: '', 'an II': '', '12 brumaire an 12': '', '32/05/87': '', '12/13/87': '', '7 mai à 18 h': '' }));
    await t('import GEDCOM : dates gardées telles quelles, comptées et listées', () => { assert.equal(out.import.count, 2); assert.deepEqual(out.import.list.map(x => x.name).sort(), ['Jean Mazaud', 'Rose Durand']); assert.deepEqual(out.texts.sort(), ['1.2.93', '12/05/87']); });
    await t('« Contrôle de la base » et « Santé de la base » les signalent', () => { assert.equal((out.checks.match(/"check":"two-digit-year"/g) || []).length, 2); assert.equal(out.health, 2); });

    let R = null;
    try { if (process.env.SANS_NAVIGATEUR) throw new Error(); R = require('./robot-maladroit.js'); } catch (_) { console.log('  (partie écran non essayée)'); }
    if (R) {
        const B = await R.start({ base: 'famille', w: 1440, h: 900, menus: false });
        const page = B.page;
        const openEvent = async () => {
            await B.closeAll();
            await page.evaluate(async () => { const A = window.LCNDA_APP; const p = (await A.api('person', { id: A.state.currentPersonId || 1 })); A.openEventDialog(p); });
            await page.waitForSelector('#event-form input[name="date_text"]', { state: 'visible' });
        };
        await B.go('#personnes');
        const field = '#event-form input[name="date_text"]';
        await openEvent();
        await t('en quittant le champ : la question, trois siècles et « C’est bien l’an 87 »', async () => {
            await page.fill(field, '12/05/87'); await page.press(field, 'Tab');
            await page.waitForSelector('#event-form .ui-year2');
            const labels = await page.$$eval('#event-form .ui-year2 button', bs => bs.map(b => b.textContent));
            assert.deepEqual(labels.slice(0, 3).sort(), ['1787', '1887', '1987']); assert.match(labels[3], /87/); assert.equal(labels.length, 4);
        });
        await t('enregistrer sans répondre : rien n’est enregistré, la fenêtre reste', async () => {
            const before = await page.evaluate(() => window.LCNDA_APP.writeSeq().ok);
            await page.evaluate(() => document.querySelector('#event-form').requestSubmit());
            await page.waitForTimeout(600);
            assert.equal(await page.evaluate(() => window.LCNDA_APP.writeSeq().ok), before);
            assert.equal(await page.$eval('#event-form', f => f.closest('dialog').open), true);
        });
        await t('choisir 1887 écrit l’année en entier', async () => {
            await page.click('#event-form .ui-year2 button[data-y2="1887"]');
            assert.equal(await page.inputValue(field), '12/05/1887'); assert.equal(await page.$('#event-form .ui-year2'), null);
        });
        await t('« C’est bien l’an 87 » garde le texte et ne redemande pas', async () => {
            await page.fill(field, '12.5.87'); await page.press(field, 'Tab'); await page.waitForSelector('#event-form .ui-year2');
            await page.click('#event-form .ui-year2 button[data-y2="keep"]');
            assert.equal(await page.inputValue(field), '12.5.87');
            await page.press(field, 'Tab'); await page.waitForTimeout(200); assert.equal(await page.$('#event-form .ui-year2'), null);
        });
        await t('le siècle le plus vraisemblable d’abord ; les années récentes proposent 2000', async () => {
            const v = await page.evaluate(() => [window.LCNDA_UI.centuriesFor('87', [1880, 1900]), window.LCNDA_UI.centuriesFor('12', null), window.LCNDA_UI.twoDigitYear('né le 3 février 92')?.yy]);
            assert.equal(v[0][0], 1887); assert.deepEqual(v[1], [1812, 1912, 2012]); assert.equal(v[2], '92');
        });
        await t('390 px, clair et sombre : la question ne déborde pas ; aucune erreur', async () => {
            await page.setViewportSize({ width: 390, height: 800 });
            for (const dark of [false, true]) {
                if (dark) { // le thème sombre de l’app (Thème et couleurs)
                    await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); d.preset = 'dark'; localStorage.setItem('genealogie-design', JSON.stringify(d)); window.LCNDA_APP.applyDesign?.(d); });
                    await B.closeAll(); await page.reload(); await B.go('#personnes'); await openEvent();
                }
                await page.fill(field, '1/2/87'); await page.press(field, 'Tab'); await page.waitForSelector('#event-form .ui-year2');
                const box = await page.$eval('#event-form .ui-year2', e => { const r = e.getBoundingClientRect(); return [r.left, r.right, e.scrollWidth - e.clientWidth]; });
                assert.ok(box[0] >= 8 && box[1] <= 382 && box[2] <= 1, JSON.stringify(box));
                if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `date-${dark ? 'sombre' : 'clair'}.png`) });
                await page.fill(field, '1900');
            }
            assert.deepEqual(B.take(), []);
        });
        await B.stop();
    }
    console.log(failed ? `\n${failed} vérification(s) en échec.` : `\n${count} vérifications réussies.`);
    process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
