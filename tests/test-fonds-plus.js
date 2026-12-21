'use strict';
/** 🧩 Fond des pages, en plus (assets/js/app-fond.js) : les ~26 fonds ajoutés, les groupes repliables, « ✏️ Créer mon fond »
 *  (vierge, à partir d'un fond, recharger), le SVG assaini (JS et PHP), la clé « genealogie-fonds-perso » gardée par « toute l'app »,
 *  le contraste du texte en clair et en sombre, et pas de débordement à 390 px.
 *  node tests/test-fonds-plus.js   (FONDS_SHOTS=dossier pour des captures) */
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), os = require('os'), net = require('net');
const {spawn, spawnSync} = require('child_process');
const root = path.join(__dirname, '..');
const read = s => fs.readFileSync(path.join(root, s), 'utf8');
const store = {};
global.window = {}; global.localStorage = {getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }};
require('../assets/js/app-fond.js');
const F = window.LCNDA_FOND;
let n = 0;
const t = async (name, fn) => { await fn(); n++; console.log('✓', name); };
const OLD = ['carreaux', 'uni', 'points', 'ligne', 'milli', 'grain', 'toile', 'degrade', 'registre', 'verge', 'arbre', 'cartes', 'tomettes', 'halo', 'photo'];
const NEW = F.KINDS.map(k => k[0]).filter(k => !OLD.includes(k));
const TRAP = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" onload="alert(1)"><script>alert(1)</script><style>*{background:url(http://x.test/a.png)}</style>`
    + `<foreignObject><div xmlns="http://www.w3.org/1999/xhtml">x</div></foreignObject><circle cx="5" cy="5" r="2" fill="url(http://x.test/y)" onclick="x()" style="fill:red"/>`
    + `<a href="javascript:alert(1)"><rect width="3" height="3"/></a><image href="http://x.test/i.png"/><use href="#g"/><linearGradient id="g"><stop offset="0" stop-color="#fff"/><script>1</script></linearGradient>`
    + `<rect width="4" height="4" fill="url(#g)" transform="translate(1 1)"/><path d="M0 0L5 5" stroke="currentColor"/>texte<!-- note --></svg>`;
const CLEAN = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20"><circle cx="5" cy="5" r="2"/><linearGradient id="g"><stop offset="0" stop-color="#fff"/></linearGradient><rect width="4" height="4" fill="url(#g)" transform="translate(1 1)"/><path d="M0 0L5 5" stroke="currentColor"/></svg>';

