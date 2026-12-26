'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ✨ Trésors — lot « époque » (assets/js/heritage-tresors-epoque.js) :   node tests/test-tresors-epoque.js
 *   🌦️ le temps qu'il faisait · 🗞️ la une du jour · 🧺 le prix des choses · 🗿 le monument aux morts de la famille ·
 *   🛠️ les métiers de la lignée · 🧳 le carnet de route des migrations.
 * Une petite famille d'essai (MAZAUD, LACOMBE, DURAND, VALOMBRE ; Gers, Paris, Verdun) et la météo FABRIQUÉE de
 * scripts/meteo/make-fixture.py. Chaque trésor s'ouvre, marche sur ces données, s'exporte, ne déborde pas à 390 px, sans
 * erreur dans la console ; données météo absentes : dit et bouton d'installation ; en consultation : rien ne s'écrit ni ne
 * part, pas de vivants. TRESORS_SHOTS=dossier : une capture par trésor.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const appRoot = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-tresors-ep-')); fs.mkdirSync(path.join(tmp, 'media'));
const fx = path.join(tmp, 'meteo');
const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', LCNDA_METEO_DIR: fx, PHP_CLI_SERVER_WORKERS: '4' };
const SHOTS = process.env.TRESORS_SHOTS || '';
let failed = 0, count = 0;
const only = process.env.TRESORS_ONLY || '';
const t = async (name, fn) => { if (only && !new RegExp(only).test(name) && !/aucune erreur/.test(name)) return; try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

const SEED = String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:' . DATA_DIR . '/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT . '/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $db = db();
try { $db->exec("ALTER TABLE persons ADD COLUMN mort_pour_la_france TEXT NOT NULL DEFAULT 'unknown'"); } catch (Throwable $_) {}
$tag = fn(string $t) => (int) $db->query("SELECT id FROM event_types WHERE gedcom_tag='$t' LIMIT 1")->fetchColumn();
$B = $tag('BIRT'); $D = $tag('DEAT'); $M = $tag('MARR'); $O = $tag('OCCU');
$pl = [];
foreach ([['Lectoure', 'Gers', 43.934, 0.622], ['Auch', 'Gers', 43.646, 0.586], ['Paris', 'Paris', 48.857, 2.352], ['Verdun', 'Meuse', 49.160, 5.384]] as [$n, $c, $la, $lo]) { $db->prepare("INSERT INTO places(name, county, country, latitude, longitude) VALUES(?,?, 'France',?,?)")->execute([$n, $c, $la, $lo]); $pl[$n] = (int) $db->lastInsertId(); }
$person = function (string $first, string $last, string $g, ?string $b, ?string $bp, ?string $d = null, ?string $dp = null, string $occ = '', string $living = 'deceased', string $cause = '') use ($db, $B, $D, $O, $pl) {
    $db->prepare('INSERT INTO persons(first_name,last_name,gender,living_status,occupation) VALUES(?,?,?,?,?)')->execute([$first, $last, $g, $living, $occ]); $id = (int) $db->lastInsertId();
    $ev = function (int $t, ?string $dt, ?string $place, string $title = '', string $cause = '') use ($db, $id, $pl) { if (!$dt) return; $db->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id,title,cause) VALUES('person',?,?,?,?,?,?,?,?)")->execute([$id, $t, $dt, (int) substr($dt, 0, 4), $dt, $place ? $pl[$place] : null, $title, $cause]); };
    $ev($B, $b, $bp); $ev($D, $d, $dp, '', $cause); if ($occ && $b) { $ev($O, ((int) substr($b, 0, 4) + 25) . '-01-01', $bp, $occ); }
    return $id;
};
$couple = function (int $a, int $b, ?string $date, ?string $place, array $kids) use ($db, $M, $pl) {
    $db->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$a, $b]); $f = (int) $db->lastInsertId();
    if ($date) { $db->prepare("INSERT INTO events(scope,family_id,event_type_id,date_text,year,sort_date,place_id) VALUES('family',?,?,?,?,?,?)")->execute([$f, $M, $date, (int) substr($date, 0, 4), $date, $place ? $pl[$place] : null]); }
    foreach ($kids as $k) { $db->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$f, $k]); }
};
$pierre = $person('Pierre', 'MAZAUD', 'male', '1848-02-02', 'Auch', '1910-11-11', 'Lectoure', 'laboureur');
$rose = $person('Rose', 'DURAND', 'female', '1852-04-04', 'Paris', '1930-01-20', 'Lectoure', 'tisserande');
$jean = $person('Jean', 'MAZAUD', 'male', '1880-03-12', 'Lectoure', '1916-06-20', 'Verdun', 'sabotier');
$marie = $person('Marie', 'LACOMBE', 'female', '1882-05-01', 'Auch', '1960-01-02', 'Auch', 'couturière');
$louis = $person('Louis', 'MAZAUD', 'male', '1905-07-14', 'Lectoure', '1980-02-02', 'Paris', 'cheminot');
$anne = $person('Anne', 'VALOMBRE', 'female', '1910-09-09', 'Paris', '2000-03-03', 'Paris', 'institutrice');
$paul = $person('Paul', 'VALOMBRE', 'male', '1890-01-01', 'Auch', '1915-03-03', 'Verdun', 'menuisier', 'deceased', 'tué à l’ennemi');
$henri = $person('Henri', 'DURAND', 'male', '1895-06-06', 'Paris', '1917-04-16', 'Paris', 'forgeron');
$lea = $person('Léa', 'MAZAUD', 'female', '1965-03-12', 'Paris', null, null, 'pharmacienne', 'living');
$db->prepare("UPDATE persons SET mort_pour_la_france='yes' WHERE id=?")->execute([$jean]);
$db->prepare('UPDATE persons SET is_start=1 WHERE id=?')->execute([$lea]);
$couple($pierre, $rose, '1878-06-01', 'Lectoure', [$jean]);
$couple($jean, $marie, '1903-06-15', 'Lectoure', [$louis]);
$couple($louis, $anne, '1935-04-04', 'Paris', [$lea]);
echo 'ok';`;

(async () => {
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— Playwright ou PHP absent : sauté'); return finish(); }
    const mk = spawnSync('python3', [path.join(appRoot, 'scripts', 'meteo', 'make-fixture.py'), fx], { encoding: 'utf8' });
    if (mk.status !== 0) throw new Error('météo fabriquée : ' + (mk.stderr || mk.stdout || mk.error));
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', SEED], { cwd: appRoot, encoding: 'utf8', env });
    if (r.status !== 0 || !/ok$/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await pw.chromium.launch(), errors = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 }, acceptDownloads: true });
        const page = await ctx.newPage();
        page.on('crash', () => console.log('‼ la page a planté (mémoire ?)'));
        page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|tile\.openstreetmap|osm/.test(m.text())) errors.push(m.text()); });
        const KEYS = ['meteo-jour', 'une-du-jour', 'prix-des-choses', 'monument-famille', 'metiers-lignee', 'carnet-route'];
        const boot = async () => { await page.goto(base); await page.waitForFunction(k => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.tresors && k.every(x => window.LCNDA_EXT.tresorFeatures?.some(f => f.key === x)), KEYS, { timeout: 30000 }); };
        await boot();
        await page.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); window.LCNDA_APP.applyMenuOrder?.(); });
        const open = async key => { await page.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await page.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, { timeout: 15000 }); await page.waitForTimeout(500); };
        const body = () => page.$eval('[data-tr-body]', b => b.innerText);
        const shot = async name => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: true }); };
        const pick = async label => { await page.click('[data-tr-page] .page-header [data-tr-export]'); const li = page.locator('.ui-actmenu .ui-actmenu-i:visible', { hasText: label }).last(); await li.click({ trial: true }); await li.click({ force: true }); }; // visible et cliquable (trial), puis UN clic : le menu se referme au clic, et Playwright chargé croyait l’avoir manqué
        /** ⤓ Exporter ▾ → la ligne → le fichier téléchargé (nom, taille, début) */
        const download = async label => { const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }).catch(async e => { throw new Error(e.message + ' — ' + await page.evaluate(() => [...document.querySelectorAll('[class*=toast]')].map(x => x.className + ':' + x.textContent).join(' | ') + ' menus=' + [...document.querySelectorAll('.ui-actmenu')].map(m => m.isConnected + '/' + getComputedStyle(m).display + '/' + m.textContent.slice(0, 80)).join(' ; '))); }), pick(label)]); const f = await dl.path(); const buf = fs.readFileSync(f); return { name: dl.suggestedFilename(), size: buf.length, png: buf.slice(1, 4).toString() === 'PNG' }; };
        const whoSet = async id => { await page.evaluate(v => { const el = document.querySelector('[data-tr-body] form [name="who"]'); window.LCNDA_PICKER.pickerSet(el, v); el.value = String(v); el.dispatchEvent(new Event('change', { bubbles: true })); }, id); await page.waitForTimeout(900); };
        const ids = await page.evaluate(() => window.LCNDA_EXT.tresors.T.tree(true).then(tr => Object.fromEntries(tr.people.map(p => [p.first + ' ' + p.last, p.id]))));
        /** rien ne dépasse à droite à 390 px */
        const narrow = async key => {
            await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(400);
            const r2 = await page.evaluate(k => { const doc = document.documentElement, out = [];
                const W = doc.clientWidth; document.querySelectorAll(`[data-tr-page="${k}"] *`).forEach(e => { const b = e.getBoundingClientRect(); const dt = e.closest('details'); if (dt && !dt.open && !e.closest('summary')) return; // le contenu d’un ⋯ fermé ne se voit pas
                    if (b.width && b.right > W + 1 && !e.closest('svg') && getComputedStyle(e).position !== 'fixed') out.push(`${e.tagName}.${e.className || ''} ${Math.round(b.right)}`); });
                return { scroll: doc.scrollWidth - doc.clientWidth, over: out.slice(0, 5) }; }, key);
            if (SHOTS && r2.over.length) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, key + '-390-deborde.png') }); console.log(await page.evaluate(() => { const d = document.querySelector('[data-tr-page] details.ui-ph-more'); return d ? `open=${d.open} ${d.getBoundingClientRect().right} ${d.parentElement.className} ${d.parentElement.getBoundingClientRect().right}` : 'pas de ⋯'; })); }
            await page.setViewportSize({ width: 1400, height: 950 }); await page.waitForTimeout(200);
            assert.ok(r2.scroll <= 1, `${key} : la page déborde de ${r2.scroll} px`); assert.deepEqual(r2.over, [], `${key} : éléments qui dépassent`);
        };

        await t('les six trésors sont rangés dans leur partie, sans doublon de clé', async () => {
            const r2 = await page.evaluate(k => { const F = window.LCNDA_EXT.tresorFeatures, keys = F.map(f => f.key); return { dup: keys.filter((x, i) => keys.indexOf(x) !== i), groups: k.map(x => F.find(f => f.key === x).group) }; }, KEYS);
            assert.deepEqual(r2.dup, []); assert.deepEqual(r2.groups, ['decouvrir', 'decouvrir', 'decouvrir', 'memoire', 'decouvrir', 'lieux']);
        });

        await t('🌦️ le temps qu’il faisait : le jour choisi, la carte, l’export PNG', async () => {
            await open('meteo-jour'); await whoSet(ids['Jean MAZAUD']);
            await page.waitForSelector('[data-wx-card] [data-wx-title]', { timeout: 15000 });
            const opts = await page.$$eval('[data-wx-ev] option', l => l.map(o => o.textContent)); assert.ok(opts.some(o => /Naissance/.test(o)) && opts.some(o => /Mariage/.test(o)), opts.join(' | '));
            const txt = await body(); assert.match(txt, /Source/); assert.match(txt, /°C/);
            assert.ok(await page.$eval('[data-wx-img]', i => i.src.startsWith('data:image/svg+xml')), 'la carte est dessinée');
            // le mariage de 1903 à Lectoure
            const mar = await page.$$eval('[data-wx-ev] option', l => l.find(o => /Mariage/.test(o.textContent)).value);
            await page.selectOption('[data-wx-ev]', mar); await page.waitForTimeout(900); assert.match(await body(), /Mariage · 15 juin 1903/);
            const f = await download('PNG'); assert.ok(f.png && f.size > 5000 && /^meteo-.*\.png$/.test(f.name), JSON.stringify(f));
            await shot('meteo-jour'); await narrow('meteo-jour');
        });

        await t('🌦️ sans les données météo : on le dit, avec le bouton pour les installer', async () => {
            await page.route('**/api.php?action=meteo_person*', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ installed: false, events: [], curious: [] }) }));
            await open('meteo-jour'); await page.waitForSelector('[data-wx-install]');
            assert.match(await body(), /pas installées/);
            await page.unroute('**/api.php?action=meteo_person*');
        });

        await t('🗞️ la une du jour : le monde, la France, le pays, la famille, les journaux, tout sourcé ; PNG', async () => {
            await open('une-du-jour'); await whoSet(ids['Jean MAZAUD']);
            const ev = await page.$$eval('[data-une-form] [name="ev"] option', l => l.find(o => /Mariage/.test(o.textContent)).value);
            await page.selectOption('[data-une-form] [name="ev"]', ev); await page.waitForSelector('[data-une-paper]', { timeout: 15000 }); await page.waitForTimeout(600);
            const txt = await body(); assert.match(txt, /Mariage de Jean MAZAUD et de Marie LACOMBE/);
            for (const k of ['monde', 'france', 'local', 'village', 'famille', 'presse']) assert.ok(await page.$(`[data-une-sec="${k}"]`), 'section ' + k);
            // chaque nouvelle a sa source ↗ (sauf la famille, tirée de l'arbre)
            const r2 = await page.$$eval('[data-une-sec]:not([data-une-sec="famille"]) p:not(.tr-ep-src)', l => l.map(p => ({ t: p.textContent.slice(0, 50), src: !!p.querySelector('.tr-ep-src a, .tr-ep-src') })));
            assert.ok(r2.length >= 2, 'des nouvelles'); assert.deepEqual(r2.filter(x => !x.src), [], 'sans source');
            assert.ok(await page.$('[data-une-sec="presse"] a[href*="gallica.bnf.fr"]'), 'les journaux du jour sur Gallica');
            assert.match(await page.$eval('[data-une-sec="famille"]', s => s.innerText), /Louis MAZAUD|Pierre MAZAUD|Rose DURAND|rien/i);
            const f = await download('PNG'); assert.ok(f.png && f.size > 5000, JSON.stringify(f));
            await shot('une-du-jour'); await narrow('une-du-jour');
        });

        await t('🧺 le prix des choses : salaire, pain, blé… et l’équivalent d’aujourd’hui, sourcés', async () => {
            await open('prix-des-choses'); await whoSet(ids['Pierre MAZAUD']);
            await page.fill('[data-px-form] [name="y"]', '1850'); await page.dispatchEvent('[data-px-form] [name="y"]', 'change'); await page.waitForTimeout(900);
            let txt = await body(); assert.match(txt, /journalier/); assert.match(txt, /Allen/); assert.match(txt, /aujourd’hui/);
            const goods = await page.$$eval('[data-px-goods] .tr-ep-good', l => l.length); assert.ok(goods >= 4, goods + ' denrées');
            assert.match(txt, /Rien n’est inventé|lait/i, 'ce qui manque est dit');
            await page.fill('[data-px-form] [name="y"]', '1950'); await page.dispatchEvent('[data-px-form] [name="y"]', 'change'); await page.waitForTimeout(900);
            txt = await body(); assert.match(txt, /SMIG/); assert.match(txt, /pain/);
            const png = await page.evaluate(async () => { const E = window.LCNDA_EXT.tresorEpoque, T = window.LCNDA_EXT.tresors.T, D = await E.prixData(T, 1950, ''); try { return (await T.svgPng(E.prixSvg(T, D, ''), 600)).size; } catch (e) { return 'erreur : ' + e.message + ' ' + E.prixSvg(T, D, '').slice(0, 3000); } });
            assert.ok(Number(png) > 1000, String(png));
            await page.waitForSelector('[data-px-head]'); await page.waitForTimeout(600);
            // on tape l'année et on appuie tout de suite sur Exporter, le doigt reste appuyé le temps d'un vrai clic : l'écran se redessine dessous
            await page.fill('[data-px-form] [name="y"]', '1949'); await page.waitForTimeout(1200);
            const box = await page.locator('[data-tr-page] .page-header [data-tr-export]').boundingBox(); await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
            await page.evaluate(() => { window.__avant = document.querySelector('[data-tr-page] .page-header [data-tr-export]'); }); await page.mouse.down(); await page.waitForFunction(() => !window.__avant.isConnected, null, { timeout: 8000 });
            await page.waitForSelector('[data-tr-page] .page-header [data-tr-export]'); await page.waitForTimeout(150); await page.mouse.up();
            await page.waitForSelector('.ui-actmenu .ui-actmenu-i:visible', { timeout: 4000 }); await page.waitForTimeout(400); assert.equal(await page.locator('.ui-actmenu:visible').count(), 1, 'un seul clic suffit, le menu reste ouvert');
            await page.keyboard.press('Escape'); await page.waitForTimeout(200);
            const f = await download('PNG'); assert.ok(f.png && f.size > 3000, JSON.stringify(f));
            await shot('prix-des-choses'); await narrow('prix-des-choses');
        });

        await t('🗿 le monument aux morts : les morts pour la France et à la guerre, les « à vérifier » à part ; PNG', async () => {
            await open('monument-famille'); await page.waitForSelector('[data-mo-sure]');
            const sure = await page.$eval('[data-mo-sure]', x => x.innerText), maybe = await page.$eval('[data-mo-maybe]', x => x.innerText);
            assert.match(sure, /Jean MAZAUD/); assert.match(sure, /Paul VALOMBRE/); assert.match(sure, /Première Guerre mondiale/);
            assert.doesNotMatch(sure, /Léa|Louis|Henri/); assert.match(maybe, /Henri DURAND/);
            const svg = await page.evaluate(() => decodeURIComponent(document.querySelector('[data-mo-img]').src.split(',')[1]));
            assert.match(svg, /MAZAUD Jean/); assert.doesNotMatch(svg, /DURAND Henri/);
            await page.check('[data-mo-form] [name="maybe"]'); await page.waitForTimeout(300);
            assert.match(await page.evaluate(() => decodeURIComponent(document.querySelector('[data-mo-img]').src.split(',')[1])), /DURAND Henri/);
            const f = await download('PNG'); assert.ok(f.png && f.size > 5000, JSON.stringify(f));
            assert.ok(await page.$('[data-tr-page] .page-header [data-tr-print]'), '🖨 Imprimer (et ⤓ PDF)');
            await shot('monument-famille'); await narrow('monument-famille');
        });

        await t('🛠️ les métiers de la lignée : par génération et par famille de métiers, la fiche du métier', async () => {
            await open('metiers-lignee'); await whoSet(ids['Louis MAZAUD']); await page.waitForSelector('[data-mt-gens]');
            const txt = await body(); assert.match(txt, /sabotier/); assert.match(txt, /laboureur/); assert.match(txt, /Les grands-parents/);
            assert.ok(await page.$$eval('[data-mt-bars] > div', l => l.length) >= 2, 'des familles de métiers');
            await page.selectOption('[data-mt-form] [name="side"]', 'mat'); await page.waitForTimeout(600);
            assert.doesNotMatch(await page.$eval('[data-mt-gens]', x => x.innerText), /sabotier/, 'côté de la mère : pas le père');
            await page.selectOption('[data-mt-form] [name="side"]', 'all'); await page.waitForTimeout(600);
            await page.click('[data-mt-trade="sabotier"], [data-mt-gens] .tr-ep-chip >> nth=0'); await page.waitForSelector('dialog[open]', { timeout: 10000 });
            await page.keyboard.press('Escape'); await page.waitForTimeout(300);
            const f = await download('PNG'); assert.ok(f.png, JSON.stringify(f));
            await shot('metiers-lignee'); await narrow('metiers-lignee');
        });

        await t('🧳 le carnet de route : les étapes, les kilomètres, la mini-carte ; PNG ; voir sur la carte', async () => {
            await open('carnet-route'); await whoSet(ids['Louis MAZAUD']); await page.waitForSelector('[data-cr-steps] li');
            const n = await page.$$eval('[data-cr-steps] li', l => l.length); assert.ok(n >= 3, n + ' étapes');
            const txt = await body(); assert.match(txt, /Auch/); assert.match(txt, /Lectoure/); assert.match(txt, /km/);
            assert.ok(await page.$('[data-cr-book] svg.tr-ep-map circle'), 'la mini-carte');
            await page.selectOption('[data-cr-form] [name="mode"]', 'mat'); await page.waitForTimeout(400); assert.match(await body(), /Marie LACOMBE/);
            const f = await download('PNG'); assert.ok(f.png && f.size > 5000, JSON.stringify(f));
            await shot('carnet-route'); await narrow('carnet-route');
            await page.evaluate(() => { const d = document.querySelector('[data-tr-page] [data-cr-map]').closest('details'); if (d) d.open = true; }); await page.click('[data-tr-page] [data-cr-map]'); await page.waitForFunction(() => window.LCNDA_APP.state.module === 'carte', null, { timeout: 10000 });
        });

        await t('consultation : les trésors se regardent, rien ne s’écrit ni ne part, pas de vivants', async () => {
            const kin = await page.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, { method: 'POST', body: { password: 'secret-1234' } }).then(() => true, e => e.message));
            assert.equal(kin, true);
            await boot(); await page.waitForFunction(() => document.body.classList.contains('is-kiosk'), null, { timeout: 30000 });
            // (save_settings : les « 🕘 récents » des Trésors, gardés par l’app elle-même — pas une écriture de ces trésors)
            const posts = []; const onReq = rq => { if (rq.method() === 'POST' && !/kiosk_exit|save_settings/.test(rq.url())) posts.push(rq.url()); }; page.on('request', onReq);
            for (const k of KEYS) {
                await open(k); await page.waitForTimeout(600);
                assert.doesNotMatch(await body(), /Léa/, `${k} : pas de vivants`);
                const exp = await page.$('[data-tr-page] .page-header [data-tr-export]');
                if (exp) { await exp.click(); const items = await page.$$eval('.ui-actmenu .ui-actmenu-i', l => l.map(x => x.textContent)); await page.keyboard.press('Escape'); assert.ok(!items.some(x => /médias/.test(x)), `${k} : pas de copie dans les médias`); }
            }
            page.off('request', onReq); assert.deepEqual(posts, [], 'aucune écriture');
            await page.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, { method: 'POST', body: { password: 'secret-1234' } }).catch(() => null));
        });

        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); srv.kill(); }
    finish();
})().catch(e => { failed++; console.error(e); finish(); });
function finish() { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} console.log(`${failed ? '✗' : '✓'} trésors « époque » : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
