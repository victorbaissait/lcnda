'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 💡 36 idées, lot « b » :   node tests/test-idees36-b.js     (SHOTS=dossier pour garder des captures)
 *  🧊 relecture à froid (Reprendre / Classer ↶), 🖨 feuille de terrain (recopier ↶), 🃏 réviser le glossaire, ⏳ frise des tableaux,
 *  💤 pistes qui dorment (Relancer ↶), 🖼 panneau d'exposition, 🧮 coût d'un panier, ⚖️ comparer deux listes, 🏖 tout décaler (↶),
 *  ✍️ signatures au fil de la vie, 💶 ce que coûte un ancêtre, 🗂 groupes d'étiquettes (↶), 👵 profils d'accessibilité (↶),
 *  📝 un mot pour l'autre ordinateur (par le dossier partagé seulement ; ✓ Lu ↶).
 *  Rien n'est écrit par une lecture ; 1440 et 390 px, clair et sombre ; consultation (kiosque) en lecture seule ; aucune erreur JS ; rien vers Internet.
 *  Noms inventés seulement.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const X = require('../scripts/i18n-extract.js');
const appRoot = path.resolve(__dirname, '..');
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const JSF = ['assets/js/heritage-idees36-b.js', 'assets/js/heritage-idees36-b2.js', 'assets/js/heritage-idees36-b3.js'], PHPF = 'lib/idees36_b.php', CSS = 'assets/css/idees36-b.css';
let failed = 0, count = 0;
const t = async (name, fn) => { try { await Promise.race([fn(), new Promise((_, rej) => setTimeout(() => rej(new Error('plus de 120 s')), 120000).unref())]); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const iso = d => d.toISOString().slice(0, 10);

(async () => {
    /* ═════════ 1. sans navigateur ═════════ */
    const phpPath = findPhp([devBundledPhp()]);
    await t('fichiers : JS et PHP valides, branchés dans index.php (avec ?v=), réglage connu des deux côtés, crochet des Tableaux', () => {
        for (const f of [...JSF, 'assets/js/heritage-boards-v4a.js', 'assets/js/app.js']) { const r = spawnSync(process.execPath, ['--check', path.join(appRoot, f)], { encoding: 'utf8' }); assert.equal(r.status, 0, f + r.stderr); }
        if (phpPath) for (const f of [PHPF, 'api.php']) { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-l', path.join(appRoot, f)], { encoding: 'utf8' }); assert.equal(r.status, 0, f + r.stdout); }
        const idx = src('index.php');
        for (const f of JSF) assert.match(idx, new RegExp(f.replace(/[.]/g, '\\.') + '\\?v=\\d+'));
        assert.match(idx, /assets\/css\/idees36-b\.css\?v=\d+/);
        assert.ok(idx.indexOf('heritage-idees36-b.js') > idx.indexOf('heritage-boards-v4a.js') && idx.indexOf('heritage-idees36-b.js') > idx.indexOf('app-paniers.js') && idx.indexOf('heritage-idees36-b3.js') > idx.indexOf('app-carres.js'), 'après ce qu’ils décorent');
        assert.match(src('assets/js/app.js'), /'genealogie-idees36b'/); assert.match(src('api.php'), /'genealogie-idees36b'/);
        assert.match(src('api.php'), /str_starts_with\(\(string\) \$action, 'i36b_'\)/);
        assert.match(src('assets/js/heritage-boards-v4a.js'), /how === 'frise'/);
        // réglages propres à cet ordinateur : jamais des défauts du site
        assert.doesNotMatch(src('assets/js/app.js') + src('api.php'), /'genealogie-idees36b-ici'|'genealogie-accessibilite-profils-ici'/);
    });
    await t('rien vers Internet, pas de confirm / prompt / alert ni window.print, pas de « Personne #id », clés genealogie-*', () => {
        const all = JSF.map(src).join('\n'), php = src(PHPF), css = src(CSS);
        for (const s of [all, css, php]) assert.doesNotMatch(s, /https?:\/\/(?!127\.0\.0\.1|www\.w3\.org\/2000\/svg)[a-z]/i);
        assert.doesNotMatch(all, /\bfetch\(/, 'seulement api()');
        assert.doesNotMatch(all, /\b(confirm|prompt|alert)\(|window\.print\(|<iframe/); assert.doesNotMatch(all + php, /Personne #|fiche n°/);
        assert.doesNotMatch(all, /localStorage\.setItem\(\s*'(?!genealogie-)/);
        assert.doesNotMatch(all, /addEventListener\(\s*'contextmenu'/, 'clic droit : seulement le menu de l’app');
        assert.doesNotMatch(php, /CREATE TABLE(?![^;]*i36b_label_group)/, 'seulement les deux tables des groupes');
    });
    await t('textes traduits : chaque i18n(…) existe en anglais (et les pluriels) ; la source TSV a ses 8 colonnes', () => {
        const en = JSON.parse(src('assets/i18n/en.json')), miss = [];
        for (const f of JSF) {
            for (const x of X.tCalls(path.join(appRoot, f))) if (en[x.text] == null) miss.push(x.text);
            for (const m of src(f).matchAll(/plural\([^,]+,\s*'([^']+)'/g)) if (en[m[1]] == null) miss.push('=' + m[1]);
        }
        for (const s of ['⏳ En frise : les éléments datés, dans l’ordre des années', 'A2 · 4 feuilles A4', 'A1 · 9 feuilles A4', 'État de la recherche', 'Vu', 'Rien', 'Trouvé']) if (en[s] == null) miss.push(s);
        assert.deepEqual([...new Set(miss)], []);
        const rows = src('assets/i18n/src/idees36-b.tsv').split('\n').filter(l => l && !l.startsWith('#'));
        assert.match(rows[0], /^fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl$/);
        for (const l of rows) assert.equal(l.split(' ¦ ').length, 8, l.slice(0, 60));
    });

    /* ═════════ 2. navigateur ═════════ */
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    if (!pw || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-i36b-')); const media = path.join(tmp, 'media'); fs.mkdirSync(media);
    const shared = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-i36b-partage-')); // hors du dossier de l'app (refusé sinon)
    const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: media, GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1' };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const now = new Date(), d1 = iso(new Date(now.getTime() + 3 * 864e5)), d2 = iso(new Date(now.getTime() + 6 * 864e5)), d9 = iso(new Date(now.getTime() + 40 * 864e5));
    const yr = now.getFullYear();
    // Jean MAZAUD (1790-1850) ⚭ Marie LACOMBE → Pierre MAZAUD ; Eva DURAND vivante ; Louis VALOMBRE sans lien
    php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null; require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(1,'Jean','MAZAUD','male','deceased'),(2,'Marie','LACOMBE','female','deceased'),(3,'Pierre','MAZAUD','male','deceased'),(4,'Eva','DURAND','female','living'),(5,'Louis','VALOMBRE','male','deceased')");
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2)"); $pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,3),(1,4)");
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' ORDER BY id LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES('person',1,".$t('BIRT').",'1790',1790),('person',1,".$t('DEAT').",'1850',1850)");
$pdo->exec("INSERT INTO investigations(id,person_id,title,question,status,updated_at) VALUES(1,1,'Le moulin MAZAUD','Qui tenait le moulin ?','paused','2025-01-02 10:00:00'),(2,3,'Pierre au régiment','','open',CURRENT_TIMESTAMP)");
$pdo->exec("INSERT INTO investigation_items(id,investigation_id,title,status,created_at) VALUES(1,1,'Registre de Naves 1788-1792','to_explore','2025-01-02 10:00:00'),(2,2,'Matricule militaire','to_explore',CURRENT_TIMESTAMP)");
$pdo->exec("INSERT INTO standalone_reminders(id,title,reminder_due_at) VALUES(1,'Écrire à la mairie de Naves','${d1}'),(2,'Relancer les archives','${d2}'),(3,'Plus tard','${d9}')");
$pdo->exec("INSERT INTO research_budget(title,category,amount,expense_date) VALUES('Copie d’acte de naissance AD19','acte_payant',12,'${yr}-02-01'),('Copie d’acte de mariage','acte_payant',8,'${yr}-03-01'),('Abonnement','abonnement',60,'${yr}-01-10')");
$pdo->exec("INSERT INTO change_log(entity_type,entity_id,action,summary,created_at) VALUES('media',1,'create','x','${yr}-02-02 10:00:00'),('source',1,'create','x','${yr}-02-03 10:00:00'),('person',3,'create','x','${yr}-02-04 10:00:00')");
$pdo->exec("INSERT INTO labels(id,name,color) VALUES(1,'Naves','#2e7d32'),(2,'À vérifier','#c62828')");
$pdo->exec("INSERT INTO media(id,title,media_type,date_text) VALUES(1,'Acte de mariage 1815','image','1815'),(2,'Acte 1840','image','1840')");
$pdo->exec("INSERT INTO media_tags(media_id,person_id,x,y,w,h,tag_type) VALUES(1,1,10,10,20,10,'signature'),(2,1,10,10,20,10,'signature')");
$pdo->exec("INSERT INTO commune_contours(insee_code,name,geometry_json) VALUES('19146','Naves','{}')");
$pdo->exec("INSERT INTO battues(id,title,start_insee_code) VALUES(1,'Naissance de Jean','19146')");
echo 'ok';`);
    const db = path.join(tmp, 'genealogy.sqlite');
    const q = sql => JSON.parse(spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `$p=new PDO('sqlite:${db}');$r=$p->query(${JSON.stringify(sql)});echo json_encode($r?$r->fetchAll(PDO::FETCH_ASSOC):[]);`], { encoding: 'utf8' }).stdout || '[]');
    const groupTables = () => q("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'i36b_%'").map(r => r.name).sort();
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await pw.chromium.launch(), errors = [], outside = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 }, acceptDownloads: true });
        await ctx.addInitScript(() => { try { if (!localStorage.getItem('__i36bseed')) { localStorage.setItem('__i36bseed', '1'); localStorage.setItem('genealogie-tx-glossaire', JSON.stringify([{ w: 'feu', m: 'décédé' }, { w: 'icelle', m: 'celle-ci' }])); localStorage.setItem('genealogie-sosa-root', '3'); } } catch (_) {} });
        const page = await ctx.newPage();
        page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        page.on('request', r => { const u = r.url(); if (!u.startsWith(base) && !/^(data|blob|about):/.test(u) && !/^https:\/\/tile\.openstreetmap\.org\//.test(u)) outside.push(u); });
        const shot = async n => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await page.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        await page.goto(base);
        await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.idees36b?.openCold && window.LCNDA_EXT?.idees36b?.openCompare && window.LCNDA_EXT?.idees36b?.switchTo, null, { timeout: 60000 });
        const api = (a, qq = {}) => page.evaluate(([x, y]) => window.LCNDA_APP.api(x, y).catch(e => ({ error: e.message })), [a, qq]);
        const post = (a, body) => page.evaluate(([x, b]) => window.LCNDA_APP.api(x, {}, { method: 'POST', body: b }).then(r => r.result ?? r).catch(e => ({ error: e.message })), [a, body]);
        const clearToasts = () => page.evaluate(() => document.querySelectorAll('.toast, .ui-toast').forEach(x => x.remove()));
        const undoClick = async rx => { await sleep(300); const ok = await page.evaluate(s0 => { const re = new RegExp(s0); const b = [...document.querySelectorAll('.toast, .ui-toast')].reverse().filter(x => re.test(x.textContent)).map(x => [...x.querySelectorAll('button')].find(y => /Annuler/.test(y.textContent))).find(Boolean); if (b) { b.click(); return true; } return false; }, rx.source); await sleep(700); return ok; };
        const noOverflow = async what => { const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: window.innerWidth })); assert.ok(o.sw <= o.w + 1, `${what} ${JSON.stringify(o)}`); };
        const setTheme = async th => { await page.emulateMedia({ colorScheme: th }); await page.evaluate(x => { document.documentElement.dataset.theme = x; }, th); };
        const dlg = 'dialog.i36b-dlg[open]';
        const has = async sel => !!(await page.$(sel)); // jamais un objet de Playwright dans un assert
        const btn = k => page.click(`${dlg} [data-i36b-b="${k}"]`);
        const closeDlgs = () => page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        const go = async (mod, patch) => { await page.evaluate(([m, p]) => { Object.assign(window.LCNDA_APP.state, p); window.LCNDA_APP.setModule(m); }, [mod, patch]); await sleep(900); };
        const dlgFits = async what => { const o = await page.$eval(dlg, d => ({ l: d.getBoundingClientRect().left, r: d.getBoundingClientRect().right, sw: d.scrollWidth, cw: d.clientWidth })); assert.ok(o.l >= -1 && o.r <= 391 && o.sw <= o.cw + 1, `${what} ${JSON.stringify(o)}`); };

        await t('rien n’est écrit tant qu’on ne fait que regarder (les tables des groupes viennent au premier enregistrement)', async () => {
            for (const [a, qq] of [['i36b_cold', {}], ['i36b_dormant', {}], ['i36b_prices', {}], ['i36b_set', { src: 'sosa:3' }], ['i36b_reminders', { from: iso(now), to: d2 }], ['i36b_sigs', { person_id: 1 }], ['i36b_budget_cost', { root: 3 }], ['i36b_tag_groups', {}], ['i36b_word', {}]]) {
                const r = await api(a, qq); assert.ok(!r.error, `${a} ${r.error}`);
            }
            assert.deepEqual(groupTables(), []);
        });
        await t('🧊 relecture à froid : le bandeau des Enquêtes, « Classer » puis ↶ (état et date d’avant)', async () => {
            await go('enquetes', { enquetesTab: 'enquetes', currentInvestigationId: 0 });
            await page.waitForSelector('[data-i36b-cold-go]', { timeout: 15000 });
            assert.match(await page.textContent('.i36b-banner'), /1 enquête en pause depuis 6 mois/);
            await page.click('[data-i36b-cold-go]'); await page.waitForSelector(dlg);
            assert.match(await page.textContent(dlg), /Le moulin MAZAUD[\s\S]*Qui tenait le moulin[\s\S]*Registre de Naves/);
            await shot('i36b-cold-1440.png');
            await btn('close'); await sleep(700);
            assert.equal(q('SELECT status FROM investigations WHERE id=1')[0].status, 'closed');
            assert.ok(await undoClick(/classée/), 'annuler');
            assert.deepEqual(q('SELECT status, updated_at FROM investigations WHERE id=1')[0], { status: 'paused', updated_at: '2025-01-02 10:00:00' });
            await closeDlgs(); await clearToasts();
        });
        await t('💤 pistes qui dorment : en haut de 📌 Pistes, « Relancer » l’enlève, ↶ la remet', async () => {
            await go('enquetes', { enquetesTab: 'pistes', currentInvestigationId: 0 });
            await page.waitForSelector('.i36b-sleep [data-i36b-wake]', { timeout: 15000 });
            assert.match(await page.textContent('.i36b-sleep'), /Registre de Naves/); assert.doesNotMatch(await page.textContent('.i36b-sleep'), /Matricule/);
            await page.click('.i36b-sleep [data-i36b-wake="1"]'); await sleep(800);
            assert.deepEqual((await api('i36b_dormant')).items, []);
            assert.ok(await undoClick(/relancée/), 'annuler'); assert.equal((await api('i36b_dormant')).items.length, 1);
            await clearToasts();
        });
        await t('🖨 feuille de terrain : recopier une feuille (vu / rien / trouvé), ↶ l’enlève', async () => {
            const r = await post('i36b_battue_sheet', { battue_id: 1, insee_code: '19146', record_type: 'naissance', rows: [{ year: '1789', cote: '3E 12', mark: 'rien' }, { year: '1790', cote: '3E 12', mark: 'trouve', note: 'acte n° 4' }, { year: '1791', mark: '' }] });
            assert.equal(r.ids.length, 2);
            assert.deepEqual(q('SELECT period, register, status FROM battue_search_items ORDER BY id'), [{ period: '1789', register: '3E 12', status: 'not_found' }, { period: '1790', register: '3E 12', status: 'found' }]);
            await post('i36b_battue_unsheet', { ids: r.ids }); assert.equal(q('SELECT count(*) n FROM battue_search_items')[0].n, 0);
        });
        await t('🃏 réviser le glossaire : une carte, la réponse, « Je savais » la range', async () => {
            await page.evaluate(() => window.LCNDA_EXT.idees36b.openRevision()); await page.waitForSelector(`${dlg} p.i36b-word`);
            await btn('show'); await page.waitForSelector(`${dlg} .i36b-answer`);
            await btn('yes'); await sleep(200);
            const s = await page.evaluate(() => window.LCNDA_EXT.idees36b.revStats()); assert.equal(s.total, 2); assert.equal(s.due, 1);
            await closeDlgs();
        });
        await t('⏳ frise des tableaux : les éléments datés, dans l’ordre des années, sans se chevaucher', async () => {
            const r = await page.evaluate(async () => {
                const list = [{ id: 'a', type: 'note', text: 'Mariage en 1840', x: 0, y: 0, w: 200, h: 80 }, { id: 'b', type: 'note', text: 'Naissance 1790', x: 500, y: 0, w: 200, h: 80 }, { id: 'c', type: 'note', text: 'sans date', x: 900, y: 900, w: 200, h: 80 }, { id: 'd', type: 'person', person_id: 1, x: 0, y: 0, w: 200, h: 80 }];
                const n = await window.LCNDA_EXT.idees36b.boardFrise({ v4a: { personData: async () => ({ birth: { year: 1790 } }) } }, list, 0, 0, 30);
                return { n, xs: Object.fromEntries(list.map(i => [i.id, i.x])) };
            });
            assert.equal(r.n, 3); assert.equal(r.xs.c, 900, 'sans date : ne bouge pas'); assert.ok(r.xs.a > r.xs.d && r.xs.a > r.xs.b, JSON.stringify(r.xs)); assert.ok(Math.abs(r.xs.b - r.xs.d) >= 230, 'pas de chevauchement');
        });
        await t('🖼 panneau d’exposition : la fiche dessinée en grand (A2), sans bloc privé', async () => {
            const r = await page.evaluate(async () => { const cv = await window.LCNDA_EXT.idees36b.panelCanvas({ title: 'Jean MAZAUD', blocks: [{ type: 'text', text: 'Meunier à Naves' }] }); return [cv.width, cv.height]; });
            assert.deepEqual(r, [2000, 2828]);
        });
        await t('🧮 coût d’un panier : moyenne des actes payants du même genre, la mairie est gratuite', async () => {
            const r = await page.evaluate(async () => { const rows = (await window.LCNDA_APP.api('i36b_prices')).rows; const E = window.LCNDA_EXT.idees36b.estimate; return [E({ kind: 'act', title: 'Acte de naissance de Pierre' }, rows), E({ kind: 'act', title: 'Écrire à la mairie de Naves' }, rows)]; });
            assert.ok(r[0].v > 0, JSON.stringify(r)); assert.equal(r[1].v, 0);
        });
        await t('⚖️ comparer deux listes : 3 colonnes (Toutes les personnes / mes ancêtres)', async () => {
            await page.evaluate(() => localStorage.setItem('genealogie-idees36b', JSON.stringify({ cmp: { a: 'all', b: 'sosa:3' } })));
            await page.evaluate(() => window.LCNDA_EXT.idees36b.openCompare()); await page.waitForSelector(`${dlg} .i36b-cmp`, { timeout: 15000 });
            const cols = await page.$$eval(`${dlg} .i36b-cmpc b`, b => b.map(x => x.textContent));
            assert.equal(cols.length, 3); assert.match(cols[1], /\(3\)/, cols.join(' | ')); // Pierre et ses parents
            await shot('i36b-compare-1440.png'); await closeDlgs();
        });
        await t('🏖 tout décaler : les rappels de l’absence reviennent au retour, ↶', async () => {
            await go('listes', { listType: 'reminders' });
            await page.waitForSelector('[data-i36b-away-open]', { timeout: 15000 });
            const r = await post('i36b_shift', { from: iso(now), to: d2, days: 7 });
            assert.equal(r.changed.length, 2);
            assert.deepEqual(q('SELECT reminder_due_at d FROM standalone_reminders ORDER BY id').map(x => x.d), [iso(new Date(now.getTime() + 10 * 864e5)), iso(new Date(now.getTime() + 13 * 864e5)), d9]);
            await post('i36b_shift_undo', { changed: r.changed }); assert.deepEqual(q('SELECT reminder_due_at d FROM standalone_reminders ORDER BY id').map(x => x.d), [d1, d2, d9]);
            await page.click('[data-i36b-away-open]'); await page.waitForSelector(dlg); await closeDlgs();
        });
        await t('✍️ signatures : rangées par date, avec la vie de la personne', async () => {
            const r = await api('i36b_sigs', { person_id: 1 });
            assert.deepEqual(r.sigs.map(s => s.year), [1815, 1840]); assert.equal(r.person.birth, 1790); assert.equal(r.person.death, 1850);
        });
        await t('💶 ce que coûte un ancêtre : le budget de l’année divisé par les pièces et les ancêtres ajoutés', async () => {
            const r = await api('i36b_budget_cost', { root: 3 });
            const y = r.years.find(x => x.year === yr); assert.deepEqual([y.spent, y.acts], [80, 2]); assert.equal(r.ancestors, true);
            await go('listes', { listType: 'research_budget' });
            await page.waitForSelector('.i36b-budget:not([hidden])', { timeout: 15000 });
            assert.match(await page.textContent('.i36b-budget'), /Ce que coûte un ancêtre/);
        });
        await t('🗂 groupes d’étiquettes : « 📍 Lieux » créé, « Naves » rangée dedans (menu commun), ↶', async () => {
            await go('maintenance', { maintenanceTab: 'labels' });
            await page.waitForSelector('[data-i36b-tags] [data-i36b-tg-quick]', { timeout: 15000 });
            await page.click('[data-i36b-tags] [data-i36b-tg-quick^="📍"]'); await page.waitForSelector('[data-i36b-tags] [data-i36b-tg-menu]');
            assert.deepEqual(groupTables(), ['i36b_label_group_links', 'i36b_label_groups']);
            await page.click('[data-i36b-tags] [data-i36b-tg-label="1"]'); await page.waitForSelector('.ui-actmenu');
            await page.click('.ui-actmenu button:has-text("Lieux")'); await sleep(700);
            assert.deepEqual(q('SELECT label_id, group_id FROM i36b_label_group_links'), [{ label_id: 1, group_id: 1 }]);
            await page.selectOption('[data-i36b-tg-show]', '1'); await sleep(200);
            const vis = await page.$$eval('.label-admin-card', c => c.filter(x => !x.hidden).length); assert.equal(vis, 1, 'seulement le groupe montré');
            assert.ok(await undoClick(/Rangée dans/), 'annuler'); assert.equal(q('SELECT count(*) n FROM i36b_label_group_links')[0].n, 0);
            await shot('i36b-tags-1440.png'); await clearToasts();
        });
        await t('👵 profils : « Invité » : grand texte et grandes cibles d’un clic, ↶ rend « Moi » ; sur cet ordinateur seulement', async () => {
            await go('maintenance', { maintenanceTab: 'accessibilite' });
            await page.waitForSelector('[data-i36b-profiles] [data-i36b-prof="invite"]', { timeout: 15000 });
            await page.click('[data-i36b-profiles] [data-i36b-prof="invite"]'); await sleep(600);
            const look = () => page.evaluate(() => [window.LCNDA_EXT.access.get().big, (JSON.parse(localStorage.getItem('genealogie-design') || '{}').fontScale || '1'), document.documentElement.style.fontSize]);
            assert.deepEqual(await look(), [true, '1.25', '125%'], 'grandes cibles et grand texte (la taille du texte vit dans le thème)');
            assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-accessibilite-profils-ici')).active), 'invite');
            assert.ok(await undoClick(/Profil « Invité »/), 'annuler');
            const back = await look(); assert.equal(back[0], false); assert.equal(back[1], '1');
            assert.equal(await page.evaluate(() => (window.LCNDA_EXT.carres?.all?.() || []).some(c => c.id === 'i36b_profils')), true, 'le carré 👵');
            await clearToasts();
        });
        await t('📝 un mot pour l’autre ordinateur : seulement par le dossier partagé ; montré à l’ouverture, « ✓ Lu » l’efface, ↶', async () => {
            const off = await post('i36b_word_send', { text: 'Bonjour' }); assert.ok(off.error, 'pas de dossier partagé : refusé');
            const st = await post('sd_setup', { folder: shared, author: 'Paul' }); assert.ok(!st.error, st.error);
            const mine = await post('i36b_word_send', { text: 'J’ai fini la branche LACOMBE' }); assert.ok(mine.file, JSON.stringify(mine));
            const dir = fs.readdirSync(path.join(shared, 'LCNDA-deux-ordinateurs')).map(b => path.join(shared, 'LCNDA-deux-ordinateurs', b, 'mots')).find(d => fs.existsSync(d));
            assert.ok(dir, 'dans le dossier partagé');
            fs.writeFileSync(path.join(dir, `ffffffffffffffff-${Math.floor(Date.now() / 1000)}-abc123.json`), JSON.stringify({ from_key: 'ffffffffffffffff', from_label: 'portable', author: 'Anne', at: new Date().toISOString(), text: 'Pense aux registres de Naves' }));
            const w = await api('i36b_word'); assert.equal(w.out.length, 1); assert.equal(w.in.length, 1);
            await page.evaluate(() => window.LCNDA_EXT.idees36b.checkWords()); await page.waitForSelector('.i36b-word-in [data-i36b-word-read]');
            assert.match(await page.textContent('.i36b-word-in'), /Pense aux registres de Naves/);
            await page.click('.i36b-word-in [data-i36b-word-read]'); await sleep(600);
            assert.equal((await api('i36b_word')).in.length, 0); assert.equal(await has('.i36b-word-in'), false);
            assert.ok(await undoClick(/Mot lu/), 'annuler'); assert.equal((await api('i36b_word')).in.length, 1);
            await go('maintenance', { maintenanceTab: 'sync' });
            await page.waitForSelector('[data-i36b-wordbox]:not([hidden]) [data-i36b-word-form]', { timeout: 15000 }).catch(() => {});
            await clearToasts(); await page.evaluate(() => document.querySelector('.i36b-word-in')?.remove());
        });
        await t('390 px clair et sombre : bandeaux, fenêtres et panneaux ne débordent pas', async () => {
            await page.setViewportSize({ width: 390, height: 844 });
            for (const th of ['light', 'dark']) {
                await setTheme(th); await sleep(200);
                await go('enquetes', { enquetesTab: 'enquetes', currentInvestigationId: 0 }); await page.waitForSelector('[data-i36b-cold-go]', { timeout: 15000 }); await noOverflow(`enquêtes ${th}`);
                await page.click('[data-i36b-cold-go]'); await page.waitForSelector(dlg); await dlgFits(`relecture ${th}`); await shot(`i36b-cold-390-${th}.png`); await closeDlgs();
                await page.evaluate(() => window.LCNDA_EXT.idees36b.openCompare()); await page.waitForSelector(`${dlg} .i36b-cmp`, { timeout: 15000 }); await dlgFits(`comparer ${th}`); await shot(`i36b-compare-390-${th}.png`); await closeDlgs();
                await go('maintenance', { maintenanceTab: 'labels' }); await page.waitForSelector('[data-i36b-tags] .i36b-tg'); await noOverflow(`étiquettes ${th}`); await shot(`i36b-tags-390-${th}.png`);
                await go('maintenance', { maintenanceTab: 'accessibilite' }); await page.waitForSelector('[data-i36b-profiles]'); await noOverflow(`profils ${th}`);
                await go('listes', { listType: 'research_budget' }); await page.waitForSelector('.i36b-budget:not([hidden])', { timeout: 15000 }); await page.evaluate(() => { document.querySelector('.i36b-budget').open = true; }); await noOverflow(`budget ${th}`); await shot(`i36b-budget-390-${th}.png`);
            }
            await page.setViewportSize({ width: 1440, height: 950 }); await setTheme('light');
        });
        await t('🔒 consultation (kiosque) : pas de bouton d’écriture ; le serveur refuse les écritures et ne montre ni vivant ni rappel', async () => {
            await page.evaluate(() => document.body.classList.add('is-kiosk'));
            await go('listes', { listType: 'reminders' }); await sleep(400); assert.equal(await has('[data-i36b-away-open]'), false);
            await go('maintenance', { maintenanceTab: 'labels' }); await page.waitForSelector('[data-i36b-tags] .i36b-tg');
            assert.equal(await has('[data-i36b-tg-new]'), false); assert.equal(await has('[data-i36b-tg-label]'), false);
            await go('enquetes', { enquetesTab: 'enquetes', currentInvestigationId: 0 }); await sleep(500); assert.equal(await has('[data-i36b-cold-go]'), false);
            await page.evaluate(() => document.body.classList.remove('is-kiosk'));
            fs.writeFileSync(path.join(tmp, 'consultation.json'), JSON.stringify({ hash: 'x', since: '2026-01-01' }));
            try {
                for (const [a, b] of [['i36b_inv_status', { id: 1, status: 'open' }], ['i36b_tag_group_save', { name: 'X' }], ['i36b_word_send', { text: 'x' }], ['i36b_shift', { from: iso(now), to: d2, days: 3 }]]) { const w = await post(a, b); assert.ok(w.error, `${a} refusé`); }
                assert.equal(q('SELECT status FROM investigations WHERE id=1')[0].status, 'paused');
                assert.deepEqual((await api('i36b_cold')).items, []); assert.deepEqual((await api('i36b_dormant')).items, []);
                assert.deepEqual((await api('i36b_reminders', { from: iso(now), to: d2 })).rows, []);
                assert.doesNotMatch(JSON.stringify(await api('i36b_set', { src: 'sosa:4' })), /Eva/, 'une vivante jamais nommée');
                assert.equal((await api('i36b_sigs', { person_id: 4 })).person, null);
                assert.deepEqual((await api('i36b_word')).in, []);
            } finally { fs.rmSync(path.join(tmp, 'consultation.json'), { force: true }); }
        });
        await t('rien n’est parti vers Internet', () => assert.deepEqual(outside, []));
        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); srv.kill(); try { fs.rmSync(tmp, { recursive: true, force: true }); fs.rmSync(shared, { recursive: true, force: true }); } catch (_) {} }
    finish();
})().catch(e => { console.error(e); process.exit(1); });
function finish() { console.log(`${failed ? '✗' : '✓'} 36 idées, lot b : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
