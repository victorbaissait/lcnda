'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🧩 Tableaux, la suite B :   node tests/test-boards-plus-b.js     (SHOTS=dossier pour garder des captures)
 *  4 🧵 fil entre deux fiches posées : la vraie parenté calculée dans l'arbre (le chemin), « aucune parenté trouvée », les alliances.
 *  5 🔍 points communs (témoin, parrain, maison ; lieu, date, métier à cocher) : ✓ tend le fil, ✗ ne revient plus (↶) ; vivants jamais fouillés.
 *  12-13 🗂 13 modèles fournis, gestionnaire (cacher ↶, ✎ mode modèle « modifié » ↺ ↶, dupliquer, supprimer ↶, exporter / importer),
 *        « Mes modèles » repris du réglage vers la généalogie (le réglage reste).
 *  14-15 🎤 notes pour moi et minutes par étape, minuteur dans la barre ◀ ▶, vue présentateur ; 🎞 une diapo par étape vers la Présentation.
 *  16 ↗ verser les ❓ et ☐ dans l'enquête (jamais deux fois, ↶, ↗ retour) ; 17 🔔 la fiche posée a changé (voir, mettre à jour ↶, garder comme avant).
 *  1440 et 390 px, clair et sombre ; consultation (kiosque) en lecture seule ; aucune erreur JS ; rien vers Internet. Noms inventés seulement.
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
const JS = 'assets/js/heritage-boards-plus-b.js', PHPF = 'lib/boards_plus_b.php';
let failed = 0, count = 0;
const t = async (name, fn) => { try { await Promise.race([fn(), new Promise((_, rej) => setTimeout(() => rej(new Error('plus de 120 s')), 120000).unref())]); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
    /* ═════════ 1. sans navigateur ═════════ */
    const phpPath = findPhp([devBundledPhp()]);
    await t('fichiers : JS valide, PHP valide, branchés dans index.php (avec ?v=), réglage connu des deux côtés', () => {
        for (const f of [JS, 'assets/js/heritage-boards.js', 'assets/js/app.js']) { const r = spawnSync(process.execPath, ['--check', path.join(appRoot, f)], { encoding: 'utf8' }); assert.equal(r.status, 0, f + r.stderr); }
        if (phpPath) for (const f of [PHPF, 'lib/boards.php', 'api.php']) { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-l', path.join(appRoot, f)], { encoding: 'utf8' }); assert.equal(r.status, 0, f + r.stdout); }
        const idx = src('index.php');
        assert.match(idx, /assets\/js\/heritage-boards-plus-b\.js\?v=\d+/); assert.match(idx, /assets\/css\/boards-plus-b\.css\?v=\d+/);
        assert.ok(idx.indexOf('heritage-boards-plus-b.js') > idx.indexOf('heritage-boards.js?'), 'après heritage-boards.js');
        assert.match(src('assets/js/app.js'), /'genealogie-tableaux-plus-b'/); assert.match(src('api.php'), /'genealogie-tableaux-plus-b'/);
        assert.match(src('api.php'), /str_starts_with\(\(string\) \$action, 'bpb_'\)/);
    });
    await t('rien vers Internet, pas de confirm / prompt / alert, pas de « Personne #id »', () => {
        const js = src(JS), css = src('assets/css/boards-plus-b.css'), php = src(PHPF);
        for (const s of [js, css, php]) { assert.doesNotMatch(s, /https?:\/\/(?!127\.0\.0\.1|www\.w3\.org\/2000\/svg)[a-z]/i); assert.doesNotMatch(s, /\bfetch\(\s*['"`]https?:/); }
        assert.doesNotMatch(js, /\b(confirm|prompt|alert)\(/); assert.doesNotMatch(js + php, /Personne #|fiche n°/);
        assert.doesNotMatch(js, /localStorage\.setItem\(\s*'(?!genealogie-)/);
    });
    await t('textes traduits : chaque i18n(…) du fichier existe en anglais (et les pluriels)', () => {
        const en = JSON.parse(src('assets/i18n/en.json')), miss = [];
        for (const x of X.tCalls(path.join(appRoot, JS))) if (en[x.text] == null) miss.push(x.text);
        for (const m of src(JS).matchAll(/plural\([^,]+,\s*'([^']+)'/g)) if (en[m[1]] == null) miss.push('=' + m[1]);
        for (const tt of ['même témoin', 'même parrain', 'même maison', 'même lieu', 'même date', 'même métier', 'Frise d’une vie', 'Arbre des cousins', 'Hypothèses pour / contre', 'Qui est sur la photo ?', 'Migrations d’une famille', 'Plan de recherche', 'Comparer deux homonymes', 'Puzzle de la maison / du village'])
            if (en[tt] == null) miss.push(tt);
        assert.deepEqual([...new Set(miss)], []);
        const tsv = src('assets/i18n/src/tableaux-plus-b.tsv'); assert.match(tsv.split('\n')[0], /^fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl$/);
    });
    await t('serveur : board_clean_item garde poids, côté, parenté, point commun, case « à choisir » (et rien d’autre)', () => {
        if (!phpPath) return;
        const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/boards.php';
$n = board_clean_item(['id'=>'a','type'=>'note','x'=>0,'y'=>0,'w'=>10,'h'=>10,'iw'=>2,'side'=>'pour','ph'=>'person','common'=>'parrain:0123456789abcdef','kin'=>['label'=>'cousins germains','path'=>'A ← B','show'=>true,'calc'=>true,'evil'=>'x']]);
$m = board_clean_item(['id'=>'b','type'=>'note','x'=>0,'y'=>0,'w'=>10,'h'=>10,'iw'=>0,'side'=>'<b>','ph'=>'robot','common'=>'../etc']);
echo json_encode([$n, $m]);`], { cwd: appRoot, encoding: 'utf8', env: { ...process.env, GENEALOGY_DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-bpb0-')) } });
        const [n, m] = JSON.parse(r.stdout.slice(r.stdout.indexOf('[')));
        assert.equal(n.iw, 2); assert.equal(n.side, 'pour'); assert.equal(n.ph, 'person'); assert.equal(n.common, 'parrain:0123456789abcdef');
        assert.deepEqual(n.kin, { label: 'cousins germains', path: 'A ← B', show: true, calc: true });
        for (const k of ['iw', 'side', 'ph', 'common']) assert.equal(m[k], undefined, k);
    });

    /* ═════════ 2. navigateur ═════════ */
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    if (!pw || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-bpb-')); const media = path.join(tmp, 'media'); fs.mkdirSync(media);
    const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: media, GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1' };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    // la famille : Jean MAZAUD ⚭ Marie LACOMBE → Pierre (⚭ Anne DURAND → Luc) et Paul (⚭ Jeanne VALOMBRE → Rose) ; Louis VALOMBRE sans lien ; Eva LACOMBE vivante
    php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null; require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,occupation) VALUES(1,'Jean','MAZAUD','male','deceased','meunier'),(2,'Marie','LACOMBE','female','deceased',''),(3,'Pierre','MAZAUD','male','deceased','laboureur'),(4,'Anne','DURAND','female','deceased',''),(5,'Louis','VALOMBRE','male','deceased','meunier'),(6,'Paul','MAZAUD','male','deceased',''),(7,'Luc','MAZAUD','male','deceased',''),(8,'Rose','MAZAUD','female','deceased',''),(9,'Eva','LACOMBE','female','living',''),(10,'Jeanne','VALOMBRE','female','deceased','')");
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2),(2,3,4),(3,6,10)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,3),(1,6),(2,7),(3,8)");
$pdo->exec("INSERT INTO places(id,name) VALUES(1,'Naves')");
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' ORDER BY id LIMIT 1")->fetchColumn();
$ins = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id,address) VALUES('person',?,?,?,?,1,?)");
foreach ([[1,'BIRT','1790',1790,'Le Moulin Haut'],[5,'DEAT','1850',1850,'le moulin haut'],[9,'RESI','2001',2001,'Le Moulin Haut'],[7,'BIRT','12 mars 1850',1850,''],[8,'BIRT','1852',1852,''],[9,'BIRT','1990',1990,''],[3,'MARR','1840',1840,''],[6,'MARR','1845',1845,'']] as $e) { $ins->execute([$e[0],$t($e[1]),$e[2],$e[3],$e[4]]); }
$ev = fn($pid, $tag) => (int) $pdo->query("SELECT id FROM events WHERE person_id=$pid AND event_type_id=".$t($tag))->fetchColumn();
$w = $pdo->prepare("INSERT INTO event_witnesses(event_id,person_id,note) VALUES(?,?,?)");
$w->execute([$ev(7,'BIRT'),5,'parrain']); $w->execute([$ev(8,'BIRT'),5,'parrain']); $w->execute([$ev(9,'BIRT'),5,'parrain']);
$w->execute([$ev(3,'MARR'),2,'témoin']); $w->execute([$ev(6,'MARR'),2,'témoin']);
$pdo->exec("INSERT INTO investigations(id,person_id,title) VALUES(1,1,'Le moulin MAZAUD')");
echo 'ok';`);
    const db = path.join(tmp, 'genealogy.sqlite');
    const q = sql => JSON.parse(spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `$p=new PDO('sqlite:${db}');$r=$p->query(${JSON.stringify(sql)});echo json_encode($r?$r->fetchAll(PDO::FETCH_ASSOC):[]);`], { encoding: 'utf8' }).stdout || '[]');
    const exec = sql => php(`require 'lib/paths.php'; require 'lib/bootstrap.php'; db()->exec(${JSON.stringify(sql)});`); // par l'app (ses fonctions SQL et déclencheurs)
    const tables = () => q("SELECT name FROM sqlite_master WHERE type='table' AND (name LIKE 'board_templates' OR name LIKE 'board_person_snaps' OR name LIKE 'board_common_refused' OR name LIKE 'board_present' OR name LIKE 'board_leads')").map(r => r.name).sort();
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await pw.chromium.launch(), errors = [], outside = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 }, acceptDownloads: true });
        await ctx.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; try { if (!localStorage.getItem('__bpbseed')) { localStorage.setItem('__bpbseed', '1'); localStorage.setItem('genealogie-board-templates', JSON.stringify([{ id: 'old1', name: 'Mon vieux modèle', icon: '🦉', items: [{ id: 'z1', type: 'note', x: 0, y: 0, w: 200, h: 100, text: 'Ancienne note' }], bg: 'grid' }])); } } catch (_) {} });
        const page = await ctx.newPage();
        page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        page.on('request', r => { const u = r.url(); if (!u.startsWith(base) && !/^(data|blob|about):/.test(u) && !/^https:\/\/tile\.openstreetmap\.org\//.test(u)) outside.push(u); });
        const shot = async n => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await page.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        await page.goto(base);
        await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.boardsPlusB && window.LCNDA_EXT?.openBoardById && window.LCNDA_EXT?.boardTemplatesKit, null, { timeout: 60000 });
        const api = (a, qq = {}) => page.evaluate(([x, y]) => window.LCNDA_APP.api(x, y).catch(e => ({ error: e.message })), [a, qq]);
        const post = (a, body) => page.evaluate(([x, b]) => window.LCNDA_APP.api(x, {}, { method: 'POST', body: b }).then(r => r.result ?? r).catch(e => ({ error: e.message })), [a, body]);
        const clearToasts = () => page.evaluate(() => document.querySelectorAll('.toast, .ui-toast').forEach(x => x.remove()));
        const undoClick = async rx => { await sleep(250); const ok = await page.evaluate(src0 => { const re = new RegExp(src0); const b = [...document.querySelectorAll('.toast, .ui-toast')].reverse().filter(x => re.test(x.textContent)).map(x => [...x.querySelectorAll('button')].find(y => /Annuler/.test(y.textContent))).find(Boolean); b?.click(); return !!b; }, rx.source); await sleep(1000); return ok; };
        const noOverflow = async what => { const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: window.innerWidth })); assert.ok(o.sw <= o.w + 1, `${what} ${JSON.stringify(o)}`); };
        const setTheme = async th => { await page.emulateMedia({ colorScheme: th }); await page.evaluate(x => { document.documentElement.dataset.theme = x; }, th); };
        const dlg = 'dialog[open]';
        const pp = k => page.evaluate(x => document.querySelector(`.bpb-presenter [data-pp="${x}"]`)?.click(), k); // (en présentation, le plein écran du navigateur sans écran déplace le tableau)
        const has = async sel => !!(await page.$(sel)); // jamais un objet de Playwright dans un assert (son affichage n’en finit pas)
        const submit = async () => { await page.click(`${dlg} .modal-actions [type=submit]`); await sleep(500); };
        const closeDlgs = () => page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        const C = fn => page.evaluate(`(async () => { const c = window.LCNDA_EXT.boardsInternals.current, B = window.LCNDA_EXT.boardsPlusB; return (${fn})(c, B); })()`);
        const cur = () => page.evaluate(() => JSON.parse(JSON.stringify(window.LCNDA_EXT.boardsInternals.current.v4a.items)));
        const open = async id => {
            await page.evaluate(x => window.LCNDA_EXT.openBoardById(x), id);
            await page.waitForFunction(x => window.LCNDA_EXT.boardsInternals?.current?.isOpen?.() && window.LCNDA_EXT.boardsInternals.current.id === x && window.LCNDA_EXT.boardsInternals.current.plusB, id, { timeout: 20000 });
            await page.waitForFunction(() => document.querySelectorAll('.h-bi-pinfo strong').length >= 1 || !window.LCNDA_EXT.boardsInternals.current.v4a.items.some(i => i.type === 'person'), null, { timeout: 10000 }); await sleep(900);
        };
        const saved = async id => { await sleep(1500); const r = await api('board', { id }); return r.board?.data || r.data || {}; };

        await t('rien n’est écrit tant qu’on ne fait que regarder (les tables viennent au premier enregistrement)', async () => {
            for (const [a, qq] of [['bpb_templates', {}], ['bpb_changes', { board_id: 1 }], ['bpb_present', { board_id: 1 }], ['bpb_leads', { board_id: 1, investigation_id: 1 }], ['bpb_common', { ids: '1,5', crit: 'maison' }], ['bpb_kin', { a: 7, b: 8 }]]) {
                const r = await api(a, qq); assert.ok(!r.error, `${a} ${r.error}`);
            }
            assert.deepEqual(tables(), []);
        });
        await t('4 🧵 la parenté calculée : cousins germains (avec le chemin), beau-frère / belle-sœur, aucune parenté', async () => {
            const k = await api('bpb_kin', { a: 7, b: 8 }); assert.equal(k.how, 'blood'); assert.match(k.label, /cousins germains/); assert.match(k.path, /Luc MAZAUD ← Pierre MAZAUD ← Jean MAZAUD & Marie LACOMBE → Paul MAZAUD → Rose MAZAUD|Jean MAZAUD/);
            const s = await api('bpb_kin', { a: 3, b: 6 }); assert.match(s.label, /frères/);
            const al = await api('bpb_kin', { a: 4, b: 6 }); assert.equal(al.how, 'alliance'); assert.match(al.label, /beau-frère|belle-sœur/);
            const n = await api('bpb_kin', { a: 1, b: 5 }); assert.equal(n.how, 'none'); assert.equal(n.label, '');
        });

        /* ── le tableau de l'enquête ── */
        const items = [
            { id: 'p1', type: 'person', person_id: 1, x: 0, y: 0, w: 220, h: 90, z: 1 }, { id: 'p5', type: 'person', person_id: 5, x: 300, y: 0, w: 220, h: 90, z: 2 },
            { id: 'p7', type: 'person', person_id: 7, x: 0, y: 300, w: 220, h: 90, z: 3 }, { id: 'p8', type: 'person', person_id: 8, x: 300, y: 300, w: 220, h: 90, z: 4 },
            { id: 'p3', type: 'person', person_id: 3, x: 600, y: 300, w: 220, h: 90, z: 5 }, { id: 'p6', type: 'person', person_id: 6, x: 900, y: 300, w: 220, h: 90, z: 6 },
            { id: 'p9', type: 'person', person_id: 9, x: 600, y: 0, w: 220, h: 90, z: 7 },
            { id: 'n1', type: 'note', hyp: 'todo', text: 'Louis VALOMBRE parrain de Luc ?', x: 0, y: 600, w: 220, h: 110, z: 8 },
            { id: 'n2', type: 'note', hyp: 'ok', text: 'Moulin vendu en 1850', x: 300, y: 600, w: 220, h: 110, z: 9 },
            { id: 'ck', type: 'checklist', title: 'À faire', checks: [{ t: 'Demander le registre de Naves', done: false }, { t: 'Déjà fait', done: true }], x: 600, y: 600, w: 260, h: 140, z: 10 },
            { id: 'fp', type: 'frame', title: 'POUR', side: 'pour', x: 1200, y: 0, w: 400, h: 500, z: 0 },
            { id: 'w1', type: 'note', iw: 2, text: 'Même parrain', x: 1250, y: 50, w: 200, h: 100, z: 11 }, { id: 'w2', type: 'note', iw: 3, text: 'Même maison', x: 1250, y: 250, w: 200, h: 100, z: 12 }];
        const steps = [{ id: 's1', name: 'Les parents', x: -40, y: -40, w: 900, h: 200 }, { id: 's2', name: 'Les cousins', x: -40, y: 260, w: 1200, h: 200 }];
        const bid = Number((await post('save_board', { title: 'Le moulin MAZAUD', owner_type: 'investigation', owner_id: 1, data: { items, steps } })).id);
        assert.ok(bid > 0, 'ligne 150');

        await t('🧩 le tableau s’ouvre : boutons « 🔍 Points communs » et « ↗ Verser dans l’enquête », poids ●●○ et total du cadre', async () => {
            await open(bid);
            assert.ok(await page.$('[data-bpb-common]'), 'ligne 154'); assert.ok(await page.$('[data-bpb-verser]'), 'ligne 154');
            assert.equal(await page.$eval('[data-bpb-cmore]', b => getComputedStyle(b).display), 'none', 'le 🧩 seulement en barre compacte');
            assert.equal(await page.textContent('[data-bi="w1"] .bpb-w'), '●●○'); assert.equal(await page.textContent('[data-bi="w2"] .bpb-w'), '●●●');
            assert.match(await page.textContent('[data-bi="fp"] .bpb-total'), /total 5/);
            await page.click('[data-bi="w1"] .bpb-w'); await sleep(300);
            assert.equal((await cur()).find(i => i.id === 'w1').iw, 3); assert.match(await page.textContent('[data-bi="fp"] .bpb-total'), /total 6/);
            assert.equal((await saved(bid)).items.find(i => i.id === 'w1').iw, 3, 'le poids est enregistré');
        });
        await t('4 🧵 fil entre Luc et Rose : la fenêtre propose « cousins germains » (calculé) et le chemin ; le fil le garde', async () => {
            await C('(c, B) => { B.filMenu("p7", "p8", c.v4a.stage, c.plusB.makeFil); }');
            await page.waitForSelector(`${dlg} .bpb-kinbox`);
            const txt = await page.textContent(`${dlg} .bpb-kin`); assert.match(txt, /cousins germains/); assert.match(txt, /calculé dans l’arbre/); assert.match(txt, /Le chemin/);
            assert.ok(await page.$eval(`${dlg} input[name=w][value=kin]`, i => i.checked), 'le mot calculé est proposé en premier');
            assert.doesNotMatch(txt, /#\d|person_id/);
            await submit();
            const l = (await cur()).find(i => i.type === 'line' && i.from === 'p7' && i.to === 'p8');
            assert.ok(l, 'fil tendu'); assert.match(l.text, /cousins germains/); assert.equal(l.kin.calc, true); assert.match(l.kin.path, /MAZAUD/);
            await sleep(400); assert.match(await page.textContent(`[data-bi="${l.id}"]`), /←|→/, 'le chemin est montré sous le fil');
            assert.ok((await saved(bid)).items.find(i => i.id === l.id)?.kin?.calc, 'enregistré');
        });
        await t('4 🧵 fil entre Jean et Louis : « aucune parenté trouvée dans l’arbre », on choisit son mot', async () => {
            await C('(c, B) => { B.filMenu("p1", "p5", c.v4a.stage, c.plusB.makeFil); }');
            await page.waitForSelector(`${dlg} .bpb-kinbox.is-none`);
            assert.match(await page.textContent(`${dlg} .bpb-kinbox`), /Aucune parenté trouvée dans l’arbre/);
            await page.fill(`${dlg} input[name=mine]`, 'voisins'); await submit();
            const l = (await cur()).find(i => i.type === 'line' && i.from === 'p1' && i.to === 'p5'); assert.equal(l?.text, 'voisins'); assert.ok(!l.kin, 'ligne 178');
        });
        await t('5 🔍 points communs : parrain, témoin, maison trouvés ; lieu, date, métier pas cochés ; la vivante jamais fouillée', async () => {
            await page.click('[data-bpb-common]'); await page.waitForSelector('.bpb-common .bpb-find', { timeout: 10000 });
            const checked = await page.$$eval('.bpb-common [data-bpb-crit]', l => l.filter(i => i.checked).map(i => i.dataset.bpbCrit));
            assert.deepEqual(checked, ['temoin', 'parrain', 'maison']);
            const txt = await page.textContent('.bpb-common [data-bpb-cplist]');
            assert.match(txt, /même parrain : Louis VALOMBRE/); assert.match(txt, /même témoin : Marie LACOMBE/); assert.match(txt, /même maison : Le Moulin Haut/i);
            assert.doesNotMatch(txt, /Eva/); assert.doesNotMatch(txt, /#\d/);
            assert.equal(await page.$$eval('.bpb-preview line', l => l.length) > 0, true, 'les pistes en pointillé sur le tableau');
            await shot('bpb-common-1440.png');
        });
        await t('5 ✓ tend le fil (gardé), ✗ ne revient plus (gardé), ↶ le fait revenir', async () => {
            const n0 = (await cur()).filter(i => i.type === 'line').length;
            const iP = await page.$$eval('.bpb-common .bpb-find', l => l.findIndex(a => /même parrain/.test(a.textContent)));
            await page.click(`.bpb-common [data-bpb-yes="${iP}"]`); await sleep(600);
            const lines = (await cur()).filter(i => i.type === 'line' && i.common); assert.equal(lines.length, 2, 'Luc — Rose — Louis : deux fils');
            assert.match(lines[0].text, /même parrain : Louis VALOMBRE/);
            assert.equal((await cur()).filter(i => i.type === 'line').length, n0 + 2);
            assert.match(await page.textContent('.bpb-common [data-bpb-cplist]'), /✓ fait/);
            assert.equal((await saved(bid)).items.filter(i => i.common).length, 2);
            const iM = await page.$$eval('.bpb-common .bpb-find', l => l.findIndex(a => /même maison/.test(a.textContent)));
            await page.click(`.bpb-common [data-bpb-no="${iM}"]`); await sleep(800);
            assert.doesNotMatch(await page.textContent('.bpb-common [data-bpb-cplist]'), /même maison/);
            assert.equal(q(`SELECT count(*) n FROM board_common_refused WHERE board_id=${bid}`)[0].n, 1);
            assert.ok(await undoClick(/1 point commun refusé \(il ne reviendra plus/), 'ligne 203'); await sleep(500);
            assert.equal(q(`SELECT count(*) n FROM board_common_refused WHERE board_id=${bid}`)[0].n, 0);
            assert.match(await page.textContent('.bpb-common [data-bpb-cplist]'), /même maison/);
            await page.click('.bpb-common [data-bpb-crit="metier"]'); await sleep(900);
            assert.match(await page.textContent('.bpb-common [data-bpb-cplist]'), /même métier : meunier/i);
            assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-tableaux-plus-b')).crit), ['temoin', 'parrain', 'maison', 'metier']);
            await page.click('.bpb-common [data-bpb-crit="metier"]'); await sleep(500);
            await page.click('.bpb-common [data-bpb-cpclose]'); assert.equal(await has('.bpb-common'), false); assert.equal(await has('.bpb-preview'), false);
            await clearToasts();
        });
        await t('17 🔔 la fiche de Pierre change dans l’arbre : pastille, en-tête, avant / maintenant ; ⟳ mettre à jour (↶) ; garder comme avant', async () => {
            await sleep(1200); assert.ok(q(`SELECT count(*) n FROM board_person_snaps WHERE board_id=${bid}`)[0].n >= 7, 'les fiches posées sont suivies');
            exec("UPDATE persons SET occupation='meunier', updated_at=CURRENT_TIMESTAMP WHERE id=3");
            await C('(c, B) => B.loadChanges(c)'); await sleep(400);
            assert.ok(await page.$('[data-bi="p3"] .bpb-chgbadge'), 'ligne 217'); assert.equal(await has('[data-bi="p6"] .bpb-chgbadge'), false);
            assert.equal((await page.textContent('[data-bpb-chgall]')).trim(), '🔔 1 fiche a changé');
            await page.click('[data-bi="p3"] .bpb-chgbadge'); await page.waitForSelector('.ui-actmenu');
            await page.click('.ui-actmenu button:has-text("Voir ce qui a changé")'); await page.waitForSelector(`${dlg} .bpb-diff`);
            const diff = await page.textContent(`${dlg} .bpb-diff`); assert.match(diff, /Métier/); assert.match(diff, /laboureur/); assert.match(diff, /meunier/);
            await submit(); await sleep(800);
            assert.equal(await has('[data-bi="p3"] .bpb-chgbadge'), false); assert.ok(await page.$eval('[data-bpb-chgall]', b => b.hidden), 'ligne 223');
            assert.ok(await undoClick(/à jour/), 'ligne 224'); await sleep(500);
            assert.ok(await page.$('[data-bi="p3"] .bpb-chgbadge'), '↶ : la pastille revient');
            await C('(c, B) => B.applyChange(c, B._state.chg.changed.slice(), "mute")'); await sleep(600);
            assert.equal(await has('[data-bi="p3"] .bpb-chgbadge'), false, 'garder comme avant : plus de pastille');
            await C('(c, B) => B.loadChanges(c)'); await sleep(300); assert.equal(await has('[data-bi="p3"] .bpb-chgbadge'), false, 'et rien ne revient');
            await clearToasts();
        });
        await t('14 🎤 notes pour moi et minutes par étape (jamais dans le tableau exporté)', async () => {
            await page.click('[data-bd-present]'); await page.waitForSelector('.h-bd-pop [data-k="bpbnotes"]'); await page.click('.h-bd-pop [data-k="bpbnotes"]');
            await page.waitForSelector(`${dlg} .bpb-notes`);
            await page.fill(`${dlg} [data-bpb-min="s1"]`, '2'); await page.evaluate(() => document.querySelectorAll('dialog[open] .bpb-notes details').forEach(d => { d.open = true; }));
            await page.fill(`${dlg} [data-bpb-notes="s1"]`, 'Parler du moulin de Naves'); await page.fill(`${dlg} [data-bpb-min="s2"]`, '3');
            await submit();
            const r = q(`SELECT step, notes, minutes FROM board_present WHERE board_id=${bid} ORDER BY step`); assert.ok(r.some(x => x.step === 's1' && x.notes === 'Parler du moulin de Naves' && Number(x.minutes) === 2), JSON.stringify(r));
            assert.doesNotMatch(JSON.stringify(await saved(bid)), /Parler du moulin/, 'pas dans le tableau');
        });
        await t('14 ▶ présenter : minuteur dans la barre, 🎤 vue présentateur (étape, suivante, notes), ▶ suivante, fin', async () => {
            await page.click('[data-bd-present]'); await page.waitForSelector('.h-bd-pop [data-k="play"]'); await page.click('.h-bd-pop [data-k="play"]');
            await page.waitForSelector('.h-bd-presentbar [data-bpb-ptimer]'); assert.match(await page.textContent('[data-bpb-ptimer]'), /⏱ 00:0\d \/ 05:00/);
            await page.click('.h-bd-presentbar [data-bpb-presenter]'); await page.waitForSelector('.bpb-presenter .bpb-pv');
            let pv = await page.textContent('.bpb-presenter'); assert.match(pv, /Étape 1 \/ 2/); assert.match(pv, /Les parents/); assert.match(pv, /Suivante : 2 · Les cousins/); assert.match(pv, /Parler du moulin de Naves/);
            await shot('bpb-presenter-1440.png');
            await pp('next'); await sleep(400);
            pv = await page.textContent('.bpb-presenter'); assert.match(pv, /Étape 2 \/ 2/); assert.match(pv, /C’était la dernière étape/); assert.match(pv, /Pas de note pour cette étape/);
            assert.match(await page.textContent('.h-bd-presentbar'), /2 \/ 2/);
            await pp('pause'); await sleep(200); assert.match(await page.textContent('.bpb-presenter [data-pp="pause"]'), /Reprendre/);
            await pp('end'); await sleep(400);
            assert.equal(await has('.h-bd-presentbar'), false); assert.equal(await has('.bpb-presenter'), false);
        });
        await t('15 🎞 une diapo par étape vers la Présentation (titre + 2 images rangées dans les médias, notes reprises)', async () => {
            assert.ok(await C('(c, B) => B.exportMenuRows().some(r => r[0] === "bpbslides")'), 'ligne 254');
            const res = await C(`async (c, B) => { const ext = window.LCNDA_EXT, real = ext.keynoteFromSlideshow; let got = null; ext.keynoteFromSlideshow = async (s, n) => { got = {s, n}; };
                try { const n = await B.sendSlides(c, c.plusB.steps(), {first: true, notes: true}); return {n, got}; } finally { ext.keynoteFromSlideshow = real; } }`);
            assert.equal(res.n, 3); assert.equal(res.got.n, 'Le moulin MAZAUD');
            assert.equal(res.got.s.slides[0].type, 'title'); assert.deepEqual(res.got.s.slides.slice(1).map(s => s.type), ['photo', 'photo']);
            assert.match(res.got.s.slides[1].text, /1 · Les parents/); assert.equal(res.got.s.slides[1].notes, 'Parler du moulin de Naves');
            for (const s of res.got.s.slides.slice(1)) assert.ok(fs.existsSync(path.join(media, s.filename)) || q(`SELECT count(*) n FROM media WHERE filename='${s.filename.replace(/'/g, "''")}'`)[0].n === 1, s.filename);
            await clearToasts();
        });
        await t('16 ↗ verser dans l’enquête : la ❓ devient une piste, la ☐ un « à faire » ; jamais deux fois ; ↶ ; ↗ ramène au tableau', async () => {
            await page.click('[data-bpb-verser]'); await page.waitForSelector(`${dlg} .bpb-verser`);
            const txt = await page.textContent(`${dlg} .bpb-verser`); assert.match(txt, /Louis VALOMBRE parrain de Luc \?/); assert.match(txt, /Demander le registre de Naves/); assert.doesNotMatch(txt, /Déjà fait/);
            assert.ok(await page.$eval(`${dlg} [data-bpb-hyp="ok"]`, l => l.hidden), 'la ✅ cachée tant qu’on ne coche pas « les verser aussi »');
            await submit();
            let its = q('SELECT kind, title, notes, status FROM investigation_items WHERE investigation_id=1 ORDER BY id');
            assert.deepEqual(its.map(i => [i.kind, i.title, i.status]), [['lead', 'Louis VALOMBRE parrain de Luc ?', 'to_explore'], ['note', '☐ Demander le registre de Naves', 'to_explore']]);
            assert.match(its[0].notes, new RegExp(`#enquetes/tableaux/${bid}/n1`));
            assert.match(await C('(c, B) => B.leadLink({notes: ' + JSON.stringify(its[0].notes) + '})'), new RegExp(`href="#enquetes/tableaux/${bid}/n1"`));
            assert.ok(await page.evaluate(() => !window.LCNDA_EXT.connexions || !!window.LCNDA_EXT.connexions.linksHtml?._bpb), 'les liens des pistes montrent ↗');
            await page.click('[data-bpb-verser]'); await page.waitForSelector(`${dlg} .bpb-verser`);
            assert.match(await page.textContent(`${dlg} .bpb-verser`), /déjà versée/); assert.equal(await page.$$eval(`${dlg} [data-bpb-v]:not(:disabled):checked`, l => l.length), 0);
            await submit(); await closeDlgs();
            assert.equal(q('SELECT count(*) n FROM investigation_items WHERE investigation_id=1')[0].n, 2, 'rien deux fois');
            await clearToasts();
            await page.click('[data-bpb-verser]'); await page.waitForSelector(`${dlg} .bpb-verser`); await closeDlgs();
            // ↶ du premier versement
            exec('DELETE FROM board_leads'); exec('DELETE FROM investigation_items');
            await page.click('[data-bpb-verser]'); await page.waitForSelector(`${dlg} .bpb-verser`); await submit();
            assert.equal(q('SELECT count(*) n FROM investigation_items')[0].n, 2);
            assert.ok(await undoClick(/versés dans l’enquête/), 'ligne 283'); assert.equal(q('SELECT count(*) n FROM investigation_items')[0].n, 0, '↶ retire les deux');
            await clearToasts();
        });
        await t('12-13 « Nouveau tableau » : 13 modèles fournis (8 nouveaux), « Mes modèles » repris du réglage (le réglage reste)', async () => {
            await page.evaluate(() => window.LCNDA_EXT.newBoard({})); await page.waitForSelector(`${dlg} .bpb-tpls`);
            const n = await page.$$eval(`${dlg} .bpb-tpls:not([data-bd-mytpl]) .h-bd-tpl`, l => l.length); assert.equal(n, 13);
            assert.equal(await page.$$eval(`${dlg} .bpb-new`, l => l.length), 8);
            assert.match(await page.textContent(`${dlg} [data-bd-mytpl]`), /Mon vieux modèle/);
            assert.deepEqual(q("SELECT name, legacy_id FROM board_templates WHERE kind='mine'"), [{ name: 'Mon vieux modèle', legacy_id: 'old1' }]);
            assert.match(await page.evaluate(() => localStorage.getItem('genealogie-board-templates')), /old1/, 'le réglage est gardé');
            await page.check(`${dlg} input[name=tpl][value="cousins"]`); assert.ok(!(await page.$eval(`${dlg} [data-bpb-ask]`, d => d.hidden)), 'la personne est demandée');
            await page.check(`${dlg} input[name=tpl][value="hyp"]`); assert.ok(await page.$eval(`${dlg} [data-bpb-ask]`, d => d.hidden), 'ligne 294');
            await page.fill(`${dlg} input[name=title]`, 'Qui est le père de Luc ?'); await submit();
            await page.waitForFunction(() => window.LCNDA_EXT.boardsInternals.current?.plusB?.title?.() === 'Qui est le père de Luc ?', null, { timeout: 20000 }); await sleep(800);
            const it = await cur(); assert.deepEqual(it.filter(i => i.type === 'frame').map(f => f.side).sort(), ['contre', 'pour']);
            assert.ok(it.some(i => i.iw), 'des indices avec poids'); assert.ok(await page.$('.bpb-total'), 'ligne 298');
            await shot('bpb-hyp-1440.png');
        });
        await t('12 les générateurs : frise d’une vie, cousins, homonymes avec de vraies fiches ; sans fiche : cases « à choisir »', async () => {
            const r = await page.evaluate(async () => { const B = window.LCNDA_EXT.boardsPlusB, H = window.LCNDA_EXT.boardTemplatesKit; const pd = id => H.personData(id, true);
                const out = {};
                for (const k of ['life', 'cousins', 'hyp', 'photo', 'migr', 'plan', 'homonyms', 'puzzle']) out[k] = (await B.GEN[k]([], H)).items;
                out.cousins1 = (await B.GEN.cousins([await pd(1)], H)).items; out.life1 = (await B.GEN.life([await pd(7)], H)).items; out.hom = (await B.GEN.homonyms([await pd(7), await pd(8)], H)).items;
                return out; });
            for (const k of ['life', 'cousins', 'hyp', 'photo', 'migr', 'plan', 'homonyms', 'puzzle']) assert.ok(r[k].length >= 2, k);
            assert.ok(r.life.some(i => i.ph === 'person'), 'sans personne : 👤 à choisir');
            { const ids = r.cousins1.filter(i => i.type === 'person').map(i => i.person_id); assert.ok(ids.includes(7) && ids.includes(8) && ids.includes(2), 'Jean et Marie, leurs enfants, Luc et Rose (cousins germains) posés'); }
            assert.ok(r.life1.some(i => i.type === 'timeline' && i.person_id === 7), 'ligne 310');
            const tb = r.hom.find(i => i.type === 'table'); assert.ok(tb && /Luc MAZAUD/.test(JSON.stringify(tb.cells)) && /Rose MAZAUD/.test(JSON.stringify(tb.cells)), 'ligne 311');
            const texts = JSON.stringify(Object.values(r).flat().map(i => [i.text, i.title, i.cells]));  assert.doesNotMatch(texts, /#\d|Personne #|person_id/);
        });
        await t('13 ⚙️ le gestionnaire : cacher (↶), dupliquer, supprimer (↶), exporter / importer .lcnda-modele-tableau.json', async () => {
            await page.evaluate(() => window.LCNDA_EXT.boardsPlusB.manager()); await page.waitForSelector(`${dlg} .bpb-mrow`);
            assert.equal(await page.$$eval(`${dlg} .bpb-mrow`, l => l.length), 14);
            await page.click(`${dlg} [data-bpb-m="hide"][data-t="life"]`); await sleep(700);
            assert.equal(q("SELECT hidden FROM board_templates WHERE tkey='life'")[0].hidden, 1); assert.ok(await page.$(`${dlg} .bpb-mrow.is-hidden [data-t="life"]`), 'ligne 318');
            assert.ok(await undoClick(/caché/), 'ligne 319'); assert.equal(q("SELECT hidden FROM board_templates WHERE tkey='life'")[0].hidden, 0);
            const mine = q("SELECT tkey FROM board_templates WHERE kind='mine'")[0].tkey;
            await page.click(`${dlg} [data-bpb-m="dup"][data-t="${mine}"]`); await sleep(700);
            assert.equal(q("SELECT count(*) n FROM board_templates WHERE kind='mine' AND deleted=0")[0].n, 2);
            const dup = q("SELECT tkey FROM board_templates WHERE kind='mine' AND name LIKE '%(copie)%'")[0].tkey;
            await page.click(`${dlg} [data-bpb-m="del"][data-t="${dup}"]`); await sleep(700);
            assert.equal(q(`SELECT deleted FROM board_templates WHERE tkey='${dup}'`)[0].deleted, 1); assert.equal(await has(`${dlg} [data-t="${dup}"]`), false);
            assert.ok(await undoClick(/supprimé/), 'ligne 326'); assert.equal(q(`SELECT deleted FROM board_templates WHERE tkey='${dup}'`)[0].deleted, 0);
            const [dl] = await Promise.all([page.waitForEvent('download'), page.click(`${dlg} [data-bpb-m="export"][data-t="${mine}"]`)]);
            assert.match(dl.suggestedFilename(), /\.lcnda-modele-tableau\.json$/);
            const file = path.join(tmp, 'm.lcnda-modele-tableau.json'); await dl.saveAs(file); const j = JSON.parse(fs.readFileSync(file, 'utf8'));
            assert.equal(j.format, 'lcnda-modele-tableau'); assert.equal(j.data.items[0].text, 'Ancienne note');
            j.name = 'Modèle venu d’ailleurs'; j.data.items.push({ id: 'pp', type: 'person', person_id: 1, x: 0, y: 0, w: 10, h: 10 }); fs.writeFileSync(file, JSON.stringify(j));
            await page.setInputFiles(`${dlg} [data-bpb-file]`, file); await sleep(1000);
            assert.match(await page.textContent(`${dlg} [data-bpb-mlist]`), /Modèle venu d’ailleurs/);
            const anon = await C('(c, B) => B.anonymize({items: [{id: "a", type: "person", person_id: 3, x: 0, y: 0, w: 1, h: 1}, {id: "b", type: "media", media_id: 2, x: 0, y: 0, w: 1, h: 1}]})');
            assert.deepEqual(anon.items.map(i => [i.type, i.ph, i.person_id, i.media_id]), [['note', 'person', undefined, undefined], ['note', 'media', undefined, undefined]]);
            await page.fill(`${dlg} [data-bpb-q]`, 'homonym'); await sleep(200); assert.equal(await page.$$eval(`${dlg} .bpb-mrow`, l => l.length), 1);
            await shot('bpb-manager-1440.png');
            await closeDlgs(); await clearToasts();
        });
        await t('13 ✎ modifier un modèle fourni : mode modèle, 💾 « modifié », ↺ remis comme à l’origine (↶)', async () => {
            await page.evaluate(() => window.LCNDA_EXT.boardsPlusB.manager()); await page.waitForSelector(`${dlg} .bpb-mrow`);
            await page.click(`${dlg} [data-bpb-m="edit"][data-t="plan"]`);
            await page.waitForSelector('.bpb-tplbar', { timeout: 20000 }); assert.match(await page.textContent('.bpb-tplbar'), /Mode modèle : « Plan de recherche »/);
            const tb = await page.evaluate(() => window.LCNDA_EXT.boardsInternals.current.id);
            await C('(c) => { const V = c.v4a; V.items.push({id: V.uid(), type: "note", text: "Note ajoutée au modèle", x: 2000, y: 0, w: 200, h: 100, z: V.topZ() + 1}); V.render(); V.commit(); }');
            await page.click('.bpb-tplbar [data-bpb-tsave]'); await sleep(1500);
            assert.match(q("SELECT data_json FROM board_templates WHERE tkey='plan'")[0].data_json, /Note ajoutée au modèle/);
            assert.equal(q(`SELECT count(*) n FROM boards WHERE id=${tb}`)[0].n, 0, 'le tableau de travail est retiré');
            await page.evaluate(() => window.LCNDA_EXT.boardsPlusB.manager()); await page.waitForSelector(`${dlg} .bpb-mrow`);
            assert.match(await page.textContent(`${dlg} .bpb-mrow:has([data-t="plan"])`), /modifié/);
            await page.click(`${dlg} [data-bpb-m="reset"][data-t="plan"]`); await sleep(700);
            assert.equal(q("SELECT data_json FROM board_templates WHERE tkey='plan'")[0].data_json, '');
            assert.ok(await undoClick(/remis comme à l’origine/), 'ligne 353'); assert.match(q("SELECT data_json FROM board_templates WHERE tkey='plan'")[0].data_json, /Note ajoutée/);
            await closeDlgs(); await clearToasts();
        });
        await t('390 px clair et sombre : points communs, vue présentateur, gestionnaire ne débordent pas', async () => {
            await open(bid); await page.setViewportSize({ width: 390, height: 844 });
            for (const th of ['light', 'dark']) {
                await setTheme(th); await sleep(200);
                assert.ok(await page.$eval('[data-bpb-cmore]', b => getComputedStyle(b).display !== 'none'), 'le 🧩 de la barre compacte'); await page.click('[data-bpb-cmore]'); await page.waitForSelector('.ui-actmenu'); await page.click('.ui-actmenu button:has-text("Points communs")'); await page.waitForSelector('.bpb-common .bpb-find', { timeout: 10000 });
                const o = await page.$eval('.bpb-common', d => { const r = d.getBoundingClientRect(); return { l: r.left, r: r.right, sw: d.scrollWidth, cw: d.clientWidth }; }); assert.ok(o.l >= -1 && o.r <= 391 && o.sw <= o.cw + 1, `${th} ${JSON.stringify(o)}`);
                await noOverflow(`points communs ${th}`); await shot(`bpb-common-390-${th}.png`); await page.click('.bpb-common [data-bpb-cpclose]');
                await page.evaluate(() => window.LCNDA_EXT.boardsPlusB.manager()); await page.waitForSelector(`${dlg} .bpb-mrow`);
                const m = await page.$eval(dlg, d => ({ r: d.getBoundingClientRect().right, sw: d.querySelector('.bpb-mgr').scrollWidth, cw: d.querySelector('.bpb-mgr').clientWidth })); assert.ok(m.r <= 391 && m.sw <= m.cw + 1, `gestionnaire ${th} ${JSON.stringify(m)}`);
                await shot(`bpb-manager-390-${th}.png`); await closeDlgs();
                await C('(c, B) => { const bar = document.createElement("div"); bar.dataset.bpbTestbar = "1"; c.v4a.stage.appendChild(bar); B.presentStart({list: c.plusB.steps(), getN: () => 0, go: () => {}, end: () => B.presentEnd(), bar}); B.presentShow(bar, 0); bar.querySelector("[data-bpb-presenter]").click(); }');
                await page.waitForSelector('.bpb-presenter'); const p = await page.$eval('.bpb-presenter', d => ({ r: d.getBoundingClientRect().right, sw: d.scrollWidth, cw: d.clientWidth })); assert.ok(p.r <= 391 && p.sw <= p.cw + 1, `présentateur ${th} ${JSON.stringify(p)}`);
                await shot(`bpb-presenter-390-${th}.png`); await C('(c, B) => { B.presentEnd(); c.v4a.stage.querySelectorAll("[data-bpb-testbar]").forEach(x => x.remove()); }');
            }
            await page.setViewportSize({ width: 1440, height: 950 }); await setTheme('light');
        });
        await t('🔒 consultation (kiosque) : pas de bouton d’écriture, rien ne change ; le serveur refuse les écritures', async () => {
            const before = JSON.stringify(await cur());
            await page.evaluate(() => document.body.classList.add('is-kiosk')); await open(bid);
            assert.equal(await has('[data-bpb-common]'), false); assert.equal(await has('[data-bpb-verser]'), false);
            assert.ok(await page.$eval('[data-bi="w1"] .bpb-w', b => b.disabled), 'ligne 376'); await page.click('[data-bi="w1"] .bpb-w', { force: true }).catch(() => {});
            await C('(c, B) => B.applyChange(c, [{item: "p3"}], "update")'); await sleep(300);
            assert.equal(JSON.stringify(await cur()), before);
            assert.equal(await has('.bpb-kinpath'), false, 'pas de chemin (noms) en consultation');
            await page.evaluate(() => window.LCNDA_EXT.boardsPlusB.manager()); await page.waitForSelector(`${dlg} .bpb-mrow`);
            assert.equal(await has(`${dlg} [data-bpb-m]`), false); assert.equal(await has(`${dlg} [data-bpb-create]`), false); await closeDlgs();
            await page.evaluate(() => document.body.classList.remove('is-kiosk')); await clearToasts();
            fs.writeFileSync(path.join(tmp, 'consultation.json'), JSON.stringify({ hash: 'x', since: '2026-01-01' }));
            try {
                const w = await post('bpb_tpl_save', { tkey: 'life', hidden: true }); assert.ok(w.error, 'écriture refusée');
                assert.equal(q("SELECT hidden FROM board_templates WHERE tkey='life'")[0].hidden, 0);
                const cm = await api('bpb_common', { board_id: bid, ids: '1,5,7,8', crit: 'parrain,maison' }); assert.deepEqual(cm.findings || [], []);
                const k = await api('bpb_kin', { a: 7, b: 9 }); assert.doesNotMatch(JSON.stringify(k), /Eva/, 'une vivante jamais nommée en consultation');
            } finally { fs.rmSync(path.join(tmp, 'consultation.json'), { force: true }); }
        });
        await t('rien n’est parti vers Internet', () => assert.deepEqual(outside, []));
        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); srv.kill(); try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} }
    finish();
})().catch(e => { console.error(e); process.exit(1); });
function finish() { console.log(`${failed ? '✗' : '✓'} tableaux, la suite B : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
