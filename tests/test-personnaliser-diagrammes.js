'use strict';
/**
 * 📊 Diagrammes → « ⚙️ Personnaliser » : trois ajouts (assets/js/heritage-diagram-perso-rangement.js), l'ordre des sections ne change pas.
 *     node tests/test-personnaliser-diagrammes.js        (PDG_SHOTS=<dossier> pour les captures)
 * 1. Sans navigateur : ce que règle chaque section (KEYS), ● « changée », ce qui change entre deux états (diff),
 *    « Copier le style » : l'allure seulement (ni chiffres, ni titre, ni annotations, ni description).
 * 2. Navigateur : l'ordre des sections est celui d'avant ; 🔍 chercher un réglage (sections, réglages d'une section, rien trouvé, Échap) ;
 *    ● et « ↺ Remettre cette section » (↶ Annuler), aussi pour un réglage sans redessin ;
 *    📋 copier le style d'un autre diagramme (↶ Annuler) ; clair / sombre ; 390 px sans défilement de côté ; anglais ; aucune erreur.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
let failed = 0, n = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const J = v => JSON.parse(JSON.stringify(v));

/* ── 1. Bac à sable ── */
const sb = {window: {}, console, setTimeout, clearTimeout, performance, Intl, MutationObserver: class { observe() {} }, CSS: {escape: s => s}, fetch: () => new Promise(() => {}), document: {documentElement: {}, querySelectorAll: () => [], addEventListener() {}, createElement: () => ({})}};
sb.window.LCNDA_APP = {state: {bootstrap: {startPersonId: 1}}};
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-perso.js', 'heritage-diagram-perso-plus2.js', 'heritage-diagram-perso-plus3.js', 'heritage-diagram-perso-rangement.js']) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sb, {filename: f});
const ext = sb.window.LCNDA_EXT, T = ext.diagramPersoTidy;

const sandbox = async () => {
    await t('branché : ext.diagramPersoTidy (bind, paint, changed) et la clé de rangement', () => {
        for (const k of ['bind', 'paint', 'changed', 'search', 'copyStyle']) assert.equal(typeof T[k], 'function', k);
        assert.equal(T.KEY, 'genealogie-diagram-perso-rangement');
        const app = fs.readFileSync(path.join(appRoot, 'assets/js/app.js'), 'utf8'), api = fs.readFileSync(path.join(appRoot, 'api.php'), 'utf8');
        assert.ok(app.includes(`'${T.KEY}'`), 'dans SITE_DEFAULT_KEYS (app.js)'); assert.ok(api.includes(`'${T.KEY}'`), 'dans site_defaults_allowed_keys() (api.php)');
        const idx = fs.readFileSync(path.join(appRoot, 'index.php'), 'utf8');
        assert.match(idx, /heritage-diagram-perso-rangement\.js\?v=\d+/);
        assert.equal(T.layout, undefined, 'rien n’est réordonné');
    });
    await t('● une section changée : seulement ses réglages à elle ; une option du type n’est pas du style', () => {
        const s = {kind: 'columns', o: {title: 'Baptêmes MAZAUD'}, rows: [{label: '1750', s0: 3}]};
        assert.equal(T.changedSec('style', s), false); assert.equal(T.changedSec('notes', s), false);
        s.o.font = 'Georgia'; assert.equal(T.changedSec('style', s), true);
        s.o.notes = []; assert.equal(T.changedSec('notes', s), false, 'une liste vide : comme au départ');
        s.o.notes = [{t: 'text', text: 'Ici'}]; assert.equal(T.changedSec('notes', s), true);
        s.o.log = false; assert.equal(T.changedSec('refs', s), false, 'une case décochée : comme au départ');
        s.o.p2 = {ax: {rot: '45'}}; assert.equal(T.changedSec('x:p2-axes', s), true); assert.equal(T.changedSec('x:p2-grad', s), false);
        assert.deepEqual(J(T.keysFor('x:p2-versions', s)), [], 'les versions : rien à remettre');
        // une sorte qui garde o.scale pour elle : « scale » n'est pas du style
        const own = Object.entries(ext.diagramRender.KINDS).find(([, K]) => (K.options || []).some(x => x.k === 'scale'));
        if (own) { const k = own[0]; assert.ok(!T.keysFor('style', {kind: k}).includes('scale'), k); assert.ok(T.keysFor('style', {kind: k}).includes('fontScale')); }
    });
    await t('ce qui change entre deux états (pour une section inconnue) : un niveau de détail', () => {
        assert.deepEqual(J(T.diff({a: 1, pp: {x: 1, y: 2}}, {a: 1, pp: {x: 1, y: 3}, b: 'n'})), ['pp.y', 'b']);
        assert.deepEqual(J(T.diff({}, {cq: {L: {nord: {on: true}}}})), ['cq.L']);
        assert.deepEqual(J(T.diff({k: [1]}, {})), ['k']);
    });
    await t('📋 copier le style : l’allure, jamais les chiffres, les titres, les annotations ni la description', () => {
        const src = {kind: 'columns', o: {title: 'Mariages DURAND', style: 'archive', font: 'Georgia', colors: ['#6f4e37', '#a0522d'], lineW: 2, grid: 'light', notes: [{t: 'text', text: 'Ici'}], pp: {fx: {shadow: true}, alt: 'Description DURAND', hl: 'DURAND'}, p2: {ax: {rot: '45'}}}, rows: [{label: '1800', s0: 9}], series: [{name: 'Mariages'}]};
        const dst = {kind: 'columns', o: {title: 'Baptêmes MAZAUD', notes: [{t: 'arrow'}], pp: {alt: 'Description MAZAUD'}}, rows: [{label: '1750', s0: 3}], series: [{name: 'Baptêmes'}]};
        T.copyStyle(dst, J(src));
        const o = J(dst.o);
        assert.equal(o.font, 'Georgia'); assert.deepEqual(o.colors, ['#6f4e37', '#a0522d']); assert.equal(o.lineW, 2); assert.equal(o.grid, 'light');
        assert.deepEqual(o.p2, {ax: {rot: '45'}}); assert.deepEqual(o.pp.fx, {shadow: true});
        assert.equal(o.title, 'Baptêmes MAZAUD'); assert.deepEqual(o.notes, [{t: 'arrow'}]); assert.equal(o.pp.alt, 'Description MAZAUD'); assert.equal(o.pp.hl, undefined);
        assert.deepEqual(J(dst.rows), [{label: '1750', s0: 3}]); assert.equal(dst.series[0].name, 'Baptêmes');
    });
};

