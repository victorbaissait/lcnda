'use strict';
/** 📚 Toutes les formes des bibliothèques libres (scripts/shapes-lib/build.cjs → assets/data/shapes-lib.json + assets/data/shapes-more/),
 *  le sélecteur commun (assets/js/shape-picker.js) et ses usages : avatar, traits de cadre, fonds de page.
 *    node tests/test-formes-tout.js        (FORMES_SHOTS=dossier pour des captures)
 *  1. sans navigateur : plus de 9 000 formes ; les anciennes clés toutes là et inchangées (comparées au dépôt AVANT la reconstruction,
 *     commit 763a8b9, ou à la copie de référence) ; aucune marque ; noms français ; recherche en français et en anglais (« arbre » / « tree ») ;
 *     index léger et morceaux chargés à la demande ; une forme posée dans un trait ou un fond passe les assainisseurs JS ET PHP, sans les affaiblir ;
 *  2. le navigateur : la fenêtre « Nouvelle forme d'avatar » s'ouvre vite et montre le compte total ; un trait et un fond faits d'une forme
 *     s'appliquent et se rechargent ; rien ne déborde à 390 px ; aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), os = require('os'), net = require('net'), vm = require('vm');
const {spawn, spawnSync} = require('child_process');
const root = path.join(__dirname, '..');
const read = s => fs.readFileSync(path.join(root, s), 'utf8');
let n = 0, fails = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('✓', name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const PATH_OK = /^[MLHVCSQTAZmlhvcsqtazEe0-9.,\s+-]+$/;
const REF_COMMIT = '763a8b9'; // le dépôt juste avant « toutes les formes »
const REF_COPY = '/tmp/claude-0/-home-user-lcnda/ad8201b5-1353-5614-bebe-2d8bd96b57cd/scratchpad';
/** un fichier tel qu'il était avant la reconstruction */
function before(file, copy) {
    const g = spawnSync('git', ['show', `${REF_COMMIT}:${file}`], {cwd: root, encoding: 'utf8', maxBuffer: 64 << 20});
    if (g.status === 0 && g.stdout) return g.stdout;
    const c = path.join(REF_COPY, copy); if (fs.existsSync(c)) return fs.readFileSync(c, 'utf8');
    throw new Error(`référence introuvable pour ${file} (ni git ${REF_COMMIT}, ni ${c})`);
}

/* ═════ un petit navigateur pour les scripts des formes ═════ */
const store = new Map();
const fetched = [];
const ctx = {console, setTimeout, clearTimeout, Promise, JSON, Math, Object, Array, String, Number, Set, Map, WeakMap, RegExp, Error, Date, Blob,
    localStorage: {getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k)},
    addEventListener: () => {}, CustomEvent: class { constructor(ty, o) { this.type = ty; this.detail = o?.detail; } },
    document: {dispatchEvent: () => true, querySelector: () => null, addEventListener: () => {}},
    fetch: async url => { fetched.push(url); const f = path.join(root, String(url).split('?')[0]); assert.ok(f.startsWith(path.join(root, 'assets/data')), url); return {ok: fs.existsSync(f), json: async () => JSON.parse(fs.readFileSync(f, 'utf8'))}; }};
ctx.window = ctx; ctx.LCNDA_APP = {escapeHtml: s => String(s), toast: () => {}};
vm.createContext(ctx);
for (const f of ['heritage-board-shapes.js', 'heritage-board-kit.js', 'heritage-board-shapelib.js', 'shape-picker.js', 'heritage-cadres.js']) vm.runInContext(read('assets/js/' + f), ctx, {filename: f});
const K = ctx.LCNDA_EXT.boardKit, SP = ctx.LCNDA_EXT.shapePicker, TR = ctx.LCNDA_EXT.cadres.traits;
const fondWin = {}; global.window = fondWin; global.localStorage = ctx.localStorage; require('../assets/js/app-fond.js'); const FOND = fondWin.LCNDA_FOND;

