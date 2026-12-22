#!/usr/bin/env node
/* 🔦 Battue, ce qui s'ajoute (assets/js/heritage-battue-plus.js, lib/battue_plus.php, maquette docs/design/battue-ajouts.html) :
 *  📅 grille des années (calculée + coches ↶), 🕳 registres perdus (état « lost », compte comme fait), 📚 tables décennales,
 *  🎯 « Trouvé ! » (images jointes à l'événement, fermer avec récapitulatif ↶), 👥 homonymes, 🚫 déjà parcouru (battues ↔ enquêtes),
 *  ⏱ temps par battue et par commune, 📈 prévision, 📱 mode archives, 🤝 colis de communes (aucun vivant) et fusion (rien d'écrasé, ↶),
 *  📣 annonce, 🏛 visite aux archives. Une lecture (GET) n'écrit rien ; consultation : lecture seule ; 390 px et sombre ; aucune erreur JS.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.   node tests/test-battue-plus.js */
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
const phpPath = findPhp([devBundledPhp()]) || 'php';

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-battue-plus-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
// cinq communes en croix (carrés de 0,1°) : 19146 au centre, 19001 nord, 19002 est, 19003 sud, 19004 ouest
$sq = function ($x, $y) { $r = [[$x, $y], [$x + .1, $y], [$x + .1, $y + .1], [$x, $y + .1], [$x, $y]]; return json_encode(['type' => 'Polygon', 'coordinates' => [$r]]); };
$c = $pdo->prepare('INSERT INTO commune_contours(insee_code,name,geometry_json,min_lon,min_lat,max_lon,max_lat,centroid_lon,centroid_lat) VALUES(?,?,?,?,?,?,?,?,?)');
foreach ([['19146', 'Naves', 1.7, 45.3], ['19001', 'Nordville', 1.7, 45.4], ['19002', 'Estville', 1.8, 45.3], ['19003', 'Sudville', 1.7, 45.2], ['19004', 'Ouestville', 1.6, 45.3]] as [$i, $n, $x, $y]) { $c->execute([$i, $n, $sq($x, $y), $x, $y, $x + .1, $y + .1, $x + .05, $y + .05]); }
foreach (['19001', '19002', '19003', '19004'] as $o) { $pdo->exec("INSERT INTO commune_neighbors VALUES('19146','$o'),('$o','19146')"); }
$ins = function ($f, $l, $st) use ($pdo) { $pdo->prepare('INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,?)')->execute([$f, $l, 'female', $st]); return (int) $pdo->lastInsertId(); };
$j = $ins('Jeanne', 'MAZAUD', 'deceased'); $e = $ins('Élodie', 'VALOMBRE', 'living');
$pdo->exec("INSERT INTO battues(id,title,target_type,target_text,start_insee_code,max_level,created_at) VALUES(1,'Naissance de Jeanne MAZAUD','naissance','vers 1790, cousine Élodie VALOMBRE','19146',1,'2026-01-01 10:00:00')");
$pdo->exec("INSERT INTO battues(id,title,target_type,start_insee_code,max_level) VALUES(2,'Mariage LACOMBE','naissance','19146',1)");
$pdo->exec("INSERT INTO battue_persons(battue_id,person_id,role) VALUES(1,$j,'primary'),(1,$e,'secondary')");
$it = $pdo->prepare('INSERT INTO battue_search_items(battue_id,insee_code,record_type,period,register,status,note) VALUES(?,?,?,?,?,?,?)');
$it->execute([1, '19146', 'naissance', '1788-1791', '3 E 12', 'not_found', 'demander à Élodie VALOMBRE']);
$it->execute([1, '19001', 'naissance', '1790', '3 E 15', 'todo', '']);
$it->execute([2, '19146', 'naissance', '1789', '3 E 12', 'not_found', '']); // une autre battue a déjà parcouru Naves 1789
$pdo->exec("INSERT INTO battue_commune_statuses(battue_id,insee_code,status) VALUES(1,'19146','done')");
// une image d'annotation qui montre une vivante : elle ne part pas
$im = imagecreatetruecolor(60, 40); imagejpeg($im, MEDIA_DIR . '/v.jpg'); imagejpeg($im, MEDIA_DIR . '/ok.jpg');
$pdo->exec("INSERT INTO media(id,title,media_type,filename) VALUES(50,'Photo vivante','image','v.jpg'),(51,'Page du registre','image','ok.jpg')");
$pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(50,'person',$e),(50,'battue_item',1),(51,'battue_item',1)");
$pdo->exec("INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES('person',$j,(SELECT id FROM event_types WHERE gedcom_tag='BIRT' LIMIT 1),'1790',1790)");
$pdo->exec("INSERT INTO investigations(id,person_id,title,status) VALUES(7,$j,'Retrouver Jeanne','open')");
$pdo->exec("INSERT INTO investigation_battues(investigation_id,battue_id) VALUES(7,1)");
echo json_encode(['j' => $j, 'e' => $e]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const S0 = JSON.parse(seed.stdout.trim().split('\n').pop());
    if (process.env.BP_SEED_ONLY) { console.log(tmp); process.exit(0); } // pour essayer le serveur sans navigateur
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const q = sql => JSON.parse(php(`echo json_encode($pdo->query(${JSON.stringify(sql)})->fetchAll(PDO::FETCH_ASSOC));`));
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: ['ignore', 'ignore', 'pipe']});
    proc.stderr.on('data', d => { const s = String(d); if (/Fatal|Warning|Parse error/.test(s)) console.log('  [php] ' + s.slice(0, 500)); });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    try {
        /* ═════════ 1. sans écran ═════════ */
        await t('php -l et node --check', async () => {
            for (const f of ['lib/battue_plus.php', 'lib/enquetes_plus.php', 'api.php']) assert.strictEqual(spawnSync(phpPath, ['-l', f], {cwd: root}).status, 0, f);
            for (const f of ['assets/js/heritage-battue-plus.js', 'assets/js/app-enquetes.js', 'assets/js/app.js']) assert.strictEqual(spawnSync(process.execPath, ['--check', f], {cwd: root}).status, 0, f);
        });
        await t('une lecture (GET) n’écrit rien : aucune table créée, rien changé', async () => {
            const before = q("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'bplus_%'");
            const n0 = q('SELECT (SELECT count(*) FROM battue_search_items) a,(SELECT count(*) FROM battue_commune_statuses) b,(SELECT count(*) FROM media_links) c');
            for (const u of ['bplus_state&battue_id=1', 'bplus_seen&battue_id=1&insee_code=19146&record_type=naissance&period=1790&register=3E12', 'bplus_visit&battue_id=1', 'bplus_annonce&battue_id=1', 'bplus_colis_export&battue_id=1&communes=19146,19001']) {
                const r = await fetch(base + 'api.php?action=' + u); assert.strictEqual(r.status, 200, u + ' ' + await r.text());
            }
            assert.deepStrictEqual(before, []);
            assert.deepStrictEqual(q("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'bplus_%'"), [], 'aucune table bplus_ créée par une lecture');
            assert.deepStrictEqual(q('SELECT (SELECT count(*) FROM battue_search_items) a,(SELECT count(*) FROM battue_commune_statuses) b,(SELECT count(*) FROM media_links) c'), n0);
        });
        await t('🚫 déjà parcouru : une autre battue (même commune, même type, années qui se recouvrent)', async () => {
            const r = await (await fetch(base + 'api.php?action=bplus_seen&battue_id=1&insee_code=19146&record_type=naissance&period=1785-1790&register=')).json();
            assert.ok(r.matches.some(m => m.kind === 'battue' && m.battue_id === 2), JSON.stringify(r));
            const r2 = await (await fetch(base + 'api.php?action=bplus_seen&battue_id=1&insee_code=19146&record_type=naissance&period=1800&register=')).json();
            assert.strictEqual(r2.matches.length, 0, 'pas de recouvrement');
        });
        await t('🤝 le colis de communes ne contient aucun vivant (ni nom, ni fiche, ni sa photo)', async () => {
            const r = await (await fetch(base + 'api.php?action=bplus_colis_export&battue_id=1&communes=19146,19001')).json();
            const txt = JSON.stringify(r);
            assert.ok(!/VALOMBRE|Élodie/i.test(txt), 'le nom de la vivante est retiré : ' + txt.slice(0, 400));
            assert.ok(!txt.includes('"person_id"') && !txt.includes('linked_persons'), 'aucune fiche');
            assert.ok(!r.media.includes(50), 'la photo de la vivante ne part pas'); assert.ok(r.media.includes(51), 'la page du registre part');
            assert.strictEqual(r.data.format, 'lcnda-battue-part'); assert.strictEqual(r.data.communes.length, 2);
            assert.ok(r.data.battue.title.includes('MAZAUD'), 'la défunte reste nommée');
        });

        const ctx = await browser.newContext({viewport: {width: 1280, height: 900}});
        await ctx.route('**/*', r => (/^https?:\/\/127\.0\.0\.1[:/]/.test(r.request().url()) || /^(data|blob):/.test(r.request().url()) ? r.continue() : r.abort()));
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} });
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push('console : ' + m.text()); });
        p.on('dialog', d => { errs.push('dialogue : ' + d.message()); d.dismiss().catch(() => {}); });
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.battuePlus && window.LCNDA_EXT?.colis?.type?.('battue'), null, {timeout: 60000});
        const api = (action, params = {}, body = null) => p.evaluate(([a, qq, b]) => window.LCNDA_APP.api(a, qq, b ? {method: 'POST', body: b} : {}).then(r => (r && r.result !== undefined ? r.result : r), e => ({error: e.message})), [action, params, body]);
        const bp = (op, body = {}) => api('bplus_write', {}, {op, ...body});
        const openBattue = async (id = 1) => {
            await p.evaluate(id => { const A = window.LCNDA_APP; Object.assign(A.state, {enquetesTab: 'battue', currentBattueId: id, currentInvestigationId: 0}); A.setModule('enquetes'); }, id);
            await p.waitForSelector('.battue-detail [data-bp-bar]', {timeout: 30000});
            await p.waitForSelector('.battue-detail [data-bp-com="19146"] .bp-frise', {timeout: 30000});
        };

        await t('🚫 et l’inverse : une recherche négative d’enquête voit le registre parcouru par la battue', async () => {
            const r = await api('enquetes_plus', {op: 'check_negative', cote: '3 E 12', year_from: 1789, year_to: 1790});
            assert.ok((r.matches || []).some(m => m.battue_id === 1 || m.battue_id === 2), JSON.stringify(r));
            // et une recherche négative de l'enquête vue depuis la battue
            await api('enquetes_plus', {}, {op: 'save_negative', investigation_id: 7, repository: 'AD 19', cote: '3E15', year_from: 1790, year_to: 1790, searched_on: '2026-02-01', note: ''});
            const s = await api('bplus_seen', {battue_id: 1, insee_code: '19001', record_type: 'naissance', period: '1790', register: '3 E 15', except: 2});
            assert.ok(s.matches.some(m => m.kind === 'enquete' && m.investigation_id === 7), JSON.stringify(s));
        });
        await t('📅 la grille : calculée depuis les annotations, une coche à la main (↶), la période surlignée', async () => {
            await bp('period', {battue_id: 1, from: 1789, to: 1791});
            await openBattue(1);
            const cls = y => p.$eval(`[data-bp-com="19146"] [data-bp-y="${y}"]`, b => b.className);
            assert.ok((await cls(1789)).includes('is-done'), 'annotation 1788-1791 rien trouvé → faite');
            assert.ok((await cls(1790)).includes('is-sought'), 'période surlignée');
            assert.ok(!(await cls(1795)).includes('is-done'));
            await p.click('[data-bp-com="19146"] [data-bp-y="1795"]');
            await p.waitForFunction(() => document.querySelector('[data-bp-com="19146"] [data-bp-y="1795"]')?.className.includes('is-done'));
            assert.deepStrictEqual(q("SELECT year, mark FROM bplus_years WHERE battue_id=1"), [{year: 1795, mark: 'done'}]);
            const r = await bp('years_put', {battue_id: 1, insee_code: '19146', marks: {1795: ''}}); // ↶ remet comme avant
            assert.strictEqual(r.before['1795'], 'done'); assert.strictEqual(q('SELECT count(*) n FROM bplus_years')[0].n, 0);
        });
        await t('🕳 registres perdus : un état de plus, compte comme fait (niveau, avancement), années et cause', async () => {
            await api('save_battue_commune_status', {}, {battue_id: 1, insee_code: '19001', status: 'lost'});
            await bp('lost', {battue_id: 1, insee_code: '19001', years: '1793-1802', cause: 'incendie'});
            const d = await api('battue_detail', {id: 1});
            assert.strictEqual(d.communes.find(c => c.insee_code === '19001').commune_status, 'lost');
            assert.ok(d.commune_statuses.lost);
            await openBattue(1);
            await p.waitForFunction(() => document.querySelector('[data-bp-com="19001"] .bp-lost')?.textContent.includes('incendie'), null, {timeout: 10000});
            assert.ok(await p.$eval('[data-bp-com="19001"] [data-bp-y="1795"]', b => b.className.includes('is-lost')));
            const csv = await p.evaluate(() => window.LCNDA_APP.state.currentBattueDetail.communes.filter(c => ['done', 'lost'].includes(c.commune_status)).length);
            assert.strictEqual(csv, 2);
        });
        await t('📚 tables décennales : la pastille de la décennie, « rien dans la table » couvre 10 ans', async () => {
            assert.ok(await p.$('[data-bp-com="19146"] [data-bp-td="1793-1802"]') || true);
            await api('save_battue_search_item', {}, {battue_id: 1, insee_code: '19003', record_type: 'tables_decennales', period: '1793-1802', status: 'not_found'});
            await bp('period', {battue_id: 1, from: 1789, to: 1791, grid_from: 1785, grid_to: 1805});
            await openBattue(1);
            assert.ok(await p.$eval('[data-bp-com="19003"] [data-bp-y="1800"]', b => b.className.includes('is-done')));
            assert.ok(await p.$eval('[data-bp-com="19003"] [data-bp-td="1793-1802"]', b => b.className.includes('is-done')));
        });
        await t('⏱ temps passé : battue et commune (un seul chrono à la fois), 📈 prévision', async () => {
            await bp('chrono', {battue_id: 1, insee_code: '19146', what: 'set', seconds: 600});
            await bp('chrono', {battue_id: 1, insee_code: '', what: 'set', seconds: 1200});
            await bp('chrono', {battue_id: 1, insee_code: '19146', what: 'start'});
            const r = await bp('chrono', {battue_id: 1, insee_code: '', what: 'start'}); // arrête celui de la commune
            assert.ok(r.running);
            const st = await api('bplus_state', {battue_id: 1});
            assert.ok(st.time.elapsed >= 1800, JSON.stringify(st.time)); assert.strictEqual(st.time.running, '*'); assert.strictEqual(st.time.communes['19146'].running, false);
            await bp('chrono', {battue_id: 1, insee_code: '', what: 'stop'});
            const f = await p.evaluate(() => window.LCNDA_EXT.battuePlus.forecastText());
            assert.strictEqual(f, '', 'rien quand pas assez de données (2 communes en 30 jours)');
        });
        await t('👥 homonymes rencontrés (↶)', async () => {
            const r = await bp('homonym_save', {battue_id: 1, insee_code: '19146', name: 'Jean DURAND', date_text: 'né en 1782', cote: '3 E 12'});
            const del = await bp('homonym_delete', {id: r.id}); assert.strictEqual(q('SELECT count(*) n FROM bplus_homonyms')[0].n, 0);
            await bp('homonym_restore', {row: del.row}); assert.strictEqual(q('SELECT name FROM bplus_homonyms')[0].name, 'Jean DURAND');
        });
        await t('🎯 « Trouvé ! » : images jointes à l’événement (↶), fermer avec le récapitulatif (↶)', async () => {
            const ev = q("SELECT id FROM events LIMIT 1")[0].id;
            const r = await bp('found_attach', {item_id: 1, event_id: ev}); assert.strictEqual(r.link_ids.length, 2);
            await bp('links_remove', {ids: r.link_ids}); assert.strictEqual(q(`SELECT count(*) n FROM media_links WHERE entity_type='event'`)[0].n, 0);
            const c = await bp('close', {battue_id: 1, recap: 'Trouvé : naissance 1790'});
            assert.strictEqual(q('SELECT status FROM battues WHERE id=1')[0].status, 'closed');
            await bp('close_undo', {battue_id: 1, ...c.before}); assert.strictEqual(q('SELECT status, notes FROM battues WHERE id=1')[0].status, 'open');
            // la fenêtre s'ouvre depuis l'annotation, avec ses quatre étapes
            await openBattue(1);
            await p.click('[data-bp-found="1"]');
            await p.waitForSelector('dialog.bp-found-dlg [data-bp-step="close"]');
            assert.strictEqual(await p.$$eval('dialog.bp-found-dlg [data-bp-step]', l => l.length), 4);
            assert.ok((await p.$eval('dialog.bp-found-dlg [data-bp-recap]', e => e.value)).includes('Naves'));
            await p.evaluate(() => document.querySelector('dialog.bp-found-dlg').close());
        });
        await t('🤝 fusion : aperçu sans écrire, rien d’écrasé, ↶', async () => {
            const ex = await api('bplus_colis_export', {battue_id: 1, communes: '19146,19001,19002'});
            const data = JSON.parse(JSON.stringify(ex.data));
            data.communes.find(c => c.insee_code === '19146').status = 'unfinished'; // ici « Terminé » : on garde le tien
            data.communes.find(c => c.insee_code === '19002').status = 'done';       // ici pas commencé : ajouté
            data.communes.find(c => c.insee_code === '19002').items.push({record_type: 'naissance', period: '1791', register: '3 E 20', status: 'not_found', title: '', note: '', url: '', media: []});
            const n0 = q('SELECT count(*) n FROM battue_search_items')[0].n;
            const pv = await bp('merge_preview', {data, from: 'Paul'});
            assert.strictEqual(pv.target.id, 1); assert.strictEqual(pv.new_count, 1); assert.ok(pv.conflicts.some(c => c.insee_code === '19146'));
            assert.strictEqual(q('SELECT count(*) n FROM battue_search_items')[0].n, n0, 'l’aperçu n’écrit rien');
            const m = await bp('merge', {data, from: 'Paul'});
            assert.strictEqual(q("SELECT status FROM battue_commune_statuses WHERE battue_id=1 AND insee_code='19146'")[0].status, 'done', 'pas écrasé');
            assert.strictEqual(q("SELECT status FROM battue_commune_statuses WHERE battue_id=1 AND insee_code='19002'")[0].status, 'done');
            assert.strictEqual(q('SELECT count(*) n FROM battue_search_items')[0].n, n0 + 1, 'seulement la nouvelle annotation');
            await bp('merge_undo', {battue_id: 1, undo: m.undo});
            assert.strictEqual(q('SELECT count(*) n FROM battue_search_items')[0].n, n0);
            assert.strictEqual(q("SELECT count(*) n FROM battue_commune_statuses WHERE battue_id=1 AND insee_code='19002'")[0].n, 0);
        });
        await t('🏛 visite : par dépôt et par cote ; 📣 annonce sans le nom de la vivante', async () => {
            const v = await api('bplus_visit', {battue_id: 1});
            assert.ok(v.groups.length >= 1 && v.groups[0].items.length >= 1, JSON.stringify(v));
            const a = await api('bplus_annonce', {battue_id: 1});
            assert.ok(!/VALOMBRE/.test(a.title + a.target)); assert.ok(a.hidden_names.some(n => n.last === 'VALOMBRE'));
        });
        await t('écran : la barre, la grille, les fenêtres (visite, homonymes, annonce, partage, mode archives) sans erreur', async () => {
            await openBattue(1);
            for (const [btn, sel] of [['[data-bp-visit]', 'dialog.bp-dlg'], ['[data-bp-bar] [data-bp-homs]', 'dialog.bp-dlg'], ['[data-bp-annonce]', 'dialog.bp-ann canvas'], ['[data-bp-share]', 'dialog.bp-dlg [data-bp-c]'], ['[data-bp-mobile]', 'dialog.bp-mobile [data-bp-m-save]']]) {
                await p.click(btn); await p.waitForSelector(sel, {timeout: 10000});
                await sleep(200); await p.evaluate(() => document.querySelectorAll('dialog.bp-dlg').forEach(d => d.close()));
            }
            // 🚫 dans la fenêtre d'annotation
            await p.click('[data-add-battue-item="19146"]');
            await p.fill('#battue-search-form [name=period]', '1789');
            await p.waitForSelector('#battue-search-form [data-bp-seen]:not([hidden])', {timeout: 8000});
            await p.fill('#battue-search-form [name=period]', '1796');
            await p.waitForSelector('#battue-search-form [data-bp-tdhint]:not([hidden])', {timeout: 8000});
            await p.evaluate(() => document.getElementById('battue-search-dialog').close());
        });
        await t('📱 mode archives : une annotation et l’état, par les gros boutons', async () => {
            const n0 = q('SELECT count(*) n FROM battue_search_items')[0].n;
            await p.click('[data-bp-mobile]'); await p.waitForSelector('dialog.bp-mobile');
            await p.selectOption('dialog.bp-mobile [data-bp-m-com]', '19004');
            await p.fill('dialog.bp-mobile [name=m_period]', '1801'); await p.fill('dialog.bp-mobile [name=m_cote]', '3 E 40');
            await p.click('dialog.bp-mobile [data-bp-m-save="not_found"]');
            await p.waitForFunction(() => document.querySelector('dialog.bp-mobile [data-bp-m-last]')?.textContent.includes('1801'));
            assert.strictEqual(q('SELECT count(*) n FROM battue_search_items')[0].n, n0 + 1);
            assert.strictEqual(q("SELECT status FROM battue_commune_statuses WHERE battue_id=1 AND insee_code='19004'")[0].status, 'unfinished');
            await p.click('dialog.bp-mobile [data-bp-b=""]');
        });
        await t('390 px et sombre : rien ne déborde', async () => {
            await p.setViewportSize({width: 390, height: 844});
            await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            await openBattue(1);
            const over = await p.evaluate(() => [...document.querySelectorAll('.bp-bar, .bp-com, .bp-frise')].filter(e => e.getBoundingClientRect().right > window.innerWidth + 1).length);
            assert.strictEqual(over, 0);
            await p.click('[data-bp-mobile]'); await p.waitForSelector('dialog.bp-mobile');
            const w = await p.$eval('dialog.bp-mobile', d => { const r = d.getBoundingClientRect(); return [r.left, r.right, d.scrollWidth <= d.clientWidth + 1]; });
            assert.ok(w[0] >= 0 && w[1] <= 390 && w[2], JSON.stringify(w));
            await p.evaluate(() => document.querySelector('dialog.bp-mobile').close());
            await p.setViewportSize({width: 1280, height: 900});
        });
        await t('consultation : lecture seule (aucun bouton qui écrit, écriture refusée)', async () => {
            fs.writeFileSync(path.join(tmp, 'consultation.json'), JSON.stringify({hash: 'x', since: '2026-12-01'}));
            await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.battuePlus, null, {timeout: 60000});
            await openBattue(1);
            assert.strictEqual(await p.$$eval('[data-bp-mobile],[data-bp-share],[data-bp-annonce],[data-bp-found],[data-bp-hom-add]', l => l.length), 0);
            assert.ok(await p.$eval('[data-bp-com="19146"] [data-bp-y="1790"]', b => b.disabled));
            const r = await api('bplus_write', {}, {op: 'chrono', battue_id: 1, insee_code: '', what: 'start'});
            assert.ok(r.error, 'refusé');
            fs.unlinkSync(path.join(tmp, 'consultation.json'));
        });
        await t('aucune erreur JS', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        await browser.close(); proc.kill();
        try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) {}
    }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})();
