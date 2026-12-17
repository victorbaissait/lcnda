'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🧩 Les fonds partout :   node tests/test-fonds-partout.js     (SHOTS=dossier pour garder des captures)
 *  (assets/js/app-fond-partout.js : la grille commune des fonds d'app-fond.js, la même que sur les tableaux, dans les autres outils)
 *  Sans navigateur : balises (?v), PHP valide, textes en 8 langues, le serveur garde la clé (présentation, site) et refuse le reste.
 *  Navigateur, pour chaque outil (liseuse, présentation, design des arbres, mise en page, Mon site web, design des trésors) :
 *  la grille groupée (Papiers, Lignes et grilles, Motifs, Matières et ambiances, Images et filigranes), « Mes fonds », survol = aperçu,
 *  Échap = on revient, clic = on garde ; les anciens choix gardés se dessinent comme avant ; « Sans le fond » à l'export / l'impression ;
 *  1440 et 390 px, clair et sombre ; aucune erreur JS ; aucune requête au-dehors. Noms inventés seulement (MAZAUD, LACOMBE, VALOMBRE).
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
let cur = '';
const t = async (name, fn) => { cur = name.split(' :')[0]; try { await Promise.race([fn(), new Promise((_, rej) => setTimeout(() => rej(new Error('plus de 150 s')), 150000).unref())]); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let okN = 0; const ok = (v, m) => { okN++; assert.ok(!!v, m || `vérification n° ${okN} non tenue`); };
function finish() { console.log(`${failed ? '✗' : '✓'} fonds partout : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
/** les tuiles des cartes de l'accueil (pas de ce test) : coupées, et pas comptées comme requêtes au-dehors */
const MAP_TILES = /^https:\/\/([a-z]\.)?(tile\.openstreetmap\.(org|fr)|server\.arcgisonline\.com)\//;
const GROUPS = ['papiers', 'lignes', 'motifs', 'matieres', 'images'];
const MINE = [{ id: 'abcd1234', nom: 'Ronds VALOMBRE', svg: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20"><circle cx="10" cy="10" r="4"/></svg>', r: { sc: 1, rot: 0, dec: false, op: 0.12 } }];

(async () => {
    /* ═════════ 1. sans navigateur ═════════ */
    const phpPath = findPhp([devBundledPhp()]);
    const php = (code, env = process.env) => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    await t('fichiers : balises (?v) après app-fond.js et heritage-boards-fonds.js, JS et PHP valides, rien vers Internet, ni confirm / prompt / alert', () => {
        const idx = src('index.php');
        assert.match(idx, /<script src="assets\/js\/app-fond-partout\.js\?v=\d+" defer><\/script>/);
        assert.match(idx, /<link rel="stylesheet" href="assets\/css\/fonds-partout\.css\?v=\d+">/);
        ok(idx.indexOf('app-fond.js?v=') < idx.indexOf('app-fond-partout.js?v=') && idx.indexOf('heritage-boards-fonds.js?v=') < idx.indexOf('app-fond-partout.js?v='), 'après le catalogue et les tableaux');
        for (const f of ['assets/js/app-fond-partout.js', 'assets/css/fonds-partout.css']) {
            const js = src(f);
            assert.doesNotMatch(js, /https?:\/\/(?!www\.w3\.org)/, f + ' : aucune adresse au-dehors');
            assert.doesNotMatch(js, /\b(confirm|prompt|alert)\(/, f);
        }
        const chk = spawnSync(process.execPath, ['--check', path.join(appRoot, 'assets/js/app-fond-partout.js')], { encoding: 'utf8' }); assert.equal(chk.status, 0, chk.stderr);
        if (phpPath) for (const f of ['lib/fonds_partout.php', 'lib/slideshows.php', 'lib/website.php']) { const r = spawnSync(phpPath, ['-l', f], { cwd: appRoot, encoding: 'utf8' }); assert.equal(r.status, 0, r.stdout + r.stderr); }
    });
    await t('textes : fonds-partout.tsv en 8 langues ; chaque texte des outils touchés a sa ligne', () => {
        const tsv = src('assets/i18n/src/fonds-partout.tsv').split('\n').filter(Boolean);
        assert.equal(tsv[0], 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        for (const r of tsv.slice(1).filter(l => !l.startsWith('#'))) { const c = r.split(' ¦ '); assert.equal(c.length, 8, r); ok(c.every(x => x.trim()), r); }
        const known = new Set(); for (const f of fs.readdirSync(path.join(appRoot, 'assets/i18n/src'))) if (f.endsWith('.tsv')) src('assets/i18n/src/' + f).split('\n').forEach(l => known.add(l.split(' ¦ ')[0]));
        const miss = [...src('assets/js/app-fond-partout.js').matchAll(/\bT\('((?:\\.|[^'])*)'/g)].map(m => m[1].replace(/\\(.)/g, '$1')).filter(s => !known.has(s));
        assert.deepEqual([...new Set(miss)], []);
        for (const s of ['Fond de la liseuse', 'Plus de fonds…', 'Un fond du catalogue (motif, papier…)', 'Fond de la diapositive', 'Fond de l’arbre', 'Choisir le fond…', 'Motif du fond', 'Fond des pages', 'Fond du site', 'Fond de ce trésor', 'Aucun motif', 'Sans motif', 'Sans le fond (moins d’encre)', 'Ce fond est foncé : choisis un texte clair (Texte, plus bas) pour bien lire.']) ok(known.has(s), s);
    });
    await t('le serveur : clés du catalogue et « perso: » gardées (tuile assainie), inconnues refusées ; le CSS du fond du site n’accepte que des dégradés et des images SVG intégrées', () => {
        if (!phpPath) return;
        const out = JSON.parse(php(`require 'lib/website.php'; require 'lib/fonds_partout.php';
$img = 'url("data:image/svg+xml;utf8,%3Csvg%3E%3C%2Fsvg%3E"), linear-gradient(rgba(1,2,3,.1) 1px, transparent 1px)';
echo json_encode([fond_partout_value('fond:kraft'), fond_partout_value('fond:photo'), fond_partout_value('fond:inconnu'), fond_partout_value('perso:abcd1234'), fond_partout_value('perso:../x'), fond_partout_value('kraft'),
 fond_partout_perso('perso:abcd1234', ['nom' => '<b>Ronds</b>', 'svg' => '<svg viewBox="0 0 10 10"><script>1</script><circle cx="5" cy="5" r="2"/></svg>', 'r' => ['op' => 9]]),
 website_fond_clean(['fond' => 'fond:kraft', 'fondImg' => $img, 'fondSize' => '24px 24px, 100% 100%', 'fondRep' => 'repeat, repeat', 'fondCol' => '#D9BD96']),
 website_fond_clean(['fond' => 'fond:kraft', 'fondImg' => 'url(https://x.test/a.png)', 'fondSize' => '1px', 'fondRep' => 'repeat']),
 website_fond_clean(['fond' => 'fond:kraft', 'fondImg' => 'none}body{color:red', 'fondSize' => '1px', 'fondRep' => 'repeat']),
 website_fond_clean(['fond' => 'fond:nope', 'fondImg' => $img, 'fondSize' => '1px', 'fondRep' => 'repeat']),
 website_theme_css(['primary' => '#111111', 'accent' => '#222222', 'bg' => '#ffffff', 'text' => '#000000', 'font' => 'Georgia', 'headFont' => 'Georgia', 'width' => 1100, 'radius' => 8, 'size' => 17] + website_fond_clean(['fond' => 'fond:kraft', 'fondImg' => $img, 'fondSize' => '24px 24px, 100% 100%', 'fondRep' => 'repeat, repeat', 'fondCol' => '#d9bd96']))]);`));
        assert.deepEqual(out.slice(0, 6), ['fond:kraft', '', '', 'perso:abcd1234', '', '']);
        assert.equal(out[6].nom, 'bRonds/b'); assert.doesNotMatch(out[6].svg, /script/); assert.equal(out[6].r.op, 0.12);
        assert.equal(out[7].fond, 'fond:kraft'); assert.equal(out[7].fondCol, '#d9bd96'); assert.match(out[7].fondImg, /^url\("data:image\/svg\+xml;utf8,/);
        assert.deepEqual([out[8], out[9], out[10]], [[], [], []]);
        assert.match(out[11], /html body\{background-color:#d9bd96;background-image:url\("data:image\/svg\+xml;utf8,/);
        // la présentation : le type « fond » accepté, sa clé et sa tuile repassées par lib/fonds_partout.php
        assert.match(src('lib/slideshows.php'), /'image', 'fond'\], true\)/); assert.match(src('lib/slideshows.php'), /fond_partout_value\(\$bg\['k'\]/);
    });

    /* ═════════ 2. navigateur ═════════ */
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    if (!pw || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-fpt-')); const media = path.join(tmp, 'media'); fs.mkdirSync(media);
    const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: media, GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1' };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), path.join(__dirname, 'tresors-design-seed.php')], { cwd: appRoot, encoding: 'utf8', env });
    if (seed.status !== 0 || !/ok$/.test(seed.stdout)) throw new Error(seed.stderr || seed.stdout);
    // une page de registre (une image), pour la liseuse
    fs.writeFileSync(path.join(media, 'registre-p1.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await pw.chromium.launch(), errors = [], outside = [];
    const watch = page => { page.on('pageerror', e => { if (errors.length < 30) errors.push(e.message + ' ' + String(e.stack || '').split('\n').slice(1, 3).join(' ')); }); page.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        page.on('request', r => { const u = r.url(); if (!u.startsWith(base) && !/^(data|blob|about):/.test(u) && !MAP_TILES.test(u) && outside.length < 12) outside.push(`${cur} → ${u}`); }); };
    try {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 }, acceptDownloads: true });
        const offline = c => c.route(u => /^https?:/.test(u.toString()) && !u.toString().startsWith(base), rt => rt.abort()); await offline(ctx); // sans Internet
        await ctx.addInitScript(m => { window.LCNDA_SHEET_LAZY_OFF = true; try { if (!sessionStorage.getItem('fpt-init')) { localStorage.setItem('genealogie-fonds-perso', JSON.stringify(m)); sessionStorage.setItem('fpt-init', '1'); } } catch (_) {} }, MINE);
        const page = await ctx.newPage(); watch(page);
        const shot = async (n, p = page) => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await p.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        const boot = async (p = page) => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_FOND_PARTOUT && window.LCNDA_FOND && window.LCNDA_EXT?.liseuse && window.LCNDA_EXT?.openKeynote && window.LCNDA_EXT?.treeDesign && window.LCNDA_EXT?.openLayoutDoc && window.LCNDA_EXT?.siteWeb && window.LCNDA_EXT?.tresorDesign, null, { timeout: 60000 }); };
        await boot();
        /** la grille ouverte : ses groupes [clé, ouvert ?], le nombre de vignettes, « Mes fonds », pas de « Ma photo » */
        const grid = () => page.evaluate(() => { const p = document.querySelector('.lcf-pop'); if (!p) return null; const r = p.getBoundingClientRect();
            return { groups: [...p.querySelectorAll('.lcf-gh')].map(b => [b.dataset.lcfGroup, b.getAttribute('aria-expanded') === 'true']), on: p.querySelector('.lcf-ch.is-on')?.dataset.lcfKind || '',
                create: !!p.querySelector('[data-lcp-create]'), inDialog: !!p.closest('dialog'), right: r.right, w: window.innerWidth, caps: getComputedStyle(p.querySelector('.lcf-gh b')).fontVariantCaps,
                shadow: getComputedStyle(p).boxShadow, radius: getComputedStyle(p).borderRadius, z: getComputedStyle(p).zIndex, thumbs: [...p.querySelectorAll('.lcf-bg')].filter(x => x.style.backgroundImage || x.style.backgroundColor).length }; });
        /** la fenêtre « Imprimer » commune, interceptée : son option « Sans le fond » et son contenu avec / sans le fond */
        const capturePrint = async (trigger, c = {}) => {
            await page.evaluate(() => { const U = window.LCNDA_UI; window.__fptO0 = U.openPrintDialog; window.__fptGot = null; U.openPrintDialog = o => { window.__fptGot = o; return Promise.resolve(); }; });
            try { await trigger(); await page.waitForFunction(() => window.__fptGot, null, { timeout: 8000 }); }
            finally { await page.evaluate(() => { window.LCNDA_UI.openPrintDialog = window.__fptO0; }); }
            return page.evaluate(async c0 => { const o = window.__fptGot, h = typeof o.html === 'function', html = async nb => String(h ? await o.html({ ...c0, nobg: nb }) : o.html);
                const has = x => /data:image\/svg|201, 164, 107|#c9a46b|47, 74, 60|#2f4a3c/i.test(x);
                return { opt: (o.options || []).some(x => x.key === 'nobg'), withBg: has(await html(false)), noBg: has(await html(true)) }; }, c);
        };
        const openGroup = async g => { if (!(await page.$(`.lcf-pop [data-lcf-group="${g}"][aria-expanded="true"]`))) await page.click(`.lcf-pop [data-lcf-group="${g}"]`); };
        const checkGrid = (G, extra, on) => {
            assert.deepEqual(G.groups.map(x => x[0]), [...(extra ? ['outil'] : []), ...GROUPS, 'mes'], 'les groupes du catalogue, Mes fonds à la fin');
            ok(G.create, '✏️ Créer mon fond'); assert.equal(G.caps, 'small-caps'); assert.equal(G.radius, '0px'); assert.match(G.shadow, /5px 5px 0px/);
            ok(G.right <= G.w, 'pas de débordement'); assert.equal(G.on, on || '');
        };

        /* ── 📖 La liseuse ── */
        await t('liseuse : un ancien choix (Papier) se dessine comme avant ; « 🧩 Plus de fonds… » ouvre la grille groupée, la liseuse en tête, Mes fonds ; survol = aperçu, Échap = on revient', async () => {
            await page.evaluate(() => localStorage.setItem('genealogie-liseuse', JSON.stringify({ bg: 'paper' })));
            await page.evaluate(() => window.LCNDA_EXT.liseuse.open({ rid: 0, title: 'Registre de Valombre', pages: [{ id: 1, media_type: 'image', filename: 'registre-p1.png', title: 'p. 1' }] }));
            await page.waitForSelector('.lis [data-lis-pg]');
            const look = () => page.evaluate(() => { const l = document.querySelector('.lis'), c = getComputedStyle(l); return { bg: l.dataset.bg, color: c.backgroundColor, img: c.backgroundImage, ink: c.color }; });
            let L = await look(); assert.deepEqual([L.bg, L.color, L.img], ['paper', 'rgb(239, 230, 210)', 'none'], 'Papier : comme avant');
            await page.keyboard.press('s'); await page.waitForSelector('.lis [data-lis-set]:not([hidden]) [data-lis-fond]');
            ok(await page.$('.lis [data-lis-seg="bg"][data-v="paper"][aria-checked="true"]'), 'les quatre fonds de la liseuse restent là');
            await page.click('.lis [data-lis-fond]'); await page.waitForSelector('.lcf-pop .lcf-gh');
            let G = await grid(); checkGrid(G, true, 'x:paper'); ok(+G.z > 10050, 'au-dessus de la liseuse');
            assert.deepEqual(G.groups.filter(x => x[1]).map(x => x[0]), ['outil'], 'le groupe du fond choisi est ouvert, les autres fermés');
            ok(G.thumbs >= 4, 'vignettes peintes');
            assert.equal(await page.locator('.lcf-pop [data-lcf-group="outil"] b').textContent(), 'Liseuse');
            await openGroup('images'); assert.equal(await page.locator('.lcf-pop [data-lcf-kind="photo"]').count(), 0, 'pas de « Ma photo » ici');
            await openGroup('matieres'); await page.hover('.lcf-pop [data-lcf-kind="ardoise"]'); await sleep(120);
            L = await look(); assert.equal(L.bg, 'fond'); assert.equal(L.color, 'rgb(47, 74, 60)'); assert.match(L.img, /data:image\/svg/); assert.equal(L.ink, 'rgb(236, 236, 236)', 'texte clair sur l’ardoise');
            await page.keyboard.press('Escape'); await sleep(150);
            assert.equal(await page.$('.lcf-pop'), null); ok(await page.$('.lis'), 'Échap ferme la grille, pas la liseuse');
            L = await look(); assert.deepEqual([L.bg, L.color], ['paper', 'rgb(239, 230, 210)'], 'le fond gardé revient');
            assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-liseuse')).bg), 'paper', 'rien d’enregistré');
            await shot('fpt-liseuse-1440.png');
        });
        await t('liseuse : clic = on garde (Liège, puis un de Mes fonds) ; rouvrir la liseuse = même fond ; les anciens choix restent dans la grille', async () => {
            await page.click('.lis [data-lis-fond]'); await page.waitForSelector('.lcf-pop .lcf-gh');
            await openGroup('matieres'); await page.click('.lcf-pop [data-lcf-kind="liege"]'); await sleep(120);
            assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-liseuse')).bg), 'fond:liege');
            assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.lis')).backgroundColor), 'rgb(201, 164, 107)');
            await openGroup('mes'); await page.click('.lcf-pop [data-lcf-kind="perso:abcd1234"]'); await sleep(120);
            assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-liseuse')).bg), 'perso:abcd1234');
            ok(/data:image\/svg/.test(await page.evaluate(() => getComputedStyle(document.querySelector('.lis')).backgroundImage)), 'Mes fonds : la tuile');
            await openGroup('outil'); await page.click('.lcf-pop [data-lcf-kind="x:white"]'); await sleep(100);
            assert.equal(await page.evaluate(() => document.querySelector('.lis').dataset.bg), 'white', 'un ancien choix, depuis la grille');
            assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.lis')).backgroundImage), 'none');
            await page.click('.lcf-pop [data-lcf-kind="x:custom"]'); await sleep(100); await page.keyboard.press('Escape');
            ok(await page.$('.lis [data-lis-bgc] .ui-colorfield, .lis [data-lis-bgc] input'), 'Couleur à choisir : le sélecteur de couleur de l’app');
            await page.click('.lis [data-lis-fond]'); await page.waitForSelector('.lcf-pop .lcf-gh'); await openGroup('papiers'); await page.click('.lcf-pop [data-lcf-kind="kraft"]'); await page.keyboard.press('Escape');
            await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('.lis')); // fermée (le plein écran quitté, puis retirée)
            await page.evaluate(() => window.LCNDA_EXT.liseuse.open({ rid: 0, title: 'Registre', pages: [{ id: 1, media_type: 'image', filename: 'registre-p1.png' }] })); await page.waitForSelector('.lis:not([hidden]) [data-lis-pg]');
            assert.deepEqual(await page.evaluate(() => { const l = document.querySelector('.lis:not([hidden])'); return [l.dataset.bg, getComputedStyle(l).backgroundColor]; }), ['fond', 'rgb(217, 189, 150)'], 'Kraft gardé');
            await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('.lis:not([hidden])'));
        });

        /* ── 🎞 La présentation ── */
        const knOpen = async () => {
            await page.evaluate(() => window.LCNDA_EXT.openKeynote({ preload: { id: 0, name: 'Les MAZAUD de Valombre', show: { slides: [
                { id: 's1', bg: { type: 'radial', c1: '#fbf3df', c2: '#e3cfa2' }, objs: [{ id: 'o1', t: 'text', x: 100, y: 100, w: 900, h: 200, html: '<p>DIAPO1</p>' }] },
                { id: 's2', bg: { type: 'fond', k: 'fond:liege' }, objs: [{ id: 'o2', t: 'text', x: 100, y: 100, w: 900, h: 200, html: '<p>DIAPO2</p>' }] }] } } }));
            await page.waitForSelector('dialog.kn-dlg[open]'); await sleep(600);
        };
        const knStage = () => page.evaluate(() => { const s = document.querySelector('dialog.kn-dlg[open] .kn-stage .kn-sl') || document.querySelector('dialog.kn-dlg[open] .kn-sl'); const c = getComputedStyle(s); return { color: c.backgroundColor, img: c.backgroundImage }; });
        await t('présentation : un ancien fond (dégradé rond) se dessine comme avant ; « Un fond du catalogue » : la grille groupée dans la fenêtre, survol = aperçu, clic = gardé (et ↶)', async () => {
            await knOpen();
            let S = await knStage(); assert.match(S.img, /radial-gradient\(circle at 50% 40%, rgb\(251, 243, 223\), rgb\(227, 207, 162\)\)/, 'dégradé rond : comme avant');
            await page.click('dialog.kn-dlg[open] [data-kn-tab="slide"]'); await sleep(200);
            await page.selectOption('dialog.kn-dlg[open] [data-kn-s="bg.type"]', 'fond'); await sleep(200);
            await page.click('dialog.kn-dlg[open] [data-kn-x="bgfond"]'); await page.waitForSelector('.lcf-pop .lcf-gh');
            const G = await grid(); checkGrid(G, false, ''); ok(G.inDialog, 'dans la fenêtre de la présentation (sinon inerte)');
            await openGroup('motifs'); await page.hover('.lcf-pop [data-lcf-kind="tomettes"]'); await sleep(150);
            S = await knStage(); ok(/data:image\/svg/.test(S.img), 'aperçu : tomettes');
            await page.keyboard.press('Escape'); await sleep(150); ok(await page.$('dialog.kn-dlg[open]'), 'Échap ferme la grille, pas la présentation');
            await page.click('dialog.kn-dlg[open] [data-kn-x="bgfond"]'); await page.waitForSelector('.lcf-pop .lcf-gh'); await openGroup('matieres');
            await page.click('.lcf-pop [data-lcf-kind="ardoise"]'); await sleep(200); await page.keyboard.press('Escape');
            const bg = await page.evaluate(() => window.LCNDA_EXT.keynoteCurrent.show.slides[0].bg); assert.equal(bg.type, 'fond'); assert.equal(bg.k, 'fond:ardoise');
            S = await knStage(); assert.equal(S.color, 'rgb(47, 74, 60)');
            await shot('fpt-presentation.png');
        });
        await t('présentation : Mes fonds (tuile recopiée), l’ancienne diapositive « liège » ; export PNG avec et « Sans le fond » ; PowerPoint : le fond en image ; impression « Sans le fond »', async () => {
            await page.click('dialog.kn-dlg[open] [data-kn-x="bgfond"]'); await page.waitForSelector('.lcf-pop .lcf-gh'); await openGroup('mes');
            await page.click('.lcf-pop [data-lcf-kind="perso:abcd1234"]'); await sleep(150); await page.keyboard.press('Escape');
            const bg = await page.evaluate(() => window.LCNDA_EXT.keynoteCurrent.show.slides[0].bg); assert.equal(bg.k, 'perso:abcd1234'); ok(bg.perso && /circle/.test(bg.perso.svg), 'la tuile voyage avec la présentation');
            // le pixel d'une diapositive exportée (fond liège de la 2e)
            const px = nobg => page.evaluate(async nb => { const KI = window.LCNDA_EXT.keynoteInternals, c = window.LCNDA_EXT.keynoteCurrent; const s = c.show.slides[1];
                const html = KI.renderSlide(c.show, s, 'raster'); return { liege: /201, 164, 107|#c9a46b/i.test(html), nb }; }, nobg);
            ok((await px(false)).liege, 'la 2e diapositive (liège) se dessine');
            // export PNG par la fenêtre commune : la case « Sans le fond »
            await page.evaluate(() => document.querySelector('dialog.kn-dlg[open] [data-kn-cmd="export"]')?.click()); await page.waitForSelector('dialog.ui-export[open]');
            await page.click('dialog.ui-export[open] [data-fmt="png"]'); await sleep(150);
            ok(await page.isVisible('dialog.ui-export[open] [data-ui-check="nobg"]'), 'case « Sans le fond » pour le PNG');
            const pngPx = async withNo => {
                if (withNo) await page.check('dialog.ui-export[open] [data-ui-check="nobg"]'); else await page.uncheck('dialog.ui-export[open] [data-ui-check="nobg"]');
                const dlP = page.waitForEvent('download'); await page.click('dialog.ui-export[open] [data-ui-go]'); const dl = await dlP; const b64 = fs.readFileSync(await dl.path()).toString('base64');
                return page.evaluate(async b => { const im = new Image(); im.src = 'data:image/png;base64,' + b; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); return [...g.getImageData(3, 3, 1, 1).data].slice(0, 3); }, b64);
            };
            const p1 = await pngPx(false); ok(!(p1[0] > 250 && p1[1] > 250 && p1[2] > 250), `avec le fond : pas blanc (${p1})`);
            await page.evaluate(() => document.querySelector('dialog.kn-dlg[open] [data-kn-cmd="export"]')?.click()); await page.waitForSelector('dialog.ui-export[open]'); await page.click('dialog.ui-export[open] [data-fmt="png"]'); await sleep(150);
            const p2 = await pngPx(true); assert.deepEqual(p2, [255, 255, 255], 'Sans le fond : blanc');
            ok((await px(false)).liege, 'après l’export, le fond revient (pas de reste de « Sans le fond »)');
            // PowerPoint : le fond du catalogue devient une image de la diapositive
            const pp = await page.evaluate(async () => { const KI = window.LCNDA_EXT.keynoteInternals, c = window.LCNDA_EXT.keynoteCurrent; const blob = await KI.buildPptx(JSON.parse(JSON.stringify(c.show)), 'essai');
                const z = await KI.unzip(await (blob.arrayBuffer ? blob.arrayBuffer() : new Blob([blob]).arrayBuffer())); const xml = (await z.text('ppt/slides/slide2.xml')) || '';
                return { media: z.names.filter(n => /media\/.*\.png$/.test(n)).length, blip: /<p:bg>.*?<a:blipFill/.test(xml) }; });
            ok(pp.media >= 2 && pp.blip, `PowerPoint : ${JSON.stringify(pp)}`);
            // impression (⌘P) : la case « Sans le fond »
            const pr = await capturePrint(async () => { await page.focus('dialog.kn-dlg[open] [data-kn-tab="slide"]'); await page.keyboard.press('Control+p'); }, { what: 'slides', per: '1', nums: false, hidden: false, pageMm: [297, 210] });
            ok(pr.opt, 'impression : option « Sans le fond »'); ok(pr.withBg && !pr.noBg, `impression avec / sans le fond ${JSON.stringify(pr)}`);
            await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await sleep(300);
        });

        /* ── 🎨 Le design des arbres ── */
        await t('design des arbres : « Les fonds de l’application » = la grille groupée (plus une liste de clés), Mes fonds de l’app ; un ancien choix se dessine pareil ; survol = aperçu, clic = gardé', async () => {
            const td = (kind) => page.evaluate(k => { const T = window.LCNDA_EXT.treeDesign, d = T.current(); d.bg.kind = k; localStorage.setItem(T.KEY, JSON.stringify(T.clean(d))); const el = document.createElement('div'); T.applyTo(el); return el.style.getPropertyValue('--td-bg'); }, kind);
            const before = { tom: await td('fond:tomettes'), paper: await td('paper') };
            ok(/data:image\/svg/.test(before.tom), 'fond:tomettes : une tuile'); ok(/radial-gradient/.test(before.paper), 'Papier ancien : comme avant');
            await page.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); window.LCNDA_EXT.treeDesign.openEditor({ tab: 'bg', name: 'Jeanne MAZAUD' }); }); await page.waitForSelector('.td-editor[open] .td-preview .td-pv-canvas'); await sleep(200);
            assert.equal(await page.locator('.td-editor[open] details.td-more').count(), 0, 'plus de liste de clés à plat');
            ok(await page.isVisible('.td-editor[open] [data-td-fondcat]'));
            assert.match(await page.textContent('.td-editor[open] [data-td-fondcat]'), /Papier ancien|Aucun motif|Choisir le fond/);
            await page.click('.td-editor[open] [data-td-fondcat]'); await page.waitForSelector('.lcf-pop .lcf-gh');
            const G = await grid(); checkGrid(G, false, ''); ok(G.inDialog);
            await openGroup('papiers'); assert.equal(await page.locator('.lcf-pop [data-lcf-kind="uni"]').count(), 0, 'Uni : déjà dans les fonds de l’arbre');
            const pv = () => page.evaluate(() => { const h = document.querySelector('.td-editor[open] [data-td-preview]'); return getComputedStyle(h.querySelector('.td-pv-canvas')).backgroundImage; });
            await openGroup('motifs'); await page.hover('.lcf-pop [data-lcf-kind="tomettes"]'); await sleep(150); const a = await pv();
            await page.hover('.lcf-pop [data-lcf-kind="pois"]'); await sleep(150); const b = await pv(); ok(a !== b && /data:image\/svg/.test(b), 'survol : l’aperçu de l’arbre change');
            await page.keyboard.press('Escape'); await sleep(150); ok(await page.$('.td-editor[open]'), 'Échap : seulement la grille');
            assert.equal(await page.evaluate(() => window.LCNDA_EXT.treeDesign.current().bg.kind), 'paper', 'rien de gardé');
            await page.click('.td-editor[open] [data-td-fondcat]'); await page.waitForSelector('.lcf-pop .lcf-gh'); await openGroup('mes'); await page.click('.lcf-pop [data-lcf-kind="perso:abcd1234"]'); await sleep(200);
            assert.equal(await page.evaluate(() => window.LCNDA_EXT.treeDesign.current().bg.kind), 'perso:abcd1234', 'Mes fonds de l’app, pour l’arbre');
            await page.keyboard.press('Escape');
            assert.match(await page.textContent('.td-editor[open] [data-td-fondcat]'), /Ronds VALOMBRE/);
            // le clic droit sur une vignette : le menu de l'app, par-dessus la grille ; « ✓ Prendre ce fond »
            await page.click('.td-editor[open] [data-td-fondcat]'); await page.waitForSelector('.lcf-pop .lcf-gh'); await openGroup('motifs');
            await page.click('.lcf-pop [data-lcf-kind="pois"]', { button: 'right' }); await page.waitForSelector('.ui-actmenu');
            ok(await page.evaluate(() => { const m = document.querySelector('.ui-actmenu'), r = m.getBoundingClientRect(); return m.contains(document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height - 4, 30))); }), 'le menu au-dessus de la grille');
            await page.locator('.ui-actmenu [role="menuitem"]', { hasText: 'Prendre ce fond' }).click(); await sleep(200);
            assert.equal(await page.evaluate(() => window.LCNDA_EXT.treeDesign.current().bg.kind), 'fond:pois', 'clic droit → Prendre ce fond');
            await page.keyboard.press('Escape');
            assert.equal(await td('fond:tomettes'), before.tom, 'tomettes : le même dessin qu’avant');
            await shot('fpt-arbre.png');
            await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await sleep(200);
        });

        /* ── 📐 La mise en page ── */
        await t('mise en page : « Motif du fond » sous Papier ; la grille groupée ; un ancien document (papier crème) reste pareil ; le motif voyage avec la tuile ; impression « Sans le fond »', async () => {
            const id = await page.evaluate(async () => { const K = window.LCNDA_EXT.layoutKit, d = K.cleanDoc({ page: { w: 148, h: 210 }, swatches: [{ id: 'sw-paper', name: 'Papier', type: 'color', c: '#f4ead8' }], pages: [{ id: 'p1', master: '', items: [] }] });
                const r = await window.LCNDA_APP.api('save_layout_doc', {}, { method: 'POST', body: { name: 'Livret VALOMBRE', is_design: 0, doc: d } }); return r.result.id; });
            await page.evaluate(id => window.LCNDA_EXT.openLayoutDoc(id, () => {}), id); await page.waitForSelector('dialog.ly-editor[open] .ly-page'); await sleep(500);
            const pg = () => page.evaluate(() => { const p = document.querySelector('dialog.ly-editor[open] .ly-page[data-page="0"]'), c = getComputedStyle(p); return { color: c.backgroundColor, img: c.backgroundImage }; });
            let P = await pg(); assert.deepEqual(P, { color: 'rgb(244, 234, 216)', img: 'none' }, 'papier crème : comme avant');
            await page.click('dialog.ly-editor[open] [data-ly-panel="doc"]'); await page.waitForSelector('dialog.ly-editor[open] [data-ly-fond]');
            await page.click('dialog.ly-editor[open] [data-ly-fond]'); await page.waitForSelector('.lcf-pop .lcf-gh');
            const G = await grid(); checkGrid(G, false, ''); ok(G.inDialog);
            await openGroup('lignes'); await page.hover('.lcf-pop [data-lcf-kind="seyes"]'); await sleep(150);
            P = await pg(); ok(/linear-gradient/.test(P.img), 'aperçu : cahier d’écolier sur la page');
            await page.keyboard.press('Escape'); await sleep(150); P = await pg(); assert.equal(P.img, 'none', 'Échap : le papier seul');
            await page.click('dialog.ly-editor[open] [data-ly-fond]'); await page.waitForSelector('.lcf-pop .lcf-gh'); await openGroup('mes'); await page.click('.lcf-pop [data-lcf-kind="perso:abcd1234"]'); await sleep(200); await page.keyboard.press('Escape');
            const doc = await page.evaluate(() => JSON.parse(JSON.stringify(window.LCNDA_EXT.layoutInternals.doc.page)));
            assert.equal(doc.fond, 'perso:abcd1234'); ok(doc.fondP && /circle/.test(doc.fondP.svg), 'la tuile recopiée dans le document');
            P = await pg(); ok(/data:image\/svg/.test(P.img), 'le motif sur la page'); assert.equal(P.color, 'rgb(244, 234, 216)', 'sur le papier crème');
            ok(await page.evaluate(() => window.LCNDA_EXT.layoutKit.cleanDoc(window.LCNDA_EXT.layoutInternals.doc).page.fondP?.svg?.length > 20), 'cleanDoc garde la tuile');
            // l'impression : la case « Sans le fond »
            const pr = await capturePrint(async () => { await page.focus('dialog.ly-editor[open] [data-ly-fond]'); await page.keyboard.press('Control+p'); }, { mode: 'pages', bleedOn: false, marks: false, annot: false });
            ok(pr.opt, 'option « Sans le fond »'); ok(pr.withBg && !pr.noBg, `avec / sans le fond ${JSON.stringify(pr)}`);
            P = await pg(); ok(/data:image\/svg/.test(P.img), 'après l’impression, le motif revient');
            await shot('fpt-mise-en-page.png');
            await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await sleep(300);
        });

        /* ── 🌐 Mon site web ── */
        await t('Mon site web : « Motif du fond » à côté des couleurs ; la grille groupée ; l’aperçu suit ; enregistré, relu, et le même CSS que le serveur', async () => {
            await page.evaluate(() => { window.LCNDA_EXT.siteWeb.open({ data: window.LCNDA_EXT.siteWeb.blankSite(), name: 'La famille MAZAUD' }); });
            await page.waitForSelector('[data-sw-left="styles"]', { timeout: 30000 }); await sleep(500);
            await page.click('[data-sw-left="styles"]'); await page.waitForSelector('[data-sw-fond]');
            assert.match(await page.textContent('[data-sw-fond]'), /Aucun motif/);
            await page.click('[data-sw-fond]'); await page.waitForSelector('.lcf-pop .lcf-gh');
            const G = await grid(); checkGrid(G, false, ''); ok(G.inDialog);
            await openGroup('papiers'); await page.click('.lcf-pop [data-lcf-kind="kraft"]'); await sleep(300); await page.keyboard.press('Escape');
            const th = await page.evaluate(() => JSON.parse(JSON.stringify(window.LCNDA_EXT.siteWeb.current.site.theme)));
            assert.equal(th.fond, 'fond:kraft'); assert.equal(th.fondCol, '#d9bd96'); assert.match(th.fondImg, /data:image\/svg\+xml/);
            const css = await page.evaluate(t => window.LCNDA_EXT.siteWeb.themeCss(t), th); assert.match(css, /html body\{background-color:#d9bd96;background-image:url\("data:image\/svg/);
            const saved = await page.evaluate(async t => { const s = window.LCNDA_EXT.siteWeb.blankSite(); s.theme = { ...s.theme, ...t }; const r = await window.LCNDA_APP.api('save_website', {}, { method: 'POST', body: { name: 'Site VALOMBRE', data: s } }); const b = await window.LCNDA_APP.api('website', { id: r.result.id }); return b.data.theme; }, th);
            assert.equal(saved.fond, 'fond:kraft'); assert.equal(saved.fondImg, th.fondImg, 'gardé tel quel par le serveur');
            const php2 = JSON.parse(php(`require 'lib/website.php'; echo json_encode(website_theme_css(json_decode(base64_decode('${Buffer.from(JSON.stringify(saved)).toString('base64')}'), true)));`));
            ok(php2.includes(css.split('\n').pop()), 'le site exporté : le même CSS que l’aperçu');
            await shot('fpt-site.png');
            await page.click('[data-sw-fondoff]'); await sleep(150);
            ok(!('fond' in await page.evaluate(() => window.LCNDA_EXT.siteWeb.current.site.theme)), 'Sans motif : retiré');
            await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await sleep(300);
        });

        /* ── ✨ Le design des trésors ── */
        await t('design des trésors : « Motif du fond » ; la grille groupée ; un ancien design (couleurs) reste pareil ; ↶ Annuler ; impression « Sans le fond »', async () => {
            await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await sleep(200);
            await page.evaluate(() => { localStorage.setItem('genealogie-menu-tresors', '1'); localStorage.setItem('genealogie-tresors-design', JSON.stringify({ 'prenoms-sauts': { bg: '#f1e4c3' } })); window.LCNDA_APP.applyMenuOrder?.(); });
            await page.evaluate(k => window.LCNDA_EXT.tresors.open(k), 'prenoms-sauts'); await page.waitForSelector('[data-tr-page="prenoms-sauts"] [data-tr-body] > *', { timeout: 20000 }); await sleep(600);
            const look = () => page.evaluate(() => { const p = document.querySelector('[data-tr-page="prenoms-sauts"]'), c = getComputedStyle(p); return { color: c.backgroundColor, img: c.backgroundImage }; });
            let L = await look(); assert.equal(L.img, 'none'); assert.equal(L.color, 'rgb(241, 228, 195)', 'l’ancien design : même couleur');
            ok(await page.evaluate(() => !!window.LCNDA_EXT.tresorDesign.open('prenoms-sauts'))); await page.waitForSelector('.trd-pop [data-trd-fond]');
            await page.click('.trd-pop [data-trd-fond]'); await page.waitForSelector('.lcf-pop .lcf-gh');
            const G = await grid(); checkGrid(G, false, '');
            await openGroup('motifs'); await page.hover('.lcf-pop [data-lcf-kind="jouy"]'); await sleep(150); L = await look(); ok(/data:image\/svg/.test(L.img), 'aperçu sur la page du trésor');
            await page.keyboard.press('Escape'); await sleep(150); L = await look(); assert.equal(L.img, 'none', 'Échap : rien');
            ok(await page.$('.trd-pop'), 'Échap : seulement la grille');
            await page.click('.trd-pop [data-trd-fond]'); await page.waitForSelector('.lcf-pop .lcf-gh'); await openGroup('motifs'); await page.click('.lcf-pop [data-lcf-kind="jouy"]'); await sleep(200); await page.keyboard.press('Escape');
            assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-tresors-design'))['prenoms-sauts'].fond), 'fond:jouy');
            L = await look(); ok(/data:image\/svg/.test(L.img)); assert.equal(L.color, 'rgb(241, 228, 195)', 'la couleur du fond reste');
            const pr = await capturePrint(() => page.evaluate(() => window.LCNDA_EXT.tresors.T.printNode('Essai', document.querySelector('[data-tr-page="prenoms-sauts"]'))));
            ok(pr.opt, 'impression : option « Sans le fond »'); ok(pr.withBg && !pr.noBg, `avec / sans le fond ${JSON.stringify(pr)}`);
            await page.click('.trd-pop [data-trd-undo]'); await sleep(200);
            ok(!JSON.parse(await page.evaluate(() => localStorage.getItem('genealogie-tresors-design')) || '{}')['prenoms-sauts']?.fond, '↶ Annuler retire le motif');
            await shot('fpt-tresors.png');
            await page.click('.trd-pop [data-trd-close]').catch(() => {});
        });

        /* ── 390 px, sombre ── */
        await t('390 px et sombre : la grille en feuille du bas, sans débordement ; les vignettes et le texte lisibles', async () => {
            const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' }); await offline(ctx2);
            await ctx2.addInitScript(m => { try { localStorage.setItem('genealogie-fonds-perso', JSON.stringify(m)); localStorage.setItem('genealogie-design', JSON.stringify({ preset: 'dark' })); } catch (_) {} }, MINE);
            const p2 = await ctx2.newPage(); watch(p2); await boot(p2);
            await p2.evaluate(() => window.LCNDA_APP.applyDesign?.());
            await p2.evaluate(() => window.LCNDA_EXT.liseuse.open({ rid: 0, title: 'Registre', pages: [{ id: 1, media_type: 'image', filename: 'registre-p1.png' }] })); await p2.waitForSelector('.lis [data-lis-pg]');
            await p2.keyboard.press('s'); await p2.waitForSelector('.lis [data-lis-fond]'); await p2.click('.lis [data-lis-fond]'); await p2.waitForSelector('.lcf-pop .lcf-gh');
            await p2.click('.lcf-pop [data-lcf-group="motifs"]');
            const m = await p2.evaluate(() => { const p = document.querySelector('.lcf-pop'), r = p.getBoundingClientRect(); return { sheet: p.classList.contains('is-sheet'), l: r.left, r: r.right, sw: document.documentElement.scrollWidth, over: [...p.querySelectorAll('*')].filter(x => x.getBoundingClientRect().right > window.innerWidth + 1).length, bg: getComputedStyle(p).backgroundColor, ink: getComputedStyle(p).color }; });
            ok(m.sheet, 'feuille du bas'); ok(m.l >= 0 && m.r <= 390, JSON.stringify(m)); assert.equal(m.over, 0, 'rien ne dépasse'); ok(m.sw <= 390, 'pas de défilement de côté');
            await shot('fpt-390-sombre.png', p2);
            await p2.keyboard.press('Escape'); await p2.keyboard.press('Escape'); await p2.keyboard.press('Escape');
            await ctx2.close();
        });

        await t('aucune erreur JS, aucune fenêtre du navigateur, aucune requête au-dehors', () => {
            assert.deepEqual(errors, []); assert.deepEqual(outside, []);
        });
    } finally {
        await browser.close(); srv.kill();
        try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {}
    }
    finish();
})().catch(e => { console.error(e); process.exit(1); });
