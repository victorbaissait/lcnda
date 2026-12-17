'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🧩 Le fond d'un tableau :   node tests/test-boards-fonds.js     (SHOTS=dossier pour garder des captures)
 *  (maquette docs/design/tableaux-fonds.html ; assets/js/heritage-boards-fonds.js, lib/boards_fonds.php, le catalogue commun app-fond.js)
 *  Sans navigateur : balises, un seul catalogue (JS = PHP), textes traduits, les fonds sombres restent pâles sur les pages, le serveur garde le fond.
 *  Navigateur : les anciens tableaux dessinés comme avant ; la grille commune (groupes ▸/▾, survol = aperçu, Échap, clavier) ;
 *  ✏️ Créer mon fond (le même éditeur que les pages) ; clic droit Mes fonds : Renommer, Dupliquer, Supprimer + ↶ Annuler ;
 *  ⭐ fond des nouveaux tableaux ; export avec et « sans le fond » ; consultation : rien ne change ; 1440 et 390 px, clair et sombre ;
 *  aucune erreur JS ; aucune requête au-dehors. Noms inventés seulement (MAZAUD, LACOMBE, DURAND, VALOMBRE).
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
let okN = 0; const ok = (v, m) => { okN++; assert.ok(!!v, m || `vérification n° ${okN} non tenue`); };
function finish() { console.log(`${failed ? '✗' : '✓'} fonds des tableaux : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }

(async () => {
    /* ═════════ 1. sans navigateur ═════════ */
    const store = {};
    global.window = {}; global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
    require('../assets/js/app-fond.js');
    const FD = window.LCNDA_FOND;
    const phpPath = findPhp([devBundledPhp()]);
    await t('fichiers : balises (?v) après heritage-boards.js, PHP valide, rien vers Internet, ni confirm / prompt / alert', () => {
        const idx = src('index.php');
        assert.match(idx, /<script src="assets\/js\/heritage-boards-fonds\.js\?v=\d+" defer><\/script>/);
        assert.match(idx, /<link rel="stylesheet" href="assets\/css\/boards-fonds\.css\?v=\d+">/);
        ok(idx.indexOf('heritage-boards.js?v=') < idx.indexOf('heritage-boards-fonds.js') && idx.indexOf('app-fond.js?v=') < idx.indexOf('heritage-boards-fonds.js'), 'après heritage-boards.js et app-fond.js');
        for (const f of ['assets/js/heritage-boards-fonds.js', 'assets/css/boards-fonds.css']) {
            const js = src(f);
            assert.doesNotMatch(js, /https?:\/\/(?!www\.w3\.org)/, f + ' : aucune adresse au-dehors');
            assert.doesNotMatch(js, /\b(confirm|prompt|alert)\(/, f);
            assert.doesNotMatch(js, /Personne #|fiche n°|@import|url\(\s*["']?https?:/, f);
        }
        if (phpPath) for (const f of ['lib/boards_fonds.php', 'lib/boards.php', 'lib/boards_plus_b.php']) { const r = spawnSync(phpPath, ['-l', f], { cwd: appRoot, encoding: 'utf8' }); assert.equal(r.status, 0, r.stdout + r.stderr); }
    });
    await t('un seul catalogue : les fonds des tableaux sont dans le panneau des pages (mêmes noms, mêmes groupes), et le serveur connaît la même liste', () => {
        const keys = FD.KINDS.map(k => k[0]);
        for (const k of ['points', 'carreaux', 'traits', 'uni', 'papier', 'liege', 'sombre', 'croix', 'hachures', 'iso', 'seyes', 'milli', 'registre', 'parchemin', 'kraft', 'lin', 'ardoise', 'plan', 'pastel', 'nuit']) ok(keys.includes(k), k);
        assert.deepEqual(FD.GROUPS.map(g => g[0]), ['papiers', 'lignes', 'motifs', 'matieres', 'images']);
        const all = FD.GROUPS.flatMap(g => g[2]); assert.deepEqual([...all].sort(), [...keys].sort());
        const php = src('lib/boards_fonds.php').match(/const BOARD_FOND_KINDS = \[([\s\S]*?)\];/)[1];
        assert.deepEqual([...php.matchAll(/'([a-z]+)'/g)].map(m => m[1]).sort(), [...keys].sort(), 'PHP = JS');
        assert.match(src('assets/js/app-fond.js'), /61 fonds rangés en 5 groupes/);
        for (const [g, , ks] of FD.GROUPS) assert.match(src('assets/js/app-fond.js'), new RegExp(`\\(${ks.length} : `), `le compte du groupe ${g} dans l’en-tête`);
    });
    await t('pages : un fond sombre (sombre, ardoise, nuit étoilée) reste une teinte très pâle — jamais une page foncée sous du texte foncé', () => {
        const lum = rgb => { const c = rgb.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
        for (const k of ['sombre', 'ardoise', 'nuit', 'liege', 'pastel']) for (const bgInt of ['4', '10']) {
            const b = FD.bgOf(FD.read({ bgKind: k, bgInt }), { dark: false }, k), s = String(b.img).replace(/data:image\/svg\+xml;utf8,([^"]*)/g, (m, x) => decodeURIComponent(x));
            let worst = 0; for (const m of s.matchAll(/rgba\((\d+),(\d+),(\d+),([\d.]+)\)/g)) worst = Math.max(worst, +m[4]);
            ok(worst <= .45, `${k} int ${bgInt} : alpha ${worst}`);
            const paper = [251, 251, 249], tint = [...s.matchAll(/rgba\((\d+),(\d+),(\d+),([\d.]+)\)/g)].map(m => [[+m[1], +m[2], +m[3]], +m[4]]).sort((a, c) => c[1] - a[1])[0];
            const bg = paper.map((p, i) => p * (1 - tint[1]) + tint[0][i] * tint[1]); const r = (lum(bg) + .05) / (lum([17, 17, 17]) + .05);
            ok(r >= 4.5, `${k} int ${bgInt} : contraste ${r.toFixed(2)}`);
        }
        ok(FD.BOARD_DARK.has('ardoise') && FD.BOARD_BASE.ardoise === '#2f4a3c', 'sur un tableau, l’ardoise est vraiment foncée');
    });
    await t('textes : boards-fonds.tsv en 8 langues, chaque texte de l’écran a sa ligne', () => {
        const tsv = src('assets/i18n/src/boards-fonds.tsv').split('\n').filter(Boolean);
        assert.equal(tsv[0], 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        for (const r of tsv.slice(1).filter(l => !l.startsWith('#'))) { const c = r.split(' ¦ '); assert.equal(c.length, 8, r); ok(c.every(x => x.trim()), r); }
        const known = new Set(); for (const f of fs.readdirSync(path.join(appRoot, 'assets/i18n/src'))) if (f.endsWith('.tsv')) src('assets/i18n/src/' + f).split('\n').forEach(l => known.add(l.split(' ¦ ')[0]));
        const js = src('assets/js/heritage-boards-fonds.js') + src('assets/js/app-fond.js').slice(src('assets/js/app-fond.js').indexOf('function pickerHtml'), src('assets/js/app-fond.js').indexOf('function bind('));
        const miss = [...js.matchAll(/\bT\('((?:\\.|[^'])*)'/g)].map(m => m[1].replace(/\\(.)/g, '$1')).filter(s => !known.has(s));
        assert.deepEqual([...new Set(miss)], []);
        for (const [, l, h] of FD.KINDS) { ok(known.has(l), l); ok(known.has(h), h); }
        for (const [, l] of FD.GROUPS) ok(known.has(l), l);
    });
    await t('le serveur garde le fond : clés du catalogue et « perso: » acceptées, inconnues → « dots », réglages nettoyés, tuile assainie', () => {
        if (!phpPath) return;
        const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/fonds_perso.php'; require 'lib/boards_fonds.php';
echo json_encode([board_fond_bg('ardoise'), board_fond_bg('cork'), board_fond_bg('perso:abcd1234'), board_fond_bg('x;}'), board_fond_bg('perso:../a'),
 board_fond_clean(['ink' => '#AABBCC', 'paper' => 'red', 'int' => 99, 'size' => 'xl', 'veil' => 45, 'img' => ['media_id' => '7', 'fit' => 'cover'], 'evil' => 1], 'photo'),
 board_fond_clean(['perso' => ['nom' => '<b>Ronds</b>', 'svg' => '<svg viewBox="0 0 10 10"><script>1</script><circle cx="5" cy="5" r="2"/></svg>', 'r' => ['op' => 9]]], 'perso:abcd1234'),
 board_fond_clean('x')]);`], { cwd: appRoot, encoding: 'utf8' });
        assert.equal(r.status, 0, r.stderr);
        const [a, b, c, d, e, f, g, h] = JSON.parse(r.stdout);
        assert.deepEqual([a, b, c, d, e], ['ardoise', 'cork', 'perso:abcd1234', 'dots', 'dots']);
        assert.deepEqual(f, { ink: '#aabbcc', int: 10, veil: 45, img: { media_id: 7, fit: 'cover' } });
        assert.equal(g.perso.nom, 'bRonds/b'); assert.doesNotMatch(g.perso.svg, /script/); assert.equal(g.perso.r.op, 0.12);
        assert.equal(h, null);
    });

    /* ═════════ 2. navigateur ═════════ */
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    if (!pw || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-bdf-')); const media = path.join(tmp, 'media'); fs.mkdirSync(media);
    const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: media, GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1' };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null; require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_private) VALUES(1,'Jean','MAZAUD','male','deceased',0),(2,'Marie','LACOMBE','female','deceased',0)"); echo 'ok';`);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await pw.chromium.launch(), errors = [], outside = [];
    const watch = page => { page.on('pageerror', e => { if (errors.length < 30) errors.push(e.message + ' ' + String(e.stack || '').split('\n').slice(1, 3).join(' ')); }); page.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        page.on('request', r => { const u = r.url(); if (!u.startsWith(base) && !/^(data|blob):/.test(u) && !/^https:\/\/tile\.openstreetmap\.org\//.test(u)) outside.push(u); }); };
    try {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 }, acceptDownloads: true });
        await ctx.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
        const page = await ctx.newPage(); watch(page);
        const shot = async (n, p = page) => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await p.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        await page.goto(base);
        await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.boardFonds && window.LCNDA_EXT?.openBoardById && window.LCNDA_FOND, null, { timeout: 60000 });
        const api = (a, qq = {}) => page.evaluate(([x, y]) => window.LCNDA_APP.api(x, y).catch(e => ({ error: e.message })), [a, qq]);
        const post = (a, body) => page.evaluate(([x, b]) => window.LCNDA_APP.api(x, {}, { method: 'POST', body: b }).then(r => r.result ?? r).catch(e => ({ error: e.message })), [a, body]);
        const ITEMS = [{ id: 'n1', type: 'note', x: 40, y: 40, w: 220, h: 120, z: 1, text: 'Acheter le livret de famille DURAND' }, { id: 'p1', type: 'person', person_id: 1, x: 320, y: 60, w: 220, h: 90, z: 2 }];
        const mk = async (title, data) => Number((await post('save_board', { title, data: { items: ITEMS, ...data } })).id);
        const openB = async id => { await page.evaluate(x => window.LCNDA_EXT.openBoardById(x), id); await page.waitForFunction(x => window.LCNDA_EXT.boardsInternals?.current?.isOpen?.() && window.LCNDA_EXT.boardsInternals.current.id === x, id, { timeout: 20000 }); await sleep(500); };
        const saved = async id => { const r = await api('board', { id }); return (r.board || r).data || {}; };
        const flush = () => page.evaluate(() => document.querySelector('[data-bd-save]')?.click()).then(() => sleep(900));
        const stageInfo = () => page.evaluate(() => { const s = document.querySelector('[data-bd-stage]'), c = getComputedStyle(s); return { bg: s.dataset.bg, fond: s.dataset.fond || '', inline: s.style.backgroundImage, color: c.backgroundColor, img: c.backgroundImage }; });

        await t('les anciens tableaux sont dessinés comme avant (points, quadrillé, lignes, uni, papier, liège, sombre, couleur à choisir)', async () => {
            const want = { dots: ['rgb(255, 255, 255)', /radial-gradient\(rgb\(201, 206, 214\) 1\.2px/], grid: ['rgb(255, 255, 255)', /linear-gradient\(rgb\(230, 233, 238\) 1px/], lines: ['rgb(255, 255, 255)', /linear-gradient\(rgb\(223, 231, 243\) 1px/],
                plain: ['rgb(255, 255, 255)', /^none$/], paper: ['rgb(251, 246, 234)', /^none$/], cork: ['rgb(201, 164, 107)', /radial-gradient\(rgba\(90, 60, 20, 0\.35\)/], dark: ['rgb(30, 34, 39)', /radial-gradient\(rgb\(58, 65, 75\)/], custom: ['rgb(238, 246, 238)', /linear-gradient\(rgba\(0, 0, 0, 0\.09\)/] };
            for (const [bg, [col, img]] of Object.entries(want)) {
                const id = await mk('Ancien ' + bg, { bg, ...(bg === 'custom' ? { bgColor: '#eef6ee', bgPattern: 'grid' } : {}) }); await openB(id);
                const s = await stageInfo();
                assert.equal(s.bg, bg); assert.equal(s.fond, '', bg + ' : pas de fond posé par le JS'); assert.equal(s.inline, '', bg + ' : aucun style en ligne');
                assert.equal(s.color, col, bg); assert.match(s.img, img, bg);
                assert.equal((await saved(id)).bg, bg, 'clé gardée telle quelle');
            }
            await shot('bdf-ancien-dark.png');
        });
        const bid = await mk('Famille MAZAUD', { bg: 'dots' });
        await t('« Fond » ouvre la grille commune : groupes repliables (▸/▾), fermés sauf celui du fond choisi, « ✓ » le fond choisi ; Mes fonds et ✏️ Créer mon fond à la fin', async () => {
            await openB(bid);
            assert.match(await page.textContent('[data-bd-fond]'), /Pointillés/);
            await page.click('[data-bd-fond]'); await page.waitForSelector('.h-bd-fondpop .lcf-group');
            const g = await page.$$eval('.h-bd-fondpop .lcf-gh', bs => bs.map(b => [b.dataset.lcfGroup, b.getAttribute('aria-expanded'), b.textContent.trim()]));
            assert.deepEqual(g.map(x => x[0]), ['papiers', 'lignes', 'motifs', 'matieres', 'images']);
            assert.deepEqual(g.map(x => x[1]), ['false', 'true', 'false', 'false', 'false']);
            assert.match(g[1][2], /Lignes et grilles \(14\).*✓ Pointillés/);
            assert.equal(await page.locator('.h-bd-fondpop .lcf-ch').count(), 14);
            assert.equal(await page.getAttribute('.h-bd-fondpop .lcf-ch.is-on', 'data-lcf-kind'), 'points');
            ok(await page.locator('.h-bd-fondpop .lcf-mine-bar [data-bdf-create]').isVisible(), '✏️ Créer mon fond');
            const order = await page.evaluate(() => { const p = document.querySelector('.h-bd-fondpop'); return [...p.querySelectorAll('.lcf-groups, .lcf-mine-bar')].map(e => e.className); }); assert.match(order.join(), /lcf-groups.*lcf-mine-bar/);
            const caps = await page.$eval('.h-bd-fondpop .lcf-gh b', b => getComputedStyle(b).fontVariantCaps); assert.equal(caps, 'small-caps');
            await shot('bdf-1440-grille.png');
        });
        await t('survol = aperçu sur le tableau ; Échap = le fond gardé revient (rien d’enregistré) ; clavier : flèches entre les vignettes', async () => {
            await page.click('.h-bd-fondpop [data-lcf-group="matieres"]');
            await page.hover('.h-bd-fondpop [data-lcf-kind="ardoise"]'); await sleep(150);
            let s = await stageInfo(); assert.equal(s.fond, 'ardoise'); assert.equal(s.color, 'rgb(47, 74, 60)');
            await page.keyboard.press('Escape'); await sleep(150);
            s = await stageInfo(); assert.equal(s.bg, 'dots'); assert.equal(s.fond, ''); assert.equal(s.inline, '');
            assert.equal(await page.locator('.h-bd-fondpop').count(), 0);
            await page.click('[data-bd-fond]'); await page.waitForSelector('.h-bd-fondpop .lcf-ch.is-on');
            const f0 = await page.evaluate(() => document.activeElement?.dataset?.lcfKind); assert.equal(f0, 'points', 'la vignette choisie a le focus');
            await page.keyboard.press('ArrowRight'); const f1 = await page.evaluate(() => document.activeElement?.dataset?.lcfKind); assert.equal(f1, 'traits');
            assert.equal((await stageInfo()).bg, 'lines', 'aperçu au clavier (Lignes sans réglage = l’ancienne clé « lines »)');
            await page.keyboard.press('Enter'); await sleep(200);
            await page.keyboard.press('Escape'); await flush();
            assert.equal((await saved(bid)).bg, 'lines', 'Lignes sans réglage = l’ancienne clé « lines » (même dessin)');
        });
        await t('clic = on garde : ardoise (foncée) → avertissement de lisibilité et « ☁ Voile clair » ; intensité et couleur du motif gardées', async () => {
            await page.click('[data-bd-fond]'); await page.click('.h-bd-fondpop [data-lcf-group="matieres"]');
            await page.click('.h-bd-fondpop [data-lcf-kind="ardoise"]'); await sleep(200);
            ok(await page.locator('.h-bd-fondpop [data-bdf-warn]').isVisible(), 'avertissement : textes foncés sur fond foncé');
            await page.click('.h-bd-fondpop [data-bdf-veilon]'); await sleep(200);
            await page.$eval('.h-bd-fondpop [data-bdf-int]', e => { e.value = '9'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await sleep(150);
            await shot('bdf-1440-ardoise.png');
            await page.keyboard.press('Escape'); await flush();
            const d = await saved(bid); assert.equal(d.bg, 'ardoise'); assert.deepEqual(d.bgFond, { int: 9, veil: 50 });
            const s = await stageInfo(); assert.equal(s.fond, 'ardoise'); assert.match(s.inline, /rgba\(255,\s?255,\s?255,\s?0\.5/);
        });
        await t('rouvert : le fond est reposé ; zoomer garde le motif aligné (taille et position suivent le tableau)', async () => {
            await openB(bid); let s = await stageInfo(); assert.equal(s.fond, 'ardoise');
            const z0 = await page.evaluate(() => document.querySelector('[data-bd-stage]').style.backgroundSize);
            await page.evaluate(() => { const c = window.LCNDA_EXT.boardsInternals.current.plusA; c.view.k = 2; c.applyView(); });
            const z1 = await page.evaluate(() => document.querySelector('[data-bd-stage]').style.backgroundSize); ok(z0 !== z1, `${z0} → ${z1}`);
            await page.evaluate(() => { const c = window.LCNDA_EXT.boardsInternals.current.plusA; c.view.k = 1; c.applyView(); });
        });
        let persoId = '';
        await t('✏️ Créer mon fond : le même éditeur que les pages ; « Enregistrer et utiliser » → le tableau le prend, la tuile est recopiée dans le tableau', async () => {
            await page.click('[data-bd-fond]'); await page.click('.h-bd-fondpop [data-bdf-create]'); await page.waitForSelector('.lcf-dlg[open]');
            assert.match(await page.textContent('.lcf-dlg .eyebrow'), /Tableaux/);
            await page.click('.lcf-dlg [data-mk-blank]'); await page.waitForSelector('[data-mk-canvas]');
            await page.click('.lcf-dlg [data-mk-tool="circle"]');
            const box = await page.locator('[data-mk-canvas]').boundingBox();
            await page.mouse.move(box.x + box.width * .5, box.y + box.height * .5); await page.mouse.down(); await page.mouse.move(box.x + box.width * .7, box.y + box.height * .5, { steps: 4 }); await page.mouse.up();
            await page.fill('.lcf-dlg [data-mk-nom]', 'Ronds VALOMBRE');
            await page.click('.lcf-dlg [data-mk-saveuse]'); await sleep(500);
            const list = JSON.parse(await page.evaluate(() => localStorage.getItem('genealogie-fonds-perso'))); assert.equal(list.length, 1); persoId = list[0].id;
            assert.equal((await stageInfo()).bg, 'perso:' + persoId);
            assert.equal(await page.locator('.h-bd-fondpop [data-lcf-group="mes"]').getAttribute('aria-expanded'), 'true');
            await page.keyboard.press('Escape'); await flush();
            const d = await saved(bid); assert.equal(d.bg, 'perso:' + persoId); assert.equal(d.bgFond.perso.nom, 'Ronds VALOMBRE'); assert.match(d.bgFond.perso.svg, /<circle/);
            assert.equal(await page.evaluate(() => window.LCNDA_EXT.settingsRegistry?.isAllKey?.('genealogie-fonds-perso') ?? true), true, 'Mes fonds : la clé commune, gardée par « toute l’app »');
        });
        await t('clic droit sur un de « Mes fonds » : Renommer, Modifier, Dupliquer, Supprimer (↶ Annuler), ⭐ Utiliser pour les nouveaux tableaux', async () => {
            ok(!(await page.locator('.h-bd-fondpop').count()), 'Échap a fermé la grille'); await page.click('[data-bd-fond]'); await page.waitForSelector(`.h-bd-fondpop [data-lcf-kind="perso:${persoId}"]`);
            await page.click(`.h-bd-fondpop [data-lcf-kind="perso:${persoId}"]`, { button: 'right' }); await page.waitForSelector('.ui-menu, [role="menu"]');
            const rows = await page.$$eval('.ui-menu button, [role="menu"] [role="menuitem"], [role="menu"] button', bs => bs.map(b => b.textContent.trim()));
            for (const w of ['Renommer', 'Modifier', 'Dupliquer', 'Supprimer', 'Utiliser pour les nouveaux tableaux']) ok(rows.some(r => r.includes(w)), `${w} : ${rows.join(' | ')}`);
            await page.locator('.ui-menu button, [role="menu"] [role="menuitem"], [role="menu"] button').filter({ hasText: 'Dupliquer' }).first().click(); await sleep(300);
            assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('genealogie-fonds-perso'))).length, 2);
            const copy = JSON.parse(await page.evaluate(() => localStorage.getItem('genealogie-fonds-perso')))[1].id;
            await page.click(`.h-bd-fondpop [data-lcf-kind="perso:${copy}"]`, { button: 'right' }); await page.waitForSelector('.ui-menu, [role="menu"]');
            await page.locator('.ui-menu button, [role="menu"] [role="menuitem"], [role="menu"] button').filter({ hasText: 'Supprimer' }).first().click(); await sleep(300);
            assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('genealogie-fonds-perso'))).length, 1);
            const undone = await page.evaluate(() => { const b = [...document.querySelectorAll('.toast, .ui-toast')].reverse().map(x => [...x.querySelectorAll('button')].find(y => /Annuler/.test(y.textContent))).find(Boolean); b?.click(); return !!b; });
            ok(undone, '↶ Annuler dans le message'); await sleep(300);
            assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('genealogie-fonds-perso'))).length, 2, 'remis');
            await page.click(`.h-bd-fondpop [data-lcf-kind="perso:${copy}"]`, { button: 'right' }); await page.waitForSelector('.ui-menu, [role="menu"]');
            await page.locator('.ui-menu button, [role="menu"] [role="menuitem"], [role="menu"] button').filter({ hasText: 'Renommer' }).first().click();
            await page.waitForSelector('dialog[open] input[name="nom"]'); await page.fill('dialog[open] input[name="nom"]', 'Ronds LACOMBE'); await page.keyboard.press('Enter'); await sleep(400);
            ok(JSON.parse(await page.evaluate(() => localStorage.getItem('genealogie-fonds-perso'))).some(f => f.nom === 'Ronds LACOMBE'), 'renommé');
            await page.keyboard.press('Escape');
        });
        await t('⭐ fond des nouveaux tableaux : clic droit → « Utiliser pour les nouveaux tableaux » ; un nouveau tableau le prend (un modèle à fond imposé garde le sien)', async () => {
            if (!(await page.locator('.h-bd-fondpop').count())) await page.click('[data-bd-fond]');
            await page.click('.h-bd-fondpop [data-lcf-group="papiers"]');
            await page.click('.h-bd-fondpop [data-lcf-kind="kraft"]', { button: 'right' }); await page.waitForSelector('.ui-menu, [role="menu"]');
            await page.locator('.ui-menu button, [role="menu"] [role="menuitem"], [role="menu"] button').filter({ hasText: 'Utiliser pour les nouveaux tableaux' }).first().click(); await sleep(300);
            const d = await page.evaluate(() => window.LCNDA_EXT.boardKit.prefs().bgDefault); assert.equal(d.bg, 'kraft');
            const n = await page.evaluate(() => [window.LCNDA_EXT.boardFonds.forNew({ items: [], bg: 'dots' }).bg, window.LCNDA_EXT.boardFonds.forNew({ items: [], bg: 'paper' }).bg]);
            assert.deepEqual(n, ['kraft', 'paper']);
            assert.match(src('assets/js/heritage-boards.js'), /data = ext\.boardFonds\?\.forNew\?\.\(data\) \|\| data;/); assert.match(src('assets/js/heritage-boards-plus-b.js'), /boardFonds\?\.forNew\?\./);
            assert.match(await page.textContent('.h-bd-fondpop .h-bd-fondhead'), /Papier kraft/);
            await page.keyboard.press('Escape');
        });
        await t('export : le fond suit (sombre), et « Sans le fond » donne du blanc ; la case est dans la fenêtre d’export', async () => {
            const id = await mk('Nuit VALOMBRE', { bg: 'nuit' }); await openB(id);
            const px = await page.evaluate(async () => { const c = window.LCNDA_EXT.boardsInternals.current, get = async url => { const im = new Image(); im.src = url; await im.decode(); const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const x = cv.getContext('2d'); x.drawImage(im, 0, 0); return [...x.getImageData(2, 2, 1, 1).data].slice(0, 3); };
                return [await get(await c.thumbnail(0, 0, 1, 'image/png')), await get(await c.thumbnail(0, 0, 1, 'image/png', false, true))]; });
            ok(px[0][0] < 60 && px[0][2] < 90, 'avec le fond : bleu nuit ' + px[0]); assert.deepEqual(px[1], [255, 255, 255]);
            const px2 = await page.evaluate(async () => { const c = window.LCNDA_EXT.boardsInternals.current, im = new Image(); im.src = await c.thumbnail(0, 0, 2, 'image/png'); await im.decode(); const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const x = cv.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, cv.width, cv.height).data; let light = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i + 2] > 150) light++; return light; });
            ok(px2 > 5, `les étoiles sont dessinées (${px2} points clairs)`);
            await page.click('[data-bd-export]'); await page.locator('.ui-menu button, [role="menu"] button').filter({ hasText: 'Exporter le tableau' }).first().click();
            await page.waitForSelector('[data-ui-check="nobg"]', { state: 'attached' }); const lab = await page.evaluate(() => document.querySelector('[data-ui-check="nobg"]').closest('label')?.textContent || '');
            assert.match(lab, /Sans le fond/);
            await page.keyboard.press('Escape'); await sleep(200);
        });
        await t('mode consultation : la grille se regarde, sans ✏️ Créer mon fond ni réglages ; un clic ne change rien', async () => {
            await openB(bid); const before = (await saved(bid)).bg;
            await page.evaluate(() => document.body.classList.add('is-kiosk'));
            await page.click('[data-bd-fond]'); await page.waitForSelector('.h-bd-fondpop');
            assert.equal(await page.locator('.h-bd-fondpop [data-bdf-create]').isVisible(), false);
            assert.equal(await page.locator('.h-bd-fondpop [data-bdf-int]').count(), 0); ok(await page.locator('.h-bd-fondpop [data-bdf-ro]').isVisible(), 'dit « Consultation »');
            await page.click('.h-bd-fondpop [data-lcf-group="motifs"]'); await page.click('.h-bd-fondpop [data-lcf-kind="pois"]'); await sleep(300);
            await page.keyboard.press('Escape'); await sleep(900);
            assert.equal((await saved(bid)).bg, before); assert.equal((await stageInfo()).bg, before);
            const w = await page.evaluate(() => window.LCNDA_FOND.persoWrite([])); assert.equal(w, false);
            await page.evaluate(() => document.body.classList.remove('is-kiosk'));
        });
        await t('pages : chaque fond du tableau est aussi dans « Le fond » des pages ; un fond foncé y est une teinte pâle', async () => {
            const r = await page.evaluate(() => { const out = []; for (const k of ['sombre', 'ardoise', 'nuit', 'liege', 'papier', 'traits']) { window.LCNDA_FOND.apply({ bgKind: k, bgInt: '6' }, { dark: false, blue: '#0066cc', line: '' });
                const ws = document.querySelector('.workspace'), c = getComputedStyle(ws); out.push([k, document.documentElement.getAttribute('data-lc-bg'), c.backgroundImage !== 'none']); } window.LCNDA_APP.applyDesign?.(); return out; });
            for (const [k, on, img] of r) { assert.equal(on, k); ok(img, k); }
        });
        await t('390 px, clair et sombre : la grille en 3 colonnes, rien ne déborde', async () => {
            for (const scheme of ['light', 'dark']) {
                const c2 = await browser.newContext({ viewport: { width: 390, height: 860 }, colorScheme: scheme }); await c2.addInitScript(dk => { window.LCNDA_SHEET_LAZY_OFF = true; if (dk) localStorage.setItem('genealogie-design', JSON.stringify({ preset: 'dark' })); }, scheme === 'dark');
                const p = await c2.newPage(); watch(p);
                await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.openBoardById && window.LCNDA_EXT.boardFonds, null, { timeout: 60000 });
                await p.evaluate(x => window.LCNDA_EXT.openBoardById(x), bid); await p.waitForFunction(x => window.LCNDA_EXT.boardsInternals?.current?.id === x, bid, { timeout: 20000 }); await sleep(600);
                const btn = p.locator('[data-bd-fond]');
                if (!(await btn.isVisible())) await p.evaluate(() => document.querySelector('[data-bd-fond]').click()); else await btn.click();
                await p.waitForSelector('.h-bd-fondpop'); await p.click('.h-bd-fondpop [data-lcf-group="papiers"]'); await sleep(200);
                const cols = await p.$$eval('.h-bd-fondpop [data-lcf-g="papiers"] .lcf-ch', bs => bs.slice(0, 4).map(b => Math.round(b.getBoundingClientRect().top)));
                ok(cols[0] === cols[1] && cols[1] === cols[2] && cols[3] > cols[0], `3 colonnes : ${cols}`);
                const o = await p.evaluate(() => { const d = document.querySelector('.h-bd-fondpop'), r = d.getBoundingClientRect(); return { page: document.documentElement.scrollWidth - innerWidth, pop: d.scrollWidth - d.clientWidth, left: r.left, right: innerWidth - r.right }; });
                ok(o.page <= 1 && o.pop <= 1 && o.left >= 15 && o.right >= 15, `${scheme} ${JSON.stringify(o)}`);
                if (scheme === 'dark') { assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), 'dark'); const bgc = await p.$eval('.h-bd-fondpop', e => getComputedStyle(e).backgroundColor); ok(bgc !== 'rgb(255, 255, 255)', 'sombre : ' + bgc); }
                if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `bdf-390-${scheme}.png`) });
                await c2.close();
            }
        });
        await t('aucune erreur JS, aucune requête au-dehors', () => { assert.deepEqual(errors, []); assert.deepEqual(outside, []); });
    } finally { await browser.close(); srv.kill(); try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} }
    finish();
})();
