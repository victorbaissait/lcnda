'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📍 Fiche d'un lieu (assets/js/app-fiche-lieu.js, lib/fiche_lieu.php, assets/css/relecture-lieu.css) :   node tests/test-fiche-lieu.js
 *  La « Monographie de commune » (Graphiques → Lieux) existait déjà ; on y ajoute « 👥 Nés, mariés, morts ici (avec la frise) » :
 *  toutes les personnes du lieu par sorte d'événement (sans la limite de 100 actes), la frise (un point par personne), un clic
 *  ouvre la fiche ; « Voir les N suivants ↓ » au-delà de 30. Dans la fiche d'une personne, le lieu d'un événement se clique et
 *  ouvre la fiche du lieu (LCNDA_EXT.openPlace, déjà appelé par d'autres écrans). En consultation : jamais un vivant.
 *  1440 clair, 390 clair et sombre : rien ne déborde, rien de collé ; aucune erreur JS.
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
    await t('chargé par index.php avant la monographie « plus » ; routes flieu_ en lecture seule ; node --check ; textes traduits', () => {
        const idx = read('index.php');
        assert.match(idx, /<script src="assets\/js\/app-fiche-lieu\.js\?v=\d+" defer><\/script>/);
        assert.ok(idx.indexOf('app-fiche-lieu.js') < idx.indexOf('heritage-monographie-plus.js'), 'avant heritage-monographie-plus.js');
        assert.match(read('api.php'), /str_starts_with\(\$action, 'flieu_'\)\) \{ require_once __DIR__ \. '\/lib\/fiche_lieu\.php'; flieu_dispatch/);
        assert.doesNotMatch(read('lib/fiche_lieu.php'), /\b(INSERT|UPDATE|DELETE)\b/);
        assert.equal(spawnSync(process.execPath, ['--check', path.join(appRoot, 'assets/js/app-fiche-lieu.js')]).status, 0);
        const js = read('assets/js/app-fiche-lieu.js');
        assert.doesNotMatch(js, /Personne #|fiche n°/);
        const en = JSON.parse(read('assets/i18n/en.json'));
        for (const k of [...js.matchAll(/\bT\('([^'\\]*(?:\\.[^'\\]*)*)'/g)].map(m => m[1])) assert.ok(Object.prototype.hasOwnProperty.call(en, k), 'traduit : ' + k);
        for (const k of ['Nés, mariés, morts ici (avec la frise)', 'Naissances et baptêmes', 'Décès et sépultures']) assert.ok(k in en, k);
    });

    let pw = null; try { pw = require('/opt/node22/lib/node_modules/playwright'); } catch (_) { try { pw = require('playwright'); } catch (__) { pw = null; } }
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— navigateur ou PHP absent : partie navigateur sautée'); console.log(`\n${pass} ✓, ${fail} ✗`); process.exit(fail ? 1 : 0); }
    await t('php -l lib/fiche_lieu.php', () => assert.equal(spawnSync(phpPath, ['-l', path.join(appRoot, 'lib/fiche_lieu.php')]).status, 0));
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-fiche-lieu-'));
    fs.mkdirSync(path.join(tmp, 'media'), {recursive: true});
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    // Valombre : Jean MAZAUD né 1850, Marie LACOMBE baptisée 1855, leur mariage 1875, Jean mort 1920, Paul DURAND (vivant) né 1990,
    // et 40 enfants DURAND nés de 1880 à 1919 (pour « Voir les suivants ») ; un chien né là (jamais compté) ; Saint-Ardet : un décès ailleurs.
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$et = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' ORDER BY is_custom, id LIMIT 1")->fetchColumn();
$ins = $pdo->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(?,?,?,?,?)");
$ins->execute([1, 'Jean', 'MAZAUD', 'male', 'deceased']);
$ins->execute([2, 'Marie', 'LACOMBE', 'female', 'deceased']);
$ins->execute([3, 'Paul', 'DURAND', 'male', 'living']);
$ins->execute([4, 'Médor', 'VALOMBRE', 'male', 'deceased']);
$pdo->exec("UPDATE persons SET kind='animal' WHERE id=4");
$pdo->exec('UPDATE persons SET is_start=1 WHERE id=1');
$pdo->exec("INSERT INTO places(id,name,county,country) VALUES(1,'Valombre','Corrèze','France'),(2,'Saint-Ardet','Corrèze','France')");
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2)");
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?,?)");
$ev->execute(['person', 1, null, $et('BIRT'), '3 mars 1850', 1850, 1]);
$ev->execute(['person', 2, null, $et('CHR'), '1855', 1855, 1]);
$ev->execute(['family', null, 1, $et('MARR'), '12 juin 1875', 1875, 1]);
$ev->execute(['person', 1, null, $et('DEAT'), '1920', 1920, 1]);
$ev->execute(['person', 2, null, $et('DEAT'), '1930', 1930, 2]);
$ev->execute(['person', 3, null, $et('BIRT'), '1990', 1990, 1]);
$ev->execute(['person', 4, null, $et('BIRT'), '1900', 1900, 1]);
$names = ['Louis','Pierre','Anne','Jeanne','Marcel','Lucie','Henri','Rose'];
for ($i = 0; $i < 40; $i++) { $ins->execute([100 + $i, $names[$i % 8], 'DURAND', $i % 2 ? 'female' : 'male', 'deceased']); $ev->execute(['person', 100 + $i, null, $et('BIRT'), (string) (1880 + $i), 1880 + $i, 1]); }
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (seed.status !== 0 || !/ok/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    const kill = () => { try { proc.kill(); } catch (_) {} };
    process.on('exit', kill);
    for (let i = 0; i < 300; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    const get = async (action, q = '') => (await fetch(`${base}api.php?action=${action}${q}`)).json();

    console.log('Le serveur');
    await t('flieu_people : naissances (et baptêmes), mariages (le couple), décès ; ni l’animal ni un autre lieu ; la frise de 1850 à 1990', async () => {
        const d = await get('flieu_people', '&place_id=1');
        assert.equal(d.place.name, 'Valombre'); assert.equal(d.place.county, 'Corrèze');
        assert.deepEqual(d.counts, {births: 43, marriages: 1, deaths: 1});
        assert.deepEqual(d.span, [1850, 1990]);
        assert.deepEqual(d.groups.marriages[0].people.map(p => p.name), ['Jean MAZAUD', 'Marie LACOMBE']);
        assert.equal(d.groups.births.find(r => r.people[0].id === 2).tag, 'CHR');
        assert.ok(!JSON.stringify(d).includes('Médor'), 'pas d’animal');
        assert.equal(d.groups.deaths[0].people[0].name, 'Jean MAZAUD', 'le décès de Marie est à Saint-Ardet');
        assert.ok(!/Personne #/.test(JSON.stringify(d)));
        assert.equal((await get('flieu_place', '&place_id=2')).place.name, 'Saint-Ardet');
        const w = await fetch(`${base}api.php?action=flieu_people`, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{}'});
        assert.ok(w.status >= 400, 'rien ne s’écrit');
    });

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
        await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.ficheLieu && window.LCNDA_EXT?.openPlace, null, {timeout: 60000});
        if (dark) await p.evaluate(() => { localStorage.setItem('genealogie-design', JSON.stringify({preset: 'dark'})); window.LCNDA_APP.applyDesign(); });
        return p;
    };
    // la monographie dessine ses parties quand elles approchent de l'écran : on y descend
    const waitGens = async p => {
        await p.waitForSelector('[data-mp="gens"]', {state: 'attached', timeout: 30000}).catch(async e => { throw new Error(e.message + ' — parties : ' + JSON.stringify(await p.$$eval('[data-mp]', x => x.map(y => y.dataset.mp + ':' + y.dataset.mpState)))); });
        await p.$eval('[data-mp="gens"]', e => e.scrollIntoView({block: 'center'}));
        await p.waitForSelector('[data-mp="gens"][data-mp-state="done"] .fl-cols', {timeout: 30000}).catch(async e => { throw new Error(e.message + ' — état : ' + await p.$eval('[data-mp="gens"]', x => x.dataset.mpState + ' hidden=' + x.hidden)); });
    };
    const noHScroll = async (p, what) => assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1), false, `${what} : pas de défilement de côté`);
    const inside = async (p, what) => { const out = await p.$eval('[data-mp="gens"]', e => { const b = e.getBoundingClientRect(); return [...e.querySelectorAll('*')].filter(x => { const r = x.getBoundingClientRect(); return r.width > 0 && (r.right > b.right + 1 || r.left < b.left - 1); }).map(x => x.className || x.tagName).slice(0, 5); }); assert.deepEqual(out, [], `${what} : rien ne dépasse de la partie`); };

    try {
        console.log('Navigateur 1440');
        let p = await open();
        await t('dans la fiche de Jean MAZAUD, « Valombre » se clique et ouvre la fiche du lieu (la Monographie de commune)', async () => {
            await p.evaluate(() => window.LCNDA_APP.openPersonById(1));
            await p.waitForSelector('#workspace .event-row [data-fl-place="1"]', {timeout: 30000});
            const txt = await p.$eval('#workspace .event-row [data-fl-place="1"]', e => ({t: e.textContent, tag: e.tagName}));
            assert.match(txt.t, /Valombre/); assert.equal(txt.tag, 'BUTTON');
            await p.click('#workspace .event-row [data-fl-place="1"] >> nth=0');
            await p.waitForFunction(() => window.LCNDA_APP.state.module === 'graphiques' && window.LCNDA_APP.state.graphMode === 'place_monograph', null, {timeout: 15000});
            assert.equal(await p.evaluate(() => window.LCNDA_APP.state.graphPlaceMonograph.name), 'Valombre');
            await waitGens(p);
        });
        await t('« 👥 Nés, mariés, morts ici » : trois colonnes, les 30 premiers puis « Voir les 13 suivants ↓ », la frise un point par personne', async () => {
            const d = await p.$eval('[data-mp="gens"]', e => ({cols: [...e.querySelectorAll('.fl-col h4 small')].map(x => x.textContent), births: e.querySelectorAll('.fl-col.is-births li').length,
                more: e.querySelector('[data-fl-more="births"]')?.textContent || '', dots: e.querySelectorAll('.fl-dot').length, txt: e.textContent, head: e.querySelector('header')?.textContent || ''}));
            assert.deepEqual(d.cols, ['43', '1', '1']);
            assert.equal(d.births, 30); assert.match(d.more, /Voir les 13 suivants/);
            assert.equal(d.dots, 45);
            assert.match(d.txt, /Jean MAZAUD et Marie LACOMBE/); assert.match(d.txt, /baptême/);
            assert.match(d.txt, /La frise : un point par personne, de 1850 à 1990/);
            assert.doesNotMatch(d.txt, /Médor|Personne #/);
            await p.click('[data-mp="gens"] [data-fl-more="births"]');
            assert.equal(await p.$$eval('[data-mp="gens"] .fl-col.is-births li', e => e.length), 43);
            assert.equal(await p.$$eval('[data-mp="gens"] [data-fl-more]', e => e.length), 0);
        });
        await t('1440 : rien ne dépasse, rien de collé', async () => {
            await inside(p, '1440'); await noHScroll(p, '1440');
            assert.deepEqual(await p.evaluate(detect, {root: '[data-mp="gens"]', min: 4}), [], 'rien de collé');
        });
        await t('un point de la frise ouvre la fiche de la personne', async () => {
            await p.click('[data-mp="gens"] .fl-dot.is-marriages');
            await p.waitForFunction(() => window.LCNDA_APP.state.module === 'personnes' && window.LCNDA_APP.state.currentPerson?.person?.id === 1, null, {timeout: 15000});
        });
        await t('LCNDA_EXT.openPlace(id) : ouvre la fiche d’un autre lieu (les autres écrans l’appelaient déjà)', async () => {
            await p.evaluate(() => window.LCNDA_EXT.openPlace(2));
            await p.waitForFunction(() => window.LCNDA_APP.state.graphPlaceMonograph?.name === 'Saint-Ardet', null, {timeout: 15000});
            await waitGens(p);
            assert.deepEqual(await p.$$eval('[data-mp="gens"] .fl-col h4 small', e => e.map(x => x.textContent)), ['0', '0', '1']);
        });
        await p.context().close();
        for (const [name, width, dark] of [['390', 390, false], ['390 sombre', 390, true]]) {
            console.log('Navigateur ' + name);
            p = await open({width, dark});
            await t(`${name} : la partie et sa frise tiennent dans l’écran, rien de collé`, async () => {
                await p.evaluate(() => window.LCNDA_EXT.openPlace(1));
                await waitGens(p);
                await p.$eval('[data-mp="gens"]', e => e.scrollIntoView());
                await inside(p, name); await noHScroll(p, name);
                assert.deepEqual(await p.evaluate(detect, {root: '[data-mp="gens"]', min: 4}), [], 'rien de collé');
                const f = await p.$eval('[data-mp="gens"] .fl-frise', e => ({w: e.getBoundingClientRect().width, sw: e.scrollWidth, cw: e.clientWidth}));
                assert.ok(f.w > 200 && f.sw <= f.cw + 1, 'la frise se resserre : ' + JSON.stringify(f));
                if (dark) assert.notEqual(await p.$eval('[data-mp="gens"] .fl-dot', e => getComputedStyle(e).backgroundColor), 'rgba(0, 0, 0, 0)');
            });
            await p.context().close();
        }

        console.log('Mode consultation');
        fs.writeFileSync(path.join(tmp, 'consultation.json'), JSON.stringify({hash: '$2y$10$abcdefghijklmnopqrstuuJ4VwH0g5pY8n9cG1xZ3jK7mQ2rS6tW.', since: '2026-12-10T10:00:00+01:00'}));
        await t('consultation : Paul DURAND (vivant) n’apparaît pas ; le reste oui', async () => {
            const d = await get('flieu_people', '&place_id=1');
            assert.equal(d.kiosk, true); assert.equal(d.counts.births, 42);
            assert.ok(!JSON.stringify(d).includes('Paul DURAND'));
            assert.deepEqual(d.span, [1850, 1920], 'jusqu’au décès de Jean, plus jusqu’à 1990');
        });
        fs.unlinkSync(path.join(tmp, 'consultation.json'));
        await t('aucune erreur JS', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); kill(); }
    console.log(`\n${pass} ✓, ${fail} ✗`);
    process.exit(fail ? 1 : 0);
})();