const dec = img => String(img).replace(/data:image\/svg\+xml;utf8,([^"]*)/g, (m, x) => decodeURIComponent(x));
/* le contraste : la pire couleur du fond (le motif au plus fort par-dessus le papier) contre le texte */
const lum = rgb => { const c = rgb.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
function worst(img) {
    const s = dec(img); let best = {a: 0, c: [0, 0, 0]};
    for (const m of s.matchAll(/rgba\((\d+),(\d+),(\d+),([\d.]+)\)/g)) { const a = +m[4]; if (a > best.a) best = {a, c: [+m[1], +m[2], +m[3]]}; }
    for (const m of s.matchAll(/values='([^']+)'/g)) { const v = m[1].trim().split(/\s+/).map(Number); if (v.length !== 20) continue;
        const a = Math.min(1, v.slice(15).reduce((x, y) => x + Math.max(0, y), 0)); /* l'alpha au plus fort : la somme des coefficients positifs */ if (a > best.a) best = {a, c: [v[4], v[9], v[14]].map(x => Math.round(x * 255))}; }
    for (const m of s.matchAll(/opacity='([\d.]+)'/g)) if (+m[1] > best.a) best.a = +m[1];
    return best;
}

(async () => {
    await t('une vingtaine de fonds en plus (26), tous rangés dans un groupe et un seul', () => {
        assert.ok(NEW.length >= 20, `${NEW.length} nouveaux`);
        assert.equal(F.KINDS.length, OLD.length + NEW.length);
        const all = F.GROUPS.flatMap(g => g[2]);
        assert.deepEqual([...all].sort(), F.KINDS.map(k => k[0]).sort());
        assert.equal(new Set(all).size, all.length);
        assert.deepEqual(F.GROUPS.map(g => g[0]), ['papiers', 'lignes', 'motifs', 'matieres', 'images']); // « Matières et ambiances » : les fonds venus des tableaux (un seul catalogue)
    });
    await t('chaque nouveau fond s’applique sans erreur, en clair et en sombre, toutes tailles et intensités ; rien ne charge depuis Internet', () => {
        for (const k of NEW) for (const dark of [false, true]) for (const bgSize of ['s', 'm', 'l']) for (const bgInt of ['1', '4', '10']) for (const bgColor of ['avant', 'sepia', 'principale', '#12ab34']) {
            const R = F.read({bgKind: k, bgSize, bgInt, bgColor}); assert.equal(R.kind, k);
            const b = F.bgOf(R, {dark, blue: '#c0392b'}, k); assert.ok(b.img && b.img !== 'none', k); assert.ok(b.size, k);
            assert.doesNotMatch(dec(b.img), /https?:\/\/(?!www\.w3\.org\/2000\/svg)/, `${k} : rien d’extérieur`);
            assert.ok(b.img.length < 30000, `${k} : léger (${b.img.length})`);
            if (dark) for (const m of dec(b.img).matchAll(/rgba?\((\d+),(\d+),(\d+)/g)) assert.ok(lum([+m[1], +m[2], +m[3]]) > .5, `${k} : en sombre, le motif s’éclaircit (${m[0]})`);
        }
        assert.match(F.bgOf(F.read({bgKind: 'pois', bgColor: 'principale'}), {blue: '#c0392b'}).img, /192%2C57%2C43|192,57,43/);
    });
    await t('le texte reste lisible : contraste ≥ 4,5 sur la pire teinte du fond, en clair ET en sombre (intensités 4 et 6)', () => {
        const themes = [{dark: false, paper: [251, 251, 249], ink: [17, 17, 17]}, {dark: true, paper: [27, 29, 34], ink: [238, 238, 238]}];
        for (const k of F.KINDS.map(x => x[0]).filter(x => x !== 'uni' && x !== 'photo')) for (const th of themes) for (const bgInt of ['4', '6']) {
            const b = F.bgOf(F.read({bgKind: k, bgInt}), {dark: th.dark}, k), w = worst(b.img);
            assert.ok(w.a <= .45, `${k} : le motif reste pâle (${w.a})`);
            const bg = th.paper.map((p, i) => p * (1 - w.a) + w.c[i] * w.a), r = ratio(bg, th.ink);
            assert.ok(r >= 4.5, `${k} ${th.dark ? 'sombre' : 'clair'} int ${bgInt} : contraste ${r.toFixed(2)}`);
        }
    });
    await t('un SVG piégé est nettoyé (JS) : ni script, ni style, ni on*, ni href, ni url() externe, ni foreignObject, ni texte ; plus de 16 Ko : refusé', () => {
        assert.equal(F.cleanSvg(TRAP), CLEAN);
        assert.equal(F.cleanSvg('<div><svg viewBox="0 0 10 10"/></div>'), '', 'pas de <svg> en tête');
        assert.equal(F.cleanSvg(`<svg viewBox="0 0 10 10">${'<circle cx="1" cy="1" r="1"/>'.repeat(700)}</svg>`), '', 'plus de 16 Ko');
        assert.equal(F.cleanSvg('<svg viewBox="0 0 9999 10"></svg>'), '', 'tuile démesurée');
        assert.equal(F.cleanSvg('<svg viewBox="0 0 10 10"><rect width="1&#x3b;" height="2" fill="java&#115;cript:1"/></svg>'), '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 10 10"><rect height="2"/></svg>');
    });
    await t('… et la même règle côté serveur (lib/fonds_perso.php), pour le défaut du site et la base', () => {
        const php = spawnSync('php', ['-r', `require 'lib/fonds_perso.php'; echo fonds_perso_clean_svg(stream_get_contents(STDIN));`], {cwd: root, input: TRAP, encoding: 'utf8'});
        if (php.status !== 0 && /not found|ENOENT/.test(String(php.error || ''))) { console.log('  — php absent : sauté'); return; }
        assert.equal(php.stdout, CLEAN);
        const v = spawnSync('php', ['-r', `require 'lib/fonds_perso.php'; echo fonds_perso_clean_value(stream_get_contents(STDIN));`], {cwd: root, encoding: 'utf8',
            input: JSON.stringify([{id: 'abcd1234', nom: '<b>Mon</b> fond', svg: TRAP, r: {sc: 2, rot: 45, dec: 1, op: .9}}, {id: 'x', svg: TRAP}])});
        assert.deepEqual(JSON.parse(v.stdout), [{id: 'abcd1234', nom: 'bMon/b fond', svg: CLEAN, r: {sc: 2, rot: 45, dec: true, op: .12}}]);
        assert.match(read('api.php'), /if \(\$key === 'genealogie-fonds-perso'\) \{ return fonds_perso_clean_value\(\$value\); \}/);
        assert.match(read('lib/settings.php'), /genealogie-fonds-perso.*fonds_perso_clean_value/);
    });
    await t('un fond à moi : gardé dans « genealogie-fonds-perso », choisi par « perso:<id> », opacité plafonnée à 25 % même à l’intensité 10', () => {
        assert.ok(F.persoWrite([{id: 'test0001', nom: 'Essai', svg: '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="4" fill="currentColor"/></svg>', r: {sc: 1.5, rot: 45, dec: true, op: .25}}]));
        const list = JSON.parse(store['genealogie-fonds-perso']); assert.equal(list.length, 1); assert.equal(list[0].r.rot, 45);
        assert.equal(F.read({bgKind: 'perso:test0001'}).kind, 'perso:test0001');
        assert.equal(F.read({bgKind: 'perso:inconnu1'}).kind, 'carreaux', 'un fond disparu : retour au départ');
        for (const dark of [false, true]) { const b = F.bgOf(F.read({bgKind: 'perso:test0001', bgInt: '10'}), {dark}, 'perso:test0001');
            assert.match(dec(b.img), /patternTransform='rotate\(45\)'/); assert.ok(worst(b.img).a <= F.OP_MAX); }
        assert.equal(F.cleanFond({id: 'abcd', svg: '<svg viewBox="0 0 8 8"/>', r: {op: .9, sc: 99, rot: 33}}).r.op, .12);
        F.persoWrite([]); assert.equal(store['genealogie-fonds-perso'], undefined);
        for (const k of Object.keys(F.TILES)) assert.ok(F.tileSvg(k), `« À partir de… » ${k}`);
    });
    await t('la clé est dans SITE_DEFAULT_KEYS (app.js ET api.php) et dans l’inventaire des réglages', () => {
        assert.match(read('assets/js/app.js').match(/const SITE_DEFAULT_KEYS = \[([\s\S]*?)\];/)[1], /'genealogie-fonds-perso'/);
        assert.match(read('api.php').match(/function site_defaults_allowed_keys\(\): array\s*\{([\s\S]*?)\];/)[1], /'genealogie-fonds-perso'/);
        assert.match(read('docs/reglages-inventaire.md'), /\| `genealogie-fonds-perso` \| local \| app-fond\.js \| oui \|/);
    });

    /* ═════ le serveur et le navigateur ═════ */
    let chromium = null;
    try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
    let phpPath = null;
    try { const {findPhp, devBundledPhp} = require('../electron/php-server'); phpPath = findPhp([devBundledPhp()]); } catch (_) { phpPath = null; }
    if (!phpPath || !chromium) { console.log('— serveur ou navigateur absent : partie sautée'); console.log(`✓ fonds en plus : ${n} vérifications`); return; }
    const {phpRuntimeArgs} = require('../electron/php-server');
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-fonds-'));
    fs.mkdirSync(path.join(tmp, 'media'), {recursive: true});
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$p->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Louise','BORIE','female','deceased',1)");
$p = null; require 'lib/bootstrap.php'; db(); echo 'ok';`], {cwd: root, encoding: 'utf8', env});
    if (r.status !== 0 || !String(r.stdout).includes('ok')) { console.error(r.stderr || r.stdout); process.exit(1); }
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = Number(process.env.FONDS_PORT) || await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch();
    const errs = [], shots = process.env.FONDS_SHOTS || '';
    const shot = async (loc, name) => { if (!shots) return; const pg = loc.page ? loc.page() : loc; if (loc.page) await loc.evaluate(el => el.scrollIntoView({block: 'start'})); await pg.screenshot({path: path.join(shots, name)}); };
    const context = await browser.newContext({viewport: {width: 1440, height: 1000}});
    const open = async (ctx = context) => {
        const page = await ctx.newPage();
        page.on('pageerror', e => errs.push(e.message)); page.on('crash', () => console.error('!! la page a planté')); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(`console : ${m.text()}`); });
        page.on('dialog', d => d.dismiss().catch(() => {}));
        await page.route(u => !u.toString().startsWith(base), rt => rt.abort());
        await page.goto(base, {waitUntil: 'load'}); await page.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_FOND);
        return page;
    };
    const goTheme = async page => { await page.evaluate(() => { location.hash = '#maintenance'; }); await page.waitForTimeout(900);
        await page.evaluate(() => { const st = window.LCNDA_APP.state; st.regATab = {...(st.regATab || {}), look_theme: 'Fonds'}; }); /* l’onglet « Fonds » de Thème et couleurs */ await page.locator('[data-side-value="look_theme"]').first().click(); await page.waitForSelector('#lc-fond', {state: 'visible'}); await page.waitForTimeout(400); };
    const groupsState = page => page.$$eval('#lc-fond .lcf-gh', bs => bs.map(b => [b.dataset.lcfGroup, b.getAttribute('aria-expanded')]));
    const drag = async (page, from, to) => { const box = await page.locator('[data-mk-canvas]').boundingBox();
        await page.mouse.move(box.x + box.width * from[0], box.y + box.height * from[1]); await page.mouse.down();
        await page.mouse.move(box.x + box.width * to[0], box.y + box.height * to[1], {steps: 4}); await page.mouse.up(); };
    try {
        const page = await open();
        await t('les groupes sont fermés au départ, sauf celui du fond choisi (petits carreaux → « Lignes et grilles ») ; ▸ / ▾ ; badges gardés', async () => {
            await goTheme(page);
            assert.deepEqual(await groupsState(page), [['papiers', 'false'], ['lignes', 'true'], ['motifs', 'false'], ['matieres', 'false'], ['images', 'false']]);
            assert.equal(await page.locator('#lc-fond .lcf-ch').count(), F.GROUPS.find(g => g[0] === 'lignes')[2].length); // 14 : + lignes, cahier d’écolier, petites croix, hachures
            assert.match(await page.locator('#lc-fond [data-lcf-group="lignes"]').textContent(), /▾/);
            assert.match(await page.locator('#lc-fond [data-lcf-group="motifs"]').textContent(), /▸/);
            assert.equal(await page.locator('#lc-fond .lcf-pill.is-def').count(), 1);
            assert.ok(await page.locator('#lc-fond .lcf-pill:not(.is-def)').count() >= 8);
            await shot(page.locator('#lc-fond'), 'fonds-1440-groupes.png');
            await page.locator('#lc-fond [data-lcf-group="motifs"]').click();
            assert.equal(await page.locator('#lc-fond [data-lcf-group="motifs"]').getAttribute('aria-expanded'), 'true');
            await page.locator('#lc-fond [data-lcf-kind="seigaiha"]').click(); await page.waitForTimeout(900);
            assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-lc-bg')), 'seigaiha');
            await shot(page, 'fonds-1440-seigaiha.png');
        });
        await t('rechargé : le groupe du fond choisi (Motifs) est ouvert, les autres fermés', async () => {
            await page.reload(); await page.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_FOND); await goTheme(page);
            assert.deepEqual(await groupsState(page), [['papiers', 'false'], ['lignes', 'false'], ['motifs', 'true'], ['matieres', 'false'], ['images', 'false']]);
        });
        await t('chaque nouveau fond s’applique dans la page (clair et sombre), sans erreur', async () => {
            const bad = await page.evaluate(NEWK => { const out = [];
                for (const k of NEWK) for (const dark of [false, true]) { window.LCNDA_FOND.apply({bgKind: k, bgInt: '4'}, {dark, blue: '#0066cc', line: ''});
                    const img = getComputedStyle(document.querySelector('.workspace')).backgroundImage; if (!img || img === 'none' || document.documentElement.getAttribute('data-lc-bg') !== k) out.push(`${k}/${dark}`); }
                return out; }, NEW);
            assert.deepEqual(bad, []);
            for (const k of ['kraft', 'jouy', 'boussole', 'plan']) { await page.evaluate(kk => window.LCNDA_FOND.apply({bgKind: kk}, {dark: false}), k); await shot(page, `fonds-1440-${k}.png`); }
            await page.evaluate(() => window.LCNDA_APP.applyDesign?.());
        });
        await t('✏️ Créer mon fond → Vierge : dessiner, régler, enregistrer et utiliser ; rechargé, il est toujours là', async () => {
            await page.locator('#lc-fond [data-lcf-create]').click(); await page.waitForSelector('.lcf-dlg[open]');
            await page.locator('.lcf-dlg [data-mk-blank]').click(); await page.waitForSelector('[data-mk-canvas]');
            await page.locator('.lcf-dlg [data-mk-tool="circle"]').click();
            await drag(page, [.5, .5], [.7, .5]);
            await page.locator('.lcf-dlg [data-mk-tool="line"]').click();
            await drag(page, [0, 0], [1, 1]);
            assert.equal(await page.locator('[data-mk-art] > *').count(), 2);
            await page.locator('.lcf-dlg [data-mk-nom]').fill('Mes ronds');
            await page.locator('.lcf-dlg [data-mk-rot]').selectOption('45'); await page.locator('.lcf-dlg [data-mk-dec]').check();
            await page.locator('.lcf-dlg [data-mk-op]').fill('25');
            await page.locator('.lcf-dlg [data-mk-op]').dispatchEvent('input');
            assert.match(await page.locator('[data-mk-pv-ws]').getAttribute('style'), /background-image/);
            await shot(page.locator('.lcf-dlg'), 'fonds-1440-editeur.png');
            await page.locator('.lcf-dlg [data-mk-saveuse]').click(); await page.waitForTimeout(900);
            const list = JSON.parse(await page.evaluate(() => localStorage.getItem('genealogie-fonds-perso')));
            assert.equal(list.length, 1); assert.equal(list[0].nom, 'Mes ronds'); assert.deepEqual(list[0].r, {sc: 1, rot: 45, dec: true, op: .25});
            assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-lc-bg')), 'perso:' + list[0].id);
            await page.waitForTimeout(1300); // envoyé à la base
            await page.reload(); await page.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_FOND); await page.waitForTimeout(400);
            assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-lc-bg')), 'perso:' + list[0].id);
            await goTheme(page);
            assert.equal(await page.locator('#lc-fond [data-lcf-group="mes"]').getAttribute('aria-expanded'), 'true', 'le groupe « Mes fonds » s’ouvre : il contient le fond choisi');
            await shot(page, 'fonds-1440-perso.png');
        });
        await t('« À partir de… » un fond existant (Pois), puis renommer, dupliquer, supprimer et « ↶ Annuler » (sans confirmation)', async () => {
            await page.locator('#lc-fond [data-lcf-create]').click(); await page.waitForSelector('.lcf-dlg[open]');
            await page.locator('.lcf-dlg [data-mk-from]').selectOption('pois'); await page.locator('.lcf-dlg [data-mk-fromgo]').click();
            assert.ok(await page.locator('[data-mk-art] circle').count() >= 5, 'les pois sont repris');
            await page.locator('.lcf-dlg [data-mk-save]').click(); await page.waitForTimeout(300);
            assert.equal(await page.locator('.lcf-mk-list li').count(), 2);
            await page.locator('.lcf-mk-list li').nth(1).locator('[data-mk-name]').fill('Pois à moi'); await page.locator('.lcf-mk-list li').nth(1).locator('[data-mk-name]').press('Enter');
            await page.locator('.lcf-dlg h2').click(); await page.waitForTimeout(200);
            assert.match(await page.locator('.lcf-mk-msg').textContent(), /renommé/);
            await page.locator('.lcf-mk-list li').nth(1).locator('[data-mk-dup]').click();
            assert.equal(await page.locator('.lcf-mk-list li').count(), 3);
            await page.locator('.lcf-mk-list li').nth(2).locator('[data-mk-del]').click();
            assert.equal(await page.locator('.lcf-mk-list li').count(), 2);
            await page.locator('.lcf-dlg [data-mk-undo]').click();
            assert.equal(await page.locator('.lcf-mk-list li').count(), 3);
            await shot(page.locator('.lcf-dlg'), 'fonds-1440-mes-fonds.png');
            await page.locator('.lcf-mk-list li').nth(1).locator('[data-mk-use]').click(); await page.waitForTimeout(700);
            const nom = await page.evaluate(() => { const id = document.documentElement.getAttribute('data-lc-bg').replace('perso:', ''); return JSON.parse(localStorage.getItem('genealogie-fonds-perso')).find(f => f.id === id)?.nom; });
            assert.equal(nom, 'Pois à moi');
        });
        await t('un SVG piégé glissé dans la clé est nettoyé à la lecture, et à l’import d’un fichier', async () => {
            const got = await page.evaluate(trap => { const L = JSON.parse(localStorage.getItem('genealogie-fonds-perso')); L.push({id: 'piege001', nom: 'Piège', svg: trap, r: {}});
                localStorage.setItem('genealogie-fonds-perso', JSON.stringify(L)); return window.LCNDA_FOND.persoRead().find(f => f.id === 'piege001').svg; }, TRAP);
            assert.equal(got, CLEAN);
            await page.locator('#lc-fond [data-lcf-create]').click(); await page.waitForSelector('.lcf-dlg[open]');
            await page.locator('.lcf-dlg [data-mk-file]').setInputFiles({name: 'piege.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(TRAP)});
            await page.waitForTimeout(300);
            const imported = await page.evaluate(() => window.LCNDA_FOND.persoRead().find(f => f.nom === 'piege'));
            assert.ok(imported); assert.equal(imported.svg, CLEAN);
            await page.keyboard.press('Escape');
        });
        await t('la clé est gardée par « 💾 Réglages enregistrés : toute l’app » (ext.settingsRegistry.isAllKey)', async () => {
            assert.equal(await page.evaluate(() => window.LCNDA_EXT.settingsRegistry.isAllKey('genealogie-fonds-perso')), true);
        });
        await t('mode consultation : pas de « ✏️ Créer mon fond », et rien n’est écrit', async () => {
            const res = await page.evaluate(() => { document.body.classList.add('is-kiosk'); const before = localStorage.getItem('genealogie-fonds-perso');
                const ok = window.LCNDA_FOND.persoWrite([]); const dlg = window.LCNDA_FOND.openMaker({}); document.getElementById('lc-fond').lcfDraw();
                const hidden = document.querySelector('[data-lcf-minebar]').hidden; document.body.classList.remove('is-kiosk'); document.getElementById('lc-fond').lcfDraw();
                return {ok, dlg, hidden, same: localStorage.getItem('genealogie-fonds-perso') === before}; });
            assert.deepEqual(res, {ok: false, dlg: null, hidden: true, same: true});
        });
        await t('390 px, clair et sombre : le cadre et la fenêtre tiennent dans l’écran, sans défilement de côté', async () => {
            const state = await context.storageState();
            for (const scheme of ['light', 'dark']) {
                const ctx = await browser.newContext({viewport: {width: 390, height: 900}, colorScheme: scheme, storageState: state});
                const p = await open(ctx); await goTheme(p);
                await p.locator('#lc-fond [data-lcf-group="papiers"]').click();
                let over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
                assert.ok(over <= 1, `${scheme} : ${over}px de trop`);
                await shot(p.locator('#lc-fond'), `fonds-390-${scheme}.png`);
                await p.locator('#lc-fond [data-lcf-create]').click(); await p.waitForSelector('.lcf-dlg[open]'); await p.locator('.lcf-dlg [data-mk-blank]').click();
                over = await p.evaluate(() => { const d = document.querySelector('.lcf-dlg'); return Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, d.scrollWidth - d.clientWidth, d.getBoundingClientRect().right - innerWidth); });
                assert.ok(over <= 1, `fenêtre ${scheme} : ${over}px de trop`);
                await shot(p.locator('.lcf-dlg'), `fonds-390-${scheme}-editeur.png`);
                await ctx.close();
            }
        });
        await t('aucune erreur dans la console', () => { assert.deepEqual(errs, []); });
    } finally {
        await browser.close(); proc.kill();
        try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) {}
    }
    console.log(`✓ fonds en plus : ${n} vérifications`);
})().catch(e => { console.error(e); process.exit(1); });
