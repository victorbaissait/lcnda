#!/usr/bin/env node
/* ✅ ⏱ 🍅 Harmonisation des tâches et du temps (maquette docs/design/harmonisation-32.html, cartes 6 et 13, options A).
 *  1. Serveur (lib/taches_carre.php, api.php) : GET carre_taches et temps_enquetes en lecture seule (aucune table créée) ; un rappel
 *     « À faire » peut n'avoir pas de date (les autres sortes, toujours une) ; la recopie des tâches du carré est faite une fois
 *     (deux envois : rien en double, les cochées restent cochées) ; les tâches sont dans les Rappels, le Calendrier (avec une date) et
 *     Tout chercher ; « Il y a aussi des tâches dans » : fiche, Atelier, cousinade comptées, rien modifié ; consultation : lecture seule,
 *     ni noms ni autres listes, aucune écriture.
 *  2. Navigateur : le carré ✅ recopie l'ancienne liste au premier passage, montre la puce « ⏰ dans les Rappels · « À faire » » et le
 *     bandeau ; ajouter sans date, cocher, retirer (↶ Annuler) ; ⏱ Temps de recherche additionne enquêtes, Successions, Atelier et
 *     Minuteur (détail par source) ; UN seul Pomodoro (le carré et le widget de l'Atelier : le même compte à rebours, le même réglage) ;
 *     le chronomètre des Successions passe dans « genealogie-succ-chrono » (l'ancienne valeur reprise) ; nouvelles clés déclarées ;
 *     390 px : rien ne déborde ; aucune requête au dehors ; aucune erreur.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-harmo-taches.js */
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
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

