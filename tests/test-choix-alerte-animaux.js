'use strict';
/**
 * 🌡 Alerte chaleur et gel des animaux : la météo de MET Norway, seulement au clic. AUCUN appel réel : la réponse vient de
 * tests/fixtures/met-norway-compact.json (dates remises à aujourd'hui). node tests/test-choix-alerte-animaux.js (CHROMIUM_PATH)
 */
const path = require('path'), fs = require('fs'), os = require('os');
try { require('playwright'); } catch (_) { console.log('Playwright absent : sauté'); process.exit(0); }
const R = require('./robot-maladroit.js');

let fail = 0;
const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const wait = ms => new Promise(r => setTimeout(r, ms));

const fake = fs.mkdtempSync(path.join(os.tmpdir(), 'met-'));
const sample = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'met-norway-compact.json'), 'utf8'));
/* aujourd'hui doux, demain une canicule, après-demain un gel (à midi : la même date dans tous les fuseaux) */
const temps = [12, 33, -6];
sample.properties.timeseries = temps.map((t, i) => { const d = new Date(); d.setDate(d.getDate() + i); d.setHours(12, 0, 0, 0); const x = JSON.parse(JSON.stringify(sample.properties.timeseries[0])); x.time = d.toISOString().replace('.000', ''); x.data.instant.details.air_temperature = t; return x; });
const headers = (code, secs) => fs.writeFileSync(path.join(fake, 'headers.json'), JSON.stringify({code, expires: new Date(Date.now() + secs * 1000).toUTCString(), last_modified: 'Fri, 25 Dec 2026 11:11:40 GMT'}));
fs.writeFileSync(path.join(fake, 'body.json'), JSON.stringify(sample));
headers(200, 3600);
const calls = () => (fs.existsSync(path.join(fake, 'calls.log')) ? fs.readFileSync(path.join(fake, 'calls.log'), 'utf8').trim().split('\n') : []);