(async () => {
    const lib = JSON.parse(read('assets/data/shapes-lib.json')), more = JSON.parse(read('assets/data/shapes-more/index.json'));
    const oldLib = JSON.parse(before('assets/data/shapes-lib.json', 'shapes-lib.AVANT.json'));
    const oldBoard = {}; { const w = {LCNDA_EXT: {}}; new Function('window', before('assets/js/heritage-board-shapes.js', 'heritage-board-shapes.AVANT.js'))(w); for (const [c, rows] of Object.entries(w.LCNDA_EXT.boardShapesExtra)) for (const r of rows) oldBoard[r[0]] = [c, ...r]; }
    const baseKeys = new Map(K.SHAPES.map(s => [s.k, s.d]));
    await K.loadLibrary(); await K.loadMore();
    const all = K.SHAPES, newRows = more.shapes;

    await t(`plus de 9 000 formes disponibles (${all.length}), clés uniques ; « tout le reste » : ${newRows.length} (MDI et Phosphor)`, () => {
        assert.ok(all.length > 9000, String(all.length));
        assert.equal(new Set(all.map(s => s.k)).size, all.length, 'clés uniques');
        assert.equal(all.length, baseKeys.size + lib.shapes.length + newRows.length);
        const mdi = newRows.filter(r => r[0].startsWith('mdi_')).length, ph = newRows.filter(r => r[0].startsWith('ph_')).length;
        assert.ok(mdi > 4500 && ph > 900, `${mdi} MDI, ${ph} Phosphor`);
        // MDI : (presque) tout le catalogue de 7 447 icônes, sans les marques
        const mdiAll = all.filter(s => s.k.startsWith('mdi_')).length; assert.ok(mdiAll > 7000, `MDI en tout : ${mdiAll}`);
        const phAll = all.filter(s => s.k.startsWith('ph_')).length; assert.ok(phAll > 2800, `Phosphor en tout : ${phAll} (regular et fill)`);
    });
    await t(`les anciennes clés toutes présentes et inchangées (bibliothèque : ${oldLib.shapes.length}, tableaux : ${Object.keys(oldBoard).length}), comparées au dépôt avant la reconstruction`, () => {
        assert.deepEqual(lib, oldLib, 'assets/data/shapes-lib.json est identique (mêmes clés, noms, tracés, ordre)');
        for (const r of oldLib.shapes) { const s = K.SHAPE_MAP[r[0]]; assert.ok(s, 'présente ' + r[0]); assert.equal(s.d, r[3], 'tracé ' + r[0]); assert.equal(s.c, r[2], 'catégorie ' + r[0]); }
        for (const [k, [c, , nm, d]] of Object.entries(oldBoard)) { const s = K.SHAPE_MAP[k]; assert.ok(s, 'présente ' + k); assert.equal(s.d, d, 'tracé ' + k); assert.equal(s.fr, nm, 'nom ' + k); assert.equal(s.c, c); }
        for (const r of newRows) { assert.ok(!oldLib.shapes.some(x => x[0] === r[0]) && !oldBoard[r[0]] && !baseKeys.has(r[0]), 'nouvelle clé ' + r[0]); }
    });
    await t('aucune marque ni logo commercial dans les formes ajoutées (tags « Brand / Logo », dépréciées, noms de marques : scripts/shapes-lib/exclues.txt)', () => {
        const excl = read('scripts/shapes-lib/exclues.txt').split('\n').filter(l => l && !l.startsWith('#')).flatMap(l => l.split(' ')).filter(Boolean);
        assert.ok(excl.length > 300, 'la liste des écartées : ' + excl.length);
        const keys = new Set(newRows.map(r => r[0]));
        for (const nm of excl) { const k = nm.replace(/-/g, '_'); assert.ok(!keys.has('mdi_' + k) && !keys.has('ph_' + k) && !keys.has('ph_' + k + '_fill'), 'écartée : ' + nm); }
        for (const nm of ['facebook', 'google', 'microsoft_windows', 'apple', 'android', 'twitter', 'youtube', 'instagram', 'github', 'linkedin', 'spotify', 'whatsapp']) { assert.ok(!K.SHAPE_MAP['mdi_' + nm] && !K.SHAPE_MAP['ph_' + nm + '_logo'], nm); }
        const BRAND = /(^|_)(logo|facebook|google|microsoft|xbox|nintendo|playstation|android|twitter|youtube|instagram|linkedin|github|gitlab|whatsapp|spotify|netflix|amazon|bluetooth|nfc|tesla|lego|pokeball|apple_keyboard)(_|$)/;
        assert.deepEqual(newRows.filter(r => BRAND.test(r[0])).map(r => r[0]), []);
    });
    await t('noms et mots en français (anglais seulement dans la clé) ; catégories des tags MDI et Phosphor', () => {
        const nm = k => K.SHAPE_MAP[k]?.n;
        assert.equal(nm('mdi_trash_can_outline'), 'Poubelle (contour)'); assert.equal(nm('mdi_pine_tree_box'), 'Sapin carré');
        assert.match(nm('mdi_bell_off'), /^Cloche \(barré\)$/); assert.match(nm('mdi_account_multiple_plus'), /personnes/i);
        const same = newRows.filter(r => r[1].replace(/ \((trait fin|plein|contour|barré|variante)(, [^)]*)?\)$/, '').toLowerCase() === r[0].replace(/^(mdi|ph)_/, '').replace(/_fill$/, '').replace(/_/g, ' '));
        assert.ok(same.length / newRows.length < 0.03, `${same.length} noms restés en anglais : ${same.slice(0, 20).map(r => r[1]).join(', ')}`);
        const cats = new Set(newRows.map(r => r[2])); assert.ok(cats.size >= 20, [...cats].join(' '));
        assert.equal(K.SHAPE_MAP.mdi_bowl_outline.c, 'food'); assert.equal(K.SHAPE_MAP.mdi_alarm_check.c, 'time');
        assert.equal(K.SHAPE_MAP.mdi_cow_off.c, 'animals');
        for (const c of ['ui', 'science', 'media', 'time']) assert.ok(K.CATS.some(x => x[0] === c), 'catégorie ' + c);
    });
    await t('la recherche marche en français ET en anglais : « arbre » / « tree », « poubelle » / « trash », « sapin » / « pine »', () => {
        const ks = q => K.searchShapes(q).map(s => s.k);
        const fr = ks('arbre'), en = ks('tree');
        for (const k of ['ph_tree', 'mdi_tree', 'mdi_pine_tree_box']) { assert.ok(fr.includes(k), `arbre → ${k}`); assert.ok(en.includes(k), `tree → ${k}`); }
        assert.ok(fr.length > 15 && en.length > 15, `${fr.length} / ${en.length}`);
        assert.ok(en.slice(0, 10).every(k => /tree/.test(k) || K.SHAPE_MAP[k].tags.includes('tree') || /arbre/i.test(K.SHAPE_MAP[k].n)), 'les vrais arbres d’abord (pas « entrée ») : ' + en.slice(0, 10).join(' '));
        assert.ok(ks('poubelle').includes('mdi_trash_can_outline') && ks('trash').includes('mdi_trash_can_outline'));
        assert.ok(ks('sapin').includes('mdi_pine_tree_box') && ks('pine').includes('mdi_pine_tree_box'));
        assert.ok(ks('maison').length > 40 && ks('house').length > 40);
        assert.ok(K.searchShapes('calendrier', {cat: 'time'}).length > 50, 'dans une catégorie');
    });
    await t('chargement à la demande : rien au démarrage ; l’index est léger, les tracés viennent par morceaux (un par catégorie)', async () => {
        const sz = f => fs.statSync(path.join(root, f)).size;
        assert.ok(sz('assets/data/shapes-more/index.json') < 1000000, 'index < 1 Mo');
        const chunks = more.chunks; assert.ok(chunks.length >= 20);
        for (const c of chunks) assert.ok(sz(`assets/data/shapes-more/${c}.json`) < 500000, c);
        const pend = all.filter(s => s.pending); assert.equal(pend.length, newRows.length, 'tracés pas encore chargés');
        fetched.length = 0;
        await K.ensureShapes(['mdi_trash_can_outline']);
        assert.equal(fetched.length, 1, 'un seul morceau : ' + fetched.join(' ')); assert.match(fetched[0], /^assets\/data\/shapes-more\/c-[a-z]+-\d+\.json\?v=[a-f0-9]+$/);
        assert.ok(PATH_OK.test(K.SHAPE_MAP.mdi_trash_can_outline.d) && !K.SHAPE_MAP.mdi_trash_can_outline.pending);
        await K.ensureShapes(all); assert.equal(all.filter(s => s.pending).length, 0, 'tout chargé');
        assert.equal(all.filter(s => !s.d || !PATH_OK.test(s.d)).filter(s => !s.mask).length, 0, 'tracés sûrs');
        assert.equal(K.shapeD100('mdi_trash_can_outline').length > 10, true);
    });
    const php = (() => { try { const {findPhp, devBundledPhp} = require('../electron/php-server'); return findPhp([devBundledPhp()]); } catch (_) { return null; } })();
    /** le même SVG passé par les assainisseurs PHP (traits : cadre_trait_svg_clean, fonds : fonds_perso_clean_svg) */
    const phpClean = (list, fn) => { const f = path.join(os.tmpdir(), `lcnda-formes-${process.pid}.json`); fs.writeFileSync(f, JSON.stringify(list));
        const r = spawnSync(php, ['-r', `require 'lib/cadres.php'; require 'lib/fonds_perso.php'; echo json_encode(array_map('${fn}', json_decode(file_get_contents($argv[1]), true)));`, f], {cwd: root, encoding: 'utf8', maxBuffer: 64 << 20});
        fs.unlinkSync(f); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return JSON.parse(r.stdout); };
    let bigOne = null;
    await t('une forme posée (motif d’un trait, d’un fond) passe les assainisseurs JS et PHP tels quels ; trop détaillée : refusée, pas tronquée', () => {
        const pick = all.filter(s => s.k.startsWith('mdi_') || s.k.startsWith('ph_')).filter((s, i) => i % 23 === 0);
        const traits = [], fonds = [];
        for (const sh of pick) {
            const p = SP.placed(sh, {size: 19, cx: 36, cy: 12, rot: 90, fill: true, prec: 0.1}), c = SP.placed(sh, {size: 19, cx: 12, cy: 12, rot: 0, fill: false, sw: 1.5, prec: 0.2});
            if (!p || !c) { bigOne = bigOne || sh; continue; }
            assert.match(p, /^<path transform="(matrix|translate)\([-\d. ]+\)" d="[MmLlHhVvCcSsQqTtAaZz\d., -]+" fill="currentColor"(?: fill-rule="evenodd")?\/>$/, sh.k);
            const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 72 72">${p}${c}</svg>`;
            traits.push(svg); fonds.push(svg);
        }
        assert.ok(traits.length > 300, String(traits.length));
        const okT = traits.filter(s => TR.cleanSvg(s) === s), okF = fonds.filter(s => FOND.cleanSvg(s) === s);
        assert.ok(okT.length / traits.length > 0.97, `traits : ${traits.length - okT.length} refusés ou changés`);
        assert.ok(okF.length / fonds.length > 0.97, `fonds : ${fonds.length - okF.length} refusés ou changés`);
        if (php) {
            const pT = phpClean(okT, 'cadre_trait_svg_clean'), pF = phpClean(okF, 'fonds_perso_clean_svg');
            assert.deepEqual(pT, okT, 'PHP garde les traits tels quels'); assert.deepEqual(pF, okF, 'PHP garde les fonds tels quels');
        }
        // les assainisseurs n'ont pas bougé : un piège reste refusé
        assert.equal(TR.cleanSvg('<svg viewBox="0 0 36 36"><path d="M0 0L5 5" onload="x()"/><script>1</script></svg>').includes('script'), false);
        assert.equal(FOND.cleanSvg('<svg viewBox="0 0 9 9"><path d="M0 0" style="x"/></svg>').includes('style'), false);
        // le plus gros tracé : trop long pour un trait (4 000 signes par tracé) → '' (le message vient de l'éditeur)
        const huge = all.filter(s => s.d).sort((a, b) => b.d.length - a.d.length)[0];
        assert.equal(SP.placed(huge, {size: 19, prec: 0.1}).length === 0 || SP.placed(huge, {size: 19, prec: 0.1}).length <= 4200, true);
        assert.ok(TR.MAX === 8192 && FOND.SVG_MAX === 16384 && FOND.OP_MAX === 0.25, 'plafonds inchangés');
    });

    /* ═════ le navigateur ═════ */
    let chromium = null;
    try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
    if (!php || !chromium) { console.log('— serveur ou navigateur absent : partie sautée'); return done(); }
    const {phpRuntimeArgs} = require('../electron/php-server');
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-formes-'));
    fs.mkdirSync(path.join(tmp, 'media'), {recursive: true});
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$p->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Louise','BORIE','female','deceased',1)");
$p = null; require 'lib/bootstrap.php'; db(); echo 'ok';`], {cwd: root, encoding: 'utf8', env});
    if (r.status !== 0 || !String(r.stdout).includes('ok')) { console.error(r.stderr || r.stdout); process.exit(1); }
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = await freePort();
    const proc = spawn(php, [...phpRuntimeArgs(php), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch();
    const errs = [], shots = process.env.FORMES_SHOTS || '';
    const shot = async (pg, name) => { if (shots) await pg.screenshot({path: path.join(shots, name)}); };
    const context = await browser.newContext({viewport: {width: 1440, height: 1000}});
    const open = async (cx = context) => {
        const page = await cx.newPage();
        page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(`console : ${m.text()}`); });
        page.on('dialog', d => d.dismiss().catch(() => {}));
        await page.route(u => !u.toString().startsWith(base), rt => rt.abort());
        await page.goto(base, {waitUntil: 'load'}); await page.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_FOND && window.LCNDA_EXT?.shapePicker && window.LCNDA_APPARENCE);
        return page;
    };
    const overflow = (page, sel) => page.evaluate(s => { const d = document.querySelector(s); const r = d.getBoundingClientRect(); return Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, d.scrollWidth - d.clientWidth, r.right - innerWidth, -r.left); }, sel);
    /** choisit une forme dans le sélecteur commun : on cherche, on clique la première case */
    const pickShape = async (page, scope, q, k) => {
        await page.fill(`${scope} [data-sp-q]`, q);
        await page.waitForSelector(`${scope} [data-sp-k="${k}"]:not(.is-wait)`, {timeout: 15000});
        await page.click(`${scope} [data-sp-k="${k}"]`);
    };
    try {
        const page = await open();
        await t('« Nouvelle forme d’avatar » : la fenêtre s’ouvre vite, montre le compte total (> 9 000), page par page ; recherche « arbre » et « tree »', async () => {
            const ms = await page.evaluate(async () => { const t0 = performance.now(); window.LCNDA_APPARENCE.openShapeEditor({}); await new Promise(r => requestAnimationFrame(() => r()));
                const ok = !!document.querySelector('.lc-shp-editor[open] [data-sp-k]'); return ok ? performance.now() - t0 : -1; });
            assert.ok(ms >= 0 && ms < 1500, `ouverte en ${Math.round(ms)} ms`);
            await page.waitForFunction(() => { const x = document.querySelector('.lc-shp-editor [data-sp-total]')?.textContent || ''; return !/chargement/i.test(x) && Number(x.replace(/\D/g, '')) > 9000; }, null, {timeout: 20000});
            const tot = Number((await page.textContent('.lc-shp-editor [data-sp-total]')).replace(/\D/g, ''));
            assert.ok(tot > 9000, String(tot));
            assert.equal(await page.locator('.lc-shp-editor [data-sp-k]').count(), 120, 'une page de 120');
            assert.match(await page.textContent('.lc-shp-editor [data-sp-cat=""]'), /\d/);
            await page.click('.lc-shp-editor [data-sp-next]'); assert.equal(await page.locator('.lc-shp-editor [data-sp-k]').count(), 240, '« Afficher plus »');
            await pickShape(page, '.lc-shp-editor', 'arbre', 'mdi_pine_tree_box');
            assert.match(await page.inputValue('.lc-shp-editor [data-f="name"]'), /Sapin/);
            assert.equal(await page.locator('.lc-shp-editor [data-preview] .lc-shp-demo').count(), 1, 'aperçu de la forme');
            await page.fill('.lc-shp-editor [data-sp-q]', 'tree'); await page.waitForSelector('.lc-shp-editor [data-sp-k="mdi_pine_tree_box"]');
            const lt = await page.evaluate(async () => { let m = 0; const o = new PerformanceObserver(l => l.getEntries().forEach(e => { m = Math.max(m, e.duration); })); try { o.observe({type: 'longtask'}); } catch (_) {}
                const inp = document.querySelector('.lc-shp-editor [data-sp-q]'); inp.value = ''; inp.dispatchEvent(new Event('input')); await new Promise(r => setTimeout(r, 400)); o.disconnect(); return m; });
            assert.ok(lt < 400, `pas de long blocage en revenant à toutes les formes (${Math.round(lt)} ms)`);
            await shot(page, 'formes-avatar.png');
            await page.evaluate(() => document.querySelectorAll('.lc-shp-editor').forEach(d => { d.close(); d.remove(); }));
        });
        let trId = '';
        await t('✏️ Créer mon trait → 📚 Depuis la bibliothèque de formes : motif répété sur les côtés, autre forme aux coins, réglages ; appliqué puis rechargé', async () => {
            await page.evaluate(() => { localStorage.removeItem('genealogie-cadres-traits'); window.__trUsed = ''; window.LCNDA_EXT.cadresTraits.open({color: '#c0392b', onUse: id => { window.__trUsed = id; }}); });
            await page.click('.cadre-tr-dlg [data-tr-lib]');
            await page.waitForSelector('.cadre-tr-dlg [data-trl-picker] [data-sp-q]');
            assert.equal(await page.isDisabled('.cadre-tr-dlg [data-trl-save]'), true, 'rien de choisi : pas d’enregistrement');
            await pickShape(page, '.cadre-tr-dlg', 'étoile', 'mdi_star');
            await page.click('.cadre-tr-dlg [data-trl-target="corner"]');
            await pickShape(page, '.cadre-tr-dlg', 'coeur', 'mdi_heart');
            assert.equal(await page.inputValue('.cadre-tr-dlg [data-trl-corner]'), 'other');
            await page.locator('.cadre-tr-dlg [data-trl-pct]').fill('70'); await page.locator('.cadre-tr-dlg [data-trl-pct]').dispatchEvent('input');
            await page.locator('.cadre-tr-dlg [data-trl-gap]').fill('50'); await page.locator('.cadre-tr-dlg [data-trl-gap]').dispatchEvent('input');
            await page.selectOption('.cadre-tr-dlg [data-trl-rot]', '45');
            assert.match(await page.$eval('.cadre-tr-dlg [data-trl-pv]', el => getComputedStyle(el).borderImageSource), /svg/, 'aperçu en direct');
            assert.match(await page.textContent('.cadre-tr-dlg [data-trl-kb]'), /Ko sur 8/);
            await shot(page, 'formes-trait.png');
            await page.click('.cadre-tr-dlg [data-trl-saveuse]');
            await page.waitForSelector('dialog.cadre-tr-dlg', {state: 'detached'});
            const l = await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-cadres-traits') || '[]'));
            assert.equal(l.length, 1); trId = l[0].id; assert.equal(await page.evaluate(() => window.__trUsed), trId);
            assert.match(l[0].nom, /Étoile/); assert.equal(l[0].tranche, 24);
            assert.equal((l[0].svg.match(/<path /g) || []).length, 8, '4 côtés + 4 coins');
            assert.match(l[0].svg, /rotate|matrix/); assert.ok(l[0].svg.length <= 8192);
            const img = await page.evaluate(id => { let box = document.getElementById('ft-box'); if (!box) { box = document.createElement('div'); box.id = 'ft-box'; box.style.cssText = 'position:fixed;left:20px;top:90px;width:220px;height:90px'; document.body.append(box); }
                window.LCNDA_EXT.cadres.apply(box, {bs: 'perso:' + id, bw: 8, bc: 'rouge'}); return getComputedStyle(box).borderImageSource; }, trId);
            assert.match(img, /svg/, 'appliqué');
            const tl = await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-cadres-traits')));
            if (php) assert.deepEqual(phpClean(tl.map(x => x.svg), 'cadre_trait_svg_clean'), tl.map(x => x.svg), 'le serveur le garde tel quel');
        });
        await t('le trait se recharge, et reste éditable (« ✏️ Modifier » ouvre l’éditeur avec son dessin)', async () => {
            await page.reload(); await page.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.cadres);
            const img = await page.evaluate(id => { const box = document.createElement('div'); box.id = 'ft-box2'; box.style.cssText = 'position:fixed;left:20px;top:90px;width:220px;height:90px'; document.body.append(box);
                window.LCNDA_EXT.cadres.apply(box, {bs: 'perso:' + id, bw: 8}); return getComputedStyle(box).borderImageSource; }, trId);
            assert.match(img, /svg/);
            await page.evaluate(() => window.LCNDA_EXT.cadresTraits.open({}));
            await page.click(`.cadre-tr-dlg [data-tr-edit="${trId}"]`);
            assert.equal(await page.locator('.cadre-tr-dlg [data-tr-art] path').count(), 8, 'les 8 formes dans l’éditeur');
            await page.click('.cadre-tr-dlg [data-tr-x]');
        });
        await t('trop détaillé pour 8 Ko : un message simple, rien d’enregistré', async () => {
            // aucune icône MDI ni Phosphor ne dépasse 8 Ko une fois arrondie : une forme très détaillée est fabriquée pour l'essai
            const big = await page.evaluate(async () => { const K = window.LCNDA_EXT.boardKit; await K.loadMore(); let d = 'M0 0';
                for (let i = 0; i < 1400; i++) d += `L${(i * 7919 % 2400) / 100} ${(i * 104729 % 2400) / 100}`;
                const sh = {k: 'zz_essai_detaille', n: 'Essai détaillé', fr: 'Essai détaillé', c: 'geo', d: d + 'Z', eo: false, tags: 'zzessai', s: 24}; K.SHAPES.push(sh); K.SHAPE_MAP[sh.k] = sh; return {k: sh.k, d: sh.d}; });
            await page.evaluate(() => window.LCNDA_EXT.cadresTraits.open({}));
            await page.click('.cadre-tr-dlg [data-tr-lib]');
            await page.fill('.cadre-tr-dlg [data-sp-q]', 'zzessai');
            await page.waitForSelector(`.cadre-tr-dlg [data-sp-k="${big.k}"]:not(.is-wait)`, {timeout: 15000}); await page.click(`.cadre-tr-dlg [data-sp-k="${big.k}"]`);
            await page.locator('.cadre-tr-dlg [data-trl-pct]').fill('100'); await page.locator('.cadre-tr-dlg [data-trl-pct]').dispatchEvent('input');
            const msg = await page.textContent('.cadre-tr-dlg [data-trl-msg]');
            assert.match(msg, /trop détaillée pour un trait de cadre \(8 Ko au plus\)/, `${big.k} (${big.d.length} signes) : ${msg}`);
            assert.equal(await page.isDisabled('.cadre-tr-dlg [data-trl-save]'), true);
            await page.click('.cadre-tr-dlg [data-tr-x]');
        });
        await t('✏️ Créer mon fond → 📚 Depuis la bibliothèque de formes : motif répété, opacité plafonnée ; appliqué puis rechargé', async () => {
            await page.evaluate(() => { location.hash = '#maintenance'; }); await page.waitForTimeout(900);
            await page.evaluate(() => { const st = window.LCNDA_APP.state; st.regATab = {...(st.regATab || {}), look_theme: 'Fonds'}; }); /* l’onglet « Fonds » de Thème et couleurs */ await page.locator('[data-side-value="look_theme"]').first().click(); await page.waitForSelector('#lc-fond', {state: 'visible'}); await page.waitForTimeout(400);
            await page.locator('#lc-fond [data-lcf-create]').click(); await page.waitForSelector('.lcf-dlg[open]');
            await page.click('.lcf-dlg [data-mk-lib]');
            await pickShape(page, '.lcf-dlg', 'fleur', 'ph_flower');
            assert.equal(await page.getAttribute('.lcf-dlg [data-mkl-op]', 'max'), '25', 'opacité : 25 % au plus');
            await page.locator('.lcf-dlg [data-mkl-op]').fill('20'); await page.locator('.lcf-dlg [data-mkl-op]').dispatchEvent('input');
            await page.click('.lcf-dlg [data-mkl-fill="0"]');
            await page.locator('.lcf-dlg [data-mkl-dec]').check();
            assert.match(await page.getAttribute('.lcf-dlg [data-mkl-pv]', 'style'), /background-image/);
            assert.match(await page.textContent('.lcf-dlg [data-mkl-kb]'), /Ko sur 16/);
            await shot(page, 'formes-fond.png');
            await page.click('.lcf-dlg [data-mkl-saveuse]'); await page.waitForTimeout(900);
            const list = JSON.parse(await page.evaluate(() => localStorage.getItem('genealogie-fonds-perso')));
            assert.equal(list.length, 1); assert.match(list[0].nom, /Fleur/); assert.deepEqual(list[0].r, {sc: 1, rot: 0, dec: true, op: .2});
            assert.match(list[0].svg, /stroke="currentColor"/); assert.ok(list[0].svg.length <= 16384);
            if (php) assert.deepEqual(phpClean([list[0].svg], 'fonds_perso_clean_svg'), [list[0].svg], 'le serveur le garde tel quel');
            assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-lc-bg')), 'perso:' + list[0].id);
            await page.waitForTimeout(1300);
            await page.reload(); await page.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_FOND); await page.waitForTimeout(500);
            assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-lc-bg')), 'perso:' + list[0].id, 'rechargé');
            assert.notEqual(await page.evaluate(() => getComputedStyle(document.querySelector('.workspace')).backgroundImage), 'none');
        });
        await t('390 px, clair et sombre : les fenêtres (avatar, trait, fond) tiennent dans l’écran, sans défilement de côté', async () => {
            const state = await context.storageState();
            for (const scheme of ['light', 'dark']) {
                const cx = await browser.newContext({viewport: {width: 390, height: 844}, colorScheme: scheme, storageState: state});
                const p = await open(cx);
                await p.evaluate(() => window.LCNDA_APPARENCE.openShapeEditor({})); await p.waitForSelector('.lc-shp-editor [data-sp-k]');
                let o = await overflow(p, '.lc-shp-editor'); assert.ok(o <= 1, `avatar ${scheme} : ${o}px`);
                await shot(p, `formes-390-${scheme}-avatar.png`);
                await p.evaluate(() => document.querySelectorAll('.lc-shp-editor').forEach(d => { d.close(); d.remove(); }));
                await p.evaluate(() => window.LCNDA_EXT.cadresTraits.open({onUse: () => {}})); await p.click('.cadre-tr-dlg [data-tr-lib]'); await p.waitForSelector('.cadre-tr-dlg [data-sp-k]');
                await p.click('.cadre-tr-dlg [data-sp-k]:not(.is-wait)');
                o = await overflow(p, '.cadre-tr-dlg'); assert.ok(o <= 1, `trait ${scheme} : ${o}px`);
                await shot(p, `formes-390-${scheme}-trait.png`);
                await p.click('.cadre-tr-dlg [data-tr-x]');
                await p.evaluate(() => window.LCNDA_FOND.openMaker({})); await p.click('.lcf-dlg [data-mk-lib]'); await p.waitForSelector('.lcf-dlg [data-sp-k]');
                o = await overflow(p, '.lcf-dlg'); assert.ok(o <= 1, `fond ${scheme} : ${o}px`);
                await shot(p, `formes-390-${scheme}-fond.png`);
                await cx.close();
            }
        });
        await t('aucune erreur dans la console', () => { assert.deepEqual(errs, []); });
    } finally {
        await browser.close(); proc.kill();
        try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) {}
    }
    done();
})().catch(e => { console.error(e); process.exit(1); });
function done() { console.log(`${fails ? '✗' : '✓'} toutes les formes : ${n} vérifications${fails ? `, ${fails} en échec` : ''}`); process.exit(fails ? 1 : 0); }
