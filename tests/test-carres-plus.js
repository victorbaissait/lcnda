#!/usr/bin/env node
/* ▦ Les carrés du haut, la suite (assets/js/app-carres-suite.js, app-carres-suite2.js, assets/css/carres-suite.css ; serveur :
 *  lib/carres_suite.php ; maquette : docs/design/carres-plus.html).
 *  1. Serveur : carres_suite (№ Sosa, 📛 prénom du jour, 💬 citations, 🙈 vivants, 📎 sans source…) en lecture seule ;
 *     jamais un vivant ni une fiche confidentielle là où il ne faut pas ; « Portent ce prénom » dans le widget du saint du jour.
 *  2. Les 18 carrés existent, tous cachés au départ ; on les coche dans Réglages → Apparence ; chacun s'ouvre et fait son travail.
 *  3. 🙈 : flou + bandeau, retenu sur cet ordinateur (pas une clé genealogie-*), « Montrer » ; ▤ change A2 (+ ↶) ; 🗑 ↺ remet un diagramme.
 *  4. Consultation 🔒 : 💾 🗑 📛 absents, pas de vivant ; 1440 / 390 px / sombre : rien ne déborde ; aucune requête au dehors ; aucune erreur.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-carres-plus.js */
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
const NEW = ['tout', 'prenom', 'alphabets', 'completer', 'sanssource', 'completude', 'raccourcis', 'densite', 'oujenetais', 'vivants', 'lune', 'citation', 'sosa', 'corbeille', 'prenomjour'];
const UPGRADED = ['sauver', 'anniv', 'pistes'];
const ALL18 = [...UPGRADED, ...NEW];

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-carres-plus-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const now = new Date(), md = `${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db(); require_once 'lib/saints.php'; require_once 'lib/diagrams.php';
$saint = ''; foreach (saints_calendar()['` + md + String.raw`'] ?? [] as $s) { if (!str_contains(trim($s), ' ')) { $saint = $s; break; } }
$sn = $saint !== '' ? $saint : 'Gaël';
$q = $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_start) VALUES(?,?,?,?,?)");
foreach ([['Paul','MAZAUD','male','deceased',1],['Louis','DURAND','male','deceased',0],['Jeanne','DURAND','female','deceased',0],['Marie '.$sn,'LACOMBE','female','deceased',0],[$sn,'VALOMBRE','male','living',0],[$sn,'DURAND','male','deceased',0]] as $r) { $q->execute($r); }
$pdo->exec("INSERT INTO families(partner1_id,partner2_id) VALUES(2,3)"); $pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,1)");
$b = (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT'")->fetchColumn();
$pdo->exec("INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES('person',1,$b,'12 mai 1868',1868),('person',2,$b,'1840-02-03',1840),('person',5,$b,'1990-04-04',1990)");
$pdo->exec("INSERT INTO family_memories(kind,title,content) VALUES('story','Le moulin','Nous allions au moulin chaque dimanche. Le meunier chantait plus fort que la roue.'),('story','Secret','Une phrase d’un vivant qui ne doit jamais sortir ici.')");
$pdo->exec("INSERT INTO family_memory_people(memory_id,person_id) VALUES(1,2),(2,5)");
diagrams_ensure($pdo); $pdo->exec("INSERT INTO diagrams(name,kind,deleted_at) VALUES('Arbre DURAND','fan',datetime('now','-3 days'))");
echo json_encode(['ok' => 1, 'saint' => $sn]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/"ok"/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const SAINT = JSON.parse(seed.stdout.trim().split('\n').pop()).saint;
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const get = async (q) => (await fetch(base + 'api.php?action=carres_suite&' + new URLSearchParams(q))).json();
    const tables = () => php(`echo implode(',', $pdo->query("SELECT name FROM sqlite_master ORDER BY name")->fetchAll(PDO::FETCH_COLUMN));`);

    await t('serveur : carres_suite en lecture seule (aucune table créée par un GET)', async () => {
        const before = tables();
        for (const w of ['sauve', 'vivants', 'prenom', 'prenom_jour', 'citations', 'sosa', 'sans_source', 'pistes_tableaux', 'lune']) {
            const r = await get({w, since: 0, name: SAINT, n: 2, m: now.getMonth() + 1, d: now.getDate()}); assert.ok(r && !r.error, `${w} : ${JSON.stringify(r).slice(0, 200)}`);
        }
        assert.strictEqual(tables(), before, 'pas de nouvelle table');
        const bad = await fetch(base + 'api.php?action=carres_suite&w=sosa&n=0'); assert.strictEqual(bad.status, 422);
    });
    await t('serveur : № Sosa 2 → Louis DURAND, 13 → pas encore trouvé avec l’enfant connu', async () => {
        const a = await get({w: 'sosa', n: 2}); assert.ok(a.found && /Louis DURAND/.test(a.person.name), JSON.stringify(a).slice(0, 200));
        assert.strictEqual(a.child.n, 1); assert.strictEqual(a.path.length, 2);
        const b = await get({w: 'sosa', n: 13}); assert.ok(!b.found && b.known && /Jeanne DURAND/.test(b.known.name), JSON.stringify(b).slice(0, 300));
        assert.strictEqual(b.gen, 4);
    });
    await t('serveur : 📛 prénom du jour — décédés seulement, les vivants sur demande, 2e prénom marqué', async () => {
        const a = await get({w: 'prenom_jour', m: now.getMonth() + 1, d: now.getDate(), living: 0});
        const names = a.people.map(x => x.name).join(' | ');
        assert.ok(/DURAND/.test(names) && /LACOMBE/.test(names), names); assert.ok(!/VALOMBRE/.test(names), 'pas le vivant : ' + names);
        assert.strictEqual(a.living_count, 1); assert.ok(a.people.find(x => /LACOMBE/.test(x.name)).second, '2e prénom');
        const b = await get({w: 'prenom_jour', m: now.getMonth() + 1, d: now.getDate(), living: 1}); assert.ok(b.people.some(x => /VALOMBRE/.test(x.name) && x.living));
        const s = await (await fetch(base + 'api.php?action=saint_of_day&month=' + (now.getMonth() + 1) + '&day=' + now.getDate())).json();
        assert.ok(Array.isArray(s.bearers) && s.bearers.length >= 2 && !s.bearers.some(x => /VALOMBRE/.test(x.name)), 'widget : Portent ce prénom ' + JSON.stringify(s.bearers));
    });
    await t('serveur : 💬 citations — seulement des personnes décédées ; 🙈 vivants ; 🗑 corbeille ; 📎 sans source', async () => {
        const c = await get({w: 'citations', src: 'recits,lettres'});
        assert.ok(c.items.some(x => /moulin/.test(x.text)) && !c.items.some(x => /vivant/.test(x.text)), JSON.stringify(c.items).slice(0, 300));
        const v = await get({w: 'vivants'}); assert.ok(v.ids.map(Number).includes(5) && !v.ids.map(Number).includes(2), JSON.stringify(v));
        const tr = await (await fetch(base + 'api.php?action=corbeille_list')).json(); // 🗑 le carré lit la corbeille commune (lib/corbeille.php)
        assert.ok(tr.items.some(x => x.table === 'diagrams' && x.title === 'Arbre DURAND' && x.left === 27), JSON.stringify(tr.items).slice(0, 300));
        const ns = await get({w: 'sans_source', root: 1}); assert.ok(ns.persons >= 5 && ns.top_persons[0].sosa === 1, JSON.stringify(ns).slice(0, 300));
    });
    await t('serveur, consultation 🔒 : ni vivants, ni corbeille, ni vivant dans le prénom du jour', async () => {
        kioskOn(true);
        try {
            assert.deepStrictEqual((await get({w: 'vivants'})).ids, []);
            assert.deepStrictEqual((await (await fetch(base + 'api.php?action=corbeille_list')).json()).items, []);
            const a = await get({w: 'prenom_jour', m: now.getMonth() + 1, d: now.getDate(), living: 1}); assert.ok(!a.people.some(x => x.living) && a.living_count === 0);
            const s = await get({w: 'sosa', n: 13}); assert.ok(!JSON.stringify(s).includes('VALOMBRE'));
        } finally { kioskOn(false); }
    });

    const browser = await chromium.launch();
    const errs = [], outside = [];
    const watch = (p, tag) => {
        p.on('pageerror', e => errs.push(`${tag} : ${e.message}`));
        p.on('dialog', d => { errs.push(`${tag} : dialogue du navigateur : ${d.message()}`); d.dismiss().catch(() => {}); });
        p.on('request', r => { const u = r.url(); if (!u.startsWith(base) && !/^(data|blob|about):/.test(u)) outside.push(`${tag} : ${u}`); });
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) console.log('  [console] ' + m.text().slice(0, 300)); });
    };
    const ready = p => p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.carres?.suite && window.LCNDA_EXT?.carres?.suite2 && window.LCNDA_APPARENCE?.applyTopbar && document.getElementById('tb-go-act_sosa'), null, {timeout: 30000});
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        await ctx.route(u => !String(u).startsWith(base), r => r.abort());
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-reglages-presentation', 'old'); } catch (_) {} });
        const p = await ctx.newPage(); watch(p, '1440');
        await p.goto(base); await ready(p); await sleep(1500);
        const setOn = (keys, on = true) => p.evaluate(([k, o]) => { k.forEach(x => window.LCNDA_APPARENCE.topbarSetShown(x, o)); }, [keys, on]).then(() => sleep(300));
        const closePops = () => p.evaluate(() => { window.LCNDA_EXT.carres.closePop(false); document.querySelectorAll('dialog[open]').forEach(d => { delete d.dataset.dirty; d.close(); }); }).then(() => sleep(200));
        const openSq = async id => { await closePops(); await p.evaluate(i => { const C = window.LCNDA_EXT.carres; C.byId(i).go(C.elOf(i), C.elOf(i)); }, id); await p.waitForSelector('.lc-cr-pop', {timeout: 5000}); await sleep(500); };
        const popText = () => p.$eval('.lc-cr-pop', e => e.textContent);

        await t('les 18 carrés existent, tous cachés au départ ; ils sont dans Réglages → Apparence', async () => {
            const ids = await p.evaluate(() => window.LCNDA_EXT.carres.all().map(o => o.id));
            for (const id of ALL18) assert.ok(ids.includes(id), 'carré ' + id);
            const off = await p.evaluate(l => l.filter(id => !document.getElementById('tb-go-act_' + id)?.hasAttribute('data-tb-off')), ALL18);
            assert.deepStrictEqual(off, [], 'tous cachés');
            const keys = await p.evaluate(() => window.LCNDA_EXT.carres.tools().map(x => x.key));
            for (const id of NEW) assert.ok(keys.includes('act_' + id), 'réglage act_' + id);
            assert.strictEqual(await p.evaluate(() => window.LCNDA_EXT.carres.byId('anniv').label), 'Dates à fêter', '🎂 agrandi');
        });
        await t('les cocher dans les réglages les montre ; les décocher les cache', async () => {
            await setOn(ALL18.map(x => 'act_' + x));
            const on = await p.evaluate(l => l.filter(id => !document.getElementById('tb-go-act_' + id).hasAttribute('data-tb-off')), ALL18);
            assert.strictEqual(on.length, 18);
            await setOn(['act_lune'], false); assert.ok(await p.$eval('#tb-go-act_lune', e => e.hasAttribute('data-tb-off'))); await setOn(['act_lune']);
        });
        await t('chaque carré s’ouvre (un panneau, un titre, rien d’interne comme « Personne # »)', async () => {
            for (const id of ALL18.filter(x => x !== 'vivants')) {
                await openSq(id); const txt = await popText();
                assert.ok(txt.length > 5, id); assert.ok(!/Personne #|fiche n°/.test(txt), id + ' : ' + txt.slice(0, 120));
            }
            await closePops();
        });
        await t('🔎 cherche et montre les résultats par sortes ; № 2 → Louis DURAND ; 👶 le prénom ; 📊 les générations', async () => {
            await openSq('tout'); await p.fill('[data-cs-tc-q]', 'DURAND'); await p.waitForSelector('[data-cs-tc-it]', {timeout: 8000});
            assert.ok(/DURAND/.test(await popText())); assert.ok(await p.$('[data-cs-tc="persons"]'));
            await openSq('sosa'); await p.fill('[data-cs-so-n]', '2'); await p.waitForFunction(() => /Louis DURAND/.test(document.querySelector('[data-cs-so-out]')?.textContent || ''), null, {timeout: 5000});
            assert.ok(/1 Paul → 2 Louis/.test(await popText()), await popText());
            await p.fill('[data-cs-so-n]', '13'); await p.waitForFunction(() => /pas encore trouvé/.test(document.querySelector('[data-cs-so-out]')?.textContent || ''), null, {timeout: 5000});
            await openSq('prenom'); await p.fill('[data-cs-pn-q]', SAINT); await p.waitForFunction(() => /Dans la famille/.test(document.querySelector('[data-cs-pn-out]')?.textContent || ''), null, {timeout: 8000});
            await openSq('completude'); await p.waitForSelector('.lc-cs-bars li', {timeout: 8000});
        });
        await t('💬 une citation d’une personne décédée ; 📛 décédés seulement, puis « Montrer aussi les vivants »', async () => {
            await openSq('citation'); await p.waitForSelector('.lc-cs-quote', {timeout: 5000}); assert.ok(/moulin|meunier/.test(await popText()));
            await openSq('prenomjour'); await p.waitForFunction(() => /Portent ce prénom/.test(document.querySelector('.lc-cr-pop')?.textContent || ''), null, {timeout: 5000});
            assert.ok(!/VALOMBRE/.test(await popText()));
            await p.check('[data-cs-pj-liv]'); await p.waitForFunction(() => /VALOMBRE/.test(document.querySelector('.lc-cr-pop')?.textContent || ''), null, {timeout: 5000});
        });
        await t('🙈 floute les vivants, montre le bandeau, retenu sur cet ordinateur (pas dans les réglages partagés) ; « Montrer »', async () => {
            await closePops();
            await p.evaluate(() => { const b = document.createElement('button'); b.id = 'essai-vivant'; b.dataset.personId = '5'; b.textContent = 'VALOMBRE'; document.body.appendChild(b); const c = document.createElement('button'); c.id = 'essai-mort'; c.dataset.personId = '2'; c.textContent = 'DURAND'; document.body.appendChild(c); });
            // la liste des vivants met 1,5 s à arriver (serveur lent) : dès que le bandeau dit « cachés », le vivant est déjà flou (tous les noms le sont tant qu'on ne sait pas) ; puis les décédés redeviennent nets
            const lent = async r => { await sleep(1500); await r.continue().catch(() => {}); }; await p.route(/w=vivants/, lent);
            await p.evaluate(() => { const C = window.LCNDA_EXT.carres; C.byId('vivants').go(C.elOf('vivants'), C.elOf('vivants')); }); await p.waitForSelector('#lc-cs-hide-banner', {timeout: 5000});
            assert.ok(/blur/.test(await p.$eval('#essai-vivant', e => getComputedStyle(e).filter)), 'le vivant est flou tout de suite, avant la réponse du serveur');
            await p.waitForFunction(() => !/blur/.test(getComputedStyle(document.querySelector('#essai-mort')).filter), null, {timeout: 12000}); await p.unroute(/w=vivants/, lent); await sleep(400);
            assert.ok(await p.evaluate(() => document.documentElement.classList.contains('lc-cs-hide-living')));
            assert.ok(/blur/.test(await p.$eval('#essai-vivant', e => getComputedStyle(e).filter)), 'le vivant est flou');
            assert.ok(!/blur/.test(await p.$eval('#essai-mort', e => getComputedStyle(e).filter)), 'pas le décédé');
            await p.hover('#essai-vivant'); assert.ok(/blur/.test(await p.$eval('#essai-vivant', e => getComputedStyle(e).filter)), 'le survol ne montre pas');
            assert.strictEqual(await p.evaluate(() => localStorage.getItem('lcnda-carres-vivants-caches')), 'true');
            assert.ok(!/vivants-caches|hideOn/.test(await p.evaluate(() => localStorage.getItem('genealogie-carres-donnees') || '')), 'pas dans les réglages partagés');
            await p.reload(); await ready(p); await sleep(1200);
            assert.ok(await p.$('#lc-cs-hide-banner'), 'reste allumé après avoir fermé l’app');
            await p.click('[data-cs-hide-off]'); await sleep(300);
            assert.ok(!(await p.$('#lc-cs-hide-banner')) && !(await p.evaluate(() => document.documentElement.classList.contains('lc-cs-hide-living'))));
        });
        await t('▤ change la densité (même réglage que A2), ↶ remet', async () => {
            const before = await p.evaluate(() => window.LCNDA_EXT.carres.suite.densCur());
            await openSq('densite'); await p.click('[data-cs-dn="compacte"]'); await sleep(300);
            assert.strictEqual(await p.evaluate(() => window.LCNDA_DESIGNS.read().a2.v), 'compacte');
            const undo = await p.evaluateHandle(() => [...document.querySelectorAll('.ui-toast')].reverse().find(x => /Densité/.test(x.textContent))?.querySelector('.ui-toast-btn'));
            assert.ok(await undo.evaluate(b => !!b && /Annuler/.test(b.textContent)), 'un ↶ Annuler sur le message « Densité »'); await undo.evaluate(b => b.click()); await sleep(400);
            assert.strictEqual(await p.evaluate(() => window.LCNDA_EXT.carres.suite.densCur()), before);
        });
        await t('🗑 ↶ Remettre (la corbeille commune) remet un diagramme à sa place ; « Toute la corbeille → » ouvre Réglages → 🗑 Corbeille', async () => {
            await openSq('corbeille'); await p.waitForSelector('[data-cs-tr-back]', {timeout: 5000}); assert.ok(/Arbre DURAND/.test(await popText()) && /reste 27 j/.test(await popText()));
            await p.click('[data-cs-tr-back]'); await sleep(800);
            assert.strictEqual(php(`echo json_encode($pdo->query("SELECT deleted_at FROM diagrams WHERE name='Arbre DURAND'")->fetchColumn());`), 'null');
            await openSq('corbeille'); await p.click('[data-cs-tr-all]'); await p.waitForSelector('[data-corb-page]', {timeout: 10000});
        });
        await t('⏮ se souvient de la dernière fiche ouverte', async () => {
            await closePops(); await p.evaluate(() => window.LCNDA_APP.openPersonById(2)); await sleep(2500);
            await openSq('oujenetais'); assert.ok(/DURAND/.test(await popText()), await popText());
        });
        await t('💾 le panneau : depuis quand, le bouton, la case « à la fermeture », les réglages', async () => {
            await openSq('sauver'); await p.waitForSelector('[data-cs-bk-now]'); await sleep(600);
            assert.ok(/Dernière sauvegarde/.test(await popText()) && await p.$('[data-cs-bk-close]'));
        });
        await t('1440 px et thème sombre : la barre tient sur une ligne, pas de débordement', async () => {
            await closePops(); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await sleep(300);
            assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
            await openSq('lune'); assert.ok(await p.evaluate(() => { const r = document.querySelector('.lc-cr-pop').getBoundingClientRect(); return r.right <= innerWidth + 1 && r.left >= -1; }));
            await p.evaluate(() => document.documentElement.removeAttribute('data-theme'));
        });
        await ctx.close();

        const ctx2 = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
        await ctx2.route(u => !String(u).startsWith(base), r => r.abort());
        const m = await ctx2.newPage(); watch(m, '390');
        await m.goto(base); await ready(m); await sleep(1200);
        await t('390 px : tout allumé, rien ne déborde ; un panneau prend la largeur', async () => {
            await m.evaluate(l => l.forEach(x => window.LCNDA_APPARENCE.topbarSetShown('act_' + x, true)), ALL18); await sleep(800);
            assert.ok(await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement horizontal');
            for (const id of ['sosa', 'corbeille', 'tout', 'prenomjour']) {
                await m.evaluate(i => { const C = window.LCNDA_EXT.carres; C.closePop(false); C.byId(i).go(C.elOf(i), C.elOf(i)); }, id); await m.waitForSelector('.lc-cr-pop'); await sleep(400);
                assert.ok(await m.evaluate(() => { const r = document.querySelector('.lc-cr-pop').getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1; }), id);
            }
        });
        await ctx2.close();

        kioskOn(true);
        const ctx3 = await browser.newContext({viewport: {width: 1440, height: 900}});
        await ctx3.route(u => !String(u).startsWith(base), r => r.abort());
        const k = await ctx3.newPage(); watch(k, 'consultation');
        await k.goto(base); await ready(k); await sleep(1500);
        await t('consultation 🔒 : 💾 🗑 📛 absents, les autres en lecture seule, jamais un vivant', async () => {
            await k.evaluate(l => l.forEach(x => window.LCNDA_APPARENCE.topbarSetShown('act_' + x, true)), ALL18); await sleep(800);
            assert.ok(await k.evaluate(() => window.LCNDA_EXT.carres.readOnly()), 'lecture seule');
            for (const id of ['sauver', 'corbeille', 'prenomjour']) assert.ok(await k.$eval('#tb-go-act_' + id, e => e.hidden), id + ' caché');
            await k.evaluate(() => { const C = window.LCNDA_EXT.carres; C.byId('anniv').go(C.elOf('anniv'), C.elOf('anniv')); }); await k.waitForSelector('.lc-cr-pop'); await sleep(1000);
            assert.ok(!(await k.$('[data-cs-df-bell]')), 'pas de 🔔 en consultation');
            await k.evaluate(() => { const C = window.LCNDA_EXT.carres; C.closePop(false); C.byId('sosa').go(C.elOf('sosa'), C.elOf('sosa')); }); await k.waitForSelector('[data-cs-so-n]');
            await k.fill('[data-cs-so-n]', '1'); await sleep(1200); assert.ok(!/VALOMBRE/.test(await k.$eval('.lc-cr-pop', e => e.textContent)));
        });
        await ctx3.close();
        kioskOn(false);

        await t('aucune requête au dehors, aucune erreur de page, aucun dialogue du navigateur', async () => {
            // la carte de la fiche ouverte (⏮) charge ses tuiles comme avant : ce n'est pas un carré ; les carrés, eux, ne vont jamais dehors
            assert.deepStrictEqual(outside.filter(u => !/\/\/tile\.openstreetmap\.org\//.test(u)), []);
            assert.deepStrictEqual(errs, []);
        });
    } finally {
        await browser.close(); proc.kill(); kioskOn(false);
        try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) {}
    }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})();
