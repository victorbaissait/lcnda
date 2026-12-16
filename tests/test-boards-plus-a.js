'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ➕ Tableaux, la suite A :   node tests/test-boards-plus-a.js     (SHOTS=dossier pour garder des captures)
 *  (maquette docs/design/tableaux-plus.html, cartes 1-3, 6-11, 18-22 ; heritage-boards-plus-a.js, lib/boards_plus_a.php)
 *  Sans navigateur : fichiers, balises, réglage enregistré, textes traduits, rien vers Internet, PHP valide.
 *  Navigateur : gestes au doigt (pincer, appui long, double tape, ↶ à deux doigts), stylet (pression), barre du téléphone,
 *  📚 PDF en pages, 🧱 affiche, ✒️ SVG, 🛡 vivants masqués, 🔎 recherche dans le contenu, ⏷ filtres, ⏱ séance, 💬 prénom,
 *  ⏯ rejeu (90 jours, par minute ; un GET n'écrit jamais), 🎯 focus, 📐 mise en page ; consultation : rien ne change ;
 *  1440 et 390 px, clair et sombre, sans débordement ; aucune erreur JS ; aucune requête au-dehors.
 *  Noms inventés seulement (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const appRoot = path.resolve(__dirname, '..');
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
let failed = 0, count = 0;
const t = async (name, fn) => { try { await Promise.race([fn(), new Promise((_, rej) => setTimeout(() => rej(new Error('plus de 120 s')), 120000).unref())]); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let okN = 0; const ok = (v, m) => { okN++; assert.ok(!!v, m || `vérification n° ${okN} non tenue`); }; // un message toujours donné (sans lui, node relit la ligne source)

(async () => {
    /* ═════════ 1. sans navigateur ═════════ */
    await t('fichiers : balises dans index.php (?v), réglage « genealogie-tableaux-plus-a » permis des deux côtés, PHP valide', () => {
        const idx = src('index.php');
        assert.match(idx, /<script src="assets\/js\/heritage-boards-plus-a\.js\?v=\d+" defer><\/script>/);
        assert.match(idx, /<link rel="stylesheet" href="assets\/css\/boards-plus-a\.css\?v=\d+">/);
        ok(idx.indexOf('heritage-boards.js?v=') < idx.indexOf('heritage-boards-plus-a.js'), 'après heritage-boards.js');
        assert.match(src('assets/js/app.js'), /'genealogie-tableaux-plus-a'/); assert.match(src('api.php'), /'genealogie-tableaux-plus-a'/);
        const js = src('assets/js/heritage-boards-plus-a.js');
        assert.doesNotMatch(js, /https?:\/\/(?!www\.w3\.org)/, 'aucune adresse au-dehors');
        assert.doesNotMatch(js, /\b(confirm|prompt|alert)\(/, 'ni confirm, ni prompt, ni alert');
        assert.doesNotMatch(js, /Personne #|fiche n°/);
        const ls = [...js.matchAll(/localStorage\.(?:get|set)Item\(([^,)]+)/g)].map(m => m[1]); ok(ls.every(k => k.trim() === 'KEY'), ls.join());
        assert.match(js, /const KEY = 'genealogie-tableaux-plus-a'/);
        const php = findPhp([devBundledPhp()]);
        if (php) for (const f of ['lib/boards_plus_a.php', 'lib/boards.php', 'api.php']) { const r = spawnSync(php, ['-l', f], { cwd: appRoot, encoding: 'utf8' }); assert.equal(r.status, 0, r.stdout + r.stderr); }
        const lib = src('lib/boards_plus_a.php'); assert.match(lib, /BPA_HISTORY_DAYS', 90\)|BPA_HISTORY_DAYS = 90/);
    });
    await t('textes : boards-plus-a.tsv en 8 langues, chaque texte de l’écran a sa ligne', () => {
        const tsv = src('assets/i18n/src/boards-plus-a.tsv').split('\n').filter(Boolean);
        assert.equal(tsv[0], 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        const rows = tsv.slice(1).filter(l => !l.startsWith('#')); ok(rows.length > 100);
        for (const r of rows) assert.equal(r.split(' ¦ ').length, 8, r);
        const all = new Set(); for (const f of fs.readdirSync(path.join(appRoot, 'assets/i18n/src'))) if (f.endsWith('.tsv')) src('assets/i18n/src/' + f).split('\n').forEach(l => all.add(l.split(' ¦ ')[0]));
        const js = src('assets/js/heritage-boards-plus-a.js'), miss = [...js.matchAll(/i18n\('((?:\\.|[^'])*)'/g)].map(m => m[1].replace(/\\(.)/g, '$1')).filter(s => !all.has(s));
        assert.deepEqual(miss, []);
    });

    /* ═════════ 2. navigateur ═════════ */
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-bpa-')); const media = path.join(tmp, 'media'); fs.mkdirSync(media);
    const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: media, GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1' };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null; require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_private) VALUES(1,'Jean','MAZAUD','male','deceased',0),(2,'Marie','LACOMBE','female','deceased',0),(3,'Lise','VALOMBRE','female','living',0),(4,'Anne','DURAND','female','deceased',1)");
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' ORDER BY id LIMIT 1")->fetchColumn();
$ins = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES('person',?,?,?,?)");
foreach ([[1,'BIRT','1801',1801],[2,'BIRT','1805',1805],[3,'BIRT','1990',1990],[4,'BIRT','1838',1838]] as $e) { $ins->execute([$e[0],$t($e[1]),$e[2],$e[3]]); }
echo 'ok';`);
    const db = path.join(tmp, 'genealogy.sqlite');
    const q = sql => JSON.parse(spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `$p=new PDO('sqlite:${db}');echo json_encode($p->query(${JSON.stringify(sql)})->fetchAll(PDO::FETCH_ASSOC));`], { encoding: 'utf8' }).stdout || '[]');
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await pw.chromium.launch(), errors = [], outside = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 }, acceptDownloads: true });
        await ctx.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
        const page = await ctx.newPage();
        page.on('pageerror', e => { if (errors.length < 30) { errors.push(e.message + ' ' + String(e.stack || '').split('\n').slice(1, 3).join(' ')); } }); page.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        page.on('request', r => { const u = r.url(); if (!u.startsWith(base) && !/^(data|blob):/.test(u) && !/^https:\/\/tile\.openstreetmap\.org\//.test(u)) outside.push(u); }); // le fond de carte de l’app (déjà là, hors tableaux) mis à part
        const shot = async n => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await page.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        await page.goto(base);
        await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.boardsPlusA && window.LCNDA_EXT?.openBoardById, null, { timeout: 60000 });
        const api = (a, qq = {}) => page.evaluate(([x, y]) => window.LCNDA_APP.api(x, y).catch(e => ({ error: e.message })), [a, qq]);
        const post = (a, body) => page.evaluate(([x, b]) => window.LCNDA_APP.api(x, {}, { method: 'POST', body: b }).then(r => r.result ?? r).catch(e => ({ error: e.message })), [a, body]);
        const clearToasts = () => page.evaluate(() => document.querySelectorAll('.toast, .ui-toast').forEach(x => x.remove()));
        const undoClick = async rx => { await sleep(200); const ok = await page.evaluate(src0 => { const re = new RegExp(src0); const b = [...document.querySelectorAll('.toast, .ui-toast')].reverse().filter(x => re.test(x.textContent)).map(x => [...x.querySelectorAll('button')].find(y => /Annuler/.test(y.textContent))).find(Boolean); b?.click(); return !!b; }, rx.source); await sleep(800); return ok; };
        const noOverflow = async what => { const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: window.innerWidth, wide: document.documentElement.scrollWidth > window.innerWidth + 1 ? [...document.querySelectorAll('body *')].filter(e => { if (!(e.getBoundingClientRect().right > window.innerWidth + 1 && e.getBoundingClientRect().width > 0 && getComputedStyle(e).position !== 'fixed')) return false; for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).overflowX !== 'visible') return false; return true; }).slice(0, 8).map(e => e.tagName + '.' + String(e.className).slice(0, 40) + ':' + Math.round(e.getBoundingClientRect().right)) : [], chain: (() => { let e = [...document.querySelectorAll('body *')].find(x => x.getBoundingClientRect().right > window.innerWidth + 1 && getComputedStyle(x).position !== 'fixed'), out = []; while (e && out.length < 8) { out.push(e.tagName + '.' + String(e.className).slice(0, 30) + ' w' + Math.round(e.getBoundingClientRect().width) + ' ' + getComputedStyle(e).overflowX + ' ' + getComputedStyle(e).display); e = e.parentElement; } return out; })() })); ok(o.sw <= o.w + 1, `${what} ${JSON.stringify(o)}`); };
        const setTheme = async th => { await page.emulateMedia({ colorScheme: th }); await page.evaluate(x => { document.documentElement.dataset.theme = x; }, th); };
        const tables = () => q("SELECT name FROM sqlite_master WHERE name='board_history'").length;

        const ITEMS = [
            { id: 'f1', type: 'frame', title: 'Côté MAZAUD', x: 0, y: 0, w: 700, h: 420, z: 0 },
            { id: 'pj', type: 'person', person_id: 1, x: 40, y: 80, w: 220, h: 90, z: 1, stamp: 'proved' },
            { id: 'pm', type: 'person', person_id: 2, x: 360, y: 80, w: 220, h: 90, z: 2 },
            { id: 'n1', type: 'note', x: 40, y: 240, w: 220, h: 120, z: 3, text: 'Acte LACOMBE à chercher', cmt: [{ id: 'c1', w: 'Piste', t: 'aux archives de Tulle', done: false, at: '2026-01-01' }] },
            { id: 'f2', type: 'frame', title: 'Côté VALOMBRE', x: 900, y: 0, w: 700, h: 420, z: 0 },
            { id: 'pl', type: 'person', person_id: 3, x: 940, y: 80, w: 220, h: 90, z: 5 },
            { id: 'pd', type: 'person', person_id: 4, x: 1240, y: 80, w: 220, h: 90, z: 6 },
            { id: 'n2', type: 'note', x: 940, y: 240, w: 220, h: 120, z: 7, text: 'Recensement 1906', hyp: 'todo' },
            { id: 'd1', type: 'draw', brush: 'pen', color: '#111111', sw: 4, points: [[0, 0], [40, 10], [80, 30], [120, 20]], pw: [0.5, 1.2, 2.5, 0.8], x: 300, y: 300, w: 120, h: 30, vw: 120, vh: 30, z: 8 }];
        const bid = Number((await post('save_board', { title: 'Famille MAZAUD', data: { items: ITEMS, steps: [{ id: 's1', name: 'Les MAZAUD', x: 0, y: 0, w: 700, h: 420 }, { id: 's2', name: 'Les VALOMBRE', x: 900, y: 0, w: 700, h: 420 }] } })).id);
        const board = async () => { const r = await api('board', { id: bid }); return (r.board || r).data?.items || []; };
        const cur = () => page.evaluate(() => JSON.parse(JSON.stringify(window.LCNDA_EXT.boardsInternals.current.v4a.items)));
        const C = fn => page.evaluate(`(async () => { const c = window.LCNDA_EXT.boardsInternals.current, X = window.LCNDA_EXT.boardsPlusA; return (${fn})(c, X); })()`);

        await t('⏯ 20 un GET de l’historique n’écrit rien (pas de table créée) ; ✒️ « pw » et 💬 « by » gardés par le serveur', async () => {
            const h = await api('boards_plus_a', { op: 'history', id: bid }); assert.equal(h.base, null); assert.equal(tables(), 0, 'GET : aucune table');
            const s = await api('boards_plus_a', { op: 'search', q: 'lacombe' }); ok(!s.error, s.error); assert.equal(tables(), 0);
            const it = await board(); assert.deepEqual(it.find(i => i.id === 'd1').pw, [0.5, 1.2, 2.5, 0.8]);
            const items2 = ITEMS.map(i => (i.id === 'n1' ? { ...i, cmt: [{ ...i.cmt[0], by: 'Lise<script>' }] } : i));
            await post('save_board', { id: bid, title: 'Famille MAZAUD', data: { items: items2, steps: [{ id: 's1', name: 'Les MAZAUD', x: 0, y: 0, w: 700, h: 420 }, { id: 's2', name: 'Les VALOMBRE', x: 900, y: 0, w: 700, h: 420 }] } });
            const by = (await board()).find(i => i.id === 'n1').cmt[0].by; ok(by && !/</.test(by) && /^Lise/.test(by), by);
            assert.equal(tables(), 1, 'le premier changement enregistré crée l’historique');
            const h2 = await api('boards_plus_a', { op: 'history', id: bid }); ok(h2.base && h2.steps.length === 1 && h2.days === 90, JSON.stringify(h2).slice(0, 200));
            const bad = await post('save_board', { id: bid, title: 'Famille MAZAUD', data: { items: [{ ...ITEMS[8], pw: ['x', 99, -3, 1, 1, 1, 1] }, ...items2.slice(0, 8)], steps: [] } });
            const pw2 = (await board()).find(i => i.id === 'd1').pw; ok(!pw2 || (pw2.length <= 4 && pw2.every(v => v >= 0.05 && v <= 5)), JSON.stringify(pw2));
            await post('save_board', { id: bid, title: 'Famille MAZAUD', data: { items: items2, steps: [{ id: 's1', name: 'Les MAZAUD', x: 0, y: 0, w: 700, h: 420 }, { id: 's2', name: 'Les VALOMBRE', x: 900, y: 0, w: 700, h: 420 }] } });
            ok(!bad.error);
        });
        await t('🔎 10 chercher dans tout le contenu : par tableau, avec ce qui est trouvé (note, commentaire, cadre, fiche)', async () => {
            const r = await api('boards_plus_a', { op: 'search', q: 'tulle' }); assert.equal(r.hits.length, 1); assert.equal(r.hits[0].found[0].kind, 'comment');
            const r2 = await api('boards_plus_a', { op: 'search', q: 'VALOMBRE' }); const kinds = r2.hits[0].found.map(f => f.kind).sort(); ok(kinds.includes('frame') && kinds.includes('person'), kinds.join());
            assert.doesNotMatch(JSON.stringify(r2), /#\d|person_id/);
            const r3 = await api('boards_plus_a', { op: 'search', q: 'a' }); assert.equal(r3.hits.length, 0, 'un mot trop court');
        });

        await t('🧩 le tableau s’ouvre : ⏷ filtre, ⏯ rejouer, ⏱ minuteur réglable ; aucune requête au-dehors', async () => {
            await page.evaluate(id => window.LCNDA_EXT.openBoardById(id), bid); await page.waitForSelector('.h-board-stage', { timeout: 20000 });
            await page.waitForFunction(x => window.LCNDA_EXT.boardsInternals?.current?.isOpen?.() && window.LCNDA_EXT.boardsInternals.current.id === x, bid, { timeout: 20000 }); await sleep(900);
            ok(await page.locator('.ed-status [data-bpa-filter]').count() && await page.locator('.ed-status [data-bpa-replay]').count(), '⏷ et ⏯ dans la barre du bas');
            assert.match(await page.textContent('[data-bd-timer]'), /25:00/);
            ok(await page.$('[data-bi="d1"] svg g[fill] path'), 'le trait à pression est dessiné à épaisseur variable');
            await shot('bpa-1440.png');
        });
        await t('✒️ 2 la pression du stylet : un trait au stylet garde une épaisseur par point ; « Pression : douce » par défaut', async () => {
            await C('(c) => c.plusA.setTool("pen")'); await sleep(200);
            assert.match(await page.textContent('[data-bd-opts]'), /Pression : douce/);
            const pos = await C('(c) => { const r = c.v4a.stage.getBoundingClientRect(); for (let y = r.top + 60; y < r.bottom - 80; y += 30) for (let x = r.left + 60; x < r.right - 220; x += 30) { const ok = [0, 50, 100, 150].every(d => { const el = document.elementFromPoint(x + d, y); return el && c.v4a.stage.contains(el) && !el.closest("[data-bi], button, .h-bd-minimap"); }); if (ok) return {x, y}; } return null; }');
            const cdp = await ctx.newCDPSession(page); const n0 = (await cur()).length; await page.evaluate(() => { window.__pe = []; document.addEventListener('pointerdown', e => window.__pe.push([e.pointerType, e.pressure, e.target.className && String(e.target.className).slice(0, 30)]), true); });
            const send = (type, x, y, force) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen', force });
            await send('mousePressed', pos.x, pos.y, 0.1);
            for (let i = 1; i <= 12; i++) await send('mouseMoved', pos.x + i * 12, pos.y + Math.sin(i) * 10, i < 6 ? 0.15 : 0.95);
            await send('mouseReleased', pos.x + 150, pos.y, 0.9); await sleep(400);
            const items = await cur(); assert.equal(items.length, n0 + 1, JSON.stringify(await page.evaluate(() => window.__pe))); const d = items[items.length - 1];
            assert.equal(d.type, 'draw'); ok(Array.isArray(d.pw) && d.pw.length >= 2, JSON.stringify(d.pw)); ok(Math.max(...d.pw) - Math.min(...d.pw) > 0.4, JSON.stringify(d.pw));
            await page.keyboard.press('Control+z'); await sleep(300); assert.equal((await cur()).length, n0);
            await cdp.detach(); await C('(c) => c.plusA.setTool("select")');
        });
        await t('✋ 1 au doigt : pincer zoome, double tape sur le vide zoome × 2, appui long ouvre le menu du clic droit, ↶ à deux doigts', async () => {
            const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
            const P = await C('(c) => { const r = c.v4a.stage.getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2 + 120, k: c.plusA.view.k}; }');
            const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1 })) });
            await C('(c) => { c.plusA.view.k = 0.5; c.plusA.applyView(); }');
            await touch('touchStart', [[P.x - 40, P.y], [P.x + 40, P.y]]);
            for (let i = 1; i <= 6; i++) await touch('touchMove', [[P.x - 40 - i * 15, P.y], [P.x + 40 + i * 15, P.y]]);
            await touch('touchEnd', []); await sleep(200);
            const k1 = await C('(c) => c.plusA.view.k'); ok(k1 > 0.5 * 1.8, `pincer : ${k1}`);
            const k2a = await C('(c) => c.plusA.view.k');
            // un endroit vide du tableau
            const empty = await C('(c) => { const r = c.v4a.stage.getBoundingClientRect(); for (let y = r.top + 40; y < r.bottom - 40; y += 30) for (let x = r.left + 40; x < r.right - 40; x += 30) { const el = document.elementFromPoint(x, y); if (el && c.v4a.stage.contains(el) && !el.closest("[data-bi], button, .h-bd-minimap, .bpa-focusbar")) return {x, y}; } return null; }');
            ok(empty, 'un endroit vide');
            for (let i = 0; i < 2; i++) { await touch('touchStart', [[empty.x, empty.y]]); await sleep(40); await touch('touchEnd', []); await sleep(90); }
            await sleep(200); const k2 = await C('(c) => c.plusA.view.k'); ok(Math.abs(k2 - Math.min(4, k2a * 2)) < 0.01, `double tape : ${k2a} → ${k2}`);
            // appui long sur une note : le menu du clic droit
            await C('(c) => { c.plusA.fitAll(); }'); await sleep(300);
            const nb = await page.$eval('[data-bi="n1"]', el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
            await touch('touchStart', [[nb.x, nb.y]]); await sleep(150);
            ok(await page.$('.bpa-press'), 'le rond bleu de l’appui long');
            await sleep(600); await touch('touchEnd', []);
            await page.waitForSelector('.ui-actmenu', { timeout: 3000 }); assert.equal(await page.locator('.ui-actmenu').count(), 1, 'un seul menu');
            await page.keyboard.press('Escape'); await sleep(200);
            // ↶ à deux doigts : une note ajoutée puis retirée
            await C('(c) => { c.v4a.items.push({id: "tmpn", type: "note", x: 0, y: 1200, w: 100, h: 80, z: 99, text: "x"}); c.v4a.render(); c.v4a.commit(); }'); await sleep(100);
            for (let i = 0; i < 2; i++) { await touch('touchStart', [[empty.x - 30, empty.y], [empty.x + 30, empty.y]]); await sleep(40); await touch('touchEnd', []); await sleep(120); }
            await sleep(300); ok(!(await cur()).some(i => i.id === 'tmpn'), '↶ à deux doigts');
            await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false }); await cdp.detach(); await clearToasts();
        });
        await t('⏷ 11 filtrer : seulement les notes, le reste pâlit ; « ⏷ 1 » ; gardé pour ce tableau ; ✕ enlève', async () => {
            await page.click('[data-bpa-filter]'); await page.waitForSelector('.bpa-fpop');
            await page.click('.bpa-fpop [data-bpa-f="kind"][data-v="note"]'); await sleep(200);
            assert.equal((await page.textContent('[data-bpa-filter]')).trim(), '⏷ 1');
            ok(await page.$('[data-bi="pj"].bpa-faded') && !(await page.$('[data-bi="n1"].bpa-faded')));
            await page.click('.bpa-fpop [data-bpa-f="stamp"][data-v="proved"]'); await sleep(150);
            ok(!(await page.$('[data-bi="pj"].bpa-faded')), 'l’un ou l’autre : la fiche prouvée revient');
            await page.click('.bpa-fpop [data-bpa-fall="1"]'); await sleep(150); ok(await page.$('[data-bi="pj"].bpa-faded') && await page.$('[data-bi="n1"].bpa-faded'), 'tous à la fois');
            const pref = await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-tableaux-plus-a'))); assert.deepEqual(pref.filters[String(bid)], { stamp: ['proved'], hyp: [], kind: ['note'], open: false, color: [], all: true });
            await page.click('.bpa-fpop [data-bpa-fclear]'); await sleep(150);
            assert.equal(await page.locator('.bpa-faded').count(), 0); assert.equal((await page.textContent('[data-bpa-filter]')).trim(), '⏷');
            await page.keyboard.press('Escape');
        });
        await t('🎯 21 clic droit sur un cadre → « Travailler dans ce cadre » : le reste pâli, ce qu’on ajoute va dedans, Échap sort', async () => {
            const fp = await page.$eval('[data-bi="f2"]', el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width * 0.45, y: r.bottom - 12 }; }); await page.mouse.click(fp.x, fp.y, { button: 'right' }); await page.waitForSelector('.ui-actmenu');
            ok(await page.locator('.bpa-fpop').count() === 0, 'Échap a fermé le panneau des filtres');
            const fm = page.locator('.ui-actmenu button').filter({ hasText: 'Travailler dans ce cadre' }).first();
            ok(await fm.count(), 'menu : ' + (await page.locator('.ui-actmenu').last().textContent()));
            await fm.click(); await sleep(400);
            const st = await C('(c, X) => ({focused: X.focused, bar: !!document.querySelector(".h-board.bpa-focus .bpa-focusbar"), dim: [...document.querySelectorAll(".bpa-dim")].map(e => e.dataset.bi).join()})');
            assert.equal(st.focused, 'f2', JSON.stringify(st)); ok(st.bar, JSON.stringify(st)); ok(/\bpj\b/.test(st.dim) && !/\bpl\b/.test(st.dim), JSON.stringify(st));
            await C('(c) => { c.v4a.items.push({id: "infocus", type: "note", x: -500, y: -500, w: 150, h: 100, z: 99, text: "dedans"}); c.v4a.render(); c.v4a.commit(); }'); await sleep(300);
            const it = (await cur()).find(i => i.id === 'infocus'); ok(it.x >= 900 && it.y >= 0 && it.x + it.w <= 1600 && it.y + it.h <= 420, JSON.stringify(it));
            await page.keyboard.press('Escape'); await sleep(200); assert.equal(await page.locator('.bpa-focusbar').count(), 0, 'sorti du focus ' + await page.evaluate(() => JSON.stringify({act: document.activeElement?.tagName + '.' + document.activeElement?.className, pops: [...document.querySelectorAll('dialog[open], .ui-actmenu, .ui-pop, .h-bd-pop, .bpa-pop')].filter(m => m.getClientRects().length).map(m => m.className)}))); assert.equal(await page.locator('.bpa-dim').count(), 0);
            await C('(c) => { c.plusA.setItems(c.v4a.items.filter(i => i.id !== "infocus")); c.v4a.render(); c.v4a.commit(); }');
        });
        await t('⏱ 18 séance réglable : clic droit → 15 min, retenue ; un clic relance 15 min ; ⏸, ＋ 5 min ; finir montre le même résumé', async () => {
            await page.click('[data-bd-timer]', { button: 'right' }); await page.locator('.ui-actmenu button').filter({ hasText: 'Durée de la séance' }).first().click(); await page.waitForSelector('.bpa-tpop');
            await page.click('.bpa-tpop [data-bpa-tmin="15"]'); await page.uncheck('.bpa-tpop [data-bpa-tsound]');
            assert.match(await page.textContent('[data-bd-timer]'), /⏱ 15:00/, 'le choix se voit tout de suite');
            await page.click('.bpa-tpop [data-bpa-tgo]'); await sleep(1300);
            assert.match(await page.textContent('[data-bd-timer]'), /⏱ 14:5\d/);
            const pref = await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-tableaux-plus-a'))); assert.equal(pref.timerMin, 15); assert.equal(pref.timerSound, false);
            await page.click('[data-bd-timer]'); ok(await page.$('.h-bd-pop [data-k="bpa-dur"]'), '⏱ Une autre durée…'); await page.click('.h-bd-pop [data-k="plus5"]'); await sleep(200);
            assert.match(await page.textContent('[data-bd-timer]'), /⏱ 19:\d\d/);
            await page.click('[data-bd-timer]'); await page.click('.h-bd-pop [data-k="pause"]'); await sleep(300);
            assert.match(await page.textContent('[data-bd-timer]'), /⏸/);
            await page.click('[data-bd-timer]'); await page.click('.h-bd-pop [data-k="end"]');
            await page.waitForSelector('dialog[open] .h-bd-tmsum', { timeout: 5000 });
            await page.evaluate(() => document.querySelector('dialog[open]')?.close()); assert.match(await page.textContent('[data-bd-timer]'), /⏱ 15:00/, 'la dernière durée reste');
            await page.click('[data-bd-timer]'); await sleep(1300); assert.match(await page.textContent('[data-bd-timer]'), /⏱ 14:5\d/, 'un clic relance la même durée');
            await page.click('[data-bd-timer]'); await page.click('.h-bd-pop [data-k="end"]'); await page.waitForSelector('dialog[open] .h-bd-tmsum'); await page.evaluate(() => document.querySelector('dialog[open]')?.close());
            await page.evaluate(() => { const o = JSON.parse(localStorage.getItem('genealogie-tableaux-plus-a')); o.timerMin = 25; localStorage.setItem('genealogie-tableaux-plus-a', JSON.stringify(o)); });
        });
        await t('💬 19 « Écrire en tant que … » : le prénom va sur le commentaire, gardé sur cet ordinateur', async () => {
            await C('(c) => c.select(["n2"])'); await page.evaluate(() => document.querySelector('[data-bi="n2"]')).catch(() => {});
            await page.click('[data-bi="n2"]'); await sleep(200);
            await page.evaluate(() => (document.querySelector('[data-bd-comments]') || document.querySelector('[data-bi="n2"] [data-bd-cmt]'))?.click());
            await page.waitForSelector('dialog[open] [data-bpa-by]', { timeout: 5000 });
            await page.fill('dialog[open] [data-bpa-by]', 'Paul'); await page.fill('dialog[open] [data-ctext]', 'Voir le registre de 1906'); await page.click('dialog[open] [data-cadd]'); await sleep(300);
            assert.equal((await cur()).find(i => i.id === 'n2').cmt.slice(-1)[0].by, 'Paul');
            assert.match(await page.textContent('dialog[open] [data-clist]'), /Paul/);
            assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-tableaux-plus-a')).author), 'Paul');
            await page.evaluate(() => document.querySelector('dialog[open]')?.close()); await sleep(1500);
            assert.equal((await board()).find(i => i.id === 'n2').cmt.slice(-1)[0].by, 'Paul', 'enregistré');
        });
        await t('⏯ 20 rejouer : curseur, ⏮ ⏭, rien n’est enregistré pendant ; 📸 garder un état (↶ le retire) ; fermer remet tout', async () => {
            const before = JSON.stringify(await cur()); const snaps0 = q('SELECT count(*) n FROM board_snapshots')[0].n;
            await page.click('[data-bpa-replay]'); await page.waitForSelector('.bpa-replay [data-bpa-rpos]', { timeout: 10000 });
            const max = Number(await page.getAttribute('.bpa-replay [data-bpa-rpos]', 'max')); ok(max >= 1, String(max));
            await page.click('.bpa-replay [data-bpa-rgo="first"]'); await sleep(200);
            ok(!(await cur()).find(i => i.id === 'n1').cmt?.[0]?.by, 'au début : sans le prénom');
            await page.click('.bpa-replay [data-bpa-rspeed="50"]'); await page.click('.bpa-replay [data-bpa-rplay]'); await sleep(900);
            assert.equal(await page.inputValue('.bpa-replay [data-bpa-rpos]'), String(max), 'lu jusqu’au bout');
            await page.click('.bpa-replay [data-bpa-rgo="first"]'); await page.click('.bpa-replay [data-bpa-rsnap]'); await sleep(600);
            assert.equal(q('SELECT count(*) n FROM board_snapshots')[0].n, snaps0 + 1);
            ok(await undoClick(/instantanés/)); assert.equal(q('SELECT count(*) n FROM board_snapshots')[0].n, snaps0);
            await page.click('.bpa-replay [data-bpa-rclose]'); await sleep(300);
            assert.equal(JSON.stringify(await cur()), before, 'tout est remis'); await sleep(1500);
            ok((await board()).find(i => i.id === 'n2').cmt.length === 1, 'le serveur a le vrai état'); await clearToasts();
        });
        const exportDlg = async (row = 'Exporter le tableau') => { if (await page.isVisible('[data-bd-export]')) await page.click('[data-bd-export]'); else { await page.click('.bpa-bar [data-bpa-more]'); await page.locator('.ui-actmenu button').filter({ hasText: 'Exporter' }).first().click(); } await page.locator('.h-bd-pop button, .h-bd-pop [role=menuitem]').filter({ hasText: row }).first().click(); await page.waitForSelector('dialog[open].ui-export'); };
        const moreDlg = () => exportDlg('PDF en pages, 🧱 affiche A4');
        const runExport = async (fmt, setup) => {
            await moreDlg(); await page.click(`dialog[open] .ui-export-fmt[data-fmt="${fmt}"]`); if (setup) await setup();
            const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('dialog[open] [data-ui-go]')]);
            const p = await dl.path(); await page.waitForFunction(() => !document.querySelector('dialog[open].ui-export'), null, { timeout: 30000 }); return fs.readFileSync(p);
        };
        await t('🛡 9 avant l’export : « 1 personne vivante et 1 fiche confidentielle », nom seul d’office, retenu pour ce tableau', async () => {
            await exportDlg(); await page.waitForSelector('dialog[open] .bpa-priv');
            const txt = await page.textContent('dialog[open] .bpa-priv'); assert.match(txt, /1 personne vivante/); assert.match(txt, /1 fiche confidentielle/);
            assert.equal(await page.getAttribute('dialog[open] [data-bpa-pmode="name"]', 'aria-checked'), 'true');
            assert.deepEqual(await page.$$eval('dialog[open] .ui-export-fmt', b => b.map(x => x.dataset.fmt)), ['pdf', 'png', 'jpg', 'print', 'file', 'file2', 'webp'], 'la fenêtre commune garde ses formats');
            await page.evaluate(() => document.querySelector('dialog[open].ui-export')?.close()); await sleep(200);
            await moreDlg(); await page.waitForSelector('dialog[open] .bpa-priv');
            assert.deepEqual(await page.$$eval('dialog[open] .ui-export-fmt', b => b.map(x => x.dataset.fmt)), ['pdfpages', 'poster', 'svg']);
            await page.click('dialog[open] .ui-export-fmt[data-fmt="poster"]'); await sleep(200);
            assert.match(await page.textContent('dialog[open] .bpa-xinfo'), /9 feuilles, affiche d’environ \d+ × \d+ cm/); assert.match(await page.textContent('dialog[open] [data-ui-go]'), /10 pages/);
            await page.click('dialog[open] [data-bpa-pmode="remove"]');
            await page.evaluate(() => document.querySelector('dialog[open].ui-export')?.close()); await sleep(200);
            await exportDlg(); assert.equal(await page.getAttribute('dialog[open] [data-bpa-pmode="remove"]', 'aria-checked'), 'true', 'retenu');
            await page.evaluate(() => document.querySelector('dialog[open].ui-export')?.close());
        });
        await t('📚 6 PDF en pages : sommaire + une page par cadre + vue d’ensemble, texte cherchable ; 🛡 enlevés : ni VALOMBRE ni DURAND', async () => {
            const pdf = (await runExport('pdfpages')).toString('latin1');
            assert.match(pdf, /^%PDF-1\.4/); assert.match(pdf, /\/Count 4\b/);
            assert.match(pdf, /\(Sommaire\)/); assert.match(pdf, /Acte LACOMBE/); assert.match(pdf, /C\\364t\\351 MAZAUD/, 'accents en WinAnsi');
            assert.doesNotMatch(pdf, /Lise VALOMBRE|Anne DURAND/);
            const pdf2 = (await runExport('pdfpages', async () => { await page.selectOption('dialog[open] [data-ui-fsel="pp_by"]', 'step'); await page.uncheck('dialog[open] [data-ui-check="pp_toc"]'); await page.check('dialog[open] [data-ui-check="pp_cmt"]'); })).toString('latin1');
            assert.match(pdf2, /\/Count 3\b/); assert.match(pdf2, /Les VALOMBRE/); assert.match(pdf2, /aux archives de Tulle/);
        });
        await t('🧱 7 affiche 2 × 2 : plan + 4 feuilles A1 à B2, voisins ; ✒️ 8 SVG vectoriel ; 🛡 nom seul : le nom sans les années', async () => {
            const pdf = (await runExport('poster', async () => { await page.selectOption('dialog[open] [data-ui-fsel="po_grid"]', '2'); })).toString('latin1');
            assert.match(pdf, /\/Count 5\b/); assert.match(pdf, /\(Plan d\\222assemblage\)|\(Plan d'assemblage\)/); for (const n of ['A1', 'A2', 'B1', 'B2']) assert.match(pdf, new RegExp(`\\(${n}\\)`));
            await moreDlg(); await page.click('dialog[open] [data-bpa-pmode="name"]'); await page.evaluate(() => document.querySelector('dialog[open].ui-export')?.close());
            const svg = (await runExport('svg')).toString('utf8');
            assert.match(svg, /^<\?xml[^]*<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/); assert.doesNotMatch(svg, /<script|<image[^>]+href="http/);
            assert.match(svg, /Jean MAZAUD/); assert.match(svg, /1801/); assert.match(svg, /Lise VALOMBRE 🛡/); assert.doesNotMatch(svg, /1990/, 'les années de la vivante sont cachées');
            assert.match(svg, /<g fill="#111111"><path d="M/, 'le trait à pression : un contour plein'); assert.match(svg, /PROUVÉ/);
        });
        await t('📐 22 Améliorer dans l’atelier de mise en page : une page par étape, notes en blocs de texte, le reste en image, vivants cachés', async () => {
            await page.evaluate(() => { window.__lay = null; window.LCNDA_EXT.layoutKit.openEditor = async o => { window.__lay = o; }; });
            await page.click('[data-bd-export]'); await page.locator('.h-bd-pop button').filter({ hasText: 'Améliorer dans l’atelier' }).first().click();
            await page.waitForSelector('dialog[open] input[name=what][value=steps]'); await page.check('dialog[open] input[name=what][value=steps]');
            await page.locator('dialog[open] button[type=submit]').first().click(); await page.waitForFunction(() => window.__lay, null, { timeout: 20000 });
            const d = await page.evaluate(() => ({ n: window.__lay.doc.pages.length, json: JSON.stringify(window.__lay.doc), img: window.__lay.doc.pages[0].items.some(i => /^data:image\/jpeg/.test(i.src || '')), type: window.__lay.doc.type }));
            assert.equal(d.type, 'lcnda-mise-en-page'); assert.equal(d.n, 2); ok(d.img); assert.match(d.json, /Acte LACOMBE/); assert.match(d.json, /Jean MAZAUD/);
            assert.doesNotMatch(d.json, /1990/); assert.match(d.json, /Tiré du tableau/);
        });
        await t('📱 3 sous 600 px : la barre compacte en bas (↖ ✋ T 🗒 ✍︎ ＋ ⋯), ⋯ en haut ; clair et sombre sans débordement', async () => {
            await page.setViewportSize({ width: 390, height: 844 }); await sleep(500);
            ok(await page.$('.h-board.bpa-compact .bpa-bar'));
            assert.deepEqual(await page.$$eval('.bpa-bar button b', l => l.map(b => b.textContent)), ['↖', '✋', 'T', '🗒', '✍︎', '＋', '⋯']);
            ok(await page.isVisible('[data-bpa-topmore]')); ok(!(await page.isVisible('.h-bd-rail'))); ok(await page.isVisible('.h-board [data-bd-save]'), '💾 reste'); ok(await page.isVisible('.h-board [data-bd-add]'), '＋ Ajouter sur la barre');
            await page.click('.h-board [data-bd-add]'); await page.waitForSelector('dialog[open] .h-bd-add'); await page.evaluate(() => document.querySelector('dialog[open]')?.close());
            await page.click('.bpa-bar [data-bpa-tool="pen"]'); await sleep(200); ok(await page.$('.bpa-bar [data-bpa-tool="pen"].is-on')); ok(await page.isVisible('[data-bd-opts] [data-bpa-pressure]'), 'les options de l’outil au-dessus de la barre');
            await page.click('.bpa-bar [data-bpa-tool="select"]');
            for (const th of ['light', 'dark']) {
                await setTheme(th); await sleep(200); await noOverflow(`tableau ${th}`);
                const bar = await page.$eval('.bpa-bar', el => { const r = el.getBoundingClientRect(); return { r: r.right, b: r.bottom, sw: el.scrollWidth, cw: el.clientWidth }; }); ok(bar.r <= 391 && bar.b <= 845 && bar.sw <= bar.cw + 1, JSON.stringify(bar));
                await page.click('.bpa-bar [data-bpa-more]'); await page.waitForSelector('.ui-actmenu'); await noOverflow(`menu ⋯ ${th}`); await page.keyboard.press('Escape');
                await page.click('[data-bpa-filter]').catch(async () => { await page.click('[data-bpa-topmore]'); await page.locator('.ui-actmenu button').filter({ hasText: 'Filtrer' }).first().click(); });
                await page.waitForSelector('.bpa-fpop'); const fp = await page.$eval('.bpa-fpop', el => el.getBoundingClientRect().right); ok(fp <= 391, String(fp)); await page.keyboard.press('Escape');
                await moreDlg(); await noOverflow(`export ${th}`); await page.evaluate(() => document.querySelector('dialog[open].ui-export')?.close());
                await shot(`bpa-390-${th}.png`);
            }
            await page.setViewportSize({ width: 1440, height: 950 }); await setTheme('light'); await sleep(300);
            assert.equal(await page.locator('.h-board.bpa-compact').count(), 0, 'large : la barre classique');
        });
        await t('🔒 consultation : rien ne change (gestes, ↶ à deux doigts, focus), l’export enlève toujours les vivants, pas de 📸 au rejeu', async () => {
            const before = JSON.stringify(await cur());
            await page.evaluate(() => document.body.classList.add('is-kiosk'));
            await exportDlg(); assert.match(await page.textContent('dialog[open] .bpa-priv'), /Mode consultation/); assert.equal(await page.locator('dialog[open] [data-bpa-pmode]').count(), 0);
            await page.evaluate(() => document.querySelector('dialog[open].ui-export')?.close());
            const svg = await C('(c, X) => X.boardSvg(c, {photos: false})'); assert.doesNotMatch(svg, /Lise VALOMBRE|Anne DURAND|1990/);
            await page.click('[data-bpa-replay]'); await page.waitForSelector('.bpa-replay'); assert.equal(await page.locator('.bpa-replay [data-bpa-rsnap]').count(), 0); await page.click('.bpa-replay [data-bpa-rclose]');
            assert.equal(JSON.stringify(await cur()), before);
            await page.evaluate(() => document.body.classList.remove('is-kiosk'));
        });
        await t('🔎 10 la liste des tableaux : « Titres | Tout le contenu », trouvailles par tableau, un clic ouvre et montre l’élément', async () => {
            await page.evaluate(() => { const st = window.LCNDA_APP.state; st.boardsQ = 'Tulle'; location.hash = '#enquetes/tableaux'; });
            await page.waitForSelector('.h-boards .bpa-scope', { timeout: 20000 });
            await page.evaluate(() => { const st = window.LCNDA_APP.state; st.boardsQ = 'Tulle'; st.currentBoardId = 0; window.LCNDA_EXT.boards(++st.workspaceToken); });
            await page.waitForSelector('.bpa-found .bpa-fhit', { timeout: 10000 });
            assert.match(await page.textContent('.bpa-found'), /Famille MAZAUD/); assert.match(await page.textContent('.bpa-found mark'), /Tulle/i);
            await noOverflow('liste');
            await page.click('.bpa-found .bpa-fhit');
            await page.waitForFunction(x => window.LCNDA_EXT.boardsInternals?.current?.isOpen?.() && window.LCNDA_EXT.boardsInternals.current.id === x, bid, { timeout: 20000 });
            await page.waitForFunction(() => window.LCNDA_EXT.boardsInternals.current.v4a.sel().join() === 'n1', null, { timeout: 10000 });
            await page.evaluate(() => { window.LCNDA_APP.state.boardsQ = ''; });
        });
        await t('rien n’est parti vers Internet', () => assert.deepEqual(outside, []));
        await t('aucune erreur dans la page', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); srv.kill(); try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} }
    finish();
})().catch(e => { console.error(e); process.exit(1); });
function finish() { console.log(`${failed ? '✗' : '✓'} tableaux plus-a : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