/* ── 2. Serveur et navigateur ── */
const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
const exe = ['/opt/pw-browsers/chromium-1194/chrome-linux/chrome'].find(p => fs.existsSync(p));
const SHOTS = process.env.PDG_SHOTS || '';
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1'});
const freePort = () => new Promise(res => { const s = require('node:net').createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
const runPhp = (dir, code) => { const r = spawnSync(php, ['-r', code], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
const COLS = {kind: 'columns', o: {title: 'Baptêmes MAZAUD'}, series: [{name: 'Baptêmes'}, {name: 'Sépultures'}], rows: [['1750', 32, 25], ['1760', 28, 41], ['1770', 35, 22], ['1780', 38, 27]].map(([label, s0, s1]) => ({label, s0, s1}))};

const browserPart = async () => {
    if (!php) { console.log('… pas de PHP : partie navigateur sautée'); return; }
    let chromium; try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({chromium} = require('playwright')); } catch (__) { console.log('… pas de Playwright : partie navigateur sautée'); return; } }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-pdg-'));
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    runPhp(dir, 'require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; db();');
    const seed = spawnSync(php, [path.join(appRoot, 'tests/fixtures/diagram-famille-seed.php')], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (seed.status !== 0 || !/^ok famille/m.test(seed.stdout)) throw new Error(seed.stderr || seed.stdout);
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    const browser = await chromium.launch(exe ? {executablePath: exe} : {});
    const errors = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); }); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const ready = async p => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramPersoTidy, null, {timeout: 30000}); await p.waitForTimeout(400); };
    const shot = async (p, name, sel = '.h-dg-dlg') => { if (!SHOTS) return; fs.mkdirSync(SHOTS, {recursive: true}); const el = sel ? await p.$(sel) : null; await (el || p).screenshot({path: path.join(SHOTS, name + '.png')}); };
    const closeEditor = p => p.evaluate(() => document.querySelectorAll('.h-dg-dlg').forEach(d => { if (d.open) d.close(); d.remove(); }));
    const openSpec = async (p, spec, name = 'Essai', id = null) => { await closeEditor(p); await p.evaluate(([s, n2, i]) => { window.LCNDA_EXT.openDiagramEditor(i, i ? {} : {spec: s, name: n2}); }, [spec, name, id]); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg'); };
    const perso = async p => { await p.click('.h-dg-dlg [data-dg-tab="perso"]'); await p.waitForSelector('.h-dg-dlg [data-dgp] [data-dgp-q]'); };
    const until = (p, fn, arg, what) => p.waitForFunction(fn, arg, {timeout: 8000}).catch(() => { throw new Error('attente : ' + what); });
    const o = p => p.evaluate(() => JSON.parse(JSON.stringify(document.querySelector('.h-dg-dlg [data-dgp]').parentElement._dgpTidyApi.spec().o || {})));
    const order = p => p.$$eval('.h-dg-dlg [data-dgp] details[data-dgp-sec], .h-dg-dlg [data-dgp] details[data-dgp-xsec]', l => l.map(d => d.dataset.dgpSec || 'x:' + d.dataset.dgpXsec));
    const visible = (p, id) => p.evaluate(x => { const d = document.querySelector(`.h-dg-dlg [data-dgp-sec="${x}"], .h-dg-dlg [data-dgp-xsec="${x.replace(/^x:/, '')}"]`); return !!d && !!d.querySelector('summary').getClientRects().length; }, id);
    const prefs = p => p.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), T.KEY);
    const undo = p => p.click('.toast button:has-text("Annuler"), .ui-toast button:has-text("Annuler")');
    try {
        const p = await browser.newPage({viewport: {width: 1440, height: 950}}); watch(p); await ready(p);

        await t('navigateur : les sections gardent l’ordre d’avant, la recherche en tête', async () => {
            await openSpec(p, COLS); await perso(p);
            const ids = await order(p);
            assert.deepEqual(ids.filter(x => !x.startsWith('x:')), ['style', 'notes', 'refs', 'facet', 'time']);
            assert.equal(await p.$eval('.h-dg-dlg [data-dgp]', b => b.firstElementChild.classList.contains('h-dgp-bar')), true, 'la recherche en tête');
            assert.equal(await p.$('.h-dg-dlg [data-dgp-adv], .h-dg-dlg [data-dgp-fav], .h-dg-dlg [data-dgp-mv]'), null, 'ni avancés, ni favoris, ni ↑ ↓');
            for (const id of ['style', 'facet', 'time', 'x:p2-axes']) assert.equal(await visible(p, id), true, id);
            await shot(p, '01-depart');
        });

        await t('navigateur : 🔍 chercher un réglage (titres, réglages, rien trouvé, Échap)', async () => {
            await openSpec(p, COLS); await perso(p);
            await p.fill('.h-dg-dlg [data-dgp-q]', 'quadrillage');
            assert.equal(await visible(p, 'style'), true, 'Style : il a « Quadrillage »'); assert.equal(await visible(p, 'notes'), false, 'Annotations : cachée');
            assert.equal(await visible(p, 'x:p2-axes'), true, '« Axes et quadrillage » trouvé');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgp-sec="style"]', d => d.open), true, 'ouverte');
            assert.ok(await p.$('.h-dg-dlg [data-dgp-sec="style"] .is-dgp-hit select[data-dgp-k="grid"], .h-dg-dlg [data-dgp-sec="style"] .is-dgp-hit [data-dgp-k="grid"]'), 'la ligne « Quadrillage » est montrée');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgp-sec="style"] [data-dgp-k="lineW"]', e => !!e.getClientRects().length), false, 'les autres réglages de la section sont cachés');
            assert.match(await p.$eval('.h-dg-dlg [data-dgp-qn]', e => e.textContent), /sections trouvées/);
            await shot(p, '02-chercher');
            await p.fill('.h-dg-dlg [data-dgp-q]', 'lecture dans le temps');
            assert.equal(await visible(p, 'time'), true, 'section trouvée par son titre');
            await p.fill('.h-dg-dlg [data-dgp-q]', 'zzzqqq');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgp-qn]', e => e.textContent), 'Aucun réglage ne correspond.');
            await p.press('.h-dg-dlg [data-dgp-q]', 'Escape');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgp-q]', e => e.value), '');
            assert.equal(await p.$eval('.h-dg-dlg', d => d.isConnected && (d.open !== false)), true, 'Échap vide la recherche sans fermer l’éditeur');
            assert.equal(await visible(p, 'notes'), true); assert.equal(await visible(p, 'time'), true, 'tout revient');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgp-sec="time"]', d => d.open), false, 'refermée comme avant');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgp-sec="style"] [data-dgp-k="lineW"]', e => !!e.closest('details:not([open])') || !!e.getClientRects().length), true);
        });

        await t('navigateur : ● section changée et « ↺ Remettre cette section » (↶ Annuler)', async () => {
            await openSpec(p, COLS); await perso(p);
            assert.equal(await p.$eval('.h-dg-dlg [data-dgp-sec="style"] [data-dgp-mod]', e => e.hidden), true, 'pas de ● au départ');
            await p.$eval('.h-dg-dlg [data-dgp-sec="style"]', d => { d.open = true; });
            await p.click('[data-dgp-style="archive"]'); await p.waitForTimeout(250);
            assert.equal(await p.$eval('.h-dg-dlg [data-dgp-sec="style"] [data-dgp-mod]', e => e.hidden), false, '● après le style Archive');
            assert.equal((await o(p)).font, 'Georgia');
            await p.click('.h-dg-dlg [data-dgp-sec="style"] [data-dgp-reset]'); await p.waitForTimeout(250);
            let v = await o(p); assert.equal(v.style, undefined); assert.equal(v.font, undefined); assert.equal(v.title, 'Baptêmes MAZAUD', 'le titre ne bouge pas');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgp-sec="style"] [data-dgp-mod]', e => e.hidden), true, 'plus de ●');
            await until(p, () => [...document.querySelectorAll('.toast, .ui-toast')].some(x => /remise comme au départ/.test(x.textContent)), null, 'message');
            await undo(p); await p.waitForTimeout(250);
            v = await o(p); assert.equal(v.style, 'archive', '↶ remet le style'); assert.equal(v.font, 'Georgia');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgp-sec="style"] [data-dgp-mod]', e => e.hidden), false);
            // un réglage sans redessin (une couleur d'annotation, un texte) : le ● suit aussi
            await p.$eval('.h-dg-dlg [data-dgp-sec="notes"]', d => { d.open = true; });
            await p.click('[data-dgp-add="text"]'); await p.waitForTimeout(250);
            assert.equal(await p.$eval('.h-dg-dlg [data-dgp-sec="notes"] [data-dgp-mod]', e => e.hidden), false, '● sur les annotations');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgp-sec="refs"] [data-dgp-mod]', e => e.hidden), true, 'pas sur les lignes de repère');
        });

        await t('navigateur : 📋 copier le style d’un autre diagramme (pas ses chiffres), ↶ Annuler', async () => {
            await p.evaluate(() => window.LCNDA_APP.api('save_diagram', {}, {method: 'POST', body: {name: 'Les VALOMBRE en Corrèze', kind: 'columns', spec: {o: {title: 'VALOMBRE', style: 'archive', font: 'Georgia', colors: ['#6f4e37', '#a0522d', '#556b2f'], bg: 'custom', bgColor: '#f5ecd8', grid: 'strong', pp: {fx: {shadow: true}}, notes: [{t: 'text', text: 'Ne pas copier'}]}, series: [{name: 'N'}], rows: [{label: '1900', s0: 99}]}}}));
            await p.evaluate(() => window.LCNDA_EXT.diagramList(true));
            await openSpec(p, COLS, 'Branches DURAND'); await perso(p);
            await p.$eval('.h-dg-dlg [data-dgp-sec="style"]', d => { d.open = true; });
            await p.click('.h-dg-dlg [data-dgp-cpbtn]'); await p.waitForSelector('.h-dg-dlg [data-dgp-cpsel]');
            const opts = await p.$$eval('.h-dg-dlg [data-dgp-cpsel] option', l => l.map(x => x.textContent)); assert.ok(opts.some(x => /VALOMBRE/.test(x)), opts.join(' | '));
            await shot(p, '04-copier');
            await p.click('.h-dg-dlg [data-dgp-cpno]'); assert.equal(await p.$('.h-dg-dlg [data-dgp-cpsel]'), null, 'Annuler ferme le choix');
            await p.click('.h-dg-dlg [data-dgp-cpbtn]'); await p.waitForSelector('.h-dg-dlg [data-dgp-cpsel]');
            await p.click('.h-dg-dlg [data-dgp-cpgo]'); await p.waitForTimeout(300);
            let v = await o(p);
            assert.equal(v.font, 'Georgia'); assert.equal(v.grid, 'strong'); assert.equal(v.bgColor, '#f5ecd8'); assert.deepEqual(v.colors, ['#6f4e37', '#a0522d', '#556b2f']); assert.deepEqual(v.pp?.fx, {shadow: true});
            assert.equal(v.title, 'Baptêmes MAZAUD', 'le titre reste'); assert.equal(v.notes, undefined, 'les annotations ne viennent pas');
            const rows = await p.evaluate(() => JSON.parse(JSON.stringify(document.querySelector('.h-dg-dlg [data-dgp]').parentElement._dgpTidyApi.spec().rows)));
            assert.equal(rows.length, 4); assert.equal(rows[0].s0, 32, 'les chiffres restent');
            assert.match(await p.$eval('.h-dg-dlg [data-dg-preview] svg', s => s.outerHTML), /Georgia/);
            await until(p, () => [...document.querySelectorAll('.toast, .ui-toast')].some(x => /VALOMBRE/.test(x.textContent) && /copié/.test(x.textContent)), null, 'message');
            await undo(p); await p.waitForTimeout(300);
            v = await o(p); assert.equal(v.font, undefined); assert.equal(v.pp, undefined); assert.equal(v.style, undefined); assert.equal(v.title, 'Baptêmes MAZAUD');
        });

        await t('navigateur : mode sombre, 390 px sans défilement de côté, anglais, sans erreur', async () => {
            const pd = await browser.newPage({viewport: {width: 1440, height: 950}, colorScheme: 'dark'}); watch(pd); await ready(pd);
            await pd.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            await openSpec(pd, COLS); await perso(pd); await pd.fill('.h-dg-dlg [data-dgp-q]', 'légende'); await pd.waitForTimeout(200);
            await shot(pd, '05-sombre'); await pd.close();
            const pm = await browser.newPage({viewport: {width: 390, height: 844}}); watch(pm); await ready(pm);
            await openSpec(pm, {...COLS, o: {...COLS.o, font: 'Georgia'}}); await perso(pm);
            await pm.evaluate(() => document.querySelectorAll('.h-dg-dlg [data-dgp] > details').forEach(d => { d.open = true; })); await pm.waitForTimeout(200);
            const over = await pm.evaluate(() => { const d = document.querySelector('.h-dg-dlg .h-dgp'); return d ? d.scrollWidth - d.clientWidth : -1; });
            assert.ok(over <= 2, 'pas de défilement de côté : ' + over);
            const wide = await pm.evaluate(() => [...document.querySelectorAll('.h-dg-dlg .h-dgp-sec > summary, .h-dg-dlg .h-dgp-bar')].filter(s => s.getClientRects().length && s.scrollWidth - s.clientWidth > 2).length);
            assert.equal(wide, 0, 'chaque titre de section tient');
            await shot(pm, '06-390', null);
            await pm.evaluate(async () => { await window.LCNDA_I18N.setLang('en'); });
            await until(pm, () => window.LCNDA_I18N.t('Chercher un réglage') === 'Search for a setting', null, 'anglais chargé');
            await openSpec(pm, COLS); await perso(pm);
            const ph = await pm.$eval('.h-dg-dlg [data-dgp-q]', e => e.placeholder);
            assert.equal(ph, 'Search for a setting');
            await pm.close();
        });
        await t('aucune erreur dans la console', () => { assert.deepEqual(errors, []); });
    } finally {
        await browser.close(); proc.kill(); try { fs.rmSync(dir, {recursive: true, force: true}); } catch (_) {}
    }
};

(async () => {
    await sandbox();
    if (!process.env.PDG_NO_BROWSER) await browserPart().catch(e => { failed++; console.error('✗ partie navigateur', e); });
    console.log(`${failed ? '✗' : '✓'} Personnaliser (chercher, ●, copier un style) : ${n} vérifications${failed ? `, ${failed} en échec` : ''}`);
    process.exit(failed ? 1 : 0);
})();