(async () => {
    /* ═════ 0. le code ═════ */
    await t('code : nouvelles clés déclarées (app.js SITE_DEFAULT_KEYS, api.php), carré, Pomodoro, Temps de recherche branchés', () => {
        const app = read('assets/js/app.js'), api = read('api.php');
        for (const k of ['genealogie-pomodoro', 'genealogie-succ-chrono']) {
            assert.ok(app.slice(app.indexOf('const SITE_DEFAULT_KEYS'), app.indexOf('];', app.indexOf('const SITE_DEFAULT_KEYS'))).includes(`'${k}'`), 'app.js ' + k);
            const i = api.indexOf('function site_defaults_allowed_keys'); assert.ok(api.slice(i, api.indexOf('];', i)).includes(`'${k}'`), 'api.php ' + k);
        }
        assert.match(read('assets/js/heritage-successoral-outils.js'), /CKEY = 'genealogie-succ-chrono', OLD_CKEY = 'lcnda-succ-chrono'/);
        assert.match(read('index.php'), /app-pomodoro\.js\?v=\d+/);
        assert.match(api, /'a_faire' => 'À faire'/);
        assert.match(read('assets/js/app.js'), /\['a_faire','À faire'\]/);
        const faq = read('assets/js/heritage-more.js');
        for (const q of ['Où vont les tâches de « ✅ Ma liste à faire » ?', 'Que compte le « ⏱ Temps de recherche » ?', 'Pourquoi le Minuteur du carré et celui de l’Atelier montrent le même temps ?']) assert.ok(faq.includes(q), 'FAQ : ' + q);
    });

    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-harmo-taches-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$q = $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_start) VALUES(?,?,?,?,?)");
foreach ([['Jean','MAZAUD','male','deceased',1],['Louis','DURAND','male','deceased',0],['Marie','LACOMBE','female','deceased',0]] as $r) { $q->execute($r); }
echo json_encode(['ok' => 1]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/"ok"/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };
    const tables = () => php(`echo implode(',', $pdo->query("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")->fetchAll(PDO::FETCH_COLUMN));`);
    const sql = (q) => JSON.parse(php(`echo json_encode($pdo->query(${JSON.stringify(q).replace(/\$/g, '\\$')})->fetchAll(PDO::FETCH_ASSOC));`));

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const get = async (action, q = {}) => (await fetch(base + 'api.php?' + new URLSearchParams({action, ...q}))).json();
    let csrf = '', cookie = '';
    const boot = async () => { const r = await fetch(base + 'api.php?action=bootstrap'); cookie = (r.headers.getSetCookie?.() || [r.headers.get('set-cookie') || '']).map(c => c.split(';')[0]).filter(Boolean).join('; '); csrf = String((await r.json()).csrf || ''); assert.ok(csrf, 'jeton csrf'); };
    const post = async (action, body) => { const r = await fetch(base + 'api.php?action=' + action, {method: 'POST', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': csrf, Cookie: cookie}, body: JSON.stringify({...body, csrf})}); return {status: r.status, j: await r.json().catch(() => ({}))}; };
    await boot();

    try {
        await t('serveur : GET carre_taches et temps_enquetes en lecture seule (aucune table créée)', async () => {
            const before = tables();
            const a = await get('carre_taches'); assert.deepStrictEqual(a.items, []); assert.deepStrictEqual(a.elsewhere, []);
            const b = await get('temps_enquetes'); assert.strictEqual(b.today, 0); assert.deepStrictEqual(b.list, []);
            assert.strictEqual(tables(), before, 'pas de nouvelle table');
            assert.ok(!before.includes('carre_taches_moved'));
        });
        await t('serveur : un rappel « À faire » peut être sans date ; les autres sortes en demandent toujours une', async () => {
            const ok = await post('save_standalone_reminder', {title: 'Écrire à la mairie de Valombre', reminder_due_at: '', reminder_mode: 'on', reminder_category: 'a_faire'});
            assert.ok(!ok.j.error && Number(ok.j.result?.id || ok.j.id) > 0, JSON.stringify(ok));
            const ko = await post('save_standalone_reminder', {title: 'Acheter un livre', reminder_due_at: '', reminder_mode: 'on', reminder_category: 'acheter_livre'});
            assert.match(JSON.stringify(ko.j), /Date du rappel obligatoire/);
        });
        await t('serveur : les tâches du carré recopiées UNE fois (deux envois), cochées restées cochées', async () => {
            const items = [{t: 'Scanner le livret DURAND', due: '2026-12-20', done: false}, {t: 'Relire l’acte LACOMBE', due: '', done: true}, {t: 'Scanner le livret DURAND', due: '2026-12-20', done: false}];
            const a = await post('carre_taches_write', {op: 'migrate', items}); assert.strictEqual(a.j.moved ?? a.j.result?.moved, 3, JSON.stringify(a.j));
            const b = await post('carre_taches_write', {op: 'migrate', items}); assert.strictEqual(b.j.moved ?? b.j.result?.moved, 0, JSON.stringify(b.j));
            const rows = sql("SELECT title, reminder_due_at, reminder_done, reminder_category FROM standalone_reminders WHERE reminder_category='a_faire' ORDER BY id");
            assert.strictEqual(rows.length, 4, JSON.stringify(rows));
            assert.strictEqual(rows.filter(r => r.title === 'Scanner le livret DURAND').length, 2, 'deux tâches pareilles restent deux');
            assert.strictEqual(Number(rows.find(r => /LACOMBE/.test(r.title)).reminder_done), 1, 'cochée');
            const c = await get('carre_taches'); assert.strictEqual(c.items.length, 4); assert.ok(c.items.some(x => x.t === 'Écrire à la mairie de Valombre' && x.due === ''));
            const bad = await post('carre_taches_write', {op: 'tout_effacer'}); assert.ok(bad.status >= 400);
        });
        await t('serveur : dans les Rappels (aussi sans date), le Calendrier (avec une date) et Tout chercher', async () => {
            const l = await get('list', {type: 'reminders', limit: 80});
            const titles = (l.rows || l.items || []).map(r => r.item_title);
            assert.ok(titles.includes('Écrire à la mairie de Valombre') && titles.includes('Scanner le livret DURAND'), JSON.stringify(titles));
            const f = await get('list', {type: 'reminders', limit: 80, reminder_category: 'a_faire'});
            assert.ok((f.rows || f.items || []).every(r => r.reminder_category === 'a_faire') && (f.rows || f.items).length === 4, 'filtre « À faire »');
            const ag = await get('my_agenda'); const it = (ag.items || []).filter(x => x.src === 'reminder');
            assert.ok(it.some(x => x.title === 'Scanner le livret DURAND' && x.start === '2026-12-20' && x.sub === 'À faire'), JSON.stringify(it).slice(0, 300));
            assert.ok(!it.some(x => x.title === 'Écrire à la mairie de Valombre'), 'sans date : pas dans le calendrier');
            const s = await get('tout_chercher', {q: 'Valombre'});
            const g = (s.groups || []).flatMap(x => x.items || []).filter(x => x.k === 'reminder');
            assert.ok(g.some(x => x.t === 'Écrire à la mairie de Valombre'), JSON.stringify(s).slice(0, 400));
        });
        await t('serveur : « Il y a aussi des tâches dans » — fiche, Atelier, cousinade comptées, rien modifié', async () => {
            php(String.raw`custom_blocks_ensure($pdo);
                $pdo->prepare("INSERT INTO custom_block_defs(uid, name, fields_json) VALUES(?,?,?)")->execute(['t-suivi', 'Suivi', json_encode([['key' => 'tk', 'type' => 'tasks', 'label' => 'Tâches']])]);
                $b = (int) $pdo->lastInsertId();
                $pdo->prepare("INSERT INTO custom_block_entries(block_id, person_id, data_json) VALUES(?,?,?)")->execute([$b, 1, json_encode(['tk' => [['t' => 'Demander l’acte de naissance', 'done' => false], ['t' => 'Chercher le contrat', 'done' => false], ['t' => 'Fait', 'done' => true]]])]);
                $pdo->exec("INSERT INTO atelier_projects(title) VALUES('Livre DURAND')");
                $pdo->prepare("INSERT INTO atelier_items(project_id, type, title, data_json) VALUES(1,'task','Relire le chapitre 2',?)")->execute([json_encode(['done' => false])]);
                $pdo->prepare("INSERT INTO atelier_items(project_id, type, title, data_json) VALUES(1,'task','Fini',?)")->execute([json_encode(['done' => true])]);
                require_once 'lib/cousinade.php'; require_once 'lib/cousinade_v4b.php'; cousinade_v4b_ensure($pdo);
                $pdo->exec("INSERT INTO cousinades(title) VALUES('Cousinade MAZAUD')");
                foreach ([false, false, false, false, true] as $i => $d) { $pdo->prepare("INSERT INTO cousinade_plan(cousinade_id, kind, data_json) VALUES(1,'task',?)")->execute([json_encode(['title' => 'Tâche ' . $i, 'done' => $d])]); }
                echo 'ok';`);
            const before = php(`echo md5(json_encode([$pdo->query('SELECT * FROM custom_block_entries')->fetchAll(), $pdo->query('SELECT * FROM atelier_items')->fetchAll(), $pdo->query('SELECT * FROM cousinade_plan')->fetchAll()]));`);
            const a = await get('carre_taches');
            const by = k => a.elsewhere.find(x => x.k === k);
            assert.ok(by('person') && by('person').label === 'Jean MAZAUD' && by('person').n === 2 && by('person').id === 1, JSON.stringify(a.elsewhere));
            assert.strictEqual(by('atelier')?.n, 1); assert.strictEqual(by('cousinade')?.n, 4);
            const after = php(`echo md5(json_encode([$pdo->query('SELECT * FROM custom_block_entries')->fetchAll(), $pdo->query('SELECT * FROM atelier_items')->fetchAll(), $pdo->query('SELECT * FROM cousinade_plan')->fetchAll()]));`);
            assert.strictEqual(after, before, 'les autres listes ne bougent pas');
        });
        await t('serveur : ⏱ temps_enquetes — le temps des enquêtes du jour et de la semaine, chronomètre en marche compris', async () => {
            php(String.raw`$pdo->exec("INSERT INTO investigations(title, person_id) VALUES('Origines DURAND', 2)"); $id = (int) $pdo->lastInsertId();
                require_once 'lib/enquete_blocs.php'; enqb_time_log($pdo, $id, date('Y-m-d H:i:s', (new DateTimeImmutable(date_ici('Y-m-d') . ' 00:01:00', fuseau_ici()))->getTimestamp()), 55 * 60); // une minute après minuit, d'ici
                enqb_time_log($pdo, $id, date('Y-m-d H:i:s', strtotime('-3 days')), 600); echo 'ok';`);
            const r = await get('temps_enquetes');
            assert.strictEqual(r.list.length, 1, JSON.stringify(r)); assert.strictEqual(r.list[0].title, 'Origines DURAND');
            assert.ok(r.today >= 55 * 60 - 1 && r.today <= 55 * 60 + 1, String(r.today)); assert.ok(r.week >= 65 * 60 - 1, String(r.week));
        });
        await t('serveur, consultation 🔒 : la liste se lit ; ni noms ni autres listes, pas de temps d’enquête, aucune écriture', async () => {
            kioskOn(true);
            try {
                const a = await get('carre_taches'); assert.strictEqual(a.items.length, 4); assert.deepStrictEqual(a.elsewhere, []); assert.ok(a.kiosk);
                assert.ok(!JSON.stringify(a).includes('MAZAUD'));
                assert.deepStrictEqual((await get('temps_enquetes')).list, []);
                const w = await post('carre_taches_write', {op: 'migrate', items: [{t: 'Piège', due: '', done: false}]}); assert.strictEqual(w.status, 423);
                const s = await post('save_standalone_reminder', {title: 'Piège', reminder_due_at: '', reminder_category: 'a_faire'}); assert.strictEqual(s.status, 423);
            } finally { kioskOn(false); }
            assert.strictEqual(sql("SELECT count(*) AS n FROM standalone_reminders WHERE title='Piège'")[0].n, 0);
        });

        /* ═════ 2. navigateur ═════ */
        const browser = await chromium.launch();
        const errs = [], outside = [];
        const watch = (p, tag) => {
            p.on('pageerror', e => errs.push(`${tag} : ${e.message}`));
            p.on('dialog', d => { errs.push(`${tag} : dialogue du navigateur : ${d.message()}`); d.dismiss().catch(() => {}); });
            p.on('request', r => { const u = r.url(); if (!u.startsWith(base) && !/^(data|blob|about):/.test(u) && !/^https:\/\/(tile\.openstreetmap\.org|server\.arcgisonline\.com)\//.test(u)) outside.push(`${tag} : ${u}`); }); // (les tuiles de la carte du tableau de bord : bloquées par route, sans rapport avec ces carrés)
        };
        const today = new Date().toDateString();
        try {
            const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
            await ctx.route(u => !String(u).startsWith(base), r => r.abort());
            await ctx.addInitScript(([td]) => { try { if (!sessionStorage.getItem('t-init')) { sessionStorage.setItem('t-init', '1');
                localStorage.setItem('genealogie-reglages-presentation', 'old');
                localStorage.setItem('genealogie-carres-donnees', JSON.stringify({todo: [{t: 'Classer les photos VALOMBRE', due: '', done: false}, {t: 'Payer la cotisation', due: '2026-12-22', done: true}], timer: {work: 30, pause: 6}, timerDay: {d: td, ms: 25 * 60000}}));
                localStorage.setItem('lcnda-succ-chrono', JSON.stringify({title: 'Succession DURAND', number: 'S-1', start: 0, segs: [{from: Date.now() - 40 * 60000, to: Date.now()}]}));
            } } catch (_) {} }, [today]);
            const p = await ctx.newPage(); watch(p, '1440');
            await p.goto(base);
            await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.carres?.byId?.('afaire') && window.LCNDA_EXT?.pomodoro && window.LCNDA_EXT?.researchClock && window.LCNDA_APPARENCE?.topbarSetShown, null, {timeout: 30000});
            await sleep(1200);
            await p.evaluate(() => { ['act_afaire', 'act_minuteur'].forEach(k => window.LCNDA_APPARENCE.topbarSetShown(k, true)); }); await sleep(400);
            const openSq = async id => { await p.evaluate(() => window.LCNDA_EXT.carres.closePop(false)); await p.evaluate(i => { const C = window.LCNDA_EXT.carres; C.byId(i).go(C.elOf(i), C.elOf(i)); }, id); await p.waitForSelector('.lc-cr-pop', {timeout: 5000}); await sleep(700); };

            await t('navigateur : ⏱ le chronomètre des Successions passe dans « genealogie-succ-chrono » (valeur reprise)', async () => {
                const v = await p.evaluate(() => [localStorage.getItem('genealogie-succ-chrono'), localStorage.getItem('lcnda-succ-chrono')]);
                assert.ok(v[0] && JSON.parse(v[0]).title === 'Succession DURAND', String(v[0])); assert.strictEqual(v[1], null);
            });
            await t('navigateur : ✅ le carré recopie l’ancienne liste une fois, la puce « dans les Rappels » et le bandeau', async () => {
                await p.waitForSelector('.lc-cr-pop [data-cr-td]', {timeout: 8000}).catch(() => {});
                await openSq('afaire'); await p.waitForSelector('.lc-cr-pop [data-cr-tdban]', {timeout: 8000});
                const txt = await p.$eval('.lc-cr-pop', e => e.textContent);
                assert.match(txt, /dans les Rappels · « À faire »/); assert.match(txt, /Classer les photos VALOMBRE/); assert.match(txt, /Payer la cotisation/);
                assert.match(txt, /Il y a aussi des tâches dans : fiche de Jean MAZAUD \(2\) ↗ · Atelier \(1\) ↗ · cousinade \(4\) ↗/);
                assert.ok(await p.$eval('.lc-cr-pop', e => [...e.querySelectorAll('[data-cr-td]')].some(c => c.checked && /cotisation/.test(c.closest('li').textContent))), 'cochée restée cochée');
                assert.ok(await p.evaluate(() => !!JSON.parse(localStorage.getItem('genealogie-carres-donnees')).todoMoved));
                assert.strictEqual((await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-carres-donnees')).todo.length)), 2, 'la vieille liste n’est pas effacée');
                await openSq('afaire'); await sleep(500);
                assert.strictEqual(sql("SELECT count(*) AS n FROM standalone_reminders WHERE title='Classer les photos VALOMBRE'")[0].n, 1, 'une seule fois');
            });
            await t('navigateur : ✅ ajouter sans date, cocher, retirer (↶ Annuler)', async () => {
                await p.fill('.lc-cr-pop [data-cr-tdt]', 'Appeler les archives LACOMBE'); await p.click('.lc-cr-pop [data-cr-tdf] button[type=submit]');
                await p.waitForFunction(() => /Appeler les archives LACOMBE/.test(document.querySelector('.lc-cr-pop')?.textContent || ''), null, {timeout: 8000});
                const r = sql("SELECT id, reminder_due_at, reminder_category FROM standalone_reminders WHERE title='Appeler les archives LACOMBE'")[0];
                assert.ok(r && r.reminder_due_at === '' && r.reminder_category === 'a_faire', JSON.stringify(r));
                await p.click(`.lc-cr-pop [data-cr-td="${r.id}"]`); await sleep(1200);
                assert.strictEqual(Number(sql(`SELECT reminder_done FROM standalone_reminders WHERE id=${r.id}`)[0].reminder_done), 1, 'cochée');
                await p.click(`.lc-cr-pop [data-cr-tdx="${r.id}"]`); await sleep(1200);
                assert.strictEqual(sql(`SELECT count(*) AS n FROM standalone_reminders WHERE id=${r.id}`)[0].n, 0, 'retirée');
                await p.locator('.toast-region button:has-text("Annuler")').last().click(); await sleep(1500);
                assert.strictEqual(sql(`SELECT count(*) AS n FROM standalone_reminders WHERE id=${r.id}`)[0].n, 1, '↶ Annuler la remet');
            });
            await t('navigateur : 🍅 UN seul Pomodoro — réglages repris du carré ; le carré et le widget de l’Atelier : même compte à rebours', async () => {
                assert.deepStrictEqual(await p.evaluate(() => window.LCNDA_EXT.pomodoro.cfg()), {work: 30, pause: 6}, 'réglage repris');
                await p.evaluate(() => { localStorage.setItem('genealogie-atelier-widgets', JSON.stringify({999: [{id: 'wpomo', type: 'timer', cfg: {minutes: 30, pomodoro: true}}]}));
                    const box = document.createElement('div'); box.id = 't-atw'; document.body.appendChild(box);
                    window.LCNDA_EXT.atelierWidgets(box, {project: {id: 999, title: 'Livre DURAND'}, items: [], openItem: () => {}}); });
                await p.waitForSelector('#t-atw [data-atw-pomo]', {timeout: 5000});
                await p.click('#t-atw [data-atw-do="timer-toggle"]'); await sleep(300);
                assert.ok(await p.evaluate(() => window.LCNDA_EXT.pomodoro.running()), 'démarré depuis l’Atelier');
                await openSq('minuteur');
                const pop = await p.$eval('.lc-cr-pop', e => e.textContent);
                assert.match(pop, /Pause/); assert.match(pop, /même Pomodoro que dans l’Atelier/);
                await sleep(1300);
                const [a, b] = await p.evaluate(() => [document.querySelector('#t-atw [data-atw-clock]').textContent.trim(), document.querySelector('.lc-cr-pop .lc-cr-bigtime').firstChild.nodeValue.trim()]);
                const sec = s => s.split(':').map(Number).reduce((n, x) => n * 60 + x, 0);
                assert.ok(Math.abs(sec(a) - sec(b)) <= 1, `${a} / ${b}`);
                assert.ok(sec(b) > 28 * 60 && sec(b) <= 30 * 60, b);
                await p.fill('.lc-cr-pop [data-cr-tmw]', '40'); await p.dispatchEvent('.lc-cr-pop [data-cr-tmw]', 'change'); await sleep(200);
                assert.strictEqual(await p.evaluate(() => window.LCNDA_EXT.pomodoro.cfg().work), 40, 'un seul réglage');
                await p.click('.lc-cr-pop [data-cr-tm="go"]'); await sleep(200);
                assert.ok(!(await p.evaluate(() => window.LCNDA_EXT.pomodoro.running())), 'mis en pause depuis le carré');
                await p.click('.lc-cr-pop [data-cr-tm="reset"]');
                await p.evaluate(() => window.LCNDA_EXT.carres.closePop(false));
            });
            await t('navigateur : ⏱ Temps de recherche — enquêtes + Successions + Minuteur, détail par source', async () => {
                await p.evaluate(() => { const h = document.createElement('div'); h.id = 't-rcl'; h.innerHTML = window.LCNDA_EXT.dashboard.research_time.render('0', {id: 'rt'}, '6'); document.body.appendChild(h); });
                await p.waitForFunction(() => /Origines DURAND/.test(document.querySelector('#t-rcl [data-rcl-detail]')?.textContent || ''), null, {timeout: 8000});
                const others = await p.evaluate(() => window.LCNDA_EXT.researchClock.others().map(o => [o.key, Math.round(o.today / 60)]));
                const m = Object.fromEntries(others);
                assert.ok(m.enquete >= 54 && m.enquete <= 56, JSON.stringify(others)); assert.ok(m.succ >= 39 && m.succ <= 41, JSON.stringify(others)); assert.ok(m.minuteur >= 25, JSON.stringify(others));
                const txt = await p.$eval('#t-rcl', e => e.textContent);
                assert.match(txt, /🔎 Origines DURAND/); assert.match(txt, /⚖️ S-1 · Succession DURAND/); assert.match(txt, /⏱ Minuteur/);
                const tot = await p.$eval('#t-rcl [data-rcl-today]', e => e.textContent); // 55 + 40 + 25 (et quelques secondes de Pomodoro) ≈ 2 h 00
                assert.match(tot, /^2 h 0[0-2]$/, tot);
            });
            await t('navigateur : 390 px sombre — le carré ✅ ne déborde pas', async () => {
                await p.setViewportSize({width: 390, height: 800});
                await p.evaluate(() => { localStorage.setItem('genealogie-design', JSON.stringify({...(JSON.parse(localStorage.getItem('genealogie-design') || '{}')), preset: 'dark'})); window.LCNDA_APP.applyDesign?.(); });
                await openSq('afaire');
                const over = await p.evaluate(() => { const e = document.querySelector('.lc-cr-pop'), r = e.getBoundingClientRect(); return [r.left < 0 || r.right > innerWidth + 1, document.documentElement.scrollWidth > innerWidth + 1, [...e.querySelectorAll('*')].filter(x => x.scrollWidth > x.clientWidth + 2 && getComputedStyle(x).overflowX === 'visible' && x.clientWidth > 0 && !['INPUT', 'SELECT'].includes(x.tagName)).length]; });
                assert.deepStrictEqual(over, [false, false, 0]);
                await p.evaluate(() => window.LCNDA_EXT.carres.closePop(false));
                await p.setViewportSize({width: 1440, height: 900});
            });
            await ctx.close();

            const kctx = await browser.newContext({viewport: {width: 1440, height: 900}});
            await kctx.route(u => !String(u).startsWith(base), r => r.abort());
            kioskOn(true);
            try {
                await kctx.addInitScript(() => { try { localStorage.setItem('genealogie-reglages-presentation', 'old'); localStorage.setItem('genealogie-carres-donnees', JSON.stringify({todo: [{t: 'Piège kiosque', due: '', done: false}]})); } catch (_) {} });
                const k = await kctx.newPage(); watch(k, 'kiosque');
                await k.goto(base); await k.waitForFunction(() => window.LCNDA_EXT?.carres?.byId?.('afaire') && document.body.classList.contains('is-kiosk'), null, {timeout: 30000}); await sleep(800);
                await t('navigateur, consultation 🔒 : la liste se lit, rien ne s’écrit (ni recopie, ni ajout, ni case)', async () => {
                    await k.evaluate(() => { const C = window.LCNDA_EXT.carres; C.byId('afaire').go(null, null); }); await k.waitForSelector('.lc-cr-pop [data-cr-td]', {timeout: 8000});
                    assert.strictEqual(await k.$('.lc-cr-pop [data-cr-tdf]'), null, 'pas de formulaire'); assert.strictEqual(await k.$('.lc-cr-pop [data-cr-tdx]'), null, 'pas de ✕');
                    assert.ok(await k.$$eval('.lc-cr-pop [data-cr-td]', l => l.every(c => c.disabled)));
                    assert.strictEqual(await k.$('.lc-cr-pop [data-cr-tdban]'), null, 'pas de bandeau');
                    assert.strictEqual(sql("SELECT count(*) AS n FROM standalone_reminders WHERE title='Piège kiosque'")[0].n, 0);
                });
            } finally { kioskOn(false); await kctx.close(); }
            await t('aucune requête au dehors, aucune erreur de page, aucun dialogue du navigateur', () => { assert.deepStrictEqual(outside, []); assert.deepStrictEqual(errs, []); });
        } finally { await browser.close(); }
    } finally { proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
    console.log(fails ? `${fails} échec(s)` : 'tout est bon');
    process.exit(fails ? 1 : 0);
})();
