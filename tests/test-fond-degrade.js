'use strict';
/** 🌈 Dégradé derrière le motif (✏️ Nouveau fond ; assets/js/app-fond-degrade.js, app-fond.js) et 📑 fonds par onglet (la Carte aussi).
 *  Maquette validée : docs/design/fond-degrade.html.
 *  1. le moteur commun : linéaire, radial, conique ; compatible avec le dégradé du design des arbres ; injections nettoyées (JS et PHP) ;
 *     les modèles tout prêts (une vingtaine, groupés) restent doux et lisibles à la force de départ ; la clé des fonds par onglet est gardée.
 *  2. dans l'app : la case est là ; ajouter, glisser, ← →, enlever une couleur avec « ↶ Annuler » ; les trois sortes ; un modèle ;
 *     la force plafonnée ; l'aperçu sombre ; enregistrer et utiliser ; un seul onglet (les autres gardent le fond général) ;
 *     la Carte autour de la carte, jamais sur les tuiles ; 390 px ; mode consultation ; aucune erreur.
 *  Lancer : node tests/test-fond-degrade.js   (DEG_SHOTS=dossier pour des captures) */
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const read = s => fs.readFileSync(path.join(appRoot, s), 'utf8');
const SHOTS = process.env.DEG_SHOTS || '';
let failed = 0, n = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const lum = rgb => { const c = rgb.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
const rgbas = s => [...String(s).matchAll(/rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/g)].map(m => ({c: [+m[1], +m[2], +m[3]], a: +m[4]}));

(async () => {
    /* ═════ 1. le moteur, sans navigateur ═════ */
    global.window = {};
    require('../assets/js/app-fond-degrade.js');
    const G = window.LCNDA_GRAD;
    const S2 = [['#ffd6a5', 0], ['#a0c4ff', 100]];
    await t('le moteur : linéaire, radial et conique donnent le bon CSS ; un dégradé d’arbre d’avant donne la même chaîne qu’avant', () => {
        assert.equal(G.layerCss({type: 'linear', angle: 90, stops: S2}), 'linear-gradient(90deg,rgba(255,214,165,1) 0%,rgba(160,196,255,1) 100%)');
        assert.equal(G.layerCss({type: 'radial', stops: S2, op: 50}), 'radial-gradient(circle at 50% 45%,rgba(255,214,165,0.5) 0%,rgba(160,196,255,0.5) 100%)');
        assert.match(G.layerCss({type: 'conic', angle: 30, stops: S2}), /^conic-gradient\(from 30deg at 50% 50%,/);
        assert.match(G.layerCss({type: 'linear', stops: [['#ffffff', 0, 40], ['#000000', 100]]}), /rgba\(255,255,255,0\.4\) 0%/, 'opacité par couleur');
        assert.deepEqual(G.cleanLayer({t: 'grad', type: 'radial', stops: [['#FFFFFF', 0], ['#000000', '100']]}), {t: 'grad', type: 'radial', angle: 180, op: 100, stops: [['#ffffff', 0], ['#000000', 100]]}, 'même forme qu’avant');
        assert.equal(G.cleanLayer({t: 'grad', stops: [['#ffffff', 0]]}), null, 'une seule couleur : refusé');
        const L = G.layers({type: 'radial', cx: 0, cy: 100, stops: S2, force: 35}, {dark: false});
        assert.match(L.img, /^radial-gradient\(circle at 0% 100%,/);
        assert.match(G.layers({type: 'linear', stops: S2, rep: true, soft: 0}).img, /^repeating-linear-gradient\(135deg,.* 25%\)$/, 'répéter en bandes');
    });
    const BAD = {type: 'conic', angle: '1;}body{color:red', cx: 1e9, cy: -5, force: 1e9, rep: 'yes', blend: 'url(x)', soft: '}', grain: 999, where: '</style>', dark: 'autre',
        stops: [...Array.from({length: 50}, (_, i) => ['#' + (100000 + i).toString().slice(0, 6), i * 2, i]), ['red;}', 5], ['#zzzzzz', 1], ['#12345', 1], [null, 2], 'x'], dstops: [['#000000', 0]]};
    await t('les injections sont nettoyées (JS) : couleurs #rrggbb, nombres bornés, 8 couleurs au plus, aucune chaîne CSS libre', () => {
        const g = G.cleanFondGrad(BAD);
        assert.equal(g.stops.length, 8); assert.ok(g.stops.every(s => /^#[0-9a-f]{6}$/.test(s[0]) && s[1] >= 0 && s[1] <= 100 && (s[2] === undefined || (s[2] >= 0 && s[2] < 100))));
        assert.deepEqual([g.angle, g.cx, g.cy, g.force, g.rep, g.blend, g.soft, g.grain, g.where, g.dark], [135, 100, 0, 60, false, 'normal', 40, 30, 'fixe', 'auto']);
        assert.equal(g.dstops, undefined, 'un « autre dégradé » d’une seule couleur : oublié');
        const css = G.layers(BAD).img; assert.doesNotMatch(css, /[;{}<>]|url\(/, css);
        assert.equal(G.cleanFondGrad({type: 'none', stops: S2}), null); assert.equal(G.cleanFondGrad('x'), null);
    });
    await t('… et la même règle côté serveur (lib/fonds_perso.php) ; les fonds par onglet aussi', () => {
        const php = spawnSync('php', ['-r', `require 'lib/fonds_perso.php'; echo json_encode(fonds_perso_clean_grad(json_decode(stream_get_contents(STDIN), true)));`], {cwd: appRoot, input: JSON.stringify(BAD), encoding: 'utf8'});
        if (php.error) { console.log('  — php absent : sauté'); return; }
        assert.deepEqual(JSON.parse(php.stdout), G.cleanFondGrad(BAD));
        const tabs = spawnSync('php', ['-r', `require 'lib/fonds_perso.php'; echo fonds_onglets_clean_value(stream_get_contents(STDIN)) ?? 'null';`], {cwd: appRoot, encoding: 'utf8',
            input: JSON.stringify({carte: 'perso:abcd1234', listes: 'kraft', agenda: 'kraft;}', 'Bad Key': 'kraft', __proto__x: 'url(x)', dashboard: {a: 1}})});
        assert.deepEqual(JSON.parse(tabs.stdout), {carte: 'perso:abcd1234', listes: 'kraft'});
        const one = spawnSync('php', ['-r', `require 'lib/fonds_perso.php'; echo fonds_perso_clean_value(stream_get_contents(STDIN));`], {cwd: appRoot, encoding: 'utf8',
            input: JSON.stringify([{id: 'abcd1234', nom: 'Aube sur Valombre', svg: '<svg viewBox="0 0 8 8"/>', r: {}, g: {type: 'linear', stops: S2}}])});
        assert.equal(JSON.parse(one.stdout)[0].g.type, 'linear', 'le dégradé voyage avec le fond (défaut du site, base)');
    });
    await t('une vingtaine de modèles tout prêts, groupés, aux noms génériques ; tous doux et lisibles à la force de départ (clair et sombre)', () => {
        const all = G.PRESETS.flatMap(g => g[2]);
        assert.ok(all.length >= 20 && all.length <= 26, `${all.length} modèles`); assert.ok(G.PRESETS.length >= 5);
        for (const [nm, stops] of all) for (const dark of [false, true]) {
            const css = G.layers({type: 'linear', stops, force: G.FORCE_DEF}, {dark}).img, paper = dark ? [27, 29, 34] : [251, 251, 249], ink = dark ? [238, 238, 238] : [17, 17, 17];
            for (const {c, a} of rgbas(css)) { const bg = paper.map((p, i) => p * (1 - a) + c[i] * a), r = ratio(bg, ink); assert.ok(r >= 7, `${nm} ${dark ? 'sombre' : 'clair'} : contraste ${r.toFixed(2)}`); }
        }
    });
    await t('la clé « genealogie-fonds-onglets » est dans SITE_DEFAULT_KEYS (app.js ET api.php), nettoyée côté serveur, et dans l’inventaire', () => {
        assert.match(read('assets/js/app.js').match(/const SITE_DEFAULT_KEYS = \[([\s\S]*?)\];/)[1], /'genealogie-fonds-onglets'/);
        assert.match(read('api.php').match(/function site_defaults_allowed_keys\(\): array\s*\{([\s\S]*?)\];/)[1], /'genealogie-fonds-onglets'/);
        assert.match(read('api.php'), /genealogie-fonds-onglets'\) \{ return fonds_onglets_clean_value/);
        assert.match(read('docs/reglages-inventaire.md'), /`genealogie-fonds-onglets`/);
    });

    /* ═════ 2. dans l'app ═════ */
    const phpPath = findPhp([devBundledPhp()]);
    let pw = null;
    for (const m of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    if (!pw || !phpPath) { console.log('— Playwright ou PHP absent : partie navigateur sautée'); if (failed) process.exit(1); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-deg-'));
    const dir = path.join(tmp, 'a'); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$p->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Louise','MAZAUD','female','deceased',1)");
$p = null; require 'lib/bootstrap.php'; db(); echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (r.status !== 0 || !/ok$/.test(r.stdout)) { console.error(r.stderr || r.stdout); process.exit(1); }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await pw.chromium.launch();
    const errors = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|net::ERR/.test(m.text())) errors.push(m.text()); }); p.on('dialog', d => { if (d.type() === 'beforeunload') { d.accept(); return; } errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const context = await browser.newContext({viewport: {width: 1280, height: 900}});
    const open = async (ctx = context) => {
        const p = await ctx.newPage(); watch(p);
        await p.route(u => !u.toString().startsWith(base), rt => rt.fulfill({status: 200, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')}));
        await p.goto(base, {timeout: 120000}); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_FOND && window.LCNDA_GRAD, null, {timeout: 60000}); await p.waitForTimeout(300);
        return p;
    };
    const goTheme = async p => { await p.evaluate(() => { location.hash = '#maintenance'; }); await p.waitForTimeout(900);
        await p.evaluate(() => { const st = window.LCNDA_APP.state; st.regATab = {...(st.regATab || {}), look_theme: 'Fonds'}; }); /* l’onglet « Fonds » de Thème et couleurs */ await p.locator('[data-side-value="look_theme"]').first().click(); await p.waitForSelector('#lc-fond', {state: 'visible'}); await p.waitForTimeout(400); };
    const goTab = async (p, mod) => { await p.evaluate(m => window.LCNDA_APP.setModule(m), mod); await p.waitForFunction(m => document.documentElement.getAttribute('data-page-ouverte') === m, mod); await p.waitForTimeout(500); };
    const shot = async (p, name, loc) => { if (SHOTS) await (loc || p).screenshot({path: path.join(SHOTS, name)}); };
    const pvStyle = p => p.locator('.lcf-dlg [data-mk-pv-ws]').getAttribute('style');
    const stops = p => p.locator('.lcf-dlg [data-gd-stop]').count();
    const undoBtn = p => p.locator('.ui-toast button, .toast button').filter({hasText: '↶ Annuler'}).last();
    const noError = () => assert.deepEqual(errors.splice(0), [], 'aucune erreur JavaScript');
    let fondId = '';
    const page = await open();
    try {
        await t('« ✏️ Créer mon fond » → Vierge : la case « 🌈 Dégradé derrière le motif » est là (Aucun, Linéaire, Radial, Conique, avec ✓ · ✗)', async () => {
            await goTheme(page);
            assert.equal(await page.locator('#lc-fond [data-lgd-scope] [data-lgd-scopev]').count(), 2, '« Appliquer partout » / « Seulement sur cet onglet »');
            await page.locator('#lc-fond [data-lcf-create]').click(); await page.waitForSelector('.lcf-dlg[open]');
            assert.equal(await page.locator('.lcf-dlg .lgd-tabs').count(), 1, 'la liste « Fonds par onglet »');
            await page.locator('.lcf-dlg [data-mk-blank]').click(); await page.waitForSelector('.lcf-dlg [data-mk-grad].lgd');
            assert.match(await page.locator('.lcf-dlg .lgd-h').textContent(), /Dégradé derrière le motif/);
            assert.deepEqual(await page.locator('.lcf-dlg [data-gd-type]').evaluateAll(bs => bs.map(b => b.dataset.gdType)), ['none', 'linear', 'radial', 'conic']);
            assert.match(await page.locator('.lcf-dlg [data-gd-pro]').textContent(), /✓.*·.*✗/);
            assert.equal(await page.locator('.lcf-dlg .lgd-body').isHidden(), true, 'Aucun : rien d’autre');
            assert.doesNotMatch(await pvStyle(page), /gradient\(/, 'Aucun : pas de dégradé dans l’aperçu');
            await page.locator('.lcf-dlg [data-gd-type="linear"]').click();
            assert.equal(await page.locator('.lcf-dlg .lgd-body').isVisible(), true);
            assert.equal(await page.locator('.lcf-dlg [data-gd-colorhost] .ui-color').count(), 1, 'la couleur passe par UI.colorField');
            noError();
        });
        await t('ajouter (clic sur la barre), glisser, ← → au clavier, enlever une couleur avec « ↶ Annuler » ; 2 au moins, 8 au plus', async () => {
            assert.equal(await stops(page), 3);
            await page.locator('.lcf-dlg [data-gd-bar]').evaluate(el => el.scrollIntoView({block: 'center'})); // (la barre des boutons du bas reste collée en bas)
            const bar = await page.locator('.lcf-dlg [data-gd-bar]').boundingBox();
            const hit = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? `${e.tagName}.${e.className} ${[...e.attributes].map(a => a.name).join(',')}` : 'rien'; }, [bar.x + bar.width * .25, bar.y + bar.height / 2]);
            await page.mouse.click(bar.x + bar.width * .25, bar.y + bar.height / 2);
            assert.equal(await stops(page), 4, 'sous la souris : ' + hit + ' ' + JSON.stringify(bar));
            assert.equal(Number(await page.locator('.lcf-dlg [data-gd-pos]').inputValue()), 25);
            // glisser la nouvelle couleur vers 70 %
            const s = await page.locator('.lcf-dlg [data-gd-stop="3"]').boundingBox();
            await page.mouse.move(s.x + s.width / 2, s.y + s.height / 2); await page.mouse.down();
            await page.mouse.move(bar.x + bar.width * .7, s.y + s.height / 2, {steps: 5}); await page.mouse.up();
            assert.equal(Number(await page.locator('.lcf-dlg [data-gd-stop="3"]').getAttribute('aria-valuenow')), 70);
            await page.locator('.lcf-dlg [data-gd-stop="3"]').focus(); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
            assert.equal(Number(await page.locator('.lcf-dlg [data-gd-stop="3"]').getAttribute('aria-valuenow')), 72);
            await page.keyboard.press('ArrowLeft');
            assert.equal(Number(await page.locator('.lcf-dlg [data-gd-stop="3"]').getAttribute('aria-valuenow')), 71);
            assert.match(await pvStyle(page), /71%/, 'l’aperçu suit');
            // enlever, puis « ↶ Annuler »
            await page.locator('.lcf-dlg [data-gd-del]').click();
            assert.equal(await stops(page), 3);
            await undoBtn(page).click(); await page.waitForTimeout(200);
            assert.equal(await stops(page), 4, '« ↶ Annuler » remet la couleur');
            for (let i = 0; i < 2; i++) await page.locator('.lcf-dlg [data-gd-del]').click();
            assert.equal(await stops(page), 2);
            await page.locator('.lcf-dlg [data-gd-del]').click();
            assert.equal(await stops(page), 2, 'il en faut 2 au moins');
            assert.match(await page.locator('.lcf-dlg [data-gd-msg]').textContent(), /au moins 2/);
            for (let i = 0; i < 8; i++) await page.locator('.lcf-dlg [data-gd-add]').evaluate(b => b.click()); // (dégrisé tant qu’il en manque ; la barre du bas, collée, peut le cacher)
            assert.equal(await stops(page), 8, '8 au plus');
            assert.equal(await page.locator('.lcf-dlg [data-gd-add]').isDisabled(), true);
            noError();
        });
        await t('linéaire, radial et conique : le bon CSS dans l’aperçu ; ⇄ Inverser, ⇹ Espacer régulièrement', async () => {
            assert.equal(await stops(page), 8);
            await page.locator('.lcf-dlg [data-gd-even]').click();
            const pos = await page.locator('.lcf-dlg [data-gd-stop]').evaluateAll(es => es.map(e => +e.getAttribute('aria-valuenow')));
            assert.deepEqual(pos, [0, 14, 29, 43, 57, 71, 86, 100]);
            await page.locator('.lcf-dlg [data-gd-rev]').click();
            for (const [k, rx] of [['linear', /linear-gradient\(135deg,/], ['radial', /radial-gradient\(circle at 50% 50%,/], ['conic', /conic-gradient\(from 135deg at 50% 50%,/]]) {
                await page.locator(`.lcf-dlg [data-gd-type="${k}"]`).click(); assert.match(await pvStyle(page), rx, k);
            }
            await page.locator('.lcf-dlg [data-gd-center]').selectOption('hg');
            assert.match(await pvStyle(page), /conic-gradient\(from 135deg at 0% 0%,/);
            await page.locator('.lcf-dlg [data-gd-type="linear"]').click();
        });
        await t('un modèle tout prêt s’applique ; la force est plafonnée à 60 %', async () => {
            assert.ok(await page.locator('.lcf-dlg [data-gd-preset]').count() >= 20);
            await page.locator('.lcf-dlg [data-gd-preset="doux:0"]').click(); // Aube
            assert.equal(await stops(page), 3);
            assert.match(await pvStyle(page), /rgba\(255, ?214, ?165/);
            assert.match(await page.locator('.lcf-dlg [data-gd-msg]').textContent(), /Aube/);
            await page.locator('.lcf-dlg [data-gd-force]').evaluate(el => { el.max = '100'; el.value = '100'; el.dispatchEvent(new Event('input', {bubbles: true})); });
            assert.equal(await page.locator('.lcf-dlg [data-gd-forceout]').textContent(), '60 %');
            const alphas = rgbas(await pvStyle(page)).map(x => x.a);
            assert.ok(alphas.length && Math.max(...alphas) <= .6, `alpha ${Math.max(...alphas)}`);
            await page.locator('.lcf-dlg [data-gd-force]').evaluate(el => { el.max = '60'; el.value = '35'; el.dispatchEvent(new Event('input', {bubbles: true})); });
            await shot(page, 'degrade-1280-editeur.png', page.locator('.lcf-dlg'));
        });
        await t('l’aperçu en sombre : le dégradé s’assombrit tout seul (le texte clair reste lisible)', async () => {
            const light = rgbas(await pvStyle(page));
            await page.locator('.lcf-dlg [data-mk-pv="sombre"]').click();
            assert.equal(await page.locator('.lcf-dlg .lcf-mk-mini.is-dark').count(), 1);
            const dark = rgbas(await pvStyle(page));
            assert.ok(dark.length && Math.max(...dark.map(x => lum(x.c))) < Math.min(...light.map(x => lum(x.c))), 'plus sombre');
            assert.equal(await page.locator('.lcf-dlg [data-gd-type="linear"]').getAttribute('aria-pressed'), 'true', 'le dégradé reste après un redessin');
            await shot(page, 'degrade-1280-sombre.png', page.locator('.lcf-dlg'));
            await page.locator('.lcf-dlg [data-mk-pv="clair"]').click();
        });
        await t('« Enregistrer et utiliser » (partout) : le fond de la page a le dégradé', async () => {
            await page.locator('.lcf-dlg [data-mk-nom]').fill('Aube sur Valombre');
            await page.locator('.lcf-dlg [data-mk-saveuse]').click(); await page.waitForTimeout(700);
            const list = JSON.parse(await page.evaluate(() => localStorage.getItem('genealogie-fonds-perso')));
            const f = list.find(x => x.nom === 'Aube sur Valombre'); assert.ok(f?.g, 'le dégradé est gardé'); fondId = f.id;
            assert.equal(f.g.type, 'linear'); assert.equal(f.g.stops.length, 3);
            const st = await page.evaluate(() => ({bg: document.documentElement.getAttribute('data-lc-bg'), grad: document.documentElement.getAttribute('data-lc-grad'), img: getComputedStyle(document.querySelector('.workspace')).backgroundImage}));
            assert.equal(st.bg, 'perso:' + fondId); assert.equal(st.grad, 'fixe');
            assert.match(st.img, /linear-gradient\(135deg, rgba\(255, 214, 165/);
            noError();
        });
        await t('« Seulement sur cet onglet » : le fond va sur l’onglet choisi, les autres gardent le fond général ; « ✕ Retirer » et « ↶ Annuler »', async () => {
            await page.locator('#lc-fond [data-lcf-group="papiers"]').click();
            await page.locator('#lc-fond [data-lcf-kind="kraft"]').click(); await page.waitForTimeout(300); // le fond général : kraft
            await page.locator('#lc-fond [data-lgd-scopetab]').selectOption('dashboard');
            assert.equal(await page.locator('#lc-fond [data-lgd-scopev][value="tab"]').isChecked(), true);
            if (await page.locator('#lc-fond [data-lcf-group="mes"]').getAttribute('aria-expanded') !== 'true') await page.locator('#lc-fond [data-lcf-group="mes"]').click();
            await page.locator(`#lc-fond [data-lcf-kind="perso:${fondId}"]`).click(); await page.waitForTimeout(300);
            assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-fonds-onglets'))), {dashboard: 'perso:' + fondId});
            assert.match(await page.locator('#lc-fond [data-lgd-tabs]').textContent(), /Aube sur Valombre/);
            await page.locator('#lc-fond [data-lgd-scopev][value="all"]').check();
            await page.waitForTimeout(600);
            await goTab(page, 'dashboard');
            assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-lc-bg')), 'perso:' + fondId);
            assert.match(await page.evaluate(() => getComputedStyle(document.querySelector('.workspace')).backgroundImage), /linear-gradient/);
            await goTab(page, 'listes');
            assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-lc-bg')), 'kraft', 'les autres onglets : le fond général');
            assert.equal(await page.evaluate(() => document.documentElement.hasAttribute('data-lc-grad')), false);
            await goTheme(page);
            await page.locator('#lc-fond [data-lgd-tabclear="dashboard"]').click();
            assert.equal(await page.evaluate(() => localStorage.getItem('genealogie-fonds-onglets')), null);
            await undoBtn(page).click(); await page.waitForTimeout(300);
            assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-fonds-onglets'))), {dashboard: 'perso:' + fondId}, '« ↶ Annuler » le remet');
            await shot(page, 'degrade-1280-onglets.png', page.locator('#lc-fond'));
            noError();
        });
        await t('la Carte : le dégradé autour de la carte (barre d’outils), jamais sur la carte ni ses tuiles', async () => {
            await page.evaluate(id => window.LCNDA_FOND.tabSet('carte', 'perso:' + id), fondId);
            await goTab(page, 'carte'); await page.waitForSelector('.map-layout > .tool-strip'); await page.waitForTimeout(500);
            const st = await page.evaluate(() => {
                const bi = s => { const e = document.querySelector(s); return e ? getComputedStyle(e).backgroundImage : ''; };
                const stage = document.querySelector('#map-stage').getBoundingClientRect(), hit = document.elementFromPoint(stage.left + stage.width / 2, stage.top + stage.height / 2);
                return {bg: document.documentElement.getAttribute('data-lc-bg'), strip: bi('.map-layout > .tool-strip'), stage: bi('#map-stage'), tiles: bi('#map-tiles'), overlay: bi('#map-overlay'), hitIn: !!hit?.closest('#map-stage')};
            });
            assert.equal(st.bg, 'perso:' + fondId);
            assert.match(st.strip, /linear-gradient\(135deg, rgba\(255, 214, 165/, 'autour de la carte');
            for (const k of ['stage', 'tiles', 'overlay']) assert.doesNotMatch(st[k], /255, 214, 165/, `pas sur ${k}`);
            assert.ok(st.hitIn, 'rien ne se pose par-dessus la carte');
            await shot(page, 'degrade-1280-carte.png');
            await page.evaluate(() => window.LCNDA_FOND.tabSet('carte', ''));
            await goTab(page, 'carte');
            assert.doesNotMatch(await page.evaluate(() => getComputedStyle(document.querySelector('.map-layout > .tool-strip')).backgroundImage), /255, 214, 165/, 'le fond général (kraft) : pas de dégradé');
        });
        await t('injections dans les clés : couleurs piégées, « ;} », nombres énormes, 50 couleurs → nettoyés à la lecture, rien ne passe dans le CSS', async () => {
            const res = await page.evaluate(([bad, id]) => {
                const L = JSON.parse(localStorage.getItem('genealogie-fonds-perso'));
                L.push({id: 'piege001', nom: 'x"};body{display:none}', svg: '<svg viewBox="0 0 8 8"/>', r: {}, g: bad});
                localStorage.setItem('genealogie-fonds-perso', JSON.stringify(L));
                localStorage.setItem('genealogie-fonds-onglets', JSON.stringify({dashboard: 'perso:piege001', carte: 'kraft;}body{x', 'Bad Key': 'kraft', listes: 'perso:nexiste', agenda: 'perso:' + id}));
                const F = window.LCNDA_FOND, g = F.persoGet('perso:piege001').g, tabs = F.tabsRead();
                F.apply({...JSON.parse(localStorage.getItem('genealogie-design') || '{}'), bgKind: 'uni'}, {dark: false});
                window.LCNDA_APP.setModule('dashboard');
                return new Promise(res => setTimeout(() => res({g, tabs, img: getComputedStyle(document.documentElement).getPropertyValue('--lc-grad-img'), bg: document.documentElement.getAttribute('data-lc-bg')}), 700));
            }, [BAD, fondId]);
            assert.equal(res.g.stops.length, 8); assert.equal(res.g.force, 60); assert.equal(res.g.where, 'fixe');
            assert.deepEqual(res.tabs, {dashboard: 'perso:piege001', agenda: 'perso:' + fondId});
            assert.equal(res.bg, 'perso:piege001', 'l’onglet passe devant le fond général (uni)');
            assert.ok(res.img.includes('gradient('), res.img); assert.doesNotMatch(res.img, /[;{}<>]|url\(/);
            await page.evaluate(() => { localStorage.removeItem('genealogie-fonds-onglets'); window.LCNDA_APP.applyDesign?.(); });
        });
        await t('390 px, clair et sombre : la fenêtre et le cadre tiennent dans l’écran, sans défilement de côté ; cibles de 44 px', async () => {
            const state = await context.storageState();
            for (const scheme of ['light', 'dark']) {
                const ctx = await browser.newContext({viewport: {width: 390, height: 900}, colorScheme: scheme, storageState: state});
                const p = await open(ctx); await goTheme(p);
                let over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
                assert.ok(over <= 1, `${scheme} : ${over}px de trop`);
                await p.locator('#lc-fond [data-lcf-create]').click(); await p.waitForSelector('.lcf-dlg[open]'); await p.locator('.lcf-dlg [data-mk-blank]').click();
                await p.locator('.lcf-dlg [data-gd-type="radial"]').click(); await p.locator('.lcf-dlg [data-gd-adv] summary').click();
                over = await p.evaluate(() => { const d = document.querySelector('.lcf-dlg'), g = d.querySelector('.lgd'); return Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, d.scrollWidth - d.clientWidth, d.getBoundingClientRect().right - innerWidth, g.scrollWidth - g.clientWidth); });
                assert.ok(over <= 1, `fenêtre ${scheme} : ${over}px de trop`);
                const small = await p.evaluate(() => [...document.querySelectorAll('.lcf-dlg .lgd button:not(.ui-color-btn), .lcf-dlg .lgd [data-gd-stop], .lcf-dlg .lgd select, .lcf-dlg .lgd input[type=number], .lcf-dlg .lgd-radio')]
                    .filter(e => e.getClientRects().length && !e.closest('.lgd-pl')).map(e => { const r = e.getBoundingClientRect(); return r.height < 43.5 ? `${e.className || e.tagName} ${Math.round(r.height)}` : ''; }).filter(Boolean));
                assert.deepEqual(small, [], 'cibles de 44 px');
                await shot(p, `degrade-390-${scheme}.png`, p.locator('.lcf-dlg'));
                await p.close(); await ctx.close();
            }
            noError();
        });
        await t('mode consultation : le fond se voit, mais rien ne se change (ni éditeur, ni onglet, ni « ✕ Retirer »)', async () => {
            await page.evaluate(id => window.LCNDA_FOND.tabSet('dashboard', 'perso:' + id), fondId);
            await goTheme(page);
            const res = await page.evaluate(id => {
                document.body.classList.add('is-kiosk'); const F = window.LCNDA_FOND, before = localStorage.getItem('genealogie-fonds-onglets');
                const dlg = F.openMaker({pages: true}), set = F.tabSet('listes', 'perso:' + id), w = F.tabsWrite({}); document.getElementById('lc-fond').lcfDraw();
                const out = {dlg, set, w, scopeHidden: document.querySelector('#lc-fond [data-lgd-scope]').hidden, clear: document.querySelectorAll('#lc-fond [data-lgd-tabclear]').length,
                    same: localStorage.getItem('genealogie-fonds-onglets') === before};
                return out;
            }, fondId);
            assert.deepEqual(res, {dlg: null, set: false, w: false, scopeHidden: true, clear: 0, same: true});
            await goTab(page, 'dashboard');
            assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-lc-bg')), 'perso:' + fondId, 'le fond se voit');
            await page.evaluate(() => document.body.classList.remove('is-kiosk'));
        });
        await t('aucune erreur dans la console', () => { noError(); });
    } finally {
        await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true});
    }
    if (failed) { console.error(failed + ' échec(s)'); process.exit(1); }
    console.log(`Tout est bon (${n} vérifications).`);
})().catch(e => { console.error(e); process.exit(1); });