(async () => {
    const B = await R.start({base: 'famille', w: 1440, h: 900, dark: false, env: {GENEALOGY_TEST: '1', LCNDA_TEST_MET_DIR: fake}});
    const page = B.page;
    await B.go('#people');
    const rows = q => B.sql(q);
    const made = await B.post('save_pet', {data: {name: 'Biquette', species: 'ferme', breed: 'chèvre'}, make_person: true});
    const petId = Number(made.result?.id ?? made.id);
    B.php(`require 'lib/paths.php'; require 'lib/bootstrap.php'; db()->exec("INSERT INTO places(name,latitude,longitude) VALUES('Montval',45.5461,1.8012),('Le Mas',NULL,NULL)");`);
    const place = Number((await rows("SELECT id FROM places WHERE name='Montval'"))[0][0]);
    const nowhere = Number((await rows("SELECT id FROM places WHERE name='Le Mas'"))[0][0]);
    const personId = Number(made.result?.person_id ?? made.person_id);
    await B.post('suivi_plus2_write', {op: 'doc_save', pet_id: petId, kind: 'outdoor', data: {on: true}});

    const open = async () => {
        await page.evaluate(id => window.LCNDA_APP.openPersonById(id), personId);
        await wait(1500);
        await page.evaluate(() => window.LCNDA_SECTIONS?.revealBlock?.('animal_care2'));
        await wait(800);
        /* les blocs loin de l'écran dorment (app-fiche-lazy.js) : on va jusqu'à celui qu'on regarde */
        await page.evaluate(() => document.querySelector('.person-page [data-pblock="animal_care2"]')?.scrollIntoView({block: 'start'}));
        await page.waitForSelector('[data-sp2-meteo-box] [data-sp2-place]', {state: 'attached', timeout: 20000}).catch(async e => {
            console.log(await page.evaluate(() => JSON.stringify({m: window.LCNDA_APP.state.module, blocks: [...document.querySelectorAll('[data-pblock]')].map(x => x.dataset.pblock + (x.classList.contains('is-lazy') ? '~' : '')), care: document.querySelector('.sp2-care')?.outerHTML.slice(0, 300)})), JSON.stringify(await B.take?.()).slice(0, 600));
            throw e;
        });
        await page.locator('.sp2-care [data-sp2-meteo-box]').first().scrollIntoViewIfNeeded();
    };
    await open();
    const box = () => page.locator('.sp2-care [data-sp2-meteo-box]').first().innerText();
    ok(!calls().length && !await page.locator('[data-sp2-meteo]').count(), 'à l’ouverture : aucune demande, et pas de bouton météo sans lieu');

    /* choisir un lieu sans position, puis Montval */
    const choose = async id => {
        await page.click('.sp2-care [data-sp2-place]');
        await page.waitForSelector('dialog[open] input[name=place]', {state: 'attached'});
        await wait(500);
        await page.evaluate(i => { window.LCNDA_PICKER.pickerSet(document.querySelector('dialog[open] [data-picker="place"]'), i); }, id);
        await wait(1200);
        await page.locator('dialog[open] button[type=submit]').click();
        await wait(900);
    };
    await choose(nowhere);
    ok(/pas encore de position/.test(await box()), 'un lieu sans position : dit, sans bouton');
    await choose(place);
    let text = await box();
    ok(/Ce qui part : seulement la position du lieu « Montval », arrondie/.test(text) && !calls().length, 'ce qui part est écrit à côté du bouton ; toujours aucune demande');
    ok(await page.locator('.sp2-care [data-sp2-meteo]').innerText() === '🌡 Regarder la météo des prochains jours ↗', 'le bouton');

    const click = async () => { await page.click('.sp2-care [data-sp2-meteo]'); await wait(1200); return box(); };
    text = await click();
    ok(calls().length === 1 && /lat=45\.55&lon=1\.80 /.test(calls()[0] + ' '), 'au clic : une seule demande, position à 2 décimales');
    ok(/jusqu’à 33 °C\. Eau fraîche, ombre\./.test(text) && /jusqu’à -6 °C\. Abri/.test(text), 'les deux alertes (chaleur et gel)');
    ok(/D’après les données de MET Norway \(CC BY 4\.0\)/.test(text) && /Prévisions de MET Norway du .+ à \d\d:\d\d\. Demandées le /.test(text), 'la mention et l’heure des données');
    await click();
    ok(calls().length === 1, 'recliquer avant « Expires » : aucune nouvelle demande');

    /* les seuils de cet animal */
    const limit = async (k, v) => { await page.fill(`.sp2-care [data-sp2-limit="${k}"]`, v); await page.locator(`.sp2-care [data-sp2-limit="${k}"]`).blur(); await wait(1500); };
    await limit('heat', '35');
    await limit('frost', '-10');
    text = await box();
    ok(/Rien à signaler/.test(text), 'seuils de l’animal (35 °C, -10 °C) : plus d’alerte');
    const o = JSON.parse((await rows(`SELECT data_json AS d FROM sp2_docs WHERE pet_id=${petId} AND kind='outdoor'`))[0][0]);
    ok(o.on === true && o.heat === 35 && o.frost === -10, 'ses seuils sont gardés');
    await limit('heat', '');
    await limit('frost', '');
    ok(/33 °C/.test(await box()), 'champ vidé : retour aux seuils des réglages');

    /* le cache : expiré → If-Modified-Since, 304 → les mêmes prévisions ; 203 → le dire ; hors ligne → gardées */
    const cache = () => B.php(`require 'lib/paths.php'; require 'lib/met_previsions.php'; echo met_file('45.55','1.80');`).trim();
    const file = cache();
    ok(fs.existsSync(file), 'la réponse est gardée sur l’ordinateur');
    const expire = () => { const j = JSON.parse(fs.readFileSync(file, 'utf8')); j.expires = 1; fs.writeFileSync(file, JSON.stringify(j)); };
    expire(); headers(304, 3600); fs.renameSync(path.join(fake, 'body.json'), path.join(fake, 'body.off'));
    text = await click();
    ok(calls().length === 2 && /\| Fri, 25 Dec 2026 11:11:40 GMT$/.test(calls()[1]) && /33 °C/.test(text), 'expirée : redemandée avec If-Modified-Since ; « pas changé » : gardée');
    fs.renameSync(path.join(fake, 'body.off'), path.join(fake, 'body.json'));
    expire(); headers(203, 3600);
    ok(/fin de cette version/.test(await click()), 'réponse 203 : la fin de version est dite');
    expire(); fs.unlinkSync(path.join(fake, 'headers.json'));
    await B.toasts();
    text = await click();
    ok(/33 °C/.test(text) && (await B.toasts()).join(' ').includes('Pas de connexion'), 'hors ligne : message clair, les prévisions gardées restent avec leur date');
    await open();
    ok(/33 °C/.test(await box()), 'relues en rouvrant la fiche, sans demande de plus');

    /* le mode consultation et les invités : rien ne part, ni nom ni position du lieu */
    const n = calls().length;
    const guest = B.php(`require 'lib/paths.php'; require 'lib/bootstrap.php'; require 'lib/met_previsions.php'; $pdo=db();
        try { met_refresh($pdo, ${place}, true); echo 'parti'; } catch (Throwable $e) { echo 'refus'; }
        echo ' ', json_encode(met_get($pdo, ${place}, true));`);
    ok(/^refus /.test(guest) && !/Montval|45\.5/.test(guest) && /"series"/.test(guest) && calls().length === n, 'consultation : refusé, prévisions gardées seulement, sans le lieu');

    /* le widget du Suivi */
    const widget = await page.evaluate(() => ({known: (window.LCNDA_APP.defaultDashboardBlocks || []).some(b => b[0] === 'sv_alert2')}));
    ok(widget.known, 'le widget « Alerte chaleur et gel » est de retour dans la liste');
    await page.evaluate(() => { const d = document.createElement('div'); d.id = 't-w'; d.innerHTML = '<div data-sp2-fill="w-sv_alert2" data-sp2-id="0"></div>'; document.querySelector('#workspace').appendChild(d); window.LCNDA_EXT.suiviPlus2.queueFill(); });
    await wait(1500);
    const w = await page.locator('#t-w').innerText();
    ok(/Biquette/.test(w) && /33 °C/.test(w), 'le widget dit quel animal est concerné');

    /* l’identification du programme : la même que le reste de l’app */
    const src = f => fs.readFileSync(path.join(__dirname, '..', 'lib', f), 'utf8');
    const ua = 'LCNDA-genealogie/1.0 (logiciel de genealogie installe chez soi)';
    ok(src('met_previsions.php').includes(ua) && src('mes_cles.php').includes(ua), 'même nom de programme que le reste de l’app');

    /* à 390 px, clair et sombre : rien ne déborde */
    await page.setViewportSize({width: 390, height: 800});
    await open();
    for (const theme of ['light', 'dark']) {
        const over = await page.evaluate(t => { document.documentElement.dataset.theme = t; const s = document.querySelector('.sp2-care [data-sp2-meteo-box]').closest('.sp2-sec'), r = s.getBoundingClientRect(); return [...s.querySelectorAll('*')].filter(e => e.getBoundingClientRect().right > r.right + 1).map(e => e.tagName); }, theme);
        ok(!over.length, `390 px, ${theme === 'dark' ? 'sombre' : 'clair'} : rien ne déborde ${over.join(' ')}`);
    }
    if (process.env.SHOT) { await page.locator('.sp2-care [data-sp2-meteo-box]').scrollIntoViewIfNeeded(); await page.screenshot({path: process.env.SHOT}); }
    await B.stop();
    fs.rmSync(fake, {recursive: true, force: true});
    console.log(fail ? `✗ ${fail} échec(s)` : '✓ alerte chaleur et gel : tout est bon');
    process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
