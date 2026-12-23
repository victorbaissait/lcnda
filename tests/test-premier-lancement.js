'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * Test du 🧭 premier lancement et de la 🧪 base d'exemple (lib/premier.php, lib/exemple.php, assets/js/app-premier.js) :
 *     node tests/test-premier-lancement.js        (SHOTS=/un/dossier pour garder les captures)
 * 1. La base d'exemple fabriquée par scripts/exemple-base.php : 35 à 50 personnes sur 5 générations, AUCUNE naissance
 *    après 1950, aucun vivant, tout le monde a son décès, lieux réels avec coordonnées, photos, sources, notes,
 *    un recensement ; deux fabrications donnent la même base.
 * 2. Base vide (vrai « php -S ») : l'écran montre « Je veux faire autre chose ▾ », 11 usages au clavier, Échap replie ;
 *    « 🎨 Catalogue » + « Commencer avec une base vide » → les onglets de l'usage, le premier écran, la visite proposée ;
 *    plus jamais l'écran ensuite ; Réglages → Apparence → « 🧭 Usage de l'app » (combiner, le dernier ne s'éteint pas) ;
 *    « 🧪 Essayer avec une base d'exemple » → une généalogie à part avec son bandeau, rien d'écrit dans la vraie base,
 *    « Revenir à ma généalogie ».
 * 3. Autre base vide : base d'exemple depuis l'écran, puis « Repartir d'une base vide ».
 * 4. Base qui a déjà des fiches : jamais l'écran, premier_start refusé, rien d'écrit. Usage « 🐾 lignée » : le premier animal.
 * 5. 390 px et mode sombre : pas de débordement, aucune erreur JavaScript.
 * 6. 📊 « Diagrammes, infographies et cartes » : les onglets de la généalogie cachés, 📈 Mes diagrammes, 📊 Données et les trois
 *    onglets à soi (🖌 Carte à dessiner, ✒️ Dessin vectoriel, 🧩 Tableaux), premier écran « Créer un diagramme » ; combiné avec
 *    « Ma généalogie » ; sa base d'exemple a plusieurs diagrammes (MAZAUD, LACOMBE, DURAND, VALOMBRE) ; 390 px en sombre.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const phpPath = findPhp([devBundledPhp()]);
let pass = 0, fail = 0;
const t = async (name, fn) => { try { await fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n    ' + (e.stack || e).toString().split('\n').slice(0, 6).join('\n    ')); } };
const php = (code, env = {}) => spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], {cwd: appRoot, encoding: 'utf8', env: {...process.env, ...env}});
const tmp = name => fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-premier-' + name + '-'));
const procs = [], dirs = [];
const q = (db, sql) => { const r = php(`$p=new PDO('sqlite:'.getenv('DB'));echo json_encode($p->query(getenv('SQL'))->fetchAll(PDO::FETCH_ASSOC));`, {DB: db, SQL: sql}); return JSON.parse(r.stdout || 'null'); };

async function server(dir) {
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    // PREMIER_PORT donné : un seul port, le serveur d'avant est arrêté (les étapes se suivent)
    if (Number(process.env.PREMIER_PORT) && procs.length) { procs.forEach(p => p.kill()); await new Promise(r => setTimeout(r, 400)); }
    const port = Number(process.env.PREMIER_PORT) || await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    procs.push(proc);
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    return base;
}

(async () => {
    console.log('Base d’exemple (scripts/exemple-base.php)');
    const ex1 = tmp('ex1'), ex2 = tmp('ex2'); dirs.push(ex1, ex2);
    const build = d => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), 'scripts/exemple-base.php', d], {cwd: appRoot, encoding: 'utf8'}); assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout.slice(r.stdout.indexOf('{'))); };
    let stats;
    await t('fabriquée : 35 à 50 personnes, familles, événements, lieux, sources, notes, photos, un recensement', () => {
        stats = build(ex1);
        assert.ok(stats.persons >= 35 && stats.persons <= 50, `personnes : ${stats.persons}`);
        assert.ok(stats.families >= 15 && stats.events > 100 && stats.places >= 8 && stats.sources >= 3 && stats.notes >= 3 && stats.media >= 6 && stats.census === 1, JSON.stringify(stats));
    });
    const db1 = path.join(ex1, 'genealogy.sqlite');
    await t('RÈGLE : aucune naissance après 1950, aucun vivant, un décès pour chacun', () => {
        const born = q(db1, "SELECT p.first_name, e.year FROM persons p JOIN events e ON e.person_id=p.id JOIN event_types t ON t.id=e.event_type_id AND t.slug='birth'");
        assert.equal(born.length, stats.persons, 'chaque personne a sa naissance');
        born.forEach(b => assert.ok(b.year && b.year <= 1950, `${b.first_name} né(e) en ${b.year}`));
        assert.equal(q(db1, "SELECT count(*) n FROM persons WHERE living_status<>'deceased'")[0].n, 0, 'aucun vivant');
        assert.equal(q(db1, "SELECT count(*) n FROM persons p WHERE NOT EXISTS (SELECT 1 FROM events e JOIN event_types t ON t.id=e.event_type_id AND t.slug='death' WHERE e.person_id=p.id)")[0].n, 0, 'un décès pour chacun');
        assert.ok(q(db1, "SELECT count(*) n FROM events WHERE date_text LIKE 'vers %'")[0].n >= 3, 'quelques dates « vers »');
    });
    await t('5 générations depuis Jean (Sosa 1), vraies communes avec coordonnées, photos présentes', () => {
        const start = q(db1, 'SELECT id FROM persons WHERE is_start=1');
        assert.equal(start.length, 1);
        let gen = [start[0].id], depth = 0;
        while (gen.length) { depth++; gen = q(db1, `SELECT f.partner1_id a, f.partner2_id b FROM family_children c JOIN families f ON f.id=c.family_id WHERE c.child_id IN (${gen.join(',')})`).flatMap(r => [r.a, r.b]).filter(Boolean); }
        assert.equal(depth, 5, 'générations');
        const places = q(db1, 'SELECT name, latitude, longitude, admin4_code FROM places');
        places.forEach(p => assert.ok(p.latitude > 41 && p.latitude < 51.5 && p.longitude > -5.5 && p.longitude < 9.6 && /^\d[\dAB]\d{3}$/.test(p.admin4_code), p.name));
        q(db1, 'SELECT filename FROM media').forEach(m => assert.ok(fs.statSync(path.join(ex1, 'media', m.filename)).size > 20000, m.filename));
        assert.ok(q(db1, "SELECT count(*) n FROM persons WHERE occupation<>''")[0].n >= 30, 'métiers');
    });
    await t('reproductible : deux fabrications donnent les mêmes personnes et les mêmes dates', () => {
        build(ex2);
        const sig = db => JSON.stringify(q(db, 'SELECT p.first_name, p.last_name, e.date_text FROM persons p JOIN events e ON e.person_id=p.id ORDER BY p.id, e.id'));
        assert.equal(sig(db1), sig(path.join(ex2, 'genealogy.sqlite')));
        const again = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), 'scripts/exemple-base.php', ex2], {cwd: appRoot, encoding: 'utf8'});
        assert.notEqual(again.status, 0, 'une base déjà là n’est jamais écrasée');
    });

    let pw; try { pw = require('/opt/node22/lib/node_modules/playwright'); } catch (_) { try { pw = require('playwright'); } catch (__) { pw = null; } }
    if (!pw) { console.log('  (navigateur absent : partie navigateur sautée)'); return done(); }
    const shots = process.env.SHOTS || '';
    const browser = await pw.chromium.launch();
    const errors = [];
    const newPage = async (base, {width = 1440, dark = false} = {}) => {
        const ctx = await browser.newContext({viewport: {width, height: 950}, colorScheme: dark ? 'dark' : 'light'});
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => rt.abort());
        const page = await ctx.newPage();
        page.on('pageerror', e => errors.push(String(e.message)));
        page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push(m.text()); });
        await page.goto(base);
        return page;
    };
    const booted = page => page.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_APP.state.module, null, {timeout: 30000});
    const visibleTabs = page => page.evaluate(() => [...document.querySelectorAll('.main-nav .nav-item')].filter(b => getComputedStyle(b).display !== 'none').map(b => b.dataset.board || b.dataset.module));

    console.log('Base vide : l’écran du premier lancement');
    const d1 = tmp('vide'); dirs.push(d1);
    const b1 = await server(d1);
    const page = await newPage(b1);
    await t('écran d’installation : lien discret replié, 11 usages, « 🌳 Ma généalogie » choisie d’office', async () => {
        await page.waitForSelector('.pl-other');
        assert.equal(await page.evaluate(() => window.GENEALOGY_READY), false);
        assert.equal(await page.isVisible('#pl-fold'), false);
        assert.match(await page.textContent('#install-import-form button[type=submit]'), /⤒ Importer/);
        assert.equal(await page.getAttribute('#install-import-form', 'data-k-import'), '');
        await page.click('.pl-other');
        assert.equal(await page.locator('[data-pl-usage]').count(), 11); // + ⚖️ Généalogiste successoral, + 📊 Diagrammes et cartes
        assert.match(await page.textContent('[data-pl-usage="diagrammes"]'), /📊[\s\S]*Diagrammes, infographies et cartes/);
        assert.equal(await page.getAttribute('[data-pl-usage].is-on', 'data-pl-usage'), 'genealogie');
        assert.ok(await page.isVisible('[data-pl-example]') && await page.isVisible('[data-pl-empty-any]'));
        if (shots) await page.screenshot({path: path.join(shots, 'premier-1440.png'), fullPage: true});
    });
    await t('clavier : → puis Entrée choisit, la carte de droite change ; Échap replie et remet « Ma généalogie »', async () => {
        await page.focus('[data-pl-usage="genealogie"]');
        await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter');
        assert.equal(await page.getAttribute('[data-pl-usage].is-on', 'data-pl-usage'), 'lignee');
        assert.ok(await page.isVisible('[data-pl-animal]'), 'formulaire « Créer le premier animal »');
        assert.equal(await page.isVisible('#install-person-form'), false);
        await page.keyboard.press('Escape');
        assert.equal(await page.isVisible('#pl-fold'), false);
        assert.ok(await page.isVisible('#install-person-form'));
    });
    await t('« 🎨 Catalogue » + « Commencer avec une base vide » : onglets de l’usage, premier écran, visite proposée', async () => {
        await page.click('.pl-other'); await page.click('[data-pl-usage="artiste"]');
        assert.ok(await page.isVisible('[data-pl-empty]'));
        await Promise.all([page.waitForNavigation(), page.click('[data-pl-empty]')]);
        await booted(page); await page.waitForTimeout(1200);
        const tabs = await visibleTabs(page);
        assert.ok(tabs.includes('catalogue') && tabs.includes('personnes') && !tabs.includes('animaux'), tabs.join(','));
        await page.waitForFunction(() => window.LCNDA_APP.state.module === 'catalogue', null, {timeout: 6000}).catch(() => {}); // premier écran : posé un peu après le démarrage
        assert.equal(await page.evaluate(() => window.LCNDA_APP.state.module), 'catalogue');
        const tour = await page.evaluate(() => typeof window.LCNDA_APP.offerTour);
        if (tour === 'function') { // « Une petite visite ? » vient 0,7 s après le premier écran : on l'attend
            await page.waitForFunction(() => /petite visite/i.test(document.body.textContent), null, {timeout: 10000}).catch(() => {});
            assert.match(await page.textContent('body'), /petite visite/i, 'la visite est proposée à la fin du premier lancement');
        }
        else console.log('    (visite guidée absente : branchement non vérifié)');
        const set = q(path.join(d1, 'genealogy.sqlite'), "SELECT key FROM app_settings WHERE key IN ('genealogie-premier','genealogie-menu-catalogue','genealogie-usage')");
        assert.equal(set.length, 3);
    });
    await t('rechargée : plus jamais l’écran, ni la visite ; premier_start refusé', async () => {
        await page.evaluate(() => { try { localStorage.setItem('lcnda-tour-done', '1'); } catch (_) {} });
        await page.reload(); await booted(page);
        assert.equal(await page.locator('#install-screen').count(), 0);
        const r = await page.evaluate(async () => { const s = window.LCNDA_APP.state; const x = await fetch('api.php?action=premier_start', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': s.csrf}, body: JSON.stringify({csrf: s.csrf, usages: ['lignee']})}); return x.json(); });
        assert.match(r.error || '', /déjà des données/);
    });
    await t('Réglages → Apparence → « 🧭 Usage de l’app » : combiner, éteindre, le dernier ne s’éteint pas', async () => {
        await page.evaluate(() => { window.LCNDA_APP.state.maintenanceTab = 'nav_menus'; return window.LCNDA_APP.setModule('maintenance'); });
        await page.waitForSelector('#lc-usage', {state: 'attached'});
        await page.evaluate(() => document.querySelector('.reg-a-tabs [data-reg-a-tab="0"]')?.click());
        await page.waitForSelector('#lc-usage [data-pl-use="lignee"]', {state: 'attached'});
        await page.evaluate(() => { const i = document.querySelector('#lc-usage [data-pl-use="lignee"]'); i.checked = true; i.dispatchEvent(new Event('change', {bubbles: true})); });
        await page.waitForTimeout(300);
        let tabs = await visibleTabs(page);
        assert.ok(tabs.includes('animaux') && tabs.includes('personnes') && tabs.includes('catalogue'), tabs.join(','));
        if (shots) await page.screenshot({path: path.join(shots, 'usage-reglages.png'), fullPage: false});
        for (const k of ['artiste', 'genealogie']) await page.evaluate(k => { const i = document.querySelector(`#lc-usage [data-pl-use="${k}"]`); i.checked = false; i.dispatchEvent(new Event('change', {bubbles: true})); }, k);
        await page.waitForTimeout(300);
        tabs = await visibleTabs(page);
        assert.ok(tabs.includes('animaux') && !tabs.includes('personnes') && !tabs.includes('catalogue'), tabs.join(','));
        assert.equal(await page.evaluate(() => document.querySelector('#lc-usage [data-pl-use="lignee"]').disabled), true, 'le dernier allumé est grisé');
        await page.evaluate(() => document.querySelector('#lc-usage [data-pl-use-reset]').click());
        await page.waitForTimeout(300);
        tabs = await visibleTabs(page);
        assert.ok(tabs.includes('personnes') && !tabs.includes('animaux'), tabs.join(','));
    });
    await t('« 🧭 Revoir le premier lancement » : la fenêtre, ses 11 usages, « Enregistrer » avec ↶ Annuler', async () => {
        await page.evaluate(() => window.LCNDA_EXT.premierLancement.open());
        await page.waitForSelector('#pl-dialog [data-pl-usage]');
        assert.equal(await page.locator('#pl-dialog [data-pl-usage]').count(), 11);
        await page.click('#pl-dialog [data-pl-usage="souvenirs"]');
        await page.click('#pl-dialog button[type=submit]');
        await page.waitForTimeout(400);
        assert.ok((await visibleTabs(page)).includes('tresors'));
        assert.match(await page.textContent('#toast-region'), /Annuler/);
    });
    await t('« 🧪 Essayer avec une base d’exemple » : une généalogie à part, bandeau, la vraie base intacte', async () => {
        const before = q(path.join(d1, 'genealogy.sqlite'), 'SELECT (SELECT count(*) FROM persons) p, (SELECT count(*) FROM events) e')[0];
        await Promise.all([page.waitForNavigation({timeout: 30000}), page.evaluate(() => window.LCNDA_EXT.premierLancement.openExample())]);
        await booted(page);
        assert.equal(await page.evaluate(() => window.LCNDA_APP.state.module), 'dashboard', 'la base d’exemple s’ouvre sur le tableau de bord');
        await page.waitForSelector('#example-banner', {timeout: 15000});
        assert.match(await page.textContent('#example-banner'), /Base d’exemple/);
        assert.ok(await page.isVisible('[data-pl-leave="back"]'), '« Revenir à ma généalogie »');
        const reg = JSON.parse(fs.readFileSync(path.join(d1, 'genealogies.json'), 'utf8'));
        const ex = reg.list.find(g => g.example);
        assert.ok(ex && reg.active === ex.id && ex.from === '');
        const exDb = path.join(d1, 'genealogies', ex.id, 'genealogy.sqlite');
        assert.equal(q(exDb, 'SELECT count(*) n FROM persons')[0].n, stats.persons);
        assert.equal(q(exDb, "SELECT count(*) n FROM events e JOIN event_types t ON t.id=e.event_type_id AND t.slug='birth' WHERE e.year>1950")[0].n, 0);
        assert.deepEqual(q(path.join(d1, 'genealogy.sqlite'), 'SELECT (SELECT count(*) FROM persons) p, (SELECT count(*) FROM events) e')[0], before, 'rien d’écrit dans la vraie base');
        assert.ok(fs.existsSync(path.join(d1, 'genealogies', ex.id, 'media', 'exemple-maison.jpg')));
        assert.equal(fs.readdirSync(path.join(d1, 'media')).filter(f => f.startsWith('exemple-')).length, 0, 'aucune image dans les médias de la vraie base');
        if (shots) await page.screenshot({path: path.join(shots, 'exemple-1440.png')});
    });
    await t('« Revenir à ma généalogie » : retour, plus de bandeau', async () => {
        await Promise.all([page.waitForNavigation({timeout: 30000}), page.click('[data-pl-leave="back"]')]);
        await booted(page); await page.waitForTimeout(800);
        assert.equal(await page.locator('#example-banner').count(), 0);
        assert.equal(JSON.parse(fs.readFileSync(path.join(d1, 'genealogies.json'), 'utf8')).active, '');
    });

    console.log('Autre base vide : l’exemple tout de suite, puis « Repartir d’une base vide »');
    const d2 = tmp('vide2'); dirs.push(d2);
    const b2 = await server(d2);
    const p2 = await newPage(b2, {width: 390});
    await t('390 px : écran déplié sans débordement, base d’exemple depuis l’écran', async () => {
        await p2.waitForSelector('.pl-other'); await p2.click('.pl-other');
        const over = await p2.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        assert.ok(over <= 1, `débordement ${over}px`);
        if (shots) await p2.screenshot({path: path.join(shots, 'premier-390.png'), fullPage: true});
        await Promise.all([p2.waitForNavigation({timeout: 30000}), p2.click('[data-pl-example]')]);
        await p2.waitForSelector('#example-banner', {timeout: 30000});
        if (await p2.evaluate(() => typeof window.LCNDA_APP.offerTour) === 'function') { // venu de l'écran : la visite est proposée
            await p2.waitForSelector('[data-vg="later"]', {timeout: 8000}); await p2.click('[data-vg="later"]');
        }
        assert.ok(await p2.isVisible('[data-pl-leave="empty"]'), '« Repartir d’une base vide »');
        assert.equal(fs.existsSync(path.join(d2, 'genealogy.sqlite')), false, 'la vraie base n’existe même pas');
    });
    await t('« Repartir d’une base vide » : la vraie base est créée vide et s’ouvre', async () => {
        // la page se recharge une fois la vraie base créée (premier_start) : on attend ce rechargement, pas un simple changement d'adresse (#…) de la page d'avant
        await Promise.all([p2.waitForEvent('load', {timeout: 30000}), p2.click('[data-pl-leave="empty"]')]);
        await booted(p2);
        assert.equal(await p2.locator('#install-screen').count(), 0);
        assert.equal(await p2.locator('#example-banner').count(), 0);
        assert.equal(q(path.join(d2, 'genealogy.sqlite'), 'SELECT count(*) n FROM persons')[0].n, 0);
    });

    console.log('Base qui a déjà des fiches ; premier animal');
    const d3 = tmp('pleine'); dirs.push(d3);
    php(String.raw`require 'lib/bootstrap.php'; init_empty_database(); db()->exec("INSERT INTO persons(first_name,last_name) VALUES('Ancienne','Fiche')"); echo 'ok';`, {GENEALOGY_DATA_DIR: d3, GENEALOGY_MEDIA_DIR: path.join(d3, 'media')});
    const b3 = await server(d3);
    await t('base d’avant avec des fiches : jamais l’écran, rien d’écrit', async () => {
        const p3 = await newPage(b3); await booted(p3);
        assert.equal(await p3.locator('#install-screen').count(), 0);
        assert.equal(await p3.locator('#example-banner').count(), 0);
        assert.equal(q(path.join(d3, 'genealogy.sqlite'), "SELECT count(*) n FROM app_settings WHERE key='genealogie-premier'")[0].n, 0);
        const tabs = await visibleTabs(p3);
        assert.ok(tabs.includes('personnes') && !tabs.includes('animaux'), 'onglets inchangés');
        await p3.evaluate(() => document.body.classList.add('is-kiosk'));
        await p3.evaluate(() => window.LCNDA_EXT.premierLancement.open());
        assert.equal(await p3.locator('#pl-dialog').count(), 0, 'pas en mode consultation');
        await p3.context().close();
    });
    const d4 = tmp('animal'); dirs.push(d4);
    const b4 = await server(d4);
    await t('« 🐾 Une lignée d’animaux » : nom manquant (K1), puis le premier animal et 🐾 Animaux à la place de Personnes', async () => {
        const p4 = await newPage(b4, {dark: true});
        await p4.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
        await p4.click('.pl-other'); await p4.click('[data-pl-usage="lignee"]');
        if (shots) await p4.screenshot({path: path.join(shots, 'premier-sombre.png'), fullPage: true});
        await p4.click('[data-pl-animal] button[type=submit]');
        assert.match(await p4.textContent('.pl-alt'), /Donne un nom à ton animal/);
        await p4.fill('[data-pl-animal] [name=name]', 'Ulysse'); await p4.fill('[data-pl-animal] [name=breed]', 'Berger australien');
        await Promise.all([p4.waitForNavigation(), p4.click('[data-pl-animal] button[type=submit]')]);
        await booted(p4); await p4.waitForTimeout(1000);
        const tabs = await visibleTabs(p4);
        assert.ok(tabs.includes('animaux') && !tabs.includes('personnes'), tabs.join(','));
        const db = path.join(d4, 'genealogy.sqlite');
        assert.equal(q(db, "SELECT first_name FROM persons WHERE kind='animal'")[0].first_name, 'Ulysse');
        assert.match(q(db, 'SELECT data_json FROM pets')[0].data_json, /Berger australien/);
        await p4.context().close();
    });

    console.log('📊 Diagrammes, infographies et cartes');
    const GEN_TABS = ['personnes', 'chronologie', 'recherche', 'enquetes', 'comparaison'];
    const d5 = tmp('diag'); dirs.push(d5);
    const b5 = await server(d5);
    const p5 = await newPage(b5);
    await t('« 📊 Diagrammes et cartes » + base vide : les onglets de la généalogie cachés, ses onglets montrés, « Créer un diagramme » au départ', async () => {
        await p5.waitForSelector('.pl-other'); await p5.click('.pl-other'); await p5.click('[data-pl-usage="diagrammes"]');
        assert.match(await p5.textContent('.pl-alt'), /Créer un diagramme/);
        await Promise.all([p5.waitForNavigation(), p5.click('[data-pl-empty]')]);
        await booted(p5); await p5.waitForTimeout(1200);
        const tabs = await visibleTabs(p5);
        for (const k of ['diagrammes', 'donnees', 'graphiques', 'carte', 'ct_uscarte', 'ct_usdessin', 'ct_ustableaux']) assert.ok(tabs.includes(k), `${k} montré : ${tabs.join(',')}`);
        for (const k of [...GEN_TABS, 'animaux', 'catalogue', 'successoral']) assert.ok(!tabs.includes(k), `${k} caché : ${tabs.join(',')}`);
        await p5.waitForSelector('[data-dgo-page="create"]', {timeout: 8000});
        assert.equal(await p5.evaluate(() => window.LCNDA_APP.state.module), 'diagrammes');
        assert.match(await p5.textContent('[data-dgo-page="create"] h2'), /Créer un diagramme/);
        assert.ok(await p5.isVisible('[data-dgo-page="create"] [data-dga-q]'), '« Je veux représenter… »');
        assert.ok(await p5.locator('[data-dgo-cmodel]').count() >= 10, 'les modèles prêts');
        assert.ok(await p5.locator('[data-dgo-cmodel] svg').count() >= 10, 'le vrai dessin en petit');
        assert.equal(p5.url().split('#')[1], 'diagrammes/creer');
        const set = JSON.parse(q(path.join(d5, 'genealogy.sqlite'), "SELECT value FROM app_settings WHERE key='genealogie-usage'")[0].value);
        assert.deepEqual(set.usages, ['diagrammes']);
        const own = JSON.parse(q(path.join(d5, 'genealogy.sqlite'), "SELECT value FROM app_settings WHERE key='genealogie-custom-tabs'")[0].value);
        assert.deepEqual(own.map(x => x.target).sort(), ['tool:cartelibre', 'tool:dessin', 'tool:tableaux']);
    });
    await t('un modèle prêt → l’éditeur ; 🖌 Carte à dessiner (onglet à soi) ouvre l’outil', async () => {
        await p5.waitForSelector('[data-vg="later"]', {timeout: 10000}).catch(() => {}); await p5.evaluate(() => document.querySelector('[data-vg="later"]')?.click()); // « Une petite visite ? » est par-dessus : plus tard
        await p5.click('[data-dgo-cmodel]:first-child');
        await p5.waitForFunction(() => /^#diagrammes\/(0|\d+)$/.test(location.hash) || document.querySelector('[data-dgo-page="edit"]'), null, {timeout: 8000});
        await p5.evaluate(() => document.querySelector('.main-nav .nav-item[data-board="ct_uscarte"]').click());
        await p5.waitForSelector('dialog.cl-tool[open]', {timeout: 8000});
        await p5.evaluate(() => document.querySelector('dialog.cl-tool')?.close());
        await p5.evaluate(() => { const c = window.LCNDA_EXT.carteLibre?.current?.(); c?.close?.({silent: true}); });
    });
    await t('Réglages → « 🧭 Usage de l’app » : 📊 combiné avec « Ma généalogie » → les onglets de la généalogie reviennent ; « Premier écran » propose « Créer un diagramme »', async () => {
        await p5.evaluate(() => { window.LCNDA_APP.state.maintenanceTab = 'nav_menus'; return window.LCNDA_APP.setModule('maintenance'); });
        await p5.waitForSelector('#lc-usage', {state: 'attached'});
        await p5.evaluate(() => document.querySelector('.reg-a-tabs [data-reg-a-tab="0"]')?.click());
        await p5.waitForSelector('#lc-usage [data-pl-use="diagrammes"]', {state: 'attached'});
        assert.equal(await p5.evaluate(() => document.querySelector('#lc-usage [data-pl-use="diagrammes"]').checked), true);
        // « Premier écran » : réuni avec « Écran d’ouverture » dans Menus et colonne › Ouverture (maquette look-navigation-bilan.html) : les écrans de l’usage y sont proposés (« u:… »)
        assert.ok(await p5.evaluate(() => [...document.querySelectorAll('#lc-start-screen [data-ss-target] option')].some(o => o.value === 'u:diagrammes/creer' && /Créer un diagramme/.test(o.textContent))), 'premier écran');
        await p5.evaluate(() => { const i = document.querySelector('#lc-usage [data-pl-use="genealogie"]'); i.checked = true; i.dispatchEvent(new Event('change', {bubbles: true})); });
        await p5.waitForTimeout(300);
        let tabs = await visibleTabs(p5);
        for (const k of [...GEN_TABS, 'diagrammes', 'donnees', 'ct_uscarte']) assert.ok(tabs.includes(k), `${k} : ${tabs.join(',')}`);
        await p5.evaluate(() => { const i = document.querySelector('#lc-usage [data-pl-use="diagrammes"]'); i.checked = false; i.dispatchEvent(new Event('change', {bubbles: true})); });
        await p5.waitForTimeout(300);
        tabs = await visibleTabs(p5);
        assert.ok(tabs.includes('personnes') && tabs.includes('chronologie') && !tabs.includes('diagrammes') && !tabs.includes('donnees') && !tabs.includes('ct_uscarte'), tabs.join(','));
        const pure = await p5.evaluate(() => { const P = window.LCNDA_EXT.premierLancement; const c = P.usageChanges(['genealogie'], ['diagrammes'], () => null); return {hidden: JSON.parse(c['genealogie-menu-hidden']), d: c['genealogie-menu-diagrammes'], n: c['genealogie-menu-donnees']}; });
        assert.deepEqual(pure.hidden.sort(), ['chronologie', 'comparaison', 'enquetes', 'personnes', 'recherche']);
        assert.equal(pure.d, '1'); assert.equal(pure.n, '1');
        await p5.context().close();
    });
    const d6 = tmp('diagex'); dirs.push(d6);
    const b6 = await server(d6);
    await t('« 📊 Diagrammes et cartes » + 🧪 base d’exemple (390 px, sombre) : ses diagrammes, « Créer un diagramme », rien qui déborde', async () => {
        const p6 = await newPage(b6, {width: 390, dark: true});
        await p6.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
        await p6.waitForSelector('.pl-other'); await p6.click('.pl-other'); await p6.click('[data-pl-usage="diagrammes"]');
        await Promise.all([p6.waitForNavigation({timeout: 30000}), p6.click('[data-pl-example]')]);
        await p6.waitForSelector('#example-banner', {timeout: 30000});
        await p6.waitForSelector('[data-dgo-page="create"]', {timeout: 15000});
        const reg = JSON.parse(fs.readFileSync(path.join(d6, 'genealogies.json'), 'utf8'));
        const exDb = path.join(d6, 'genealogies', reg.list.find(g => g.example).id, 'genealogy.sqlite');
        const dg = q(exDb, 'SELECT name, kind, spec_json FROM diagrams WHERE deleted_at IS NULL');
        assert.ok(dg.length >= 6, `diagrammes : ${dg.length}`);
        assert.ok(['columns', 'bars', 'donut', 'choropleth', 'bubblemap', 'timeline', 'pyramid'].every(k => dg.some(d => d.kind === k)), dg.map(d => d.kind).join(','));
        const txt = dg.map(d => d.name + d.spec_json).join(' ');
        for (const n of ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE']) assert.match(txt, new RegExp(n));
        assert.equal(q(exDb, 'SELECT count(*) n FROM persons')[0].n, stats.persons, 'la base d’exemple elle-même');
        const tabs = await visibleTabs(p6);
        assert.ok(tabs.includes('diagrammes') && !tabs.includes('chronologie'), tabs.join(','));
        await p6.evaluate(() => document.querySelector('[data-vg="later"]')?.click()); // « Une petite visite ? » : plus tard
        await p6.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); // la page s'est rechargée : le mode sombre est remis
        const over = await p6.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        assert.ok(over <= 1, `débordement ${over}px`);
        const bg = await p6.evaluate(() => getComputedStyle(document.querySelector('[data-dgo-cmodel]')).backgroundColor);
        assert.match(bg, /rgb\((\d{1,2}), (\d{1,2}), (\d{1,2})\)/, `tuile sombre : ${bg}`);
        if (shots) await p6.screenshot({path: path.join(shots, 'diagrammes-390-sombre.png'), fullPage: true});
        // la liste de l'onglet montre les diagrammes d'exemple
        await p6.evaluate(() => window.LCNDA_EXT.diagrammesOnglet.go({view: 'home', nav: 'all', id: 0}));
        await p6.waitForSelector('[data-dgo-page="home"]', {timeout: 8000}).catch(() => {});
        assert.match(await p6.textContent('#workspace'), /VALOMBRE|MAZAUD|LACOMBE/);
        await p6.context().close();
    });

    await t('aucune erreur JavaScript', () => assert.deepEqual(errors, []));
    await browser.close();
    done();
})().catch(e => { console.error(e); fail++; done(); });

function done() {
    procs.forEach(p => { try { p.kill(); } catch (_) {} });
    dirs.forEach(d => { try { fs.rmSync(d, {recursive: true, force: true}); } catch (_) {} });
    console.log(`\n${pass} réussi(s), ${fail} échec(s)`);
    process.exit(fail ? 1 : 0);
}
